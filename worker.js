export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    // Auto-initialize D1 tables safely on first request
    if (env.DB) {
      await initDatabase(env.DB);
    }

    // --- API ROUTES ---
    if (path === "/api/config" && request.method === "GET") {
      return jsonResponse(await getSiteConfig(env.DB));
    }

    if (path === "/api/register" && request.method === "POST") {
      return handleRegister(request, env);
    }

    if (path === "/api/candidate/login" && request.method === "POST") {
      return handleCandidateLogin(request, env);
    }

    if (path === "/api/payment/create" && request.method === "POST") {
      return handleCreatePayment(request, env);
    }

    if (path === "/api/payment/verify" && request.method === "POST") {
      return handleVerifyPayment(request, env);
    }

    if (path === "/api/test/data" && request.method === "GET") {
      return handleGetTest(url, env);
    }

    if (path === "/api/test/submit" && request.method === "POST") {
      return handleSubmitTest(request, env);
    }

    // --- ADMIN API ROUTES ---
    if (path === "/api/admin/login" && request.method === "POST") {
      const body = await request.json();
      const adminPass = env.ADMIN_PASSWORD || "admin123";
      if (body.password === adminPass) {
        return jsonResponse({ success: true, token: btoa("uppnl_admin:" + adminPass) });
      }
      return jsonResponse({ success: false, message: "गलत एडमिन पासवर्ड!" }, 401);
    }

    if (path.startsWith("/api/admin/")) {
      const auth = request.headers.get("Authorization") || "";
      const adminPass = env.ADMIN_PASSWORD || "admin123";
      if (auth !== "Bearer " + btoa("uppnl_admin:" + adminPass)) {
        return jsonResponse({ success: false, message: "Unauthorized" }, 401);
      }

      if (path === "/api/admin/dashboard" && request.method === "GET") {
        return handleAdminDashboard(env);
      }
      if (path === "/api/admin/settings" && request.method === "POST") {
        return handleAdminSaveSettings(request, env);
      }
      if (path === "/api/admin/candidate/delete" && request.method === "POST") {
        const { reg_no } = await request.json();
        await env.DB.prepare("DELETE FROM candidates WHERE reg_no = ?").bind(reg_no).run();
        return jsonResponse({ success: true });
      }
      if (path === "/api/admin/candidate/update" && request.method === "POST") {
        const body = await request.json();
        await env.DB.prepare(
          "UPDATE candidates SET payment_status = ?, exam_date = ?, exam_time = ?, exam_center = ? WHERE reg_no = ?"
        ).bind(body.payment_status, body.exam_date, body.exam_time, body.exam_center, body.reg_no).run();
        return jsonResponse({ success: true });
      }
      if (path === "/api/admin/question/add" && request.method === "POST") {
        const q = await request.json();
        await env.DB.prepare(
          "INSERT INTO questions (question_text, opt_a, opt_b, opt_c, opt_d, correct_opt) VALUES (?, ?, ?, ?, ?, ?)"
        ).bind(q.question_text, q.opt_a, q.opt_b, q.opt_c, q.opt_d, q.correct_opt).run();
        return jsonResponse({ success: true });
      }
      if (path === "/api/admin/question/delete" && request.method === "POST") {
        const { id } = await request.json();
        await env.DB.prepare("DELETE FROM questions WHERE id = ?").bind(id).run();
        return jsonResponse({ success: true });
      }
    }

    // --- SERVE MAIN PORTAL HTML ---
    return new Response(renderPortalHTML(), {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  },
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

async function initDatabase(db) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS candidates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reg_no TEXT UNIQUE,
      post_name TEXT,
      mobile TEXT,
      email TEXT,
      full_name TEXT,
      father_name TEXT,
      mother_name TEXT,
      dob TEXT,
      gender TEXT,
      category TEXT,
      aadhaar TEXT,
      marital_status TEXT,
      nationality TEXT,
      present_address TEXT,
      present_district TEXT,
      present_state TEXT,
      present_pincode TEXT,
      permanent_address TEXT,
      permanent_district TEXT,
      permanent_state TEXT,
      permanent_pincode TEXT,
      highschool_board TEXT,
      highschool_year TEXT,
      highschool_percent TEXT,
      inter_board TEXT,
      inter_year TEXT,
      inter_percent TEXT,
      grad_details TEXT,
      photo_data TEXT,
      sign_data TEXT,
      fee_amount INTEGER,
      payment_status TEXT DEFAULT 'PENDING',
      payment_id TEXT,
      exam_date TEXT DEFAULT '2026-12-28',
      exam_time TEXT DEFAULT '10:00 AM - 11:30 AM',
      exam_center TEXT DEFAULT 'ऑनलाइन परीक्षा केंद्र (CBT / Home Proctored)',
      test_score INTEGER,
      test_status TEXT DEFAULT 'NOT_STARTED',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question_text TEXT,
      opt_a TEXT,
      opt_b TEXT,
      opt_c TEXT,
      opt_d TEXT,
      correct_opt TEXT
    )`),
  ]);
}

async function getSiteConfig(db) {
  const defaults = {
    org_name: "भारतीय पशुपालन निगम लिमिटेड (BPNL / UPPNL)",
    org_subtitle: "कौशल विकास, पशुपालन एवं ग्रामीण स्वरोजगार प्रशिक्षण पोर्टल",
    logo_url: "https://cdn-icons-png.flaticon.com/512/2395/2395796.png",
    notice_ticker: "सूचना: विभिन्न पदों हेतु ऑनलाइन आवेदन प्रारंभ हैं। अभ्यर्थी पंजीकरण के पश्चात शुल्क जमा कर प्रवेश पत्र डाउनलोड कर सकते हैं।",
    posts_json: JSON.stringify([
      { name: "केंद्र अधीक्षक (Center Superintendent)", qual: "स्नातक (Graduation)", fee: 944, seats: 320 },
      { name: "सहायक केंद्र अधीक्षक (Assistant Center Superintendent)", qual: "12वीं उत्तीर्ण (10+2)", fee: 826, seats: 640 },
      { name: "कार्यालय सहायक (Office Assistant)", qual: "12वीं + कंप्यूटर ज्ञान", fee: 708, seats: 480 },
      { name: "पशुधन प्रसार अधिकारी (Livestock Extension Officer)", qual: "10वीं / 12वीं उत्तीर्ण", fee: 590, seats: 1250 }
    ]),
    schemes_html: "<ul><li><strong>राष्ट्रीय पशुधन उद्यमिता योजना:</strong> ग्रामीण युवाओं को डेयरी एवं बकरी पालन हेतु प्रशिक्षण व अनुदान सहायता।</li><li><strong>कृत्रिम गर्भाधान एवं पशु स्वास्थ्य कार्यक्रम:</strong> प्रत्येक ग्राम पंचायत स्तर पर प्रशिक्षित मित्रों की नियुक्ति।</li></ul>",
    upi_id: "uppnl@paytm",
    upi_name: "Bharatiya Pashupalan Nigam",
    razorpay_accounts: JSON.stringify([
      { key_id: "", key_secret: "" },
      { key_id: "", key_secret: "" },
      { key_id: "", key_secret: "" }
    ]),
    rzp_counter: "0",
    test_duration_min: "30",
    default_exam_date: "2026-12-28",
    default_exam_time: "10:00 AM - 11:30 AM",
    default_exam_center: "ऑनलाइन सीबीटी परीक्षा (Online Proctored Exam)"
  };

  if (!db) return defaults;
  const rows = await db.prepare("SELECT key, value FROM settings").all();
  const cfg = { ...defaults };
  for (const r of rows.results || []) {
    cfg[r.key] = r.value;
  }
  return cfg;
}

async function handleRegister(request, env) {
  try {
    const data = await request.json();
    const cfg = await getSiteConfig(env.DB);
    const posts = JSON.parse(cfg.posts_json || "[]");
    const selectedPost = posts.find((p) => p.name === data.post_name) || { fee: 708 };

    // Sequential Registration Number starting from UP202600110
    const lastRow = await env.DB.prepare("SELECT id FROM candidates ORDER BY id DESC LIMIT 1").first();
    const nextNum = 110 + (lastRow ? lastRow.id : 0);
    const regNo = "UP2026" + String(nextNum).padStart(5, "0");

    await env.DB.prepare(`
      INSERT INTO candidates (
        reg_no, post_name, mobile, email,
        full_name, father_name, mother_name, dob, gender, category, aadhaar, marital_status, nationality,
        present_address, present_district, present_state, present_pincode,
        permanent_address, permanent_district, permanent_state, permanent_pincode,
        highschool_board, highschool_year, highschool_percent,
        inter_board, inter_year, inter_percent, grad_details,
        photo_data, sign_data, fee_amount, exam_date, exam_time, exam_center
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      regNo, data.post_name, data.mobile, data.email,
      data.full_name, data.father_name, data.mother_name, data.dob, data.gender, data.category, data.aadhaar || "", data.marital_status || "अविवाहित", data.nationality || "भारतीय",
      data.present_address, data.present_district, data.present_state, data.present_pincode,
      data.permanent_address, data.permanent_district, data.permanent_state, data.permanent_pincode,
      data.highschool_board, data.highschool_year, data.highschool_percent,
      data.inter_board || "", data.inter_year || "", data.inter_percent || "", data.grad_details || "",
      data.photo_data, data.sign_data, selectedPost.fee,
      cfg.default_exam_date, cfg.default_exam_time, cfg.default_exam_center
    ).run();

    return jsonResponse({
      success: true,
      reg_no: regNo,
      fee_amount: selectedPost.fee,
      upi_id: cfg.upi_id,
      upi_name: cfg.upi_name,
      candidate: { reg_no: regNo, full_name: data.full_name, post_name: data.post_name, dob: data.dob, fee_amount: selectedPost.fee }
    });
  } catch (err) {
    return jsonResponse({ success: false, message: "पंजीकरण त्रुटि: " + err.message }, 500);
  }
}

