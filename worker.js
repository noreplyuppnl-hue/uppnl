export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. Site Content & Fee Settings (CMS API)
    if (url.pathname === "/api/site-content") {
      if (request.method === "GET") {
        try {
          const row = await env.DB.prepare("SELECT content_json FROM site_data WHERE id = 1").first();
          return Response.json({
            success: true,
            content: row ? JSON.parse(row.content_json) : null
          });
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
          const { results } = await env.DB.prepare(
            "SELECT * FROM notices ORDER BY id DESC LIMIT 30"
          ).all();
          return Response.json({ success: true, notices: results });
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
          if (data.action === "delete") {
            await env.DB.prepare("DELETE FROM notices WHERE id = ?").bind(data.id).run();
            return Response.json({ success: true });
          }
          await env.DB.prepare(
            "INSERT INTO notices (title, link, is_new) VALUES (?, ?, ?)"
          ).bind(data.title, data.link || "/apply.html", data.is_new ? 1 : 0).run();
          return Response.json({ success: true });
        } catch (err) {
          return Response.json({ success: false, error: err.message }, { status: 500 });
        }
      }
    }

    // 3. Applications API (Apply, List, Delete, Issue/Revoke Admit Card)
    if (url.pathname === "/api/apply" && request.method === "POST") {
      try {
        const data = await request.json();

        // Admin: List all applications
        if (data.action === "list") {
          if (data.password !== "admin123") {
            return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          }
          const { results } = await env.DB.prepare(
            "SELECT * FROM applications ORDER BY id DESC"
          ).all();
          return Response.json({ success: true, applications: results });
        }

        // Admin: Delete candidate record permanently
        if (data.action === "delete") {
          if (data.password !== "admin123") {
            return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          }
          await env.DB.prepare("DELETE FROM applications WHERE id = ?").bind(data.id).run();
          return Response.json({ success: true });
        }

        // Admin: Issue Admit Card (Only if PAID)
        if (data.action === "issue_admit") {
          if (data.password !== "admin123") {
            return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          }
          const appRow = await env.DB.prepare("SELECT payment_status FROM applications WHERE id = ?").bind(data.id).first();
          if (!appRow || appRow.payment_status !== "PAID") {
            return Response.json({ success: false, error: "केवल Fees Paid अभ्यर्थियों का ही एडमिट कार्ड जारी हो सकता है।" }, { status: 400 });
          }
          await env.DB.prepare(
            "UPDATE applications SET admit_issued = 1, exam_date = ?, exam_time = ?, exam_center = ? WHERE id = ?"
          ).bind(data.exam_date, data.exam_time, data.exam_center, data.id).run();
          return Response.json({ success: true });
        }

        // Admin: Revoke / Cancel Admit Card
        if (data.action === "revoke_admit") {
          if (data.password !== "admin123") {
            return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          }
          await env.DB.prepare(
            "UPDATE applications SET admit_issued = 0 WHERE id = ?"
          ).bind(data.id).run();
          return Response.json({ success: true });
        }

        // Fetch current fee setting
        let currentFee = "250";
        try {
          const cfgRow = await env.DB.prepare("SELECT content_json FROM site_data WHERE id = 1").first();
          if (cfgRow) {
            const parsed = JSON.parse(cfgRow.content_json);
            if (parsed.formFee) currentFee = parsed.formFee;
          }
        } catch (e) {}

        // Sequential Registration Number starting UP202600110
        const lastRow = await env.DB.prepare("SELECT reg_no FROM applications ORDER BY id DESC LIMIT 1").first();
        let nextSeq = 110;
        if (lastRow && lastRow.reg_no && lastRow.reg_no.startsWith("UP2026")) {
          const numPart = parseInt(lastRow.reg_no.replace("UP2026", ""), 10);
          if (!isNaN(numPart) && numPart >= 110) {
            nextSeq = numPart + 1;
          }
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
          regNo,
          data.scheme_name || "",
          data.full_name || "",
          data.father_name || "",
          data.mother_name || "",
          data.dob || "",
          data.gender || "",
          data.category || "",
          data.sub_category || "",
          data.marital_status || "",
          data.aadhaar || "",
          data.mobile || "",
          data.email || "",
          data.domicile_state || "",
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

        // Send Registration Success Email if RESEND_API_KEY is configured
        if (data.email && env.RESEND_API_KEY) {
          try {
            await fetch("https://api.resend.com/emails", {
              method: "POST",
              headers: {
                "Authorization": `Bearer ${env.RESEND_API_KEY}`,
                "Content-Type": "application/json"
              },
              body: JSON.stringify({
                from: "UPPNL Portal <onboarding@resend.dev>",
                to: [data.email],
                subject: `पंजीकरण सफल - ${regNo} | उत्तर प्रदेश पशुपालन निगम लिमिटेड`,
                html: `<h3>प्रिय ${data.full_name},</h3>
                       <p>उत्तर प्रदेश पशुपालन निगम लिमिटेड (UPPNL) में आपका ऑनलाइन पंजीकरण सफलतापूर्वक पूर्ण हो गया है।</p>
                       <p><strong>पंजीकरण संख्या:</strong> ${regNo}<br>
                       <strong>जन्मतिथि:</strong> ${data.dob}<br>
                       <strong>आवेदित पद:</strong> ${data.scheme_name}<br>
                       <strong>आवेदन शुल्क:</strong> ₹${currentFee}</p>
                       <p>कृपया <a href="${url.origin}/login.html">Candidate Login</a> पर जाकर अपनी पंजीकरण संख्या और जन्मतिथि से लॉगिन करें और आवेदन शुल्क जमा करें।</p>`
              })
            });
          } catch (mailErr) {}
        }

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
        return Response.json({ success: true, application: row });
      } catch (err) {
        return Response.json({ success: false, error: err.message }, { status: 500 });
      }
    }

    // 5. Candidate Fee Payment Update API
    if (url.pathname === "/api/pay-fee" && request.method === "POST") {
      try {
        const { reg_no, dob, transaction_id, fee_amount } = await request.json();
        const res = await env.DB.prepare(
          "UPDATE applications SET payment_status = 'PAID', transaction_id = ?, fee_amount = ? WHERE UPPER(reg_no) = ? AND dob = ?"
        ).bind(transaction_id, fee_amount, (reg_no || "").trim().toUpperCase(), dob).run();

        if (res.meta.changes === 0) {
          return Response.json({ success: false, error: "रिकॉर्ड नहीं मिला" }, { status: 404 });
        }
        return Response.json({ success: true });
      } catch (err) {
        return Response.json({ success: false, error: err.message }, { status: 500 });
      }
    }

    return env.ASSETS.fetch(request);
  }
};