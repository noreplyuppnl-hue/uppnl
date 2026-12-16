function getCategoryFee(cfg, category) {
  const cat = (category || "UR").toUpperCase().trim();
  const map = {
    UR: cfg.fee_ur,
    GENERAL: cfg.fee_ur,
    EWS: cfg.fee_ews,
    OBC: cfg.fee_obc,
    OBS: cfg.fee_obc,
    SC: cfg.fee_sc,
    ST: cfg.fee_st
  };
  const val = map[cat];
  if (val !== undefined && val !== null && String(val).trim() !== "") {
    return String(val).trim();
  }
  return String(cfg.fee_ur || cfg.formFee || "250").trim();
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const data = await request.json();

    // 1. LIST ALL APPLICATIONS
    if (data.action === "list") {
      if (data.password !== "admin123") {
        return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
      }
      const { results } = await env.DB.prepare("SELECT * FROM applications ORDER BY id DESC").all();
      return Response.json({ success: true, applications: results });
    }

    // 2. DELETE CANDIDATE
    if (data.action === "delete") {
      if (data.password !== "admin123") {
        return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
      }
      await env.DB.prepare("DELETE FROM applications WHERE id = ?").bind(data.id).run();
      return Response.json({ success: true });
    }

    // 3. MANUAL MARK PAID / UNPAID
    if (data.action === "mark_paid") {
      if (data.password !== "admin123") {
        return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
      }
      const txnId = `ADMIN_${Date.now()}`;
      await env.DB.prepare(
        "UPDATE applications SET payment_status = 'PAID', transaction_id = ?, payment_account = 'Admin Manual' WHERE id = ?"
      ).bind(txnId, data.id).run();
      return Response.json({ success: true });
    }

    if (data.action === "mark_unpaid") {
      if (data.password !== "admin123") {
        return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
      }
      await env.DB.prepare(
        "UPDATE applications SET payment_status = 'UNPAID', transaction_id = '', payment_account = '', admit_issued = 0 WHERE id = ?"
      ).bind(data.id).run();
      return Response.json({ success: true });
    }

    // 4. BULK IMPORT CANDIDATES (Starts from BPNL20269871 if reg_no is empty)
    if (data.action === "import_candidates") {
      if (data.password !== "admin123") {
        return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
      }
      const rows = Array.isArray(data.records) ? data.records : [];
      if (!rows.length) {
        return Response.json({ success: false, error: "फ़ाइल में कोई वैध रिकॉर्ड नहीं मिला।" }, { status: 400 });
      }

      let cfg = {};
      try {
        const cfgRow = await env.DB.prepare("SELECT content_json FROM site_data WHERE id = 1").first();
        if (cfgRow) cfg = JSON.parse(cfgRow.content_json);
      } catch (e) {}

      const lastBpnl = await env.DB.prepare(
        "SELECT reg_no FROM applications WHERE reg_no LIKE 'BPNL2026%' ORDER BY id DESC LIMIT 1"
      ).first();
      let nextSeq = 9871;
      if (lastBpnl && lastBpnl.reg_no) {
        const numPart = parseInt(lastBpnl.reg_no.replace("BPNL2026", ""), 10);
        if (!isNaN(numPart) && numPart >= 9871) nextSeq = numPart + 1;
      }

      let importedCount = 0;
      for (const item of rows) {
        const fullName = String(item.full_name || item["Full Name"] || item["Name"] || "").trim();
        const dobVal = String(item.dob || item["DOB"] || item["Date of Birth"] || "").trim();
        if (!fullName) continue;

        let regNo = String(item.reg_no || item["Registration No"] || item["Reg No"] || "").trim().toUpperCase();
        if (!regNo) {
          regNo = `BPNL2026${nextSeq}`;
          nextSeq++;
        }

        const cat = String(item.category || item["Category"] || "UR").trim().toUpperCase();
        const feeAmt = String(item.fee_amount || item["Fee"] || getCategoryFee(cfg, cat)).trim();
        const payStatus = String(item.payment_status || item["Payment Status"] || "UNPAID").trim().toUpperCase() === "PAID" ? "PAID" : "UNPAID";
        const txnId = String(item.transaction_id || item["Transaction ID"] || "").trim();
        const payAcc = String(item.payment_account || item["Gateway"] || (payStatus === "PAID" ? "Imported" : "")).trim();
        const admitIssued = Number(item.admit_issued || 0) === 1 ? 1 : 0;

        await env.DB.prepare(
          `INSERT INTO applications (
            reg_no, scheme_name, full_name, father_name, mother_name, dob, gender,
            category, sub_category, marital_status, aadhaar, mobile, email,
            domicile_state, district, block_tehsil, address, pincode,
            edu_10_board, edu_10_year, edu_10_roll, edu_10_percent,
            edu_12_board, edu_12_year, edu_12_roll, edu_12_percent,
            edu_grad_details, photo_data, sign_data, fee_amount, payment_status,
            transaction_id, payment_account, admit_issued, exam_date, exam_time, exam_center
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          regNo,
          String(item.scheme_name || item["Post"] || item["Scheme"] || "पशु स्वास्थ्य कार्यकर्ता प्रशिक्षण (AHW)").trim(),
          fullName,
          String(item.father_name || item["Father Name"] || "").trim(),
          String(item.mother_name || item["Mother Name"] || "").trim(),
          dobVal || "2000-01-01",
          String(item.gender || item["Gender"] || "Male").trim(),
          cat,
          String(item.sub_category || item["Sub Category"] || "None").trim(),
          String(item.marital_status || "Unmarried").trim(),
          String(item.aadhaar || item["Aadhaar"] || "").trim(),
          String(item.mobile || item["Mobile"] || "").trim(),
          String(item.email || item["Email"] || "").trim(),
          String(item.domicile_state || item["State"] || "Uttar Pradesh").trim(),
          String(item.district || item["District"] || "").trim(),
          String(item.block_tehsil || item["Block"] || "").trim(),
          String(item.address || item["Address"] || "").trim(),
          String(item.pincode || item["Pincode"] || "").trim(),
          String(item.edu_10_board || "").trim(),
          String(item.edu_10_year || "").trim(),
          String(item.edu_10_roll || "").trim(),
          String(item.edu_10_percent || "").trim(),
          String(item.edu_12_board || "").trim(),
          String(item.edu_12_year || "").trim(),
          String(item.edu_12_roll || "").trim(),
          String(item.edu_12_percent || "").trim(),
          String(item.edu_grad_details || "").trim(),
          String(item.photo_data || ""),
          String(item.sign_data || ""),
          feeAmt,
          payStatus,
          txnId,
          payAcc,
          admitIssued,
          String(item.exam_date || ""),
          String(item.exam_time || ""),
          String(item.exam_center || "")
        ).run();
        importedCount++;
      }

      return Response.json({ success: true, imported: importedCount });
    }

    // 5. ADMIT CARD CONTROLS (SINGLE & BULK)
    if (data.action === "issue_admit") {
      if (data.password !== "admin123") {
        return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
      }
      const appRow = await env.DB.prepare("SELECT payment_status FROM applications WHERE id = ?").bind(data.id).first();
      if (!appRow || appRow.payment_status !== "PAID") {
        return Response.json({ success: false, error: "केवल Fees Paid अभ्यर्थियों का ही एडमिट कार्ड जारी हो सकता है।" }, { status: 400 });
      }
      await env.DB.prepare("UPDATE applications SET admit_issued = 1, exam_date = ?, exam_time = ?, exam_center = ? WHERE id = ?")
        .bind(data.exam_date, data.exam_time, data.exam_center, data.id).run();
      return Response.json({ success: true });
    }

    if (data.action === "bulk_issue_admit") {
      if (data.password !== "admin123") {
        return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
      }
      await env.DB.prepare(
        "UPDATE applications SET admit_issued = 1, exam_date = ?, exam_time = ?, exam_center = ? WHERE payment_status = 'PAID'"
      ).bind(data.exam_date, data.exam_time, data.exam_center).run();
      return Response.json({ success: true });
    }

    if (data.action === "revoke_admit") {
      if (data.password !== "admin123") {
        return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
      }
      await env.DB.prepare("UPDATE applications SET admit_issued = 0 WHERE id = ?").bind(data.id).run();
      return Response.json({ success: true });
    }

    if (data.action === "bulk_revoke_admit") {
      if (data.password !== "admin123") {
        return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
      }
      await env.DB.prepare("UPDATE applications SET admit_issued = 0").run();
      return Response.json({ success: true });
    }

    // 6. TEST ALLOW & RESET CONTROLS
    if (data.action === "toggle_test") {
      if (data.password !== "admin123") {
        return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
      }
      await env.DB.prepare("UPDATE applications SET test_allowed = ? WHERE id = ?").bind(data.allow ? 1 : 0, data.id).run();
      return Response.json({ success: true });
    }

    if (data.action === "bulk_toggle_test") {
      if (data.password !== "admin123") {
        return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
      }
      const allowVal = data.allow ? 1 : 0;
      if (data.only_paid) {
        await env.DB.prepare("UPDATE applications SET test_allowed = ? WHERE payment_status = 'PAID'").bind(allowVal).run();
      } else {
        await env.DB.prepare("UPDATE applications SET test_allowed = ?").bind(allowVal).run();
      }
      return Response.json({ success: true });
    }

    if (data.action === "reset_test") {
      if (data.password !== "admin123") {
        return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
      }
      await env.DB.prepare(
        "UPDATE applications SET test_submitted = 0, test_score = 0, test_summary = '', result_released = 0, proctor_logs = '[]' WHERE id = ?"
      ).bind(data.id).run();
      return Response.json({ success: true });
    }

    // 7. RESULT CONTROLS
    if (data.action === "toggle_result") {
      if (data.password !== "admin123") {
        return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
      }
      await env.DB.prepare("UPDATE applications SET result_released = ? WHERE id = ?").bind(data.release ? 1 : 0, data.id).run();
      return Response.json({ success: true });
    }

    if (data.action === "custom_result") {
      if (data.password !== "admin123") {
        return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
      }
      await env.DB.prepare(
        "UPDATE applications SET test_submitted = 1, test_score = ?, test_total = ?, test_summary = ?, result_released = ? WHERE id = ?"
      ).bind(
        Number(data.test_score || 0),
        Number(data.test_total || 100),
        data.test_summary || "",
        data.release ? 1 : 0,
        data.id
      ).run();
      return Response.json({ success: true });
    }

    if (data.action === "bulk_toggle_result") {
      if (data.password !== "admin123") {
        return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
      }
      await env.DB.prepare("UPDATE applications SET result_released = ? WHERE test_submitted = 1").bind(data.release ? 1 : 0).run();
      return Response.json({ success: true });
    }

    // 8. NEW CANDIDATE REGISTRATION (STARTS FROM BPNL20269871)
    let cfg = {};
    try {
      const cfgRow = await env.DB.prepare("SELECT content_json FROM site_data WHERE id = 1").first();
      if (cfgRow) cfg = JSON.parse(cfgRow.content_json);
    } catch (e) {}
    const currentFee = getCategoryFee(cfg, data.category);

    const lastBpnl = await env.DB.prepare(
      "SELECT reg_no FROM applications WHERE reg_no LIKE 'BPNL2026%' ORDER BY id DESC LIMIT 1"
    ).first();
    let nextSeq = 9871;
    if (lastBpnl && lastBpnl.reg_no) {
      const numPart = parseInt(lastBpnl.reg_no.replace("BPNL2026", ""), 10);
      if (!isNaN(numPart) && numPart >= 9871) nextSeq = numPart + 1;
    }
    const regNo = `BPNL2026${nextSeq}`;

    await env.DB.prepare(
      `INSERT INTO applications (
        reg_no, scheme_name, full_name, father_name, mother_name, dob, gender,
        category, sub_category, marital_status, aadhaar, mobile, email,
        domicile_state, district, block_tehsil, address, pincode,
        edu_10_board, edu_10_year, edu_10_roll, edu_10_percent,
        edu_12_board, edu_12_year, edu_12_roll, edu_12_percent,
        edu_grad_details, photo_data, sign_data, fee_amount, payment_status, admit_issued
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'UNPAID', 0)`
    ).bind(
      regNo,
      data.scheme_name || "",
      data.full_name || "",
      data.father_name || "",
      data.mother_name || "",
      data.dob || "",
      data.gender || "",
      data.category || "UR",
      data.sub_category || "",
      data.marital_status || "",
      data.aadhaar || "",
      data.mobile || "",
      data.email || "",
      data.domicile_state || data.state || "",
      data.district || "",
      data.block_tehsil || "",
      data.address || "",
      data.pincode || "",
      data.edu_10_board || "",
      data.edu_10_year || "",
      data.edu_10_roll || "",
      data.edu_10_percent || "",
      data.edu_12_board || "",
      data.edu_12_year || "",
      data.edu_12_roll || "",
      data.edu_12_percent || "",
      data.edu_grad_details || "",
      data.photo_data || "",
      data.sign_data || "",
      currentFee
    ).run();

    return Response.json({ success: true, reg_no: regNo, fee_amount: currentFee });
  } catch (err) {
    return Response.json({ success: false, error: err.message }, { status: 500 });
  }
}