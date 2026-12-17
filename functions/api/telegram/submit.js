export async function onRequestPost(context) {
  const { request, env } = context;

  const headers = {
    "Content-Type": "application/json;charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, code: "invalid_url", message: "Invalid request body." }), {
      status: 400,
      headers
    });
  }

  const url = (body && body.url) ? String(body.url).trim() : "";
  if (!url) {
    return new Response(JSON.stringify({ ok: false, code: "invalid_url", message: "Missing Firebase URL." }), {
      status: 400,
      headers
    });
  }

  const token = env.TELEGRAM_BOT_TOKEN;
  const chatId = env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    return new Response(JSON.stringify({ ok: false, code: "not_configured" }), {
      status: 503,
      headers
    });
  }

  try {
    const telegramUrl = `https://api.telegram.org/bot${token}/sendMessage`;
    const resp = await fetch(telegramUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: `🔥 New Firebase link:\n${url}`
      })
    });

    const data = await resp.json();
    if (data && data.ok) {
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers
      });
    }
    return new Response(JSON.stringify({ ok: false, code: "telegram_failed" }), {
      status: 502,
      headers
    });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, code: "telegram_failed" }), {
      status: 502,
      headers
    });
  }
}