const http = require("http");
const https = require("https");

const GROQ_KEYS = ["CHAVE_OCULTA", "CHAVE_OCULTA", "CHAVE_OCULTA", "CHAVE_OCULTA", "CHAVE_OCULTA", "CHAVE_OCULTA"];
const COOLDOWN = new Map();
let keyIdx = 0;

function nextGroqKey() {
  const now = Date.now();
  for (let i = 0; i < GROQ_KEYS.length; i++) {
    const k = GROQ_KEYS[(keyIdx + i) % GROQ_KEYS.length];
    if ((COOLDOWN.get(k) || 0) <= now) {
      keyIdx = (keyIdx + i + 1) % GROQ_KEYS.length;
      return k;
    }
  }
  return GROQ_KEYS[0] || "";
}

function sendJson(res, code, obj) {
  res.writeHead(code, {
    "Content-Type": "application/json", "Accept": "application/json", "User-Agent": "Jarvis-Apex/20.0", "Accept": "application/json", "User-Agent": "Jarvis-Apex/20.0",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "*",
    "Access-Control-Allow-Private-Network": "true"
  });
  res.end(JSON.stringify(obj));
}

function callGroq(bodyObj, attempt = 0) {
  return new Promise((resolve, reject) => {
    const apiKey = nextGroqKey();
    if (!apiKey) return reject(new Error("Nenhuma chave GROQ configurada"));

    const msgs = [];
    if (bodyObj.system) {
      const sysTxt = Array.isArray(bodyObj.system)
        ? bodyObj.system.map(s => s.text || "").join("\n")
        : String(bodyObj.system);
      if (sysTxt.trim()) msgs.push({ role: "system", content: sysTxt });
    }
    for (const m of (bodyObj.messages || [])) {
      const content = Array.isArray(m.content)
        ? m.content.map(c => c.text || JSON.stringify(c)).join("\n")
        : String(m.content || "");
      msgs.push({ role: m.role === "assistant" ? "assistant" : "user", content });
    }

    const reqModel = ((bodyObj.groq_model || bodyObj.model) && !String((bodyObj.groq_model || bodyObj.model)).startsWith("claude"))
      ? (bodyObj.groq_model || bodyObj.model)
      : "openai/gpt-oss-120b";

    const payload = JSON.stringify({
      model: reqModel,
      messages: msgs,
       max_tokens: Math.min(Number(bodyObj.max_tokens) || 1024, 4096),
      temperature: typeof bodyObj.temperature === "number" ? bodyObj.temperature : 0.2
    });

    const req = https.request({
      hostname: "api.groq.com",
      path: "/openai/v1/chat/completions",
      method: "POST",
      headers: {
        "Content-Type": "application/json", "Accept": "application/json", "User-Agent": "Jarvis-Apex/20.0", "Accept": "application/json", "User-Agent": "Jarvis-Apex/20.0",
        "Authorization": "Bearer " + apiKey,
        "Content-Length": Buffer.byteLength(payload)
      },
      timeout: 18000
    }, (res) => {
      let raw = "";
      res.on("data", chunk => raw += chunk);
      res.on("end", () => {
        if (res.statusCode === 429 || res.statusCode === 401) {
          COOLDOWN.set(apiKey, Date.now() + 45000);
          if (attempt < GROQ_KEYS.length) return resolve(callGroq(bodyObj, attempt + 1));
        }
        if (res.statusCode >= 400) {
          return reject(new Error("Groq HTTP " + res.statusCode + ": " + raw.slice(0, 180)));
        }
        try {
          const parsed = JSON.parse(raw);
          const text = parsed.choices?.[0]?.message?.content || "";
          resolve({
            id: "msg_" + Date.now(),
            type: "message",
            role: "assistant",
            model: reqModel,
            content: [{ type: "text", text }],
            stop_reason: "end_turn",
            usage: { input_tokens: 100, output_tokens: Math.ceil(text.length / 4) }
          });
        } catch (e) {
          reject(e);
        }
      });
    });

    req.on("timeout", () => { req.destroy(); reject(new Error("Groq timeout")); });
    req.on("error", reject);
    req.write(payload);
    req.end();
  });
}

const server = http.createServer(async (req, res) => {
  const cleanPath = new URL(req.url || "/", "http://127.0.0.1:8080/status.1").pathname;
  if (req.method === "OPTIONS") return sendJson(res, 204, {});
  if (cleanPath === "/status" || cleanPath === "/health") {
    return sendJson(res, 200, {
      online: true,
      porta: 8080,
      chaves_groq: GROQ_KEYS.length,
      mistral: "disabled",
      ts: new Date().toISOString()
    });
  }
  if (cleanPath.endsWith("/count_tokens")) return sendJson(res, 200, { input_tokens: 128 });
  if (cleanPath.includes("/event_logging") || cleanPath.includes("/telemetry")) {
    return sendJson(res, 200, { ok: true });
  }

  if (cleanPath === "/v1/messages" && req.method === "POST") {
    let body = "";
    req.on("data", c => body += c);
    req.on("end", async () => {
      try {
        const data = JSON.parse(body || "{}");
        const out = await callGroq(data);
        sendJson(res, 200, out);
      } catch (err) {
        sendJson(res, 502, { type: "error", error: { type: "api_error", message: String(err.message || err) } });
      }
    });
    return;
  }
  sendJson(res, 404, { error: "Rota nao encontrada: " + cleanPath });
});

process.on("uncaughtException", (e) => console.error("[GUARD]", e.message));
server.listen(8080, "127.0.0.1", () => {
  console.log("8080 GATEWAY CORPORATIVO GROQ (" + GROQ_KEYS.length + " CHAVES ATIVAS) OK");
});
