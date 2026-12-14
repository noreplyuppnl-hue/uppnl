export async function onRequestPost(context) {
  try {
    const data = await context.request.json();

    if (data.action === "list") {
      if (data.password !== "admin123") {
        return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
      }
      const { results } = await context.env.DB.prepare(
        "SELECT * FROM applications ORDER BY id DESC"
      ).all();
      return Response.json({ success: true, applications: results });
    }

    const countRes = await context.env.DB.prepare("SELECT COUNT(*) as total FROM applications").first();
    const nextNum = 1001 + (countRes?.total || 0);
    const regNo = `REG2026${nextNum}`;

    await context.env.DB.prepare(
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