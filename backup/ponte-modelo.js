const http = require("http"), https = require("https"), fs = require("fs"), path = require("path");
const CF = path.join(process.env.HOME, ".config", "jarvis-vault", "keys.json");
const lk = () => {
  try {
    const d = JSON.parse(fs.readFileSync(CF, "utf8"));
    return {
      groq: Array.isArray(d.groq) ? d.groq : [],
      mistral: Array.isArray(d.mistral) ? d.mistral : []
    };
  } catch {
    return { groq: [], mistral: [] };
  }
};
const sk = d => fs.writeFileSync(CF, JSON.stringify(d, null, 2));
let idxG = 0, idxM = 0;
const GUILD = ["Planner(20B)", "Scribe(20B)", "Coder(Devstral/120B)", "Critic(20B)", "Chronicler(20B)", "Scout(20B)"];

function reqProvider(host, apiPath, k, m, ms, sys, mt, jm) {
  return new Promise((res, rej) => {
    const a = [];
    let st = sys ? String(sys) : "";
    if (jm && !/json/i.test(st)) st += "\nResponda em JSON valido.";
    if (st) a.push({ role: "system", content: st });
    for (const x of ms || []) {
      let t = Array.isArray(x.content) ? x.content.map(i => i.text || "").join("\n") : String(x.content || "");
      if (jm && !/json/i.test(t)) t += "\n(Saida: JSON)";
      a.push({ role: x.role === "assistant" ? "assistant" : "user", content: t });
    }
    const p = { model: m, messages: a, max_tokens: mt || 2048, temperature: jm ? 0.1 : 0.35 };
    if (jm) p.response_format = { type: "json_object" };
    const b = JSON.stringify(p);
    const r = https.request({
      hostname: host,
      path: apiPath,
      method: "POST",
      timeout: 30000,
      headers: {
        "Authorization": "Bearer " + k,
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(b)
      }
    }, s => {
      let w = "";
      s.on("data", c => w += c);
      s.on("end", () => {
        if (s.statusCode !== 200) return rej(new Error("HTTP " + s.statusCode + ": " + w.slice(0, 180)));
        try { res(JSON.parse(w).choices[0].message.content); } catch (e) { rej(e); }
      });
    });
    r.on("timeout", () => { r.destroy(); rej(new Error("Timeout")); });
    r.on("error", rej);
    r.write(b);
    r.end();
  });
}

async function callPool(ms, sys, mt, jm, pref) {
  const d = lk();
  const isMistralPref = pref && /^(devstral|codestral|mistral)/i.test(pref);
  let le = null;

  if (isMistralPref && d.mistral.length) {
    const mModels = [pref, "codestral-latest", "mistral-small-latest"];
    for (const m of mModels) {
      for (let i = 0; i < d.mistral.length; i++) {
        const k = d.mistral[(idxM + i) % d.mistral.length];
        try {
          const t = await reqProvider("api.mistral.ai", "/v1/chat/completions", k, m, ms, sys, mt, jm);
          idxM = (idxM + i + 1) % d.mistral.length;
          return { text: t, model: "mistral/" + m };
        } catch (e) { le = e; }
      }
    }
  }

  if (d.groq.length) {
    const gModels = (pref && !isMistralPref)
      ? [pref, "qwen/qwen3-32b", "llama-3.3-70b-versatile", "openai/gpt-oss-120b", "openai/gpt-oss-20b"]
      : ["qwen/qwen3-32b", "llama-3.3-70b-versatile", "openai/gpt-oss-120b", "openai/gpt-oss-20b"];
    for (const m of gModels) {
      for (let i = 0; i < d.groq.length; i++) {
        const k = d.groq[(idxG + i) % d.groq.length];
        try {
          const t = await reqProvider("api.groq.com", "/openai/v1/chat/completions", k, m, ms, sys, mt, jm);
          idxG = (idxG + i + 1) % d.groq.length;
          return { text: t, model: m };
        } catch (e) { le = e; }
      }
    }
  }

  if (d.mistral.length) {
    for (const m of ["codestral-latest", "mistral-small-latest"]) {
      for (let i = 0; i < d.mistral.length; i++) {
        const k = d.mistral[(idxM + i) % d.mistral.length];
        try {
          const t = await reqProvider("api.mistral.ai", "/v1/chat/completions", k, m, ms, sys, mt, jm);
          idxM = (idxM + i + 1) % d.mistral.length;
          return { text: t, model: "mistral/" + m };
        } catch (e) { le = e; }
      }
    }
  }

  throw le || new Error("Falha em todas as chaves Groq e Mistral");
}

