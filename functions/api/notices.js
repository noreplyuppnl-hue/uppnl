export async function onRequestGet(context) {
  try {
    const { results } = await context.env.DB.prepare(
      "SELECT * FROM notices ORDER BY id DESC LIMIT 20"
    ).all();
    return Response.json({ success: true, notices: results });
  } catch (err) {
    return Response.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function onRequestPost(context) {
  try {
    const data = await context.request.json();
    if (data.password !== "admin123") {
      return Response.json({ success: false, error: "गलत एडमिन पासवर्ड" }, { status: 401 });
    }

    if (data.action === "delete") {
      await context.env.DB.prepare("DELETE FROM notices WHERE id = ?").bind(data.id).run();
      return Response.json({ success: true });
    }

    await context.env.DB.prepare(
      "INSERT INTO notices (title, link, is_new) VALUES (?, ?, ?)"
    ).bind(data.title, data.link || "#", data.is_new ? 1 : 0).run();

    return Response.json({ success: true });
  } catch (err) {
    return Response.json({ success: false, error: err.message }, { status: 500 });
  }
}