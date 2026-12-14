export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. Notices API
    if (url.pathname === "/api/notices") {
      if (request.method === "GET") {
        try {
          const { results } = await env.DB.prepare(
            "SELECT * FROM notices ORDER BY id DESC LIMIT 20"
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
          ).bind(data.title, data.link || "#", data.is_new ? 1 : 0).run();
          return Response.json({ success: true });
        } catch (err) {
          return Response.json({ success: false, error: err.message }, { status: 500 });
        }
      }
    }

    // 2. Apply API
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
          `INSERT INTO applications (reg_no, full_name, father_name, mobile, email, scheme_name, district, state) 
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          regNo,
          data.full_name,
          data.father_name,
          data.mobile,
          data.email || "",
          data.scheme_name,
          data.district,
          data.state
        ).run();

        return Response.json({ success: true, reg_no: regNo });
      } catch (err) {
        return Response.json({ success: false, error: err.message }, { status: 500 });
      }
    }

    // 3. बाकी सभी पेज (index.html, admin.html) दिखाएं
    return env.ASSETS.fetch(request);
  }
};