async function verifyRazorpaySignature(orderId, paymentId, signature, secret) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const data = encoder.encode(`${orderId}|${paymentId}`);
  const sigBuffer = await crypto.subtle.sign("HMAC", key, data);
  const generatedHex = Array.from(new Uint8Array(sigBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return generatedHex === signature;
}

async function selectRazorpayAccount(cfg, env) {
  const accounts = [
    { slot: "Account 1", label: cfg.rzp1_label || "Account 1", key_id: (cfg.rzp1_key || "").trim(), key_secret: (cfg.rzp1_secret || "").trim() },
    { slot: "Account 2", label: cfg.rzp2_label || "Account 2", key_id: (cfg.rzp2_key || "").trim(), key_secret: (cfg.rzp2_secret || "").trim() },
    { slot: "Account 3", label: cfg.rzp3_label || "Account 3", key_id: (cfg.rzp3_key || "").trim(), key_secret: (cfg.rzp3_secret || "").trim() }
  ];

  const mode = cfg.rzp_mode || "rotate";
  if (mode === "1" && accounts[0].key_id && accounts[0].key_secret) return accounts[0];
  if (mode === "2" && accounts[1].key_id && accounts[1].key_secret) return accounts[1];
  if (mode === "3" && accounts[2].key_id && accounts[2].key_secret) return accounts[2];

  const validAccounts = accounts.filter((a) => a.key_id && a.key_secret);
  if (validAccounts.length === 0) return null;
  if (validAccounts.length === 1) return validAccounts[0];

  try {
    const { results } = await env.DB.prepare(
      "SELECT payment_account, SUM(CAST(fee_amount AS REAL)) as total_amt FROM applications WHERE payment_status = 'PAID' GROUP BY payment_account"
    ).all();

    const totalsMap = {};
    (results || []).forEach((row) => {
      if (row.payment_account) totalsMap[row.payment_account] = Number(row.total_amt || 0);
    });

    let chosen = validAccounts[0];
    let minAmt = totalsMap[chosen.slot] || 0;
    for (let i = 1; i < validAccounts.length; i++) {
      const amt = totalsMap[validAccounts[i].slot] || 0;
      if (amt < minAmt) {
        minAmt = amt;
        chosen = validAccounts[i];
      }
    }
    return chosen;
  } catch (e) {
    return validAccounts[0];
  }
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
          const jsonStr = JSON.stringify(data.content);
          await env.DB.prepare(
            "INSERT INTO site_data (id, content_json) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET content_json = excluded.content_json"
          ).bind(jsonStr).run();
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

    // 3. Applications API (List, Delete, Admit Card, Test Allow, Result Release)
    if (url.pathname === "/api/apply" && request.method === "POST") {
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

        if (data.action === "revoke_admit") {
          if (data.password !== "admin123") return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          await env.DB.prepare("UPDATE applications SET admit_issued = 0 WHERE id = ?").bind(data.id).run();
          return Response.json({ success: true });
        }

        // Admin: Allow or Stop Online Test for Candidate
        if (data.action === "toggle_test") {
          if (data.password !== "admin123") return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          await env.DB.prepare("UPDATE applications SET test_allowed = ? WHERE id = ?").bind(data.allow ? 1 : 0, data.id).run();
          return Response.json({ success: true });
        }

        // Admin: Reset Test (Allow Re-attempt)
        if (data.action === "reset_test") {
          if (data.password !== "admin123") return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          await env.DB.prepare("UPDATE applications SET test_submitted = 0, test_score = 0, test_summary = '', result_released = 0, proctor_logs = '[]' WHERE id = ?").bind(data.id).run();
          return Response.json({ success: true });
        }

        // Admin: Release or Hide Result
        if (data.action === "toggle_result") {
          if (data.password !== "admin123") return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          await env.DB.prepare("UPDATE applications SET result_released = ? WHERE id = ?").bind(data.release ? 1 : 0, data.id).run();
          return Response.json({ success: true });
        }

        // New Candidate Registration
        let currentFee = "250";
        try {
          const cfgRow = await env.DB.prepare("SELECT content_json FROM site_data WHERE id = 1").first();
          if (cfgRow) {
            const parsed = JSON.parse(cfgRow.content_json);
            if (parsed.formFee) currentFee = parsed.formFee;
          }
        } catch (e) {}

        const lastRow = await env.DB.prepare("SELECT reg_no FROM applications ORDER BY id DESC LIMIT 1").first();
        let nextSeq = 110;
        if (lastRow && lastRow.reg_no && lastRow.reg_no.startsWith("UP2026")) {
          const numPart = parseInt(lastRow.reg_no.replace("UP2026", ""), 10);
          if (!isNaN(numPart) && numPart >= 110) nextSeq = numPart + 1;
        }
        const regNo = `UP2026${String(nextSeq).padStart(5, "0")}`;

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
          data.dob || "", data.gender || "", data.category || "", data.sub_category || "", data.marital_status || "",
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

    // 4. Candidate Login API (Hide result score if admin has not released it yet)
    if (url.pathname === "/api/candidate-login" && request.method === "POST") {
      try {
        const { reg_no, dob } = await request.json();
        const row = await env.DB.prepare(
          "SELECT * FROM applications WHERE UPPER(reg_no) = ? AND dob = ?"
        ).bind((reg_no || "").trim().toUpperCase(), (dob || "").trim()).first();

        if (!row) {
          return Response.json({ success: false, error: "पंजीकरण संख्या या जन्मतिथि मेल नहीं खा रही है।" }, { status: 401 });
        }
        // Hide proctor logs and un-released scores from candidate response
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

    // 5. Razorpay Create Order & Verify APIs
    if (url.pathname === "/api/razorpay/create-order" && request.method === "POST") {
      try {
        const { reg_no, dob } = await request.json();
        const appRow = await env.DB.prepare("SELECT * FROM applications WHERE UPPER(reg_no) = ? AND dob = ?")
          .bind((reg_no || "").trim().toUpperCase(), (dob || "").trim()).first();
        if (!appRow) return Response.json({ success: false, error: "अभ्यर्थी रिकॉर्ड नहीं मिला" }, { status: 404 });

        const cfgRow = await env.DB.prepare("SELECT content_json FROM site_data WHERE id = 1").first();
        const cfg = cfgRow ? JSON.parse(cfgRow.content_json) : {};
        const feeAmount = Number((appRow.fee_amount && appRow.fee_amount !== "0") ? appRow.fee_amount : (cfg.formFee || 250));

        const selectedAcc = await selectRazorpayAccount(cfg, env);
        if (!selectedAcc) return Response.json({ success: false, error: "एडमिन पैनल में कोई Razorpay Account API Key सेट नहीं है।" }, { status: 400 });

        const authHeader = "Basic " + btoa(`${selectedAcc.key_id}:${selectedAcc.key_secret}`);
        const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
          method: "POST",
          headers: { "Authorization": authHeader, "Content-Type": "application/json" },
          body: JSON.stringify({
            amount: Math.round(feeAmount * 100),
            currency: "INR",
            receipt: appRow.reg_no,
            notes: { reg_no: appRow.reg_no, account_slot: selectedAcc.slot }
          })
        });
        const orderData = await rzpRes.json();
        if (!rzpRes.ok || !orderData.id) {
          return Response.json({ success: false, error: orderData.error?.description || "Razorpay Order नहीं बन पाया" }, { status: 400 });
        }
        return Response.json({
          success: true, order_id: orderData.id, amount: orderData.amount, currency: orderData.currency,
          key_id: selectedAcc.key_id, account_slot: selectedAcc.slot, fee_inr: feeAmount
        });
      } catch (err) {
        return Response.json({ success: false, error: err.message }, { status: 500 });
      }
    }

    if (url.pathname === "/api/razorpay/verify" && request.method === "POST") {
      try {
        const { reg_no, dob, razorpay_order_id, razorpay_payment_id, razorpay_signature, account_slot, fee_inr } = await request.json();
        const cfgRow = await env.DB.prepare("SELECT content_json FROM site_data WHERE id = 1").first();
        const cfg = cfgRow ? JSON.parse(cfgRow.content_json) : {};

        let secret = "";
        if (account_slot === "Account 1") secret = (cfg.rzp1_secret || "").trim();
        else if (account_slot === "Account 2") secret = (cfg.rzp2_secret || "").trim();
        else if (account_slot === "Account 3") secret = (cfg.rzp3_secret || "").trim();

        const isValid = await verifyRazorpaySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature, secret);
        if (!isValid) return Response.json({ success: false, error: "पेमेंट सिग्नेचर सत्यापित नहीं हुआ!" }, { status: 400 });

        await env.DB.prepare(
          "UPDATE applications SET payment_status = 'PAID', transaction_id = ?, fee_amount = ?, payment_account = ? WHERE UPPER(reg_no) = ? AND dob = ?"
        ).bind(razorpay_payment_id, String(fee_inr), account_slot || "Account 1", (reg_no || "").trim().toUpperCase(), dob).run();

        return Response.json({ success: true });
      } catch (err) {
        return Response.json({ success: false, error: err.message }, { status: 500 });
      }
    }

    // 6. EXAM QUESTIONS CRUD API (Admin Panel)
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

    // 7. CANDIDATE EXAM START API (Checks Admin Permission & Loads Questions WITHOUT Answers)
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
          candidate: { full_name: appRow.full_name, reg_no: appRow.reg_no },
          config: {
            title: cfg.examTitle || "UPPNL ऑनलाइन पात्रता एवं चयन परीक्षा - 2026-27",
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

    // 8. CANDIDATE EXAM SUBMIT API (Auto-Calculates Score + Saves Camera Proctor Snapshots)
    if (url.pathname === "/api/exam/submit" && request.method === "POST") {
      try {
        const { reg_no, dob, answers, tab_warnings, proctor_logs } = await request.json();
        const appRow = await env.DB.prepare("SELECT * FROM applications WHERE UPPER(reg_no) = ? AND dob = ?")
          .bind((reg_no || "").trim().toUpperCase(), (dob || "").trim()).first();

        if (!appRow) return Response.json({ success: false, error: "अभ्यर्थी नहीं मिला" }, { status: 404 });

        const cfgRow = await env.DB.prepare("SELECT content_json FROM site_data WHERE id = 1").first();
        const cfg = cfgRow ? JSON.parse(cfgRow.content_json) : {};
        const posMark = Number(cfg.examPosMark || 1);
        const negMark = Number(cfg.examNegMark || 0);

        const { results: qList } = await env.DB.prepare("SELECT id, correct_opt FROM exam_questions").all();
        let rightCount = 0, wrongCount = 0, unattemptedCount = 0;

        qList.forEach((q) => {
          const given = (answers || {})[q.id];
          if (!given) unattemptedCount++;
          else if (given === q.correct_opt) rightCount++;
          else wrongCount++;
        });

        const totalMarks = qList.length * posMark;
        const obtainedMarks = Number(((rightCount * posMark) - (wrongCount * negMark)).toFixed(2));
        const summary = `कुल प्रश्न: ${qList.length} | सही: ${rightCount} | गलत: ${wrongCount} | छोड़े गए: ${unattemptedCount} | Tab Warnings: ${tab_warnings || 0}`;

        await env.DB.prepare(
          `UPDATE applications SET 
            test_submitted = 1,
            test_score = ?,
            test_total = ?,
            test_summary = ?,
            proctor_logs = ?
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