http.createServer(async (q, s) => {
  s.setHeader("Access-Control-Allow-Origin", "*");
  s.setHeader("Access-Control-Allow-Headers", "*");
  s.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  if (q.method === "OPTIONS") { s.writeHead(200); return s.end(); }
  let b = "";
  q.on("data", c => b += c);
  q.on("end", async () => {
    const sd = (c, o) => { s.writeHead(c, { "Content-Type": "application/json" }); s.end(JSON.stringify(o)); };
    if (q.url === "/health" || q.url === "/status") {
      const d = lk();
      return sd(200, { ok: true, ponte: "HUB-8080", groq: d.groq.length, mistral: d.mistral.length, guilda: GUILD });
    }
    if (q.url === "/add-key" && q.method === "POST") {
      try {
        const j = JSON.parse(b || "{}"), k = (j.key || "").trim(), d = lk();
        if (k.startsWith("gsk_") && !d.groq.includes(k)) d.groq.push(k);
        else if (k && !d.mistral.includes(k)) d.mistral.push(k);
        sk(d);
        return sd(200, { ok: true, msg: "Salva!", groq: d.groq.length, mistral: d.mistral.length });
      } catch (e) { return sd(400, { ok: false, msg: e.message }); }
    }
    if (q.url === "/v1/squad" && q.method === "POST") {
      try {
        const j = JSON.parse(b || "{}"), task = String(j.task || "");
        const pl = await callPool([{ role: "user", content: "Plano tecnico curto (max 5 linhas) para: " + task }], "Voce e o Planner da Guilda.", 350, false, "openai/gpt-oss-20b");
        const cd = await callPool([{ role: "user", content: "MISSAO: " + task + "\nPLANO: " + pl.text + "\nCONTEXTO: " + String(j.context || "").slice(0, 2200) }], "Voce e o Coder Puro. Entregue solucao cirurgica e direta.", 2200, false, "codestral-latest");
        const cr = await callPool([{ role: "user", content: "Revise rapidamente se ha bugs ou falhas nesta solucao:\n" + cd.text.slice(0, 2200) }], "Voce e o Critic Auditor. Liste apenas correcoes necessarias ou diga APROVADO.", 350, false, "openai/gpt-oss-20b");
        return sd(200, { ok: true, planner: pl.text, coder: cd.text, critic: cr.text });
      } catch (e) { return sd(502, { error: e.message }); }
    }
    if (q.url === "/v1/messages" && q.method === "POST") {
      try {
        const j = JSON.parse(b || "{}");
        let msgs = Array.isArray(j.messages) ? j.messages : [];
        const rawLen = JSON.stringify(msgs).length;
        if (rawLen > 5500 && !j.json_mode) {
          const comp = await callPool([{ role: "user", content: "Comprima este contexto tecnico mantendo nomes de arquivos, erros e portas em ate 1500 caracteres:\n" + JSON.stringify(msgs).slice(0, 9000) }], "Voce e o Scribe Compressor.", 600, false, "openai/gpt-oss-20b");
          msgs = [{ role: "user", content: "[CONTEXTO COMPRIMIDO PELO SCRIBE]:\n" + comp.text }];
        }
        const r = await callPool(msgs, j.system, j.max_tokens, Boolean(j.json_mode), j.groq_model);
        return sd(200, { id: "msg_g", model: r.model, type: "message", role: "assistant", content: [{ type: "text", text: r.text }] });
      } catch (e) { return sd(502, { error: "Falha: " + e.message }); }
    }
    sd(404, { error: "404" });
  });
}).listen(8080, "0.0.0.0", () => console.log("8080 MULTI-CLOUD (6 GROQ + 4 MISTRAL) OK"));
