async function sha512Hex(text) {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-512", data);
  return Array.from(new Uint8Array(hashBuffer))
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
  const data = encoder.encode(`${orderId}|${paymentId}`);
  const sigBuffer = await crypto.subtle.sign("HMAC", key, data);
  const generatedHex = Array.from(new Uint8Array(sigBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return generatedHex === signature;
}

function resolveActiveGateway(cfg) {
  const payuReady = Boolean((cfg.payu_key || "").trim() && (cfg.payu_salt || "").trim());
  const rzpReady = Boolean((cfg.rzp_key || "").trim() && (cfg.rzp_secret || "").trim());
  const pref = (cfg.pg_provider || "auto").trim();

  if (pref === "payu" && payuReady) return "payu";
  if (pref === "razorpay" && rzpReady) return "razorpay";
  if (payuReady) return "payu";
  if (rzpReady) return "razorpay";
  return null;
}

function getCategoryFee(cfg, category) {
  const cat = (category || "").trim().toUpperCase();
  const fallback = String(cfg.fee_ur || cfg.formFee || "1000").trim();

  if (cat === "UR" || cat === "GEN" || cat === "GENERAL") return String(cfg.fee_ur || fallback).trim();
  if (cat === "EWS") return String(cfg.fee_ews || fallback).trim();
  if (cat === "OBC") return String(cfg.fee_obc || fallback).trim();
  if (cat === "SC") return String(cfg.fee_sc || fallback).trim();
  if (cat === "ST") return String(cfg.fee_st || fallback).trim();
  return fallback;
}

// Send Registration SMS to Candidate's Registered Mobile Number (Fast2SMS)
async function sendRegistrationSMS(cfg, mobile, fullName, regNo, dob, feeAmount, siteOrigin) {
  const cleanMobile = (mobile || "").replace(/\D/g, "").slice(-10);
  const apiKey = (cfg.sms_api_key || "").trim();
  if (cleanMobile.length !== 10 || !apiKey) return false;

  const orgShort = (cfg.orgShort || "BPNL").trim();
  const messageText = `Dear ${fullName}, your registration in ${orgShort} is successful. Reg No: ${regNo}, DOB: ${dob}, Fee: Rs.${feeAmount}. Login at ${siteOrigin}/login.html`;

  try {
    const res = await fetch("https://www.fast2sms.com/dev/bulkV2", {
      method: "POST",
      headers: {
        "authorization": apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        route: "q",
        message: messageText,
        language: "english",
        flash: 0,
        numbers: cleanMobile
      })
    });
    return res.ok;
  } catch (e) {
    return false;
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
            delete parsed.payu_salt;
            delete parsed.rzp_secret;
            delete parsed.sms_api_key;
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

    // 3. Applications API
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

        if (data.action === "mark_paid") {
          if (data.password !== "admin123") return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          await env.DB.prepare("UPDATE applications SET payment_status = 'PAID', transaction_id = COALESCE(NULLIF(transaction_id,''), 'ADMIN_VERIFIED') WHERE id = ?")
            .bind(data.id).run();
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

        if (data.action === "toggle_test") {
          if (data.password !== "admin123") return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          await env.DB.prepare("UPDATE applications SET test_allowed = ? WHERE id = ?").bind(data.allow ? 1 : 0, data.id).run();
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

        let cfg = {};
        try {
          const cfgRow = await env.DB.prepare("SELECT content_json FROM site_data WHERE id = 1").first();
          if (cfgRow) cfg = JSON.parse(cfgRow.content_json);
        } catch (e) {}

        const currentFee = getCategoryFee(cfg, data.category);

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

        // Send SMS to Candidate's Registered Mobile Number
        const smsSent = await sendRegistrationSMS(
          cfg,
          data.mobile,
          data.full_name || "Candidate",
          regNo,
          data.dob || "",
          currentFee,
          url.origin
        );

        return Response.json({ success: true, reg_no: regNo, fee_amount: currentFee, sms_sent: smsSent });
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

    // 5A. UNIFIED PAYMENT GATEWAY INITIATE (PAYU MONEY OR RAZORPAY)
    if (url.pathname === "/api/payment/initiate" && request.method === "POST") {
      try {
        const { reg_no, dob } = await request.json();
        const appRow = await env.DB.prepare("SELECT * FROM applications WHERE UPPER(reg_no) = ? AND dob = ?")
          .bind((reg_no || "").trim().toUpperCase(), (dob || "").trim()).first();
        if (!appRow) return Response.json({ success: false, error: "अभ्यर्थी रिकॉर्ड नहीं मिला" }, { status: 404 });

        const cfgRow = await env.DB.prepare("SELECT content_json FROM site_data WHERE id = 1").first();
        const cfg = cfgRow ? JSON.parse(cfgRow.content_json) : {};
        const feeAmount = Number(getCategoryFee(cfg, appRow.category));

        const gateway = resolveActiveGateway(cfg);
        if (!gateway) {
          return Response.json({ success: false, error: "एडमिन पैनल में PayU Money या Razorpay की API Key सेट नहीं है।" }, { status: 400 });
        }

        if (gateway === "payu") {
          const payuKey = (cfg.payu_key || "").trim();
          const payuSalt = (cfg.payu_salt || "").trim();
          const payuEnv = (cfg.payu_env || "live").trim();
          const actionUrl = payuEnv === "test"
            ? "https://test.payu.in/_payment"
            : "https://secure.payu.in/_payment";

          const txnid = `PAYU_${appRow.reg_no}_${Date.now()}`;
          const amountStr = feeAmount.toFixed(2);
          const productinfo = "Application Fee";
          const firstname = (appRow.full_name || "Candidate").trim();
          const email = (appRow.email || "candidate@uppnl.in").trim();
          const phone = (appRow.mobile || "9999999999").trim();
          const udf1 = appRow.reg_no;
          const udf2 = appRow.dob;

          const hashStr = `${payuKey}|${txnid}|${amountStr}|${productinfo}|${firstname}|${email}|${udf1}|${udf2}|||||||||${payuSalt}`;
          const hash = await sha512Hex(hashStr);
          const callbackBase = `${url.origin}/api/payment/payu-callback`;

          return Response.json({
            success: true,
            gateway: "payu",
            action_url: actionUrl,
            fields: {
              key: payuKey,
              txnid: txnid,
              amount: amountStr,
              productinfo: productinfo,
              firstname: firstname,
              email: email,
              phone: phone,
              udf1: udf1,
              udf2: udf2,
              surl: callbackBase,
              furl: callbackBase,
              hash: hash
            }
          });
        }

        if (gateway === "razorpay") {
          const rzpKey = (cfg.rzp_key || "").trim();
          const rzpSecret = (cfg.rzp_secret || "").trim();
          const authHeader = "Basic " + btoa(`${rzpKey}:${rzpSecret}`);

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
            success: true,
            gateway: "razorpay",
            order_id: orderData.id,
            amount: orderData.amount,
            currency: orderData.currency,
            key_id: rzpKey,
            fee_inr: feeAmount,
            candidate: {
              name: appRow.full_name,
              email: appRow.email,
              mobile: appRow.mobile
            }
          });
        }
      } catch (err) {
        return Response.json({ success: false, error: err.message }, { status: 500 });
      }
    }

    // 5B. PAYU MONEY CALLBACK
    if (url.pathname === "/api/payment/payu-callback" && request.method === "POST") {
      try {
        const formData = await request.formData();
        const status = (formData.get("status") || "").toString().toLowerCase();
        const txnid = (formData.get("txnid") || "").toString();
        const mihpayid = (formData.get("mihpayid") || txnid).toString();
        const amount = (formData.get("amount") || "").toString();
        const productinfo = (formData.get("productinfo") || "").toString();
        const firstname = (formData.get("firstname") || "").toString();
        const email = (formData.get("email") || "").toString();
        const udf1 = (formData.get("udf1") || "").toString().trim().toUpperCase();
        const udf2 = (formData.get("udf2") || "").toString().trim();
        const postedHash = (formData.get("hash") || "").toString().toLowerCase();
        const additionalCharges = (formData.get("additionalCharges") || "").toString();

        const cfgRow = await env.DB.prepare("SELECT content_json FROM site_data WHERE id = 1").first();
        const cfg = cfgRow ? JSON.parse(cfgRow.content_json) : {};
        const payuKey = (cfg.payu_key || "").trim();
        const payuSalt = (cfg.payu_salt || "").trim();

        let revSeq = `${payuSalt}|${status}|||||||||${udf2}|${udf1}|${email}|${firstname}|${productinfo}|${amount}|${txnid}|${payuKey}`;
        if (additionalCharges) {
          revSeq = `${additionalCharges}|${revSeq}`;
        }
        const expectedHash = await sha512Hex(revSeq);

        if (status === "success" && postedHash === expectedHash && udf1) {
          await env.DB.prepare(
            "UPDATE applications SET payment_status = 'PAID', transaction_id = ?, fee_amount = ?, payment_account = 'PayU Money' WHERE UPPER(reg_no) = ?"
          ).bind(mihpayid, String(Number(amount)), udf1).run();

          return new Response(
            `<!DOCTYPE html><html><head><meta charset="UTF-8"><script>
              alert("PayU Money से ₹${amount} का भुगतान सफलतापूर्वक पूर्ण हो गया है!");
              window.location.href = "/login.html";
            <\/script></head><body>Redirecting...</body></html>`,
            { headers: { "Content-Type": "text/html; charset=utf-8" } }
          );
        } else {
          return new Response(
            `<!DOCTYPE html><html><head><meta charset="UTF-8"><script>
              alert("PayU भुगतान असफल रहा या सत्यापित नहीं हो सका। कृपया पुनः प्रयास करें।");
              window.location.href = "/login.html";
            <\/script></head><body>Redirecting...</body></html>`,
            { headers: { "Content-Type": "text/html; charset=utf-8" } }
          );
        }
      } catch (err) {
        return new Response("PayU Callback Error: " + err.message, { status: 500 });
      }
    }

    // 5C. RAZORPAY VERIFY API
    if (url.pathname === "/api/payment/razorpay-verify" && request.method === "POST") {
      try {
        const { reg_no, dob, razorpay_order_id, razorpay_payment_id, razorpay_signature, fee_inr } = await request.json();
        const cfgRow = await env.DB.prepare("SELECT content_json FROM site_data WHERE id = 1").first();
        const cfg = cfgRow ? JSON.parse(cfgRow.content_json) : {};
        const secret = (cfg.rzp_secret || "").trim();

        const isValid = await verifyRazorpaySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature, secret);
        if (!isValid) return Response.json({ success: false, error: "Razorpay पेमेंट सिग्नेचर सत्यापित नहीं हुआ!" }, { status: 400 });

        await env.DB.prepare(
          "UPDATE applications SET payment_status = 'PAID', transaction_id = ?, fee_amount = ?, payment_account = 'Razorpay' WHERE UPPER(reg_no) = ? AND dob = ?"
        ).bind(razorpay_payment_id, String(fee_inr), (reg_no || "").trim().toUpperCase(), (dob || "").trim()).run();

        return Response.json({ success: true });
      } catch (err) {
        return Response.json({ success: false, error: err.message }, { status: 500 });
      }
    }

    // 6. EXAM QUESTIONS CRUD API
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

    // 7. CANDIDATE EXAM START API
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
          candidate: {
            full_name: appRow.full_name,
            reg_no: appRow.reg_no,
            photo_data: appRow.photo_data || ""
          },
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

    // 8. CANDIDATE EXAM SUBMIT API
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
          else if (given === q.correct_opt) rightCount++;
          else wrongCount++;
        });

        const totalMarks = qList.length * posMark;
        const obtainedMarks = Number(((rightCount * posMark) - (wrongCount * negMark)).toFixed(2));
        const reasonTag = submit_reason ? ` | Status: ${submit_reason}` : "";
        const summary = `कुल: ${qList.length} | सही: ${rightCount} | गलत: ${wrongCount} | Tab Warn: ${tab_warnings || 0} | Voice Warn: ${voice_warnings || 0}${reasonTag}`;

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