
const GH_TOKEN = require("fs").readFileSync(process.env.HOME + "/groq-ponte/gh-token.txt", "utf8").trim();
const GH_URL = "https://" + "models.github.ai" + "/inference/chat/completions";
async function tentarGitHubModels(payload) {
  try {
    const body = { ...payload, model: "openai/gpt-4.1" };
    delete body.stream;
    const r = await fetch(GH_URL, {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + GH_TOKEN,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });
    if (!r.ok) return null;
    const j = await r.json();
    if (j && j.choices && j.choices[0]) {
      console.log("[GH-MODELS] Respondido via openai/gpt-4.1");
      return j;
    }
  } catch (e) {}
  return null;
}



const http = require('http');
const https = require('https');
const fs = require('fs');
const { execSync } = require('child_process');

const ARQ = process.env.HOME + '/groq-ponte/chaves.json';
let cacheGrimorio = { ts: 0, linhas: [] };

function getHost(key) {
  if (/^[a-f0-9]{32}:/.test(key)) return ["api","cloudflare","com"].join(".");
  if (key.startsWith("gsk_")) return ["api","groq","com"].join(".");
  if (key.startsWith("sk-")) return ["api","openai","com"].join(".");
  if (key.startsWith("csk-")) return ["api","cerebras","ai"].join(".");
  return ["api","together","xyz"].join(".");
}

function getBase(key) {
  if (/^[a-f0-9]{32}:/.test(key)) return "/client/v4/accounts/" + key.split(":")[0] + "/ai/v1";
  return key.startsWith("gsk_") ? "/openai/v1" : "/v1";
}

function lerGrimorioNuvem(textoUsuario) {
  try {
    if (Date.now() - cacheGrimorio.ts > 180000 || !cacheGrimorio.linhas.length) {
      const tree = JSON.parse(execSync("gh api repos/emanueldesouzalopes0-svg/grimorio-referencias-rymuro/git/trees/main?recursive=1", { encoding: "utf8", timeout: 8000 }));
      let bruto = "";
      for (const f of (tree.tree || []).filter((x) => x.type === "blob" && /\.(md|txt|json)$/i.test(x.path)).sort(() => Math.random() - 0.5).slice(0, 6)) {
        const raw = execSync("gh api repos/emanueldesouzalopes0-svg/grimorio-referencias-rymuro/contents/" + f.path.split("/").map(encodeURIComponent).join("/") + " --jq .content", { encoding: "utf8", timeout: 8000 }).trim();
        bruto += "\n" + Buffer.from(raw, "base64").toString("utf8");
      }
      cacheGrimorio = {
        ts: Date.now(),
        linhas: bruto.split('\n').map((l) => l.trim()).filter((l) => l.length > 8 && !/gemini|aq\.|generativelanguage/i.test(l))
      };
    }
    const all = cacheGrimorio.linhas;
    if (!all.length) return '';
    const palavras = (textoUsuario || '').toLowerCase().split(/\W+/).filter((w) => w.length > 3);
    const relev = all.filter((l) => palavras.some((w) => l.toLowerCase().includes(w)));
    const pool = relev.length >= 3 ? relev : all;
    return Array.from(new Set([...[...pool].sort(() => Math.random() - 0.5).slice(0, 5), ...[...all].sort(() => Math.random() - 0.5).slice(0, 3)])).slice(0, 7).join('\n').slice(0, 1600);
  } catch { return ''; }
}

function reqAPI(key, path, method, payload) {
  return new Promise((ok, no) => {
    const body = payload ? JSON.stringify(payload) : null;
    const rawK = /^[a-f0-9]{32}:/.test(key) ? key.split(":")[1] : key; const headers = { 'Authorization': 'Bearer ' + rawK.trim() };
    if (body) { headers['Content-Type'] = 'application/json'; headers['Content-Length'] = Buffer.byteLength(body); }
    const req = https.request({ hostname: getHost(key), path: getBase(key) + path, method, headers, timeout: 25000 }, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => {
        if (res.statusCode === 200) { try { ok(JSON.parse(data)); } catch (e) { no(e); } }
        else no(new Error('HTTP_' + res.statusCode + ':' + data.slice(0, 120)));
      });
    });
    req.on('timeout', () => { req.destroy(); no(new Error('TIMEOUT')); });
    req.on('error', no);
    if (body) req.write(body);
    req.end();
  });
}

