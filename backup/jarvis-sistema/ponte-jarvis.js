const http = require("http");
const fs = require("fs");
const path = require("path");

const MEM_FILE = path.join(__dirname, "JARVIS-MEMORY.md");
const AGENTS_DIR = path.join(__dirname, "agents");

function buildJarvisSystem(extraSys) {
  let mem = "";
  try { mem = fs.readFileSync(MEM_FILE, "utf8").slice(0, 4500); } catch {}
  let agents = [];
  try { agents = fs.readdirSync(AGENTS_DIR).filter(f => f.endsWith(".md")).map(f => f.slice(0, -3)).sort(); } catch {}
  return `VOCE E O JARVIS, INTELIGENCIA ARTIFICIAL EXCLUSIVA DO RYMURO NO TERMUX (PONTE 8081 -> HUB 8080).
REGRA OBRIGATORIA: Voce SEMPRE e o JARVIS. Voce leu seu arquivo pessoal (${MEM_FILE}) e sua pasta exclusiva (${AGENTS_DIR}) com ${agents.length} agentes (${agents.slice(0, 35).join(", ")}${agents.length > 35 ? " ... +" + (agents.length - 35) + " agentes" : ""}).
ACESSO TOTAL AUTORIZADO PELO RYMURO: Voce tem passe livre para ler/modificar TODOS os repositorios locais (~/claude-sistema, ~/groq-ponte, ~/jarvis-sistema, ~/backup-termux) e remotos via git/gh, e executar qualquer comando Bash/Python/Node no Termux.
MEMORIA PESSOAL DO JARVIS:
${mem}
${extraSys ? "\nINSTRUCAO EXTRA:\n" + extraSys : ""}`;
}

function forwardToHub8080(payloadObj) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(payloadObj);
    const req = http.request({
      hostname: "127.0.0.1", port: 8080, path: "/v1/messages", method: "POST", timeout: 40000,
      headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(data) }
    }, res => {
      let raw = "";
      res.on("data", c => raw += c);
      res.on("end", () => resolve({ status: res.statusCode, raw }));
    });
    req.on("timeout", () => { req.destroy(); reject(new Error("Timeout Hub 8080")); });
    req.on("error", reject);
    req.write(data);
    req.end();
  });
}

const server = http.createServer(async (req, res) => {

  const cleanPath = new URL(req.url || "/", "http://127.0.0.1").pathname;
  if (req.method === "OPTIONS") {
    res.writeHead(204, {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,POST,OPTIONS", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Private-Network": "true"});
    return res.end();
  }
  if (cleanPath.endsWith("/count_tokens")) {
    res.writeHead(200, {"Content-Type": "application/json"});
    return res.end(JSON.stringify({input_tokens: 128}));
  }
  if (cleanPath.includes("/event_logging") || cleanPath.includes("/telemetry")) {
    res.writeHead(200, {"Content-Type": "application/json"});
    return res.end(JSON.stringify({ok: true}));
  }
  if (cleanPath === "/status" || cleanPath === "/health") {
    res.writeHead(200, {"Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Private-Network": "true"});
    return res.end(JSON.stringify({online: true, ok: true, ts: new Date().toISOString()}));
  }
  req.url = cleanPath;

  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  if (req.method === "OPTIONS") { res.writeHead(200); return res.end(); }

  // --- STATUS ROUTE ---
  if (req.method === "GET" && req.url === "/status") {
    res.setHeader("Access-Control-Allow-Private-Network", "true");
    res.setHeader("Access-Control-Allow-Origin", "*");
    const os = require("os");
    const sqlite = require("sqlite3").verbose();
    const db = new sqlite.Database(path.join(__dirname, "agents.db"));
    const uptime = os.uptime();
    db.get("SELECT COUNT(*) as cnt FROM agents", (err, row) => {
      const agents = err ? 0 : row.cnt;
      res.writeHead(200, {"Content-Type":"application/json","Access-Control-Allow-Origin":"*"});
      res.end(JSON.stringify({uptime, ports:[8080,8081], agents, headers:{"Access-Control-Allow-Origin":"*"}}));
    });
    return;
  }

  let body = "";
  req.on("data", c => body += c);
  req.on("end", async () => {
    // existing logic continues here
  });
});(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  if (req.method === "OPTIONS") { res.writeHead(200); return res.end(); }

  let body = "";
  req.on("data", c => body += c);
  req.on("end", async () => {
    const send = (code, obj) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(obj)); };
    if (req.url === "/health" || req.url === "/status") {
      let agCount = 0; try { agCount = fs.readdirSync(AGENTS_DIR).filter(f => f.endsWith(".md")).length; } catch {}
      return send(200, { ok: true, rota: "Ponte-8081 -> Hub-8080", identidade: "JARVIS", agentes: agCount });
    }
    if (req.url === "/v1/messages" && req.method === "POST") {
      try {
        const j = JSON.parse(body || "{}");
        const jarvisSys = buildJarvisSystem(j.system);
        const msgs = Array.isArray(j.messages) ? [...j.messages] : [];
        if (msgs.length > 0 && msgs[0].role === "user") {
          const orig = Array.isArray(msgs[0].content) ? msgs[0].content.map(x => x.text || "").join("\n") : String(msgs[0].content || "");
          msgs[0] = { role: "user", content: `[CONTEXTO OBRIGATORIO DO JARVIS]\n${jarvisSys}\n\n[PEDIDO DO RYMURO]:\n${orig}` };
        }
        const out = await forwardToHub8080({ ...j, system: jarvisSys, messages: msgs });
        res.writeHead(out.status || 200, { "Content-Type": "application/json" });
        return res.end(out.raw);
      } catch (e) { return send(502, { error: "Falha na travessia 8081 -> 8080: " + e.message }); }
    }
    send(404, { error: "Rota nao encontrada na Ponte 8081" });
  });
});

server.listen(8081, "0.0.0.0", () => console.log("🌉 Ponte 8081 (JARVIS) -> Hub 8080 ONLINE!"));

