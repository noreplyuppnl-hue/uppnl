async function sha512Hex(str) {
  const buf = await crypto.subtle.digest("SHA-512", new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function verifyRazorpaySignature(orderId, paymentId, signature, secret) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuffer = await crypto.subtle.sign("HMAC", key, encoder.encode(`${orderId}|${paymentId}`));
  const generatedHex = Array.from(new Uint8Array(sigBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return generatedHex === signature;
}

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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. Site Content & Settings (CMS API)
    if (url.pathname === "/api/site-content") {
      if (request.method === "GET") {
        try {
          const row = await env.DB.prepare("SELECT content_json FROM site_data WHERE id = 1").first();
          if (!row) return Response.json({ success: true, content: null });
          const parsed = JSON.parse(row.content_json);
          if (url.searchParams.get("admin") !== "1") {
            delete parsed.rzp_secret;
            delete parsed.payu_salt;
            delete parsed.rzp1_secret;
            delete parsed.rzp2_secret;
            delete parsed.rzp3_secret;
          }
          return Response.json({ success: true, content: parsed });
        } catch (err) {
          return Response.json({ success: false, error: err.message }, { status: 500 });
        }
      }

      if (request.method === "POST") {
        try {
          const data = await request.json();
          if (data.password !== "admin123") {
            return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          }
          await env.DB.prepare(
            "INSERT INTO site_data (id, content_json) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET content_json = excluded.content_json"
          ).bind(JSON.stringify(data.content)).run();
          return Response.json({ success: true });
        } catch (err) {
          return Response.json({ success: false, error: err.message }, { status: 500 });
        }
      }
    }

    // 2. Notices API
    if (url.pathname === "/api/notices") {
      if (request.method === "GET") {
        try {
          const { results } = await env.DB.prepare("SELECT * FROM notices ORDER BY id DESC LIMIT 30").all();
          return Response.json({ success: true, notices: results });
        } catch (err) {
          return Response.json({ success: false, error: err.message }, { status: 500 });
        }
      }
      if (request.method === "POST") {
        try {
          const data = await request.json();
          if (data.password !== "admin123") return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          if (data.action === "delete") {
            await env.DB.prepare("DELETE FROM notices WHERE id = ?").bind(data.id).run();
            return Response.json({ success: true });
          }
          await env.DB.prepare("INSERT INTO notices (title, link, is_new) VALUES (?, ?, ?)").bind(data.title, data.link || "/apply.html", data.is_new ? 1 : 0).run();
          return Response.json({ success: true });
        } catch (err) {
          return Response.json({ success: false, error: err.message }, { status: 500 });
        }
      }
    }

    // 3. Applications API (List, Delete, Mark Paid/Unpaid, Import, Bulk Admit Card, Test Allow & Custom Result)
    if ((url.pathname === "/api/apply" || url.pathname === "/api/register") && request.method === "POST") {
      try {
        const data = await request.json();

        if (data.action === "list") {
          if (data.password !== "admin123") return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          const { results } = await env.DB.prepare("SELECT * FROM applications ORDER BY id DESC").all();
          return Response.json({ success: true, applications: results });
        }

        if (data.action === "delete") {
          if (data.password !== "admin123") return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          await env.DB.prepare("DELETE FROM applications WHERE id = ?").bind(data.id).run();
          return Response.json({ success: true });
        }

        if (data.action === "mark_paid") {
          if (data.password !== "admin123") return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          const txnId = `ADMIN_${Date.now()}`;
          await env.DB.prepare(
            "UPDATE applications SET payment_status = 'PAID', transaction_id = ?, payment_account = 'Admin Manual' WHERE id = ?"
          ).bind(txnId, data.id).run();
          return Response.json({ success: true });
        }

        if (data.action === "mark_unpaid") {
          if (data.password !== "admin123") return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          await env.DB.prepare(
            "UPDATE applications SET payment_status = 'UNPAID', transaction_id = '', payment_account = '', admit_issued = 0 WHERE id = ?"
          ).bind(data.id).run();
          return Response.json({ success: true });
        }

        // BULK IMPORT CANDIDATES (Starts from BPNL20269871 if reg_no is empty)
        if (data.action === "import_candidates") {
          if (data.password !== "admin123") return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          const rows = Array.isArray(data.records) ? data.records : [];
          if (!rows.length) return Response.json({ success: false, error: "फ़ाइल में कोई वैध रिकॉर्ड नहीं मिला।" }, { status: 400 });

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

        if (data.action === "issue_admit") {
          if (data.password !== "admin123") return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          const appRow = await env.DB.prepare("SELECT payment_status FROM applications WHERE id = ?").bind(data.id).first();
          if (!appRow || appRow.payment_status !== "PAID") {
            return Response.json({ success: false, error: "केवल Fees Paid अभ्यर्थियों का ही एडमिट कार्ड जारी हो सकता है।" }, { status: 400 });
          }
          await env.DB.prepare("UPDATE applications SET admit_issued = 1, exam_date = ?, exam_time = ?, exam_center = ? WHERE id = ?")
            .bind(data.exam_date, data.exam_time, data.exam_center, data.id).run();
          return Response.json({ success: true });
        }

        if (data.action === "bulk_issue_admit") {
          if (data.password !== "admin123") return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          await env.DB.prepare(
            "UPDATE applications SET admit_issued = 1, exam_date = ?, exam_time = ?, exam_center = ? WHERE payment_status = 'PAID'"
          ).bind(data.exam_date, data.exam_time, data.exam_center).run();
          return Response.json({ success: true });
        }

        if (data.action === "revoke_admit") {
          if (data.password !== "admin123") return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          await env.DB.prepare("UPDATE applications SET admit_issued = 0 WHERE id = ?").bind(data.id).run();
          return Response.json({ success: true });
        }

        if (data.action === "bulk_revoke_admit") {
          if (data.password !== "admin123") return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          await env.DB.prepare("UPDATE applications SET admit_issued = 0").run();
          return Response.json({ success: true });
        }

        if (data.action === "toggle_test") {
          if (data.password !== "admin123") return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          await env.DB.prepare("UPDATE applications SET test_allowed = ? WHERE id = ?").bind(data.allow ? 1 : 0, data.id).run();
          return Response.json({ success: true });
        }

        if (data.action === "bulk_toggle_test") {
          if (data.password !== "admin123") return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          const allowVal = data.allow ? 1 : 0;
          if (data.only_paid) {
            await env.DB.prepare("UPDATE applications SET test_allowed = ? WHERE payment_status = 'PAID'").bind(allowVal).run();
          } else {
            await env.DB.prepare("UPDATE applications SET test_allowed = ?").bind(allowVal).run();
          }
          return Response.json({ success: true });
        }

        if (data.action === "reset_test") {
          if (data.password !== "admin123") return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          await env.DB.prepare("UPDATE applications SET test_submitted = 0, test_score = 0, test_summary = '', result_released = 0, proctor_logs = '[]' WHERE id = ?").bind(data.id).run();
          return Response.json({ success: true });
        }

        if (data.action === "toggle_result") {
          if (data.password !== "admin123") return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          await env.DB.prepare("UPDATE applications SET result_released = ? WHERE id = ?").bind(data.release ? 1 : 0, data.id).run();
          return Response.json({ success: true });
        }

        if (data.action === "custom_result") {
          if (data.password !== "admin123") return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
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
          if (data.password !== "admin123") return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          await env.DB.prepare("UPDATE applications SET result_released = ? WHERE test_submitted = 1").bind(data.release ? 1 : 0).run();
          return Response.json({ success: true });
        }

        // NEW REGISTRATION INSERT: STARTS FROM BPNL20269871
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
          regNo, data.scheme_name || "", data.full_name || "", data.father_name || "", data.mother_name || "",
          data.dob || "", data.gender || "", data.category || "UR", data.sub_category || "", data.marital_status || "",
          data.aadhaar || "", data.mobile || "", data.email || "", data.domicile_state || "", data.district || "",
          data.block_tehsil || "", data.address || "", data.pincode || "", data.edu_10_board || "", data.edu_10_year || "",
          data.edu_10_roll || "", data.edu_10_percent || "", data.edu_12_board || "", data.edu_12_year || "",
          data.edu_12_roll || "", data.edu_12_percent || "", data.edu_grad_details || "", data.photo_data || "",
          data.sign_data || "", currentFee
        ).run();

        return Response.json({ success: true, reg_no: regNo, fee_amount: currentFee });
      } catch (err) {
        return Response.json({ success: false, error: err.message }, { status: 500 });
      }
    }

    // 4. Candidate Login API
    if (url.pathname === "/api/candidate-login" && request.method === "POST") {
      try {
        const { reg_no, dob } = await request.json();
        const row = await env.DB.prepare(
          "SELECT * FROM applications WHERE UPPER(reg_no) = ? AND dob = ?"
        ).bind((reg_no || "").trim().toUpperCase(), (dob || "").trim()).first();

        if (!row) {
          return Response.json({ success: false, error: "पंजीकरण संख्या या जन्मतिथि मेल नहीं खा रही है।" }, { status: 401 });
        }

        if (row.payment_status !== "PAID") {
          try {
            const cfgRow = await env.DB.prepare("SELECT content_json FROM site_data WHERE id = 1").first();
            if (cfgRow) {
              const cfg = JSON.parse(cfgRow.content_json);
              row.fee_amount = getCategoryFee(cfg, row.category);
            }
          } catch (e) {}
        }

        delete row.proctor_logs;
        if (Number(row.result_released) !== 1) {
          row.test_score = null;
          row.test_summary = "";
        }
        return Response.json({ success: true, application: row });
      } catch (err) {
        return Response.json({ success: false, error: err.message }, { status: 500 });
      }
    }

    // 5A. PAYU MONEY INITIATE
    if (url.pathname === "/api/payu/initiate" && request.method === "POST") {
      try {
        const { reg_no, dob } = await request.json();
        const appRow = await env.DB.prepare("SELECT * FROM applications WHERE UPPER(reg_no) = ? AND dob = ?")
          .bind((reg_no || "").trim().toUpperCase(), (dob || "").trim()).first();
        if (!appRow) return Response.json({ success: false, error: "अभ्यर्थी रिकॉर्ड नहीं मिला" }, { status: 404 });

        const cfgRow = await env.DB.prepare("SELECT content_json FROM site_data WHERE id = 1").first();
        const cfg = cfgRow ? JSON.parse(cfgRow.content_json) : {};

        const merchantKey = (cfg.payu_key || "").trim();
        const merchantSalt = (cfg.payu_salt || "").trim();
        const payuMode = (cfg.payu_env || "live").trim();

        if (!merchantKey || !merchantSalt) {
          return Response.json({ success: false, error: "एडमिन पैनल में PayU Merchant Key और Salt सेट नहीं हैं।" }, { status: 400 });
        }

        const feeAmount = Number(getCategoryFee(cfg, appRow.category)).toFixed(2);
        const txnid = `${appRow.reg_no}_${Date.now()}`;
        const productinfo = `BPNL_Fee_${appRow.reg_no}`;
        const firstname = (appRow.full_name || "Candidate").trim();
        const email = (appRow.email || "candidate@bpnl.in").trim();
        const phone = (appRow.mobile || "9999999999").trim();
        const udf1 = appRow.reg_no;
        const udf2 = appRow.dob;

        const hashString = `${merchantKey}|${txnid}|${feeAmount}|${productinfo}|${firstname}|${email}|${udf1}|${udf2}|||||||||${merchantSalt}`;
        const hash = await sha512Hex(hashString);

        const actionUrl = payuMode === "test" ? "https://test.payu.in/_payment" : "https://secure.payu.in/_payment";
        const callbackUrl = `${url.origin}/api/payu/callback`;

        return Response.json({
          success: true,
          action_url: actionUrl,
          params: {
            key: merchantKey, txnid, amount: feeAmount, productinfo, firstname, email, phone,
            udf1, udf2, surl: callbackUrl, furl: callbackUrl, hash
          }
        });
      } catch (err) {
        return Response.json({ success: false, error: err.message }, { status: 500 });
      }
    }

    // 5B. PAYU MONEY CALLBACK
    if (url.pathname === "/api/payu/callback" && request.method === "POST") {
      try {
        const formData = await request.formData();
        const status = (formData.get("status") || "").toString().toLowerCase();
        const txnid = (formData.get("txnid") || "").toString();
        const amount = (formData.get("amount") || "").toString();
        const productinfo = (formData.get("productinfo") || "").toString();
        const firstname = (formData.get("firstname") || "").toString();
        const email = (formData.get("email") || "").toString();
        const udf1 = (formData.get("udf1") || "").toString();
        const udf2 = (formData.get("udf2") || "").toString();
        const mihpayid = (formData.get("mihpayid") || txnid).toString();
        const postedHash = (formData.get("hash") || "").toString();
        const additionalCharges = (formData.get("additionalCharges") || "").toString();

        const cfgRow = await env.DB.prepare("SELECT content_json FROM site_data WHERE id = 1").first();
        const cfg = cfgRow ? JSON.parse(cfgRow.content_json) : {};
        const merchantKey = (cfg.payu_key || "").trim();
        const merchantSalt = (cfg.payu_salt || "").trim();

        let reverseStr = `${merchantSalt}|${status}|||||||||${udf2}|${udf1}|${email}|${firstname}|${productinfo}|${amount}|${txnid}|${merchantKey}`;
        if (additionalCharges) reverseStr = `${additionalCharges}|${reverseStr}`;
        const expectedHash = await sha512Hex(reverseStr);

        if (status === "success" && expectedHash === postedHash) {
          const cleanFee = String(Math.round(Number(amount)));
          await env.DB.prepare(
            "UPDATE applications SET payment_status = 'PAID', transaction_id = ?, fee_amount = ?, payment_account = 'PayU Money' WHERE UPPER(reg_no) = ? AND dob = ?"
          ).bind(mihpayid, cleanFee, udf1.trim().toUpperCase(), udf2.trim()).run();

          return new Response(
            `<!DOCTYPE html><html lang="hi"><head><meta charset="UTF-8"><title>Payment Success</title></head>
            <body style="font-family:sans-serif;text-align:center;padding:40px;">
              <h2 style="color:#16a34a;">✓ भुगतान सफल (PayU Money Payment Successful)!</h2>
              <p>Transaction ID: <strong>${mihpayid}</strong> | Registration No: <strong>${udf1}</strong></p>
              <p>आपको वापस डैशबोर्ड पर भेजा जा रहा है...</p>
              <script>setTimeout(() => { window.location.href = "/login.html?paid=1&reg=${encodeURIComponent(udf1)}"; }, 1800);</script>
            </body></html>`,
            { headers: { "Content-Type": "text/html; charset=utf-8" } }
          );
        }

        return new Response(
          `<!DOCTYPE html><html lang="hi"><head><meta charset="UTF-8"><title>Payment Failed</title></head>
          <body style="font-family:sans-serif;text-align:center;padding:40px;">
            <h2 style="color:#dc2626;">✕ भुगतान पूर्ण नहीं हो सका (Payment Failed / Cancelled)</h2>
            <p>कृपया पुनः प्रयास करें।</p>
            <a href="/login.html" style="display:inline-block;padding:10px 20px;background:#0b3d75;color:#fff;text-decoration:none;border-radius:5px;">कैंडिडेट लॉगिन पर वापस जाएं</a>
          </body></html>`,
          { headers: { "Content-Type": "text/html; charset=utf-8" } }
        );
      } catch (err) {
        return new Response("Callback Error: " + err.message, { status: 500 });
      }
    }

    // 6A. RAZORPAY CREATE ORDER
    if (url.pathname === "/api/razorpay/create-order" && request.method === "POST") {
      try {
        const { reg_no, dob } = await request.json();
        const appRow = await env.DB.prepare("SELECT * FROM applications WHERE UPPER(reg_no) = ? AND dob = ?")
          .bind((reg_no || "").trim().toUpperCase(), (dob || "").trim()).first();
        if (!appRow) return Response.json({ success: false, error: "अभ्यर्थी रिकॉर्ड नहीं मिला" }, { status: 404 });

        const cfgRow = await env.DB.prepare("SELECT content_json FROM site_data WHERE id = 1").first();
        const cfg = cfgRow ? JSON.parse(cfgRow.content_json) : {};
        const keyId = (cfg.rzp_key || "").trim();
        const keySecret = (cfg.rzp_secret || "").trim();

        if (!keyId || !keySecret) {
          return Response.json({ success: false, error: "एडमिन पैनल में Razorpay Key ID और Key Secret सेट नहीं हैं।" }, { status: 400 });
        }

        const feeAmount = Number(getCategoryFee(cfg, appRow.category));
        const authHeader = "Basic " + btoa(`${keyId}:${keySecret}`);
        const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
          method: "POST",
          headers: { "Authorization": authHeader, "Content-Type": "application/json" },
          body: JSON.stringify({
            amount: Math.round(feeAmount * 100),
            currency: "INR",
            receipt: appRow.reg_no,
            notes: { reg_no: appRow.reg_no, category: appRow.category }
          })
        });
        const orderData = await rzpRes.json();
        if (!rzpRes.ok || !orderData.id) {
          return Response.json({ success: false, error: orderData.error?.description || "Razorpay Order नहीं बन पाया" }, { status: 400 });
        }
        return Response.json({
          success: true, order_id: orderData.id, amount: orderData.amount, currency: orderData.currency,
          key_id: keyId, fee_inr: feeAmount
        });
      } catch (err) {
        return Response.json({ success: false, error: err.message }, { status: 500 });
      }
    }

    // 6B. RAZORPAY VERIFY
    if (url.pathname === "/api/razorpay/verify" && request.method === "POST") {
      try {
        const { reg_no, dob, razorpay_order_id, razorpay_payment_id, razorpay_signature, fee_inr } = await request.json();
        const cfgRow = await env.DB.prepare("SELECT content_json FROM site_data WHERE id = 1").first();
        const cfg = cfgRow ? JSON.parse(cfgRow.content_json) : {};
        const keySecret = (cfg.rzp_secret || "").trim();

        const isValid = await verifyRazorpaySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature, keySecret);
        if (!isValid) return Response.json({ success: false, error: "पेमेंट सिग्नेचर सत्यापित नहीं हुआ!" }, { status: 400 });

        await env.DB.prepare(
          "UPDATE applications SET payment_status = 'PAID', transaction_id = ?, fee_amount = ?, payment_account = 'Razorpay' WHERE UPPER(reg_no) = ? AND dob = ?"
        ).bind(razorpay_payment_id, String(fee_inr), (reg_no || "").trim().toUpperCase(), dob).run();

        return Response.json({ success: true });
      } catch (err) {
        return Response.json({ success: false, error: err.message }, { status: 500 });
      }
    }

    // 7. EXAM QUESTIONS CRUD API
    if (url.pathname === "/api/exam/questions" && request.method === "POST") {
      try {
        const data = await request.json();
        if (data.password !== "admin123") return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });

        if (data.action === "list") {
          const { results } = await env.DB.prepare("SELECT * FROM exam_questions ORDER BY id ASC").all();
          return Response.json({ success: true, questions: results });
        }
        if (data.action === "add") {
          await env.DB.prepare(
            "INSERT INTO exam_questions (q_text, opt_a, opt_b, opt_c, opt_d, correct_opt) VALUES (?, ?, ?, ?, ?, ?)"
          ).bind(data.q_text, data.opt_a, data.opt_b, data.opt_c, data.opt_d, data.correct_opt).run();
          return Response.json({ success: true });
        }
        if (data.action === "delete") {
          await env.DB.prepare("DELETE FROM exam_questions WHERE id = ?").bind(data.id).run();
          return Response.json({ success: true });
        }
      } catch (err) {
        return Response.json({ success: false, error: err.message }, { status: 500 });
      }
    }

    // 8. CANDIDATE EXAM START API
    if (url.pathname === "/api/exam/start" && request.method === "POST") {
      try {
        const { reg_no, dob } = await request.json();
        const appRow = await env.DB.prepare("SELECT * FROM applications WHERE UPPER(reg_no) = ? AND dob = ?")
          .bind((reg_no || "").trim().toUpperCase(), (dob || "").trim()).first();

        if (!appRow) return Response.json({ success: false, error: "अभ्यर्थी रिकॉर्ड नहीं मिला।" }, { status: 404 });
        if (Number(appRow.test_allowed) !== 1) {
          return Response.json({ success: false, error: "एडमिन द्वारा अभी आपकी परीक्षा की अनुमति (Allow) चालू नहीं की गई है।" }, { status: 403 });
        }
        if (Number(appRow.test_submitted) === 1) {
          return Response.json({ success: false, error: "आप अपनी परीक्षा पहले ही सबमिट कर चुके हैं।" }, { status: 400 });
        }

        const cfgRow = await env.DB.prepare("SELECT content_json FROM site_data WHERE id = 1").first();
        const cfg = cfgRow ? JSON.parse(cfgRow.content_json) : {};

        const { results } = await env.DB.prepare(
          "SELECT id, q_text, opt_a, opt_b, opt_c, opt_d FROM exam_questions ORDER BY id ASC"
        ).all();

        return Response.json({
          success: true,
          candidate: { full_name: appRow.full_name, reg_no: appRow.reg_no, photo_data: appRow.photo_data || "" },
          config: {
            title: cfg.examTitle || "BPNL ऑनलाइन पात्रता एवं चयन परीक्षा - 2026-27",
            duration: Number(cfg.examDuration || 30),
            posMark: Number(cfg.examPosMark || 1),
            negMark: Number(cfg.examNegMark || 0)
          },
          questions: results
        });
      } catch (err) {
        return Response.json({ success: false, error: err.message }, { status: 500 });
      }
    }

    // 9. CANDIDATE EXAM SUBMIT API
    if (url.pathname === "/api/exam/submit" && request.method === "POST") {
      try {
        const { reg_no, dob, answers, tab_warnings, voice_warnings, submit_reason, proctor_logs } = await request.json();
        const appRow = await env.DB.prepare("SELECT * FROM applications WHERE UPPER(reg_no) = ? AND dob = ?")
          .bind((reg_no || "").trim().toUpperCase(), (dob || "").trim()).first();

        if (!appRow) return Response.json({ success: false, error: "अभ्यर्थी नहीं मिला" }, { status: 404 });

        const cfgRow = await env.DB.prepare("SELECT content_json FROM site_data WHERE id = 1").first();
        const cfg = cfgRow ? JSON.parse(cfgRow.content_json) : {};
        const posMark = Number(cfg.examPosMark || 1);
        const negMark = Number(cfg.examNegMark || 0);

        const { results: qList } = await env.DB.prepare("SELECT id, correct_opt FROM exam_questions").all();
        let rightCount = 0, wrongCount = 0;

        qList.forEach((q) => {
          const given = (answers || {})[q.id];
          if (!given) return;
          if (given === q.correct_opt) rightCount++;
          else wrongCount++;
        });

        const totalMarks = qList.length * posMark;
        const obtainedMarks = Number(((rightCount * posMark) - (wrongCount * negMark)).toFixed(2));
        const reasonTag = submit_reason ? ` | Status: ${submit_reason}` : "";
        const summary = `कुल: ${qList.length} | सही: ${rightCount} | गलत: ${wrongCount} | Tab Warn: ${tab_warnings || 0} | AI Warn: ${voice_warnings || 0}${reasonTag}`;

        await env.DB.prepare(
          `UPDATE applications SET 
            test_submitted = 1, test_score = ?, test_total = ?, test_summary = ?, proctor_logs = ?
           WHERE id = ?`
        ).bind(obtainedMarks, totalMarks, summary, JSON.stringify(proctor_logs || []), appRow.id).run();

        return Response.json({ success: true });
      } catch (err) {
        return Response.json({ success: false, error: err.message }, { status: 500 });
      }
    }

    return env.ASSETS.fetch(request);
  }
};