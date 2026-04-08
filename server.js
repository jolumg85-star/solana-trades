// ============================================
// TradingView → Telegram Webhook Server
// Para estrategia SOL 4H Long+Short
// ============================================
// Despliega en Railway, Render, Fly.io, etc.
// ============================================

const http = require("http");
const https = require("https");

// ── Configuración ──────────────────────────
// Opciones para configurar:
//   1. Variables de entorno (recomendado en producción)
//   2. Editar directamente aquí abajo
const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN || "TU_TOKEN_AQUI";
const CHAT_ID = process.env.CHAT_ID || "TU_CHAT_ID_AQUI";
const PORT = process.env.PORT || 3000;
const SECRET = process.env.WEBHOOK_SECRET || ""; // Opcional: clave secreta para verificar origen

// ── Enviar mensaje a Telegram ──────────────
function sendTelegram(text) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({
      chat_id: CHAT_ID,
      text: text,
      parse_mode: "HTML",
    });

    const options = {
      hostname: "api.telegram.org",
      path: `/bot${TELEGRAM_TOKEN}/sendMessage`,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(payload),
      },
    };

    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        if (res.statusCode === 200) {
          console.log("✅ Mensaje enviado a Telegram");
          resolve(data);
        } else {
          console.error("❌ Error Telegram:", res.statusCode, data);
          reject(new Error(`Telegram error: ${res.statusCode}`));
        }
      });
    });

    req.on("error", reject);
    req.write(payload);
    req.end();
  });
}

// ── Formatear mensaje ──────────────────────
function formatMessage(body) {
  const now = new Date().toLocaleString("es-ES", { timeZone: "Europe/Madrid" });

  // Si el body es un string simple (mensaje de alerta de TradingView)
  if (typeof body === "string") {
    return `🔔 <b>Alerta SOL 4H</b>\n\n${body}\n\n🕐 ${now}`;
  }

  // Si es JSON estructurado
  const action = body.action || body.message || "Sin detalle";
  const price = body.price || body.close || "—";
  const sl = body.sl || body.stop || "—";

  let emoji = "🔔";
  if (action.includes("LARGO")) emoji = "🟢";
  if (action.includes("CORTO")) emoji = "🔴";
  if (action.includes("CERRAR")) emoji = "🟡";

  let msg = `${emoji} <b>${action}</b>\n`;
  msg += `\n💰 Precio: <code>${price}</code>`;
  if (sl !== "—") msg += `\n🛑 Stop Loss: <code>${sl}</code>`;
  msg += `\n🕐 ${now}`;

  return msg;
}

// ── Servidor HTTP ──────────────────────────
const server = http.createServer(async (req, res) => {
  // Health check
  if (req.method === "GET" && req.url === "/") {
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("SOL 4H Webhook activo ✅");
    return;
  }

  // Solo aceptar POST en /webhook
  if (req.method !== "POST" || req.url !== "/webhook") {
    res.writeHead(404);
    res.end("Not found");
    return;
  }

  // Verificar secreto (opcional)
  if (SECRET && req.headers["x-webhook-secret"] !== SECRET) {
    console.warn("⚠️ Secreto incorrecto, ignorando petición");
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  // Leer body
  let rawBody = "";
  req.on("data", (chunk) => (rawBody += chunk));
  req.on("end", async () => {
    console.log("📨 Alerta recibida:", rawBody);

    try {
      // Intentar parsear como JSON, si falla usar como texto
      let body;
      try {
        body = JSON.parse(rawBody);
      } catch {
        body = rawBody;
      }

      const message = formatMessage(body);
      await sendTelegram(message);

      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
    } catch (err) {
      console.error("❌ Error:", err.message);
      res.writeHead(500);
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
  });
});

server.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════╗
║   SOL 4H → Telegram Webhook Server       ║
║   Puerto: ${String(PORT).padEnd(33)}║
║   Endpoint: /webhook                      ║
╚═══════════════════════════════════════════╝
  `);
});