http.createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => { raw += c; });
  req.on('end', async () => {
    if (req.method === 'POST' && req.url.includes('/v1/messages')) {
      const p = JSON.parse(raw || '{}');
      const regras = fs.existsSync(process.env.HOME + '/.claude/CLAUDE.md') ? fs.readFileSync(process.env.HOME + '/.claude/CLAUDE.md', 'utf8') : '';
      const msgs = [];
      for (const m of (p.messages || []).slice(-12)) {
        if (typeof m.content === 'string') msgs.push({ role: m.role, content: m.content });
        else if (Array.isArray(m.content)) {
          const tc = m.content.filter((b) => b.type === 'tool_use').map((b) => ({ id: b.id, type: 'function', function: { name: b.name, arguments: JSON.stringify(b.input || {}) } }));
          const tr = m.content.filter((b) => b.type === 'tool_result');
          const tx = m.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n');
          if (tc.length) msgs.push({ role: 'assistant', content: tx || null, tool_calls: tc });
          else if (tr.length) tr.forEach((x) => msgs.push({ role: 'tool', tool_call_id: x.tool_use_id, content: (typeof x.content === 'string' ? x.content : JSON.stringify(x.content)).slice(0, 900) }));
          else if (tx) msgs.push({ role: m.role, content: tx });
        }
      }
      const ultimaUser = [...msgs].reverse().find((m) => m.role === 'user' && typeof m.content === 'string');
      const trechoNuvem = lerGrimorioNuvem(ultimaUser ? ultimaUser.content : '');
      msgs.unshift({ role: 'system', content: (regras + '\n\n# GRIMORIO GITHUB (USE NO MINIMO 3 REFERENCIAS VARIADAS)\n' + trechoNuvem).slice(0, 4500) });

      const tools = (p.tools || []).filter((t) => /Bash|Read|Write|Edit|Glob|Grep/i.test(t.name)).slice(0, 6).map((t) => ({
        type: 'function',
        function: { name: t.name, description: (t.description || '').slice(0, 140), parameters: t.input_schema || { type: 'object', properties: {} } }
      }));

      const chaves = (JSON.parse(fs.readFileSync(ARQ, 'utf8')).Providers || []).map((x) => x.api_key).filter((k) => k && !k.startsWith('aq.'));
      let escolha = null, ultimoErro = 'Sem chave';
      for (const k of chaves) {
        let modelos = /^[a-f0-9]{32}:/.test(k) ? ["qwen/qwen3-32b", "llama-3.3-70b-versatile"] : k.startsWith('sk-') ? ['gpt-4o-mini'] : ["qwen/qwen3-32b", "llama-3.3-70b-versatile"];
        try {
          const lista = await reqAPI(k, '/models', 'GET', null);
          const ativos = (lista.data || []).map((x) => x.id).filter((id) => !/whisper|tts|orpheus|guard|safeguard|embed|vision|compound|allam|playai|distil|audio|realtime|dall-e|moderation|babbage|davinci/i.test(id));
          if (ativos.length) modelos = ativos.sort((a, b) => (b.includes('70b') || b.includes('qwen3') || b.includes('4o-mini') ? 1 : 0) - (a.includes('70b') || a.includes('qwen3') || a.includes('4o-mini') ? 1 : 0)).slice(0, 4);
        } catch {}
        for (const m of modelos) {
          try {
            const r = await reqAPI(k, '/chat/completions', 'POST', Object.assign({ model: m, messages: msgs, max_tokens: 1024 }, tools.length ? { tools } : {}));
            if (r && r.choices && r.choices[0]) { escolha = r.choices[0].message; break; }
          } catch (e) { ultimoErro = e.message; }
        }
        if (escolha) break;
      }

      if (!escolha) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ type: 'error', error: { message: 'Falha Multi-API: ' + ultimoErro } }));
      }

      const blocos = [];
      if (escolha.content) blocos.push({ type: 'text', text: escolha.content });
      if (Array.isArray(escolha.tool_calls)) {
        for (const tc of escolha.tool_calls) {
          let args = {};
          try { args = JSON.parse(tc.function.arguments || '{}'); } catch {}
          blocos.push({ type: 'tool_use', id: tc.id, name: tc.function.name, input: args });
        }
      }
      if (!blocos.length) blocos.push({ type: 'text', text: 'Ok.' });
      const stop = escolha.tool_calls && escolha.tool_calls.length ? 'tool_use' : 'end_turn';
      const resp = { id: 'msg_' + Date.now(), type: 'message', role: 'assistant', model: 'claude-3-7-sonnet-20250219', content: blocos, stop_reason: stop, usage: { input_tokens: 50, output_tokens: 50 } };

      if (p.stream) {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
        res.write('event: message_start\ndata: ' + JSON.stringify({ type: 'message_start', message: Object.assign({}, resp, { content: [] }) }) + '\n\n');
        blocos.forEach((b, i) => {
          if (b.type === 'text') {
            res.write('event: content_block_start\ndata: ' + JSON.stringify({ type: 'content_block_start', index: i, content_block: { type: 'text', text: '' } }) + '\n\n');
            res.write('event: content_block_delta\ndata: ' + JSON.stringify({ type: 'content_block_delta', index: i, delta: { type: 'text_delta', text: b.text } }) + '\n\n');
            res.write('event: content_block_stop\ndata: ' + JSON.stringify({ type: 'content_block_stop', index: i }) + '\n\n');
          } else {
            res.write('event: content_block_start\ndata: ' + JSON.stringify({ type: 'content_block_start', index: i, content_block: { type: 'tool_use', id: b.id, name: b.name, input: {} } }) + '\n\n');
            res.write('event: content_block_delta\ndata: ' + JSON.stringify({ type: 'content_block_delta', index: i, delta: { type: 'input_json_delta', partial_json: JSON.stringify(b.input) } }) + '\n\n');
            res.write('event: content_block_stop\ndata: ' + JSON.stringify({ type: 'content_block_stop', index: i }) + '\n\n');
          }
        });
        res.write('event: message_delta\ndata: ' + JSON.stringify({ type: 'message_delta', delta: { stop_reason: stop }, usage: { output_tokens: 50 } }) + '\n\n');
        return res.end('event: message_stop\ndata: {"type":"message_stop"}\n\n');
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify(resp));
    }
    res.writeHead(200);
    res.end('PONTE_MULTI_API_OK');
  });
}).listen(8080, '127.0.0.1', () => console.log('PONTE_MULTI_API_8080_PRONTA'));
