export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. पूरी वेबसाइट का डायनामिक कंटेंट (CMS API)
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

    // 3. Full Registration Application API
    if (url.pathname === "/api/apply" && request.method === "POST") {
      try {
        const data = await request.json();
        if (data.action === "list") {
          if (data.password !== "admin123") {
            return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
          }
          const { results } = await env.DB.prepare(
            "SELECT * FROM applications ORDER BY id DESC"
          ).all();
          return Response.json({ success: true, applications: results });
        }

        const countRes = await env.DB.prepare("SELECT COUNT(*) as total FROM applications").first();
        const nextNum = 1001 + (countRes?.total || 0);
        const regNo = `REG2026${nextNum}`;

        await env.DB.prepare(
          `INSERT INTO applications (
            reg_no, scheme_name, full_name, father_name, mother_name, dob, gender,
            category, sub_category, marital_status, aadhaar, mobile, email,
            domicile_state, district, block_tehsil, address, pincode,
            edu_10_board, edu_10_year, edu_10_roll, edu_10_percent,
            edu_12_board, edu_12_year, edu_12_roll, edu_12_percent,
            edu_grad_details, photo_data, sign_data
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
          data.sign_data || ""
        ).run();

        return Response.json({ success: true, reg_no: regNo });
      } catch (err) {
        return Response.json({ success: false, error: err.message }, { status: 500 });
      }
    }

    // 4. बाकी सभी पेज दिखाएं
    return env.ASSETS.fetch(request);
  }
};