async function handleCandidateLogin(request, env) {
  const { reg_no, dob } = await request.json();
  const cand = await env.DB.prepare("SELECT * FROM candidates WHERE reg_no = ? AND dob = ?")
    .bind(reg_no.trim().toUpperCase(), dob.trim())
    .first();

  if (!cand) {
    return jsonResponse({ success: false, message: "पंजीकरण संख्या या जन्मतिथि गलत है।" }, 404);
  }
  const cfg = await getSiteConfig(env.DB);
  return jsonResponse({
    success: true,
    candidate: cand,
    upi_id: cfg.upi_id,
    upi_name: cfg.upi_name,
    org_name: cfg.org_name,
    logo_url: cfg.logo_url
  });
}

async function handleCreatePayment(request, env) {
  const { reg_no } = await request.json();
  const cand = await env.DB.prepare("SELECT * FROM candidates WHERE reg_no = ?").bind(reg_no).first();
  if (!cand) return jsonResponse({ success: false, message: "Candidate not found" }, 404);

  const cfg = await getSiteConfig(env.DB);
  let accounts = [];
  try {
    accounts = JSON.parse(cfg.razorpay_accounts || "[]").filter((a) => a.key_id && a.key_secret);
  } catch (e) {}

  // Equal rotation across configured Razorpay accounts
  if (accounts.length > 0) {
    const idx = parseInt(cfg.rzp_counter || "0", 10) % accounts.length;
    const activeAcc = accounts[idx];
    await env.DB.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('rzp_counter', ?)")
      .bind(String(idx + 1))
      .run();

    const authHeader = "Basic " + btoa(activeAcc.key_id + ":" + activeAcc.key_secret);
    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { Authorization: authHeader, "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: cand.fee_amount * 100,
        currency: "INR",
        receipt: cand.reg_no,
      }),
    });
    const order = await rzpRes.json();
    if (order.id) {
      return jsonResponse({
        success: true,
        mode: "razorpay",
        key_id: activeAcc.key_id,
        order_id: order.id,
        amount: order.amount,
        candidate: cand,
        org_name: cfg.org_name,
      });
    }
  }

  // Fallback to Dynamic UPI QR if Razorpay keys not configured
  return jsonResponse({
    success: true,
    mode: "upi",
    upi_id: cfg.upi_id,
    upi_name: cfg.upi_name,
    amount: cand.fee_amount,
    reg_no: cand.reg_no,
  });
}

async function handleVerifyPayment(request, env) {
  const { reg_no, payment_id } = await request.json();
  await env.DB.prepare("UPDATE candidates SET payment_status = 'PAID', payment_id = ? WHERE reg_no = ?")
    .bind(payment_id || ("TXN" + Date.now()), reg_no)
    .run();
  return jsonResponse({ success: true });
}

async function handleGetTest(url, env) {
  const regNo = url.searchParams.get("reg_no") || "";
  const cand = await env.DB.prepare("SELECT * FROM candidates WHERE reg_no = ?").bind(regNo).first();
  if (!cand) return jsonResponse({ success: false, message: "अभ्यर्थी नहीं मिला।" }, 404);
  if (cand.payment_status !== "PAID") {
    return jsonResponse({ success: false, message: "परीक्षा देने से पहले आवेदन शुल्क जमा करना अनिवार्य है।" }, 403);
  }

  const cfg = await getSiteConfig(env.DB);
  let qRows = await env.DB.prepare("SELECT id, question_text, opt_a, opt_b, opt_c, opt_d FROM questions").all();
  let questions = qRows.results || [];

  if (questions.length === 0) {
    questions = [
      { id: 1, question_text: "भारत में श्वेत क्रांति (White Revolution) के जनक कौन माने जाते हैं?", opt_a: "डॉ. वर्गीज कुरियन", opt_b: "डॉ. एम.एस. स्वामीनाथन", opt_c: "डॉ. हरगोविंद खुराना", opt_d: "डॉ. ए.पी.जे. अब्दुल कलाम" },
      { id: 2, question_text: "गाय के दूध का पीला रंग किसकी उपस्थिति के कारण होता है?", opt_a: "कैसीन", opt_b: "कैरोटीन", opt_c: "लैक्टोज", opt_d: "राइबोफ्लेविन" },
      { id: 3, question_text: "राष्ट्रीय डेयरी अनुसंधान संस्थान (NDRI) कहाँ स्थित है?", opt_a: "आनंद (गुजरात)", opt_b: "करनाल (हरियाणा)", opt_c: "इज्जतनगर (बरेली)", opt_d: "हिसार (हरियाणा)" },
      { id: 4, question_text: "भैंस की कौन-सी नस्ल सर्वाधिक दुग्ध उत्पादन के लिए प्रसिद्ध है?", opt_a: "मुर्रा", opt_b: "जाफराबादी", opt_c: "भदावरी", opt_d: "सूरती" },
      { id: 5, question_text: "खुरपका-मुँहपका रोग (FMD) पशुओं में किसके द्वारा फैलता है?", opt_a: "जीवाणु (Bacteria)", opt_b: "विषाणु (Virus)", opt_c: "कवक (Fungus)", opt_d: "प्रोटोजोआ" }
    ];
  }

  return jsonResponse({
    success: true,
    duration_min: parseInt(cfg.test_duration_min || "30", 10),
    candidate: { reg_no: cand.reg_no, full_name: cand.full_name, post_name: cand.post_name },
    questions,
  });
}

async function handleSubmitTest(request, env) {
  const { reg_no, answers, reason } = await request.json();
  const qRows = await env.DB.prepare("SELECT id, correct_opt FROM questions").all();
  const dbQs = qRows.results || [];

  const fallbackAns = { 1: "A", 2: "B", 3: "B", 4: "A", 5: "B" };
  let score = 0;

  if (dbQs.length > 0) {
    for (const q of dbQs) {
      if (answers && answers[q.id] === q.correct_opt) score += 2;
    }
  } else {
    for (const [qid, ans] of Object.entries(answers || {})) {
      if (fallbackAns[qid] === ans) score += 2;
    }
  }

  const status = reason === "VIOLATION_LOCK" ? "LOCKED_SUBMITTED" : "COMPLETED";
  await env.DB.prepare("UPDATE candidates SET test_score = ?, test_status = ? WHERE reg_no = ?")
    .bind(score, status, reg_no)
    .run();

  return jsonResponse({ success: true, score, status });
}

async function handleAdminDashboard(env) {
  const cfg = await getSiteConfig(env.DB);
  const candidates = await env.DB.prepare("SELECT * FROM candidates ORDER BY id DESC").all();
  const questions = await env.DB.prepare("SELECT * FROM questions ORDER BY id DESC").all();
  return jsonResponse({
    success: true,
    config: cfg,
    candidates: candidates.results || [],
    questions: questions.results || [],
  });
}

async function handleAdminSaveSettings(request, env) {
  const updates = await request.json();
  const stmts = Object.entries(updates).map(([k, v]) =>
    env.DB.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)").bind(k, String(v))
  );
  if (stmts.length > 0) await env.DB.batch(stmts);
  return jsonResponse({ success: true });
}

// ============================================================================
// FRONTEND HTML + CSS + 5-STEP REGISTRATION WIZARD + PORTAL UI
// ============================================================================
function renderPortalHTML() {
  return `<!DOCTYPE html>
<html lang="hi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>भारतीय पशुपालन निगम लिमिटेड | ऑनलाइन आवेदन एवं परीक्षा पोर्टल</title>
  <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
  <style>
    :root {
      --primary: #14452f;
      --primary-dark: #0d3020;
      --accent: #d97706;
      --bg: #f4f6f9;
      --card: #ffffff;
      --text: #1e293b;
      --border: #cbd5e1;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, sans-serif; }
    body { background: var(--bg); color: var(--text); line-height: 1.5; }

    /* Top Header */
    .top-strip { background: var(--primary-dark); color: #fff; font-size: 13px; padding: 6px 20px; display: flex; justify-content: space-between; flex-wrap: wrap; }
    header { background: #fff; border-bottom: 3px solid var(--accent); padding: 14px 24px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; }
    .brand { display: flex; align-items: center; gap: 14px; }
    .brand img { width: 64px; height: 64px; object-fit: contain; }
    .brand h1 { font-size: 22px; color: var(--primary); font-weight: 800; }
    .brand p { font-size: 13px; color: #475569; font-weight: 600; }

    /* Navigation Bar */
    nav { background: var(--primary); display: flex; flex-wrap: wrap; padding: 0 20px; }
    nav button { background: transparent; border: none; color: #fff; padding: 12px 18px; font-size: 15px; font-weight: 600; cursor: pointer; border-right: 1px solid rgba(255,255,255,0.15); transition: 0.2s; }
    nav button:hover, nav button.active { background: var(--accent); color: #fff; }

    /* Ticker */
    .ticker-wrap { background: #fef3c7; border-bottom: 1px solid #f59e0b; padding: 8px 16px; color: #92400e; font-weight: 600; font-size: 14px; }

    /* Container & Cards */
    .container { max-width: 1120px; margin: 22px auto; padding: 0 16px; }
    .card { background: var(--card); border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.06); padding: 22px; margin-bottom: 20px; border: 1px solid #e2e8f0; }
    .page-view { display: none; }
    .page-view.active { display: block; }

    h2.page-heading { color: var(--primary); border-left: 5px solid var(--accent); padding-left: 12px; margin-bottom: 18px; font-size: 20px; }

    /* Tables */
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 14px; }
    th, td { border: 1px solid var(--border); padding: 10px 12px; text-align: left; }
    th { background: var(--primary); color: #fff; }
    tr:nth-child(even) { background: #f8fafc; }

    /* ============================================================
       5-STEP MULTI-STEP WIZARD STYLES
       ============================================================ */
    .wizard-steps {
      display: flex;
      justify-content: space-between;
      margin-bottom: 22px;
      background: #eef2f6;
      padding: 10px;
      border-radius: 8px;
      border: 1px solid #cbd5e1;
      gap: 6px;
      flex-wrap: wrap;
    }
    .wizard-step-tab {
      flex: 1;
      min-width: 130px;
      text-align: center;
      padding: 10px 8px;
      font-size: 13px;
      font-weight: 700;
      color: #64748b;
      background: #ffffff;
      border-radius: 6px;
      border: 1px solid #cbd5e1;
      transition: all 0.2s ease;
    }
    .wizard-step-tab.active {
      background: var(--primary);
      color: #ffffff;
      border-color: var(--primary);
      box-shadow: 0 3px 8px rgba(20, 69, 47, 0.28);
    }
    .wizard-step-tab.completed {
      background: #dcfce7;
      color: #166534;
      border-color: #86efac;
    }
    .form-step {
      display: none;
      animation: stepFade 0.25s ease-in-out;
    }
    .form-step.active {
      display: block;
    }
    @keyframes stepFade {
      from { opacity: 0; transform: translateY(5px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .step-header-banner {
      background: #f0fdf4;
      border-left: 4px solid var(--primary);
      padding: 10px 14px;
      margin-bottom: 18px;
      font-size: 16px;
      font-weight: 700;
      color: var(--primary-dark);
    }
    .wizard-nav {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 24px;
      padding-top: 16px;
      border-top: 2px solid #e2e8f0;
    }
    .btn-prev {
      background: #64748b;
      color: #fff;
      border: none;
      padding: 11px 24px;
      border-radius: 6px;
      font-size: 15px;
      font-weight: 700;
      cursor: pointer;
    }
    .btn-prev:hover { background: #475569; }
    .btn-next {
      background: var(--primary);
      color: #fff;
      border: none;
      padding: 11px 28px;
      border-radius: 6px;
      font-size: 15px;
      font-weight: 700;
      cursor: pointer;
      margin-left: auto;
    }
    .btn-next:hover { background: var(--primary-dark); }
    .btn-final-submit {
      background: #15803d;
      color: #fff;
      border: none;
      padding: 12px 30px;
      border-radius: 6px;
      font-size: 16px;
      font-weight: 700;
      cursor: pointer;
      margin-left: auto;
    }
    .btn-final-submit:hover { background: #166534; }

    /* Form Grid */
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
    .form-group { display: flex; flex-direction: column; }
    .form-group label { font-size: 13.5px; font-weight: 700; margin-bottom: 5px; color: #334155; }
    .form-group label span.req { color: #dc2626; }
    .form-group input, .form-group select, .form-group textarea {
      padding: 9px 11px;
      border: 1px solid #94a3b8;
      border-radius: 5px;
      font-size: 14px;
      background: #fff;
    }
    .form-group input:focus, .form-group select:focus, .form-group textarea:focus {
      outline: none;
      border-color: var(--primary);
      box-shadow: 0 0 0 2px rgba(20, 69, 47, 0.15);
    }
    .preview-box {
      margin-top: 8px;
      width: 130px;
      height: 150px;
      border: 1px dashed #64748b;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #f8fafc;
      overflow: hidden;
    }
    .preview-box.sign-box { width: 200px; height: 70px; }
    .preview-box img { max-width: 100%; max-height: 100%; object-fit: contain; }

    /* Buttons & Badges */
    .btn { background: var(--primary); color: #fff; border: none; padding: 10px 18px; border-radius: 5px; cursor: pointer; font-weight: 600; font-size: 14px; }
    .btn-accent { background: var(--accent); color: #fff; }
    .btn-danger { background: #dc2626; color: #fff; }
    .badge-paid { background: #dcfce7; color: #166534; padding: 3px 8px; border-radius: 4px; font-weight: 700; font-size: 12px; }
    .badge-pending { background: #fee2e2; color: #991b1b; padding: 3px 8px; border-radius: 4px; font-weight: 700; font-size: 12px; }

    /* Admit Card A4 Style */
    .admit-card-box { border: 2px solid #000; padding: 20px; background: #fff; max-width: 820px; margin: 15px auto; }
    .admit-header { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 14px; }
    .admit-grid { display: grid; grid-template-columns: 1fr 160px; gap: 16px; }
    @media print {
      body * { visibility: hidden; }
      #admitPrintArea, #admitPrintArea * { visibility: visible; }
      #admitPrintArea { position: absolute; left: 0; top: 0; width: 100%; }
    }

    /* Online Exam Proctoring */
    .exam-layout { display: grid; grid-template-columns: 1fr 260px; gap: 18px; }
    @media (max-width: 768px) { .exam-layout { grid-template-columns: 1fr; } }
    .webcam-box { border: 2px solid #dc2626; border-radius: 8px; padding: 8px; background: #000; text-align: center; color: #fff; }
    .webcam-box video { width: 100%; border-radius: 6px; }
    .q-option { display: block; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 6px; margin-bottom: 8px; cursor: pointer; }
    .q-option:hover { background: #f1f5f9; }
  </style>
</head>
<body>

  <div class="top-strip">
    <span>पंजीकरण संख्या श्रृंखला: UP202600110+ | हेल्पलाइन: 1800-180-5522</span>
    <span id="topDateSpan"></span>
  </div>

  <header>
    <div class="brand">
      <img id="siteLogo" src="https://cdn-icons-png.flaticon.com/512/2395/2395796.png" alt="Logo" />
      <div>
        <h1 id="siteTitle">भारतीय पशुपालन निगम लिमिटेड (BPNL / UPPNL)</h1>
        <p id="siteSubtitle">कौशल विकास, पशुपालन एवं ग्रामीण स्वरोजगार प्रशिक्षण पोर्टल</p>
      </div>
    </div>
    <div>
      <button class="btn btn-accent" onclick="switchView('register')">ऑनलाइन आवेदन करें</button>
    </div>
  </header>

  <nav>
    <button class="active" data-tab="home" onclick="switchView('home')">मुख्य पृष्ठ (Home)</button>
    <button data-tab="register" onclick="switchView('register')">ऑनलाइन पंजीकरण (Apply Online)</button>
    <button data-tab="login" onclick="switchView('login')">अभ्यर्थी लॉगिन / प्रवेश पत्र</button>
    <button data-tab="exam" onclick="switchView('exam')">ऑनलाइन परीक्षा (CBT Test)</button>
    <button data-tab="admin" onclick="switchView('admin')">एडमिन पैनल (Admin)</button>
  </nav>

  <div class="ticker-wrap">
    <marquee id="noticeTicker" behavior="scroll" direction="left">सूचना: विभिन्न पदों हेतु ऑनलाइन आवेदन प्रारंभ हैं।</marquee>
  </div>

  <div class="container">

    <!-- ==================== 1. HOME VIEW ==================== -->
    <div id="view-home" class="page-view active">
      <div class="card">
        <h2 class="page-heading">वर्तमान भर्ती विज्ञापन एवं रिक्ति विवरण (Current Openings)</h2>
        <table>
          <thead>
            <tr>
              <th>पद का नाम (Post Name)</th>
              <th>न्यूनतम शैक्षणिक योग्यता</th>
              <th>कुल पद</th>
              <th>आवेदन शुल्क (GST सहित)</th>
              <th>आवेदन</th>
            </tr>
          </thead>
          <tbody id="postsTableBody"></tbody>
        </table>
      </div>

      <div class="card">
        <h2 class="page-heading">निगम की प्रमुख योजनाएं एवं प्रशिक्षण कार्यक्रम</h2>
        <div id="schemesContent"></div>
      </div>
    </div>

    <!-- ==================== 2. 5-STEP REGISTRATION VIEW ==================== -->
    <div id="view-register" class="page-view">
      <div class="card">
        <h2 class="page-heading">ऑनलाइन आवेदन पत्र (5-चरण पंजीकरण फॉर्म)</h2>

        <!-- 5-Step Top Progress Indicator -->
        <div class="wizard-steps" id="wizardStepsBar">
          <div class="wizard-step-tab active" data-step="1">भाग-1: पद एवं संपर्क विवरण</div>
          <div class="wizard-step-tab" data-step="2">भाग-2: व्यक्तिगत विवरण</div>
          <div class="wizard-step-tab" data-step="3">भाग-3: पता (Address)</div>
          <div class="wizard-step-tab" data-step="4">भाग-4: योग्यता दस्तावेज़</div>
          <div class="wizard-step-tab" data-step="5">भाग-5: फोटो / सबमिट</div>
        </div>

        <form id="registrationForm" onsubmit="submitFinalRegistration(event)">

          <!-- ================= STEP 1: POST & CONTACT DETAILS ================= -->
          <div class="form-step active" id="step-1">
            <div class="step-header-banner">भाग-1: आवेदन पद एवं संपर्क विवरण (Post & Contact Details)</div>
            <div class="form-grid">
              <div class="form-group">
                <label>आवेदित पद चुनें (Post Applied For) <span class="req">*</span></label>
                <select id="post_name" name="post_name" required onchange="updateSelectedFeeDisplay()">
                  <option value="">-- पद का चयन करें --</option>
                </select>
              </div>
              <div class="form-group">
                <label>निर्धारित आवेदन शुल्क (Application Fee)</label>
                <input type="text" id="display_fee" readonly value="₹ 0" style="background:#f1f5f9; font-weight:700; color:#14452f;" />
              </div>
              <div class="form-group">
                <label>मोबाइल नंबर (10 अंकों का सक्रिय नंबर) <span class="req">*</span></label>
                <input type="tel" id="mobile" name="mobile" pattern="[0-9]{10}" maxlength="10" placeholder="उदा. 9876543210" required />
              </div>
              <div class="form-group">
                <label>ईमेल आईडी (Email ID) <span class="req">*</span></label>
                <input type="email" id="email" name="email" placeholder="example@gmail.com" required />
              </div>
            </div>

            <div class="wizard-nav">
              <button type="button" class="btn-next" onclick="nextStep(1)">अगला (Next) &rarr;</button>
            </div>
          </div>

          <!-- ================= STEP 2: PERSONAL DETAILS ================= -->
          <div class="form-step" id="step-2">
            <div class="step-header-banner">भाग-2: अभ्यर्थी का व्यक्तिगत विवरण (Personal Details)</div>
            <div class="form-grid">
              <div class="form-group">
                <label>अभ्यर्थी का पूरा नाम (हाईस्कूल प्रमाण पत्र के अनुसार) <span class="req">*</span></label>
                <input type="text" id="full_name" name="full_name" placeholder="पूरा नाम दर्ज करें" required />
              </div>
              <div class="form-group">
                <label>पिता का नाम (Father's Name) <span class="req">*</span></label>
                <input type="text" id="father_name" name="father_name" placeholder="पिता का नाम" required />
              </div>
              <div class="form-group">
                <label>माता का नाम (Mother's Name) <span class="req">*</span></label>
                <input type="text" id="mother_name" name="mother_name" placeholder="माता का नाम" required />
              </div>
              <div class="form-group">
                <label>जन्मतिथि (Date of Birth) <span class="req">*</span></label>
                <input type="date" id="dob" name="dob" required />
              </div>
              <div class="form-group">
                <label>लिंग (Gender) <span class="req">*</span></label>
                <select id="gender" name="gender" required>
                  <option value="">-- चुनें --</option>
                  <option value="पुरुष (Male)">पुरुष (Male)</option>
                  <option value="महिला (Female)">महिला (Female)</option>
                  <option value="अन्य (Other)">अन्य (Other)</option>
                </select>
              </div>
              <div class="form-group">
                <label>श्रेणी (Category) <span class="req">*</span></label>
                <select id="category" name="category" required>
                  <option value="">-- श्रेणी चुनें --</option>
                  <option value="सामान्य (UR)">सामान्य (UR)</option>
                  <option value="अन्य पिछड़ा वर्ग (OBC)">अन्य पिछड़ा वर्ग (OBC)</option>
                  <option value="अनुसूचित जाति (SC)">अनुसूचित जाति (SC)</option>
                  <option value="अनुसूचित जनजाति (ST)">अनुसूचित जनजाति (ST)</option>
                  <option value="आर्थिक रूप से कमजोर (EWS)">आर्थिक रूप से कमजोर (EWS)</option>
                </select>
              </div>
              <div class="form-group">
                <label>आधार कार्ड संख्या (Aadhaar Number)</label>
                <input type="text" id="aadhaar" name="aadhaar" pattern="[0-9]{12}" maxlength="12" placeholder="12 अंकों का आधार नंबर" />
              </div>
              <div class="form-group">
                <label>वैवाहिक स्थिति (Marital Status) <span class="req">*</span></label>
                <select id="marital_status" name="marital_status" required>
                  <option value="अविवाहित">अविवाहित (Unmarried)</option>
                  <option value="विवाहित">विवाहित (Married)</option>
                </select>
              </div>
              <div class="form-group">
                <label>राष्ट्रीयता (Nationality) <span class="req">*</span></label>
                <input type="text" id="nationality" name="nationality" value="भारतीय (Indian)" required />
              </div>
            </div>

            <div class="wizard-nav">
              <button type="button" class="btn-prev" onclick="prevStep(2)">&larr; पिछला (Previous)</button>
              <button type="button" class="btn-next" onclick="nextStep(2)">अगला (Next) &rarr;</button>
            </div>
          </div>

          <!-- ================= STEP 3: ADDRESS DETAILS ================= -->
          <div class="form-step" id="step-3">
            <div class="step-header-banner">भाग-3: पता विवरण (Address Details)</div>

            <h4 style="margin-bottom:10px; color:#14452f;">वर्तमान पत्राचार का पता (Present Address)</h4>
            <div class="form-grid">
              <div class="form-group" style="grid-column: 1 / -1;">
                <label>पूरा पता (ग्राम/मोहल्ला, पोस्ट, तहसील) <span class="req">*</span></label>
                <input type="text" id="present_address" name="present_address" required />
              </div>
              <div class="form-group">
                <label>जनपद / जिला (District) <span class="req">*</span></label>
                <input type="text" id="present_district" name="present_district" required />
              </div>
              <div class="form-group">
                <label>राज्य (State) <span class="req">*</span></label>
                <input type="text" id="present_state" name="present_state" value="उत्तर प्रदेश" required />
              </div>
              <div class="form-group">
                <label>पिन कोड (PIN Code) <span class="req">*</span></label>
                <input type="text" id="present_pincode" name="present_pincode" pattern="[0-9]{6}" maxlength="6" required />
              </div>
            </div>

            <div style="margin: 16px 0; padding: 10px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px;">
              <label style="cursor:pointer; font-weight:700; color:#1e3a8a;">
                <input type="checkbox" id="sameAddressCheck" onchange="copyPresentAddress()" />
                स्थायी पता भी वर्तमान पते के समान है (Same as Present Address)
              </label>
            </div>

            <h4 style="margin-bottom:10px; color:#14452f;">स्थायी पता (Permanent Address)</h4>
            <div class="form-grid">
              <div class="form-group" style="grid-column: 1 / -1;">
                <label>स्थायी पूरा पता <span class="req">*</span></label>
                <input type="text" id="permanent_address" name="permanent_address" required />
              </div>
              <div class="form-group">
                <label>स्थायी जनपद / जिला <span class="req">*</span></label>
                <input type="text" id="permanent_district" name="permanent_district" required />
              </div>
              <div class="form-group">
                <label>स्थायी राज्य <span class="req">*</span></label>
                <input type="text" id="permanent_state" name="permanent_state" value="उत्तर प्रदेश" required />
              </div>
              <div class="form-group">
                <label>स्थायी पिन कोड <span class="req">*</span></label>
                <input type="text" id="permanent_pincode" name="permanent_pincode" pattern="[0-9]{6}" maxlength="6" required />
              </div>
            </div>

            <div class="wizard-nav">
              <button type="button" class="btn-prev" onclick="prevStep(3)">&larr; पिछला (Previous)</button>
              <button type="button" class="btn-next" onclick="nextStep(3)">अगला (Next) &rarr;</button>
            </div>
          </div>

          <!-- ================= STEP 4: QUALIFICATION & DOCUMENTS ================= -->
          <div class="form-step" id="step-4">
            <div class="step-header-banner">भाग-4: शैक्षणिक योग्यता एवं दस्तावेज़ विवरण (Qualification & Documents)</div>

            <h4 style="margin-bottom:10px; color:#14452f;">1. हाईस्कूल (10वीं) विवरण (अनिवार्य)</h4>
            <div class="form-grid">
              <div class="form-group">
                <label>बोर्ड / विश्वविद्यालय का नाम <span class="req">*</span></label>
                <input type="text" id="highschool_board" name="highschool_board" placeholder="उदा. UP Board / CBSE" required />
              </div>
              <div class="form-group">
                <label>उत्तीर्ण वर्ष (Passing Year) <span class="req">*</span></label>
                <input type="number" id="highschool_year" name="highschool_year" min="1980" max="2026" placeholder="2018" required />
              </div>
              <div class="form-group">
                <label>प्राप्तांक प्रतिशत (%) <span class="req">*</span></label>
                <input type="text" id="highschool_percent" name="highschool_percent" placeholder="उदा. 74.5%" required />
              </div>
            </div>

            <h4 style="margin:16px 0 10px; color:#14452f;">2. इंटरमीडिएट (12वीं) विवरण (यदि लागू हो)</h4>
            <div class="form-grid">
              <div class="form-group">
                <label>बोर्ड का नाम</label>
                <input type="text" id="inter_board" name="inter_board" placeholder="उदा. UP Board / CBSE" />
              </div>
              <div class="form-group">
                <label>उत्तीर्ण वर्ष</label>
                <input type="number" id="inter_year" name="inter_year" min="1980" max="2026" placeholder="2020" />
              </div>
              <div class="form-group">
                <label>प्राप्तांक प्रतिशत (%)</label>
                <input type="text" id="inter_percent" name="inter_percent" placeholder="उदा. 71.0%" />
              </div>
            </div>

            <h4 style="margin:16px 0 10px; color:#14452f;">3. स्नातक / अन्य उच्च योग्यता या कंप्यूटर प्रमाण पत्र</h4>
            <div class="form-grid">
              <div class="form-group" style="grid-column: 1 / -1;">
                <label>स्नातक / डिप्लोमा / CCC विवरण (यदि उपलब्ध हो)</label>
                <input type="text" id="grad_details" name="grad_details" placeholder="उदा. B.A. / B.Sc. (2023) - 65%, CCC उत्तीर्ण" />
              </div>
            </div>

            <div class="wizard-nav">
              <button type="button" class="btn-prev" onclick="prevStep(4)">&larr; पिछला (Previous)</button>
              <button type="button" class="btn-next" onclick="nextStep(4)">अगला (Next) &rarr;</button>
            </div>
          </div>

          <!-- ================= STEP 5: PHOTO, SIGNATURE & FINAL SUBMIT ================= -->
          <div class="form-step" id="step-5">
            <div class="step-header-banner">भाग-5: फोटो, हस्ताक्षर एवं अंतिम सबमिट (Photo, Signature & Final Submit)</div>

            <div class="form-grid">
              <div class="form-group">
                <label>पासपोर्ट साइज फोटो अपलोड करें (JPG/PNG) <span class="req">*</span></label>
                <input type="file" id="photoInput" accept="image/*" required onchange="previewAndCompressImage(this, 'photoPreview', 'photo_data', 220, 260)" />
                <input type="hidden" id="photo_data" name="photo_data" />
                <div class="preview-box" id="photoPreview">फोटो पूर्वावलोकन</div>
              </div>

              <div class="form-group">
                <label>अभ्यर्थी के हस्ताक्षर अपलोड करें (Signature) <span class="req">*</span></label>
                <input type="file" id="signInput" accept="image/*" required onchange="previewAndCompressImage(this, 'signPreview', 'sign_data', 260, 90)" />
                <input type="hidden" id="sign_data" name="sign_data" />
                <div class="preview-box sign-box" id="signPreview">हस्ताक्षर पूर्वावलोकन</div>
              </div>
            </div>

            <div style="margin-top: 18px; padding: 14px; background: #fffbeb; border: 1px solid #f59e0b; border-radius: 6px;">
              <label style="cursor:pointer; font-size: 14px; font-weight: 600; color: #78350f;">
                <input type="checkbox" id="declarationCheck" required />
                घोषणा (Declaration): मैं प्रमाणित करता/करती हूँ कि मेरे द्वारा उपरोक्त सभी 5 भागों में भरी गई समस्त सूचनाएं एवं दस्तावेज़ सत्य एवं सही हैं। किसी भी त्रुटि या असत्यता की स्थिति में मेरा आवेदन निरस्त किया जा सकता है।
              </label>
            </div>

            <div class="wizard-nav">
              <button type="button" class="btn-prev" onclick="prevStep(5)">&larr; पिछला (Previous)</button>
              <button type="submit" class="btn-final-submit" id="finalSubmitBtn">अंतिम सबमिट करें (Final Submit) &#10004;</button>
            </div>
          </div>

        </form>

        <!-- Registration Success & Payment Box -->
        <div id="regSuccessBox" style="display:none; margin-top:20px; padding:20px; background:#f0fdf4; border:2px solid #16a34a; border-radius:8px;">
          <h3 style="color:#15803d; margin-bottom:8px;">&#10004; आपका ऑनलाइन पंजीकरण सफलतापूर्वक पूर्ण हो गया है!</h3>
          <p><strong>पंजीकरण संख्या (Registration No.):</strong> <span id="resRegNo" style="font-size:18px; color:#dc2626; font-weight:800;"></span></p>
          <p><strong>देय आवेदन शुल्क:</strong> ₹ <span id="resFee"></span></p>
          <p style="margin-top:8px; font-size:13px; color:#475569;">कृपया अपनी पंजीकरण संख्या नोट कर लें। प्रवेश पत्र डाउनलोड करने एवं परीक्षा देने हेतु नीचे दिए गए बटन से शुल्क भुगतान पूरा करें:</p>
          <div style="margin-top:14px; display:flex; gap:12px; flex-wrap:wrap;">
            <button class="btn btn-accent" onclick="initiateCandidatePayment(document.getElementById('resRegNo').innerText)">अभी ऑनलाइन शुल्क जमा करें (Pay Now)</button>
            <button class="btn" onclick="switchView('login')">अभ्यर्थी डैशबोर्ड पर जाएं</button>
          </div>
          <div id="upiFallbackBox" style="display:none; margin-top:16px; padding:14px; background:#fff; border:1px solid #cbd5e1; border-radius:6px;"></div>
        </div>
      </div>
    </div>

    <!-- ==================== 3. CANDIDATE LOGIN & ADMIT CARD ==================== -->
    <div id="view-login" class="page-view">
      <div class="card">
        <h2 class="page-heading">अभ्यर्थी लॉगिन / शुल्क भुगतान / प्रवेश पत्र डाउनलोड</h2>
        <div class="form-grid" style="max-width:650px;">
          <div class="form-group">
            <label>पंजीकरण संख्या (Registration Number)</label>
            <input type="text" id="loginRegNo" placeholder="उदा. UP202600110" />
          </div>
          <div class="form-group">
            <label>जन्मतिथि (Date of Birth)</label>
            <input type="date" id="loginDob" />
          </div>
        </div>
        <button class="btn" style="margin-top:14px;" onclick="loginCandidate()">लॉगिन करें (Login)</button>

        <div id="candidateDashboard" style="display:none; margin-top:22px;">
          <hr style="margin-bottom:16px;" />
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
            <div>
              <h3 id="dashName" style="color:var(--primary);"></h3>
              <p id="dashMeta" style="font-size:14px;"></p>
            </div>
            <div id="dashActions"></div>
          </div>

          <!-- UPESSC / UPPET Style Admit Card -->
          <div id="admitCardWrapper" style="display:none;">
            <div style="text-align:right; margin-bottom:8px;">
              <button class="btn btn-accent" onclick="window.print()">प्रवेश पत्र प्रिंट / PDF डाउनलोड करें</button>
            </div>
            <div id="admitPrintArea" class="admit-card-box">
              <div class="admit-header">
                <img id="acLogo" src="" style="width:60px; height:60px;" />
                <div style="text-align:center;">
                  <h2 id="acOrgName" style="font-size:19px;"></h2>
                  <p style="font-weight:700; font-size:14px;">प्रवेश पत्र (E-ADMIT CARD - CBT EXAMINATION 2026)</p>
                </div>
                <div style="font-size:12px; font-weight:700;">UPPNL-2026</div>
              </div>

              <div class="admit-grid">
                <table>
                  <tr><th>पंजीकरण संख्या (Reg. No.)</th><td id="acRegNo" style="font-weight:800;"></td></tr>
                  <tr><th>आवेदित पद (Post Applied)</th><td id="acPost"></td></tr>
                  <tr><th>अभ्यर्थी का नाम</th><td id="acName"></td></tr>
                  <tr><th>पिता का नाम</th><td id="acFather"></td></tr>
                  <tr><th>जन्मतिथि / श्रेणी</th><td id="acDobCat"></td></tr>
                  <tr><th>परीक्षा तिथि एवं समय</th><td id="acDateTime" style="font-weight:700; color:#b91c1c;"></td></tr>
                  <tr><th>परीक्षा केंद्र (Exam Center)</th><td id="acCenter"></td></tr>
                </table>
                <div style="text-align:center; border:1px solid #000; padding:8px;">
                  <img id="acPhoto" src="" style="width:120px; height:140px; object-fit:cover; border:1px solid #ccc;" />
                  <div style="margin-top:8px; border-top:1px solid #000; padding-top:4px;">
                    <img id="acSign" src="" style="width:130px; height:45px; object-fit:contain;" />
                  </div>
                </div>
              </div>
              <div style="margin-top:12px; font-size:12px; border-top:1px dashed #000; padding-top:8px;">
                <strong>महत्वपूर्ण निर्देश:</strong> परीक्षा प्रारंभ होने से 15 मिनट पूर्व अपने वेबकैम एवं माइक्रोफोन की जांच कर लें। परीक्षा के दौरान कैमरा बंद होने या किसी अन्य व्यक्ति से बात करने पर परीक्षा स्वतः सबमिट/लॉक हो जाएगी।
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ==================== 4. ONLINE TEST PORTAL (PROCTORED) ==================== -->
    <div id="view-exam" class="page-view">
      <div class="card">
        <h2 class="page-heading">ऑनलाइन सीबीटी परीक्षा पोर्टल (Live Proctored CBT Exam)</h2>

        <div id="examStartBox">
          <p style="margin-bottom:12px; font-size:14px;">परीक्षा प्रारंभ करने के लिए अपनी पंजीकरण संख्या दर्ज करें (शुल्क जमा होना अनिवार्य है):</p>
          <div style="display:flex; gap:10px; max-width:450px;">
            <input type="text" id="examRegNoInput" placeholder="UP202600110" style="flex:1; padding:9px; border:1px solid #94a3b8; border-radius:5px;" />
            <button class="btn" onclick="startProctoredExam()">परीक्षा शुरू करें</button>
          </div>
        </div>

        <div id="examActiveBox" style="display:none;">
          <div style="display:flex; justify-content:space-between; align-items:center; background:#1e293b; color:#fff; padding:10px 16px; border-radius:6px; margin-bottom:14px;">
            <span id="examCandBanner" style="font-weight:700;"></span>
            <span id="examTimer" style="font-size:18px; font-weight:800; color:#fbbf24;">30:00</span>
          </div>

          <div class="exam-layout">
            <div id="questionsContainer"></div>
            <div>
              <div class="webcam-box">
                <p style="font-size:12px; margin-bottom:6px; color:#fca5a5;">&#9679; LIVE AI CAMERA & AUDIO MONITORING</p>
                <video id="proctorVideo" autoplay muted playsinline></video>
                <p id="proctorStatus" style="font-size:11px; margin-top:6px; color:#86efac;">कैमरा एवं माइक सक्रिय है</p>
              </div>
              <button class="btn btn-final-submit" style="width:100%; margin-top:14px;" onclick="submitOnlineExam('MANUAL')">परीक्षा सबमिट करें</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ==================== 5. ADMIN PANEL ==================== -->
    <div id="view-admin" class="page-view">
      <div class="card" id="adminLoginCard">
        <h2 class="page-heading">एडमिन कंट्रोल पैनल लॉगिन</h2>
        <div style="display:flex; gap:10px; max-width:400px;">
          <input type="password" id="adminPassInput" placeholder="एडमिन पासवर्ड दर्ज करें" style="flex:1; padding:9px; border:1px solid #94a3b8; border-radius:5px;" />
          <button class="btn" onclick="loginAdmin()">लॉगिन</button>
        </div>
      </div>

      <div id="adminPanelContent" style="display:none;">
        <div class="card">
          <h2 class="page-heading">पोर्टल ब्रांडिंग, पेमेंट एवं परीक्षा सेटिंग्स</h2>
          <div class="form-grid">
            <div class="form-group">
              <label>संस्थान का नाम (Organization Name)</label>
              <input type="text" id="cfg_org_name" />
            </div>
            <div class="form-group">
              <label>लोगो URL (Logo Image URL)</label>
              <input type="text" id="cfg_logo_url" />
            </div>
            <div class="form-group">
              <label>UPI ID (Paytm / Dynamic QR हेतु)</label>
              <input type="text" id="cfg_upi_id" />
            </div>
            <div class="form-group">
              <label>डिफ़ॉल्ट परीक्षा तिथि (Exam Date)</label>
              <input type="date" id="cfg_exam_date" />
            </div>
            <div class="form-group">
              <label>डिफ़ॉल्ट परीक्षा समय (Exam Time)</label>
              <input type="text" id="cfg_exam_time" />
            </div>
            <div class="form-group">
              <label>परीक्षा अवधि (मिनट में)</label>
              <input type="number" id="cfg_test_min" />
            </div>
            <div class="form-group" style="grid-column:1/-1;">
              <label>सूचना पट्टी (Notice Ticker)</label>
              <input type="text" id="cfg_ticker" />
            </div>
            <div class="form-group" style="grid-column:1/-1;">
              <label>Razorpay 3-Account Rotation JSON (key_id & key_secret)</label>
              <textarea id="cfg_rzp_json" rows="3"></textarea>
            </div>
          </div>
          <button class="btn" style="margin-top:14px;" onclick="saveAdminSettings()">सेटिंग्स सेव करें</button>
        </div>

        <div class="card">
          <h2 class="page-heading">पंजीकृत अभ्यर्थी सूची (Candidates Management)</h2>
          <div style="overflow-x:auto;">
            <table>
              <thead>
                <tr>
                  <th>Reg. No.</th>
                  <th>नाम / पिता</th>
                  <th>पद</th>
                  <th>मोबाइल / DOB</th>
                  <th>शुल्क स्थिति</th>
                  <th>परीक्षा अंक</th>
                  <th>कार्रवाई</th>
                </tr>
              </thead>
              <tbody id="adminCandidatesBody"></tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <h2 class="page-heading">ऑनलाइन परीक्षा प्रश्न बैंक (Add CBT Question)</h2>
          <div class="form-grid">
            <div class="form-group" style="grid-column:1/-1;">
              <label>प्रश्न (Question)</label>
              <input type="text" id="q_text" />
            </div>
            <div class="form-group"><label>विकल्प A</label><input type="text" id="q_a" /></div>
            <div class="form-group"><label>विकल्प B</label><input type="text" id="q_b" /></div>
            <div class="form-group"><label>विकल्प C</label><input type="text" id="q_c" /></div>
            <div class="form-group"><label>विकल्प D</label><input type="text" id="q_d" /></div>
            <div class="form-group">
              <label>सही उत्तर</label>
              <select id="q_ans">
                <option value="A">A</option><option value="B">B</option><option value="C">C</option><option value="D">D</option>
              </select>
            </div>
          </div>
          <button class="btn" style="margin-top:12px;" onclick="addAdminQuestion()">प्रश्न जोड़ें</button>
          <table style="margin-top:14px;">
            <thead><tr><th>ID</th><th>प्रश्न</th><th>सही उत्तर</th><th>हटाएं</th></tr></thead>
            <tbody id="adminQuestionsBody"></tbody>
          </table>
        </div>
      </div>
    </div>

  </div>

  <script>
    let globalPosts = [];
    let adminToken = "";
    let examStream = null;
    let examTimerInterval = null;
    let currentExamRegNo = "";

    document.getElementById("topDateSpan").innerText = new Date().toLocaleDateString("hi-IN", { dateStyle: "full" });

    // Load initial site config
    async function loadPortalConfig() {
      const res = await fetch("/api/config");
      const cfg = await res.json();
      document.getElementById("siteTitle").innerText = cfg.org_name;
      document.getElementById("siteSubtitle").innerText = cfg.org_subtitle;
      document.getElementById("siteLogo").src = cfg.logo_url;
      document.getElementById("noticeTicker").innerText = cfg.notice_ticker;
      document.getElementById("schemesContent").innerHTML = cfg.schemes_html;

      globalPosts = JSON.parse(cfg.posts_json || "[]");
      const tbody = document.getElementById("postsTableBody");
      const postSelect = document.getElementById("post_name");
      tbody.innerHTML = "";
      postSelect.innerHTML = '<option value="">-- पद का चयन करें --</option>';

      globalPosts.forEach((p) => {
        tbody.innerHTML += \`<tr>
          <td><strong>\${p.name}</strong></td>
          <td>\${p.qual}</td>
          <td>\${p.seats}</td>
          <td>₹ \${p.fee}/-</td>
          <td><button class="btn btn-accent" onclick="selectPostAndApply('\${p.name}')">आवेदन करें</button></td>
        </tr>\`;
        postSelect.innerHTML += \`<option value="\${p.name}">\${p.name} (शुल्क: ₹\${p.fee})</option>\`;
      });
    }
    loadPortalConfig();

    function switchView(viewName) {
      document.querySelectorAll(".page-view").forEach((v) => v.classList.remove("active"));
      document.getElementById("view-" + viewName).classList.add("active");
      document.querySelectorAll("nav button").forEach((b) => {
        b.classList.toggle("active", b.getAttribute("data-tab") === viewName);
      });
    }

    function selectPostAndApply(postName) {
      switchView("register");
      showStep(1);
      document.getElementById("post_name").value = postName;
      updateSelectedFeeDisplay();
    }

    function updateSelectedFeeDisplay() {
      const val = document.getElementById("post_name").value;
      const found = globalPosts.find((p) => p.name === val);
      document.getElementById("display_fee").value = found ? "₹ " + found.fee + " (GST सहित)" : "₹ 0";
    }

    // =========================================================================
    // 5-STEP MULTI-STEP WIZARD LOGIC (NEXT / PREVIOUS + STEP VALIDATION)
    // =========================================================================
    let currentWizardStep = 1;

    function showStep(stepNum) {
      document.querySelectorAll(".form-step").forEach((el) => el.classList.remove("active"));
      const target = document.getElementById("step-" + stepNum);
      if (target) target.classList.add("active");

      document.querySelectorAll(".wizard-step-tab").forEach((tab) => {
        const s = parseInt(tab.getAttribute("data-step"), 10);
        tab.classList.remove("active", "completed");
        if (s === stepNum) tab.classList.add("active");
        else if (s < stepNum) tab.classList.add("completed");
      });

      currentWizardStep = stepNum;
      const bar = document.getElementById("wizardStepsBar");
      if (bar) bar.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    function validateStep(stepNum) {
      const stepEl = document.getElementById("step-" + stepNum);
      if (!stepEl) return true;
      const fields = stepEl.querySelectorAll("input, select, textarea");
      for (const field of fields) {
        if (field.offsetParent === null) continue;
        if (!field.checkValidity()) {
          field.reportValidity();
          field.focus();
          return false;
        }
      }
      return true;
    }

    function nextStep(current) {
      if (!validateStep(current)) return;
      if (current < 5) showStep(current + 1);
    }

    function prevStep(current) {
      if (current > 1) showStep(current - 1);
    }

    function copyPresentAddress() {
      const checked = document.getElementById("sameAddressCheck").checked;
      if (checked) {
        document.getElementById("permanent_address").value = document.getElementById("present_address").value;
        document.getElementById("permanent_district").value = document.getElementById("present_district").value;
        document.getElementById("permanent_state").value = document.getElementById("present_state").value;
        document.getElementById("permanent_pincode").value = document.getElementById("present_pincode").value;
      }
    }

    // Image Preview & Base64 Compression for D1 Storage
    function previewAndCompressImage(input, previewId, hiddenInputId, maxW, maxH) {
      const file = input.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function (e) {
        const img = new Image();
        img.onload = function () {
          const canvas = document.createElement("canvas");
          canvas.width = maxW;
          canvas.height = maxH;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, maxW, maxH);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
          document.getElementById(hiddenInputId).value = dataUrl;
          document.getElementById(previewId).innerHTML = \`<img src="\${dataUrl}" />\`;
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    }

    async function submitFinalRegistration(e) {
      e.preventDefault();
      if (!validateStep(5)) return;

      const btn = document.getElementById("finalSubmitBtn");
      btn.disabled = true;
      btn.innerText = "सबमिट हो रहा है...";

      const formData = new FormData(e.target);
      const payload = Object.fromEntries(formData.entries());

      try {
        const res = await fetch("/api/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const result = await res.json();
        if (result.success) {
          document.getElementById("registrationForm").style.display = "none";
          document.getElementById("wizardStepsBar").style.display = "none";
          document.getElementById("regSuccessBox").style.display = "block";
          document.getElementById("resRegNo").innerText = result.reg_no;
          document.getElementById("resFee").innerText = result.fee_amount;
        } else {
          alert(result.message || "सबमिट करने में समस्या आई।");
        }
      } catch (err) {
        alert("नेटवर्क त्रुटि: " + err.message);
      } finally {
        btn.disabled = false;
        btn.innerText = "अंतिम सबमिट करें (Final Submit) ✔";
      }
    }

    // =========================================================================
    // PAYMENT (RAZORPAY ROTATION + DYNAMIC UPI QR)
    // =========================================================================
    async function initiateCandidatePayment(regNo) {
      const res = await fetch("/api/payment/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reg_no: regNo }),
      });
      const data = await res.json();
      if (!data.success) return alert(data.message);

      if (data.mode === "razorpay" && window.Razorpay) {
        const rzp = new Razorpay({
          key: data.key_id,
          amount: data.amount,
          currency: "INR",
          name: data.org_name,
          description: "Application Fee - " + regNo,
          order_id: data.order_id,
          handler: async function (response) {
            await fetch("/api/payment/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ reg_no: regNo, payment_id: response.razorpay_payment_id }),
            });
            alert("शुल्क भुगतान सफल! अब आप प्रवेश पत्र डाउनलोड कर सकते हैं।");
            location.reload();
          },
        });
        rzp.open();
      } else {
        const upiUrl = \`upi://pay?pa=\${encodeURIComponent(data.upi_id)}&pn=\${encodeURIComponent(data.upi_name)}&am=\${data.amount}&cu=INR&tn=\${regNo}\`;
        const qrImg = \`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=\${encodeURIComponent(upiUrl)}\`;
        const box = document.getElementById("upiFallbackBox");
        box.style.display = "block";
        box.innerHTML = \`
          <h4>UPI QR कोड से ₹\${data.amount} का भुगतान करें</h4>
          <img src="\${qrImg}" style="margin:10px 0; border:1px solid #ccc; padding:6px;" />
          <p><strong>UPI ID:</strong> \${data.upi_id} | <strong>Ref:</strong> \${regNo}</p>
          <div style="margin-top:10px;">
            <input type="text" id="utrInput" placeholder="12-अंकों का UTR / Transaction ID दर्ज करें" style="padding:8px; border:1px solid #94a3b8; border-radius:4px;" />
            <button class="btn" onclick="confirmManualUtr('\${regNo}')">भुगतान सत्यापित करें</button>
          </div>
        \`;
      }
    }

    async function confirmManualUtr(regNo) {
      const utr = document.getElementById("utrInput").value.trim();
      if (!utr) return alert("कृपया UTR / Transaction ID दर्ज करें।");
      await fetch("/api/payment/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reg_no: regNo, payment_id: utr }),
      });
      alert("भुगतान विवरण दर्ज हो गया है!");
      switchView("login");
    }

    // =========================================================================
    // CANDIDATE LOGIN & ADMIT CARD
    // =========================================================================
    async function loginCandidate() {
      const reg_no = document.getElementById("loginRegNo").value;
      const dob = document.getElementById("loginDob").value;
      const res = await fetch("/api/candidate/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reg_no, dob }),
      });
      const data = await res.json();
      if (!data.success) return alert(data.message);

      const c = data.candidate;
      document.getElementById("candidateDashboard").style.display = "block";
      document.getElementById("dashName").innerText = \`स्वागत है, \${c.full_name} (\${c.reg_no})\`;
      document.getElementById("dashMeta").innerHTML = \`पद: <strong>\${c.post_name}</strong> | शुल्क स्थिति: <span class="\${c.payment_status === "PAID" ? "badge-paid" : "badge-pending"}">\${c.payment_status}</span>\`;

      const actionsDiv = document.getElementById("dashActions");
      if (c.payment_status !== "PAID") {
        actionsDiv.innerHTML = \`<button class="btn btn-accent" onclick="initiateCandidatePayment('\${c.reg_no}')">शुल्क जमा करें (₹\${c.fee_amount})</button>\`;
        document.getElementById("admitCardWrapper").style.display = "none";
      } else {
        actionsDiv.innerHTML = \`<button class="btn" onclick="document.getElementById('admitCardWrapper').style.display='block'">प्रवेश पत्र देखें / डाउनलोड करें</button>\`;
        document.getElementById("acLogo").src = data.logo_url;
        document.getElementById("acOrgName").innerText = data.org_name;
        document.getElementById("acRegNo").innerText = c.reg_no;
        document.getElementById("acPost").innerText = c.post_name;
        document.getElementById("acName").innerText = c.full_name;
        document.getElementById("acFather").innerText = c.father_name;
        document.getElementById("acDobCat").innerText = c.dob + " / " + c.category;
        document.getElementById("acDateTime").innerText = c.exam_date + " | " + c.exam_time;
        document.getElementById("acCenter").innerText = c.exam_center;
        document.getElementById("acPhoto").src = c.photo_data || "";
        document.getElementById("acSign").src = c.sign_data || "";
        document.getElementById("admitCardWrapper").style.display = "block";
      }
    }

    // =========================================================================
    // ONLINE CBT TEST WITH CAMERA & AUDIO PROCTORING
    // =========================================================================
    async function startProctoredExam() {
      const regNo = document.getElementById("examRegNoInput").value.trim().toUpperCase();
      if (!regNo) return alert("पंजीकरण संख्या दर्ज करें।");

      const res = await fetch("/api/test/data?reg_no=" + encodeURIComponent(regNo));
      const data = await res.json();
      if (!data.success) return alert(data.message);

      try {
        examStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        document.getElementById("proctorVideo").srcObject = examStream;
      } catch (err) {
        return alert("परीक्षा हेतु वेबकैम और माइक्रोफोन की अनुमति अनिवार्य है!");
      }

      currentExamRegNo = regNo;
      document.getElementById("examStartBox").style.display = "none";
      document.getElementById("examActiveBox").style.display = "block";
      document.getElementById("examCandBanner").innerText = \`\${data.candidate.full_name} (\${regNo}) - \${data.candidate.post_name}\`;

      const qBox = document.getElementById("questionsContainer");
      qBox.innerHTML = "";
      data.questions.forEach((q, i) => {
        qBox.innerHTML += \`
          <div class="card" style="margin-bottom:14px;">
            <p style="font-weight:700; margin-bottom:10px;">प्रश्न \${i + 1}: \${q.question_text}</p>
            <label class="q-option"><input type="radio" name="q_\${q.id}" value="A" /> A) \${q.opt_a}</label>
            <label class="q-option"><input type="radio" name="q_\${q.id}" value="B" /> B) \${q.opt_b}</label>
            <label class="q-option"><input type="radio" name="q_\${q.id}" value="C" /> C) \${q.opt_c}</label>
            <label class="q-option"><input type="radio" name="q_\${q.id}" value="D" /> D) \${q.opt_d}</label>
          </div>
        \`;
      });

      let remainingSec = (data.duration_min || 30) * 60;
      examTimerInterval = setInterval(() => {
        remainingSec--;
        const m = String(Math.floor(remainingSec / 60)).padStart(2, "0");
        const s = String(remainingSec % 60).padStart(2, "0");
        document.getElementById("examTimer").innerText = m + ":" + s;
        if (remainingSec <= 0) submitOnlineExam("TIME_UP");
      }, 1000);
    }

    async function submitOnlineExam(reason) {
      clearInterval(examTimerInterval);
      if (examStream) examStream.getTracks().forEach((t) => t.stop());

      const answers = {};
      document.querySelectorAll("#questionsContainer input[type=radio]:checked").forEach((inp) => {
        const qid = inp.name.replace("q_", "");
        answers[qid] = inp.value;
      });

      const res = await fetch("/api/test/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reg_no: currentExamRegNo, answers, reason }),
      });
      const result = await res.json();
      alert(\`परीक्षा सबमिट हो गई है! आपका स्कोर: \${result.score}\`);
      location.reload();
    }

    // =========================================================================
    // ADMIN PANEL FUNCTIONS
    // =========================================================================
    async function loginAdmin() {
      const password = document.getElementById("adminPassInput").value;
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!data.success) return alert(data.message);
      adminToken = data.token;
      document.getElementById("adminLoginCard").style.display = "none";
      document.getElementById("adminPanelContent").style.display = "block";
      loadAdminDashboard();
    }

    async function loadAdminDashboard() {
      const res = await fetch("/api/admin/dashboard", {
        headers: { Authorization: "Bearer " + adminToken },
      });
      const data = await res.json();
      const c = data.config;
      document.getElementById("cfg_org_name").value = c.org_name;
      document.getElementById("cfg_logo_url").value = c.logo_url;
      document.getElementById("cfg_upi_id").value = c.upi_id;
      document.getElementById("cfg_exam_date").value = c.default_exam_date;
      document.getElementById("cfg_exam_time").value = c.default_exam_time;
      document.getElementById("cfg_test_min").value = c.test_duration_min;
      document.getElementById("cfg_ticker").value = c.notice_ticker;
      document.getElementById("cfg_rzp_json").value = c.razorpay_accounts;

      const candBody = document.getElementById("adminCandidatesBody");
      candBody.innerHTML = "";
      data.candidates.forEach((cand) => {
        candBody.innerHTML += \`<tr>
          <td><strong>\${cand.reg_no}</strong></td>
          <td>\${cand.full_name}<br/><small>पिता: \${cand.father_name}</small></td>
          <td>\${cand.post_name}</td>
          <td>\${cand.mobile}<br/><small>\${cand.dob}</small></td>
          <td><span class="\${cand.payment_status === "PAID" ? "badge-paid" : "badge-pending"}">\${cand.payment_status}</span></td>
          <td>\${cand.test_score ?? "-"}</td>
          <td>
            <button class="btn" style="padding:4px 8px; font-size:12px;" onclick="markCandidatePaid('\${cand.reg_no}', '\${cand.exam_date}', '\${cand.exam_time}', '\${cand.exam_center}')">Approve Paid</button>
            <button class="btn btn-danger" style="padding:4px 8px; font-size:12px;" onclick="deleteCandidate('\${cand.reg_no}')">Delete</button>
          </td>
        </tr>\`;
      });

      const qBody = document.getElementById("adminQuestionsBody");
      qBody.innerHTML = "";
      data.questions.forEach((q) => {
        qBody.innerHTML += \`<tr>
          <td>\${q.id}</td>
          <td>\${q.question_text}</td>
          <td><strong>\${q.correct_opt}</strong></td>
          <td><button class="btn btn-danger" style="padding:4px 8px;" onclick="deleteQuestion(\${q.id})">X</button></td>
        </tr>\`;
      });
    }

    async function saveAdminSettings() {
      const payload = {
        org_name: document.getElementById("cfg_org_name").value,
        logo_url: document.getElementById("cfg_logo_url").value,
        upi_id: document.getElementById("cfg_upi_id").value,
        default_exam_date: document.getElementById("cfg_exam_date").value,
        default_exam_time: document.getElementById("cfg_exam_time").value,
        test_duration_min: document.getElementById("cfg_test_min").value,
        notice_ticker: document.getElementById("cfg_ticker").value,
        razorpay_accounts: document.getElementById("cfg_rzp_json").value,
      };
      await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + adminToken },
        body: JSON.stringify(payload),
      });
      alert("सेटिंग्स सुरक्षित कर दी गई हैं!");
      loadPortalConfig();
    }

    async function markCandidatePaid(reg_no, exam_date, exam_time, exam_center) {
      await fetch("/api/admin/candidate/update", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + adminToken },
        body: JSON.stringify({ reg_no, payment_status: "PAID", exam_date, exam_time, exam_center }),
      });
      loadAdminDashboard();
    }

    async function deleteCandidate(reg_no) {
      if (!confirm("क्या आप वाकई " + reg_no + " को हटाना चाहते हैं?")) return;
      await fetch("/api/admin/candidate/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + adminToken },
        body: JSON.stringify({ reg_no }),
      });
      loadAdminDashboard();
    }

    async function addAdminQuestion() {
      const payload = {
        question_text: document.getElementById("q_text").value,
        opt_a: document.getElementById("q_a").value,
        opt_b: document.getElementById("q_b").value,
        opt_c: document.getElementById("q_c").value,
        opt_d: document.getElementById("q_d").value,
        correct_opt: document.getElementById("q_ans").value,
      };
      await fetch("/api/admin/question/add", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + adminToken },
        body: JSON.stringify(payload),
      });
      document.getElementById("q_text").value = "";
      loadAdminDashboard();
    }

    async function deleteQuestion(id) {
      await fetch("/api/admin/question/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + adminToken },
        body: JSON.stringify({ id }),
      });
      loadAdminDashboard();
    }
  </script>
</body>
</html>`;
}