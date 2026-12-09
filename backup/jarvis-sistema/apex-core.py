#!/data/data/com.termux/files/usr/bin/python3
"""
APEX CORE v20 - Arquitetura Corporativa de Self-Healing & Gateway IA para Termux
Padroes aplicados: Atomic Write, AST/Node Validation, Circuit Breaker, 1-Hop Routing, Smoke Test.
"""
import ast
import datetime
import json
import os
import pathlib
import py_compile
import re
import shutil
import socket
import subprocess
import sys
import time
import urllib.request

HOME = pathlib.Path.home()
TMP_DIR = HOME / "tmp"
SYS_DIR = HOME / "jarvis-sistema"
PONTE_DIR = HOME / "groq-ponte"
BIN_DIR = HOME / ".local/bin"
SNAP_DIR = TMP_DIR / f"snapshot_{datetime.datetime.now().strftime('%Y%m%d_%H%M%S')}"

PONTE_JS = PONTE_DIR / "ponte.js"
JARVIS_BIN = BIN_DIR / "jarvis-exec"
LOG_FILE = TMP_DIR / "apex-core.log"
PONTE_LOG = TMP_DIR / "ponte-8080.log"


def log(level: str, msg: str) -> None:
    ts = datetime.datetime.now().strftime("%H:%M:%S")
    line = f"[{ts}] [{level}] {msg}"
    print(line, flush=True)
    TMP_DIR.mkdir(parents=True, exist_ok=True)
    with open(LOG_FILE, "a", encoding="utf-8") as f:
        f.write(line + "\n")


def atomic_write(target: pathlib.Path, content: str, validator: str = "none") -> bool:
    """Escreve de forma atomica com validacao AST/Node antes de substituir o arquivo real."""
    target.parent.mkdir(parents=True, exist_ok=True)
    tmp_file = target.with_name("." + target.stem + ".tmp" + target.suffix)
    tmp_file.write_text(content, encoding="utf-8")

    try:
        if validator == "python":
            ast.parse(content)
            py_compile.compile(str(tmp_file), doraise=True)
        elif validator == "node":
            res = subprocess.run(["node", "--check", str(tmp_file)], capture_output=True, text=True)
            if res.returncode != 0:
                raise SyntaxError(res.stderr.strip())
        os.replace(tmp_file, target)
        return True
    except Exception as exc:
        log("ERROR", f"Validacao ({validator}) falhou para {target.name}: {exc}")
        if tmp_file.exists():
            tmp_file.unlink()
        return False


def create_snapshot() -> None:
    """Cria backup transacional antes de alterar qualquer arquivo critico."""
    SNAP_DIR.mkdir(parents=True, exist_ok=True)
    for src in (PONTE_JS, JARVIS_BIN):
        if src.exists():
            shutil.copy2(src, SNAP_DIR / src.name)
    log("INFO", f"Snapshot salvo em {SNAP_DIR}")


def extract_groq_keys() -> list:
    """Recupera todas as chaves Groq validas (gsk_*) dos arquivos ou backups locais."""
    keys = []
    candidates = [
        PONTE_JS,
        PONTE_DIR / "chaves.json",
        TMP_DIR / "backup-pontes-404/ponte.js",
        HOME / "backup-termux/groq-ponte/ponte.js",
    ]
    for c in candidates:
        if c.exists():
            txt = c.read_text(encoding="utf-8", errors="ignore")
            for k in re.findall(r"gsk_[A-Za-z0-9]{20,}", txt):
                if k not in keys:
                    keys.append(k)
    return keys


def build_corporate_gateway(keys: list) -> str:
    """Gera o Gateway HTTP Node.js v24 com Circuit Breaker, CORS/PNA e compatibilidade Anthropic."""
    keys_json = json.dumps(keys)
    return f"""const http = require("http");
const https = require("https");

const GROQ_KEYS = {keys_json};
const COOLDOWN = new Map();
let keyIdx = 0;

function nextGroqKey() {{
  const now = Date.now();
  for (let i = 0; i < GROQ_KEYS.length; i++) {{
    const k = GROQ_KEYS[(keyIdx + i) % GROQ_KEYS.length];
    if ((COOLDOWN.get(k) || 0) <= now) {{
      keyIdx = (keyIdx + i + 1) % GROQ_KEYS.length;
      return k;
    }}
  }}
  return GROQ_KEYS[0] || "";
}}

function sendJson(res, code, obj) {{
  res.writeHead(code, {{
    "Content-Type": "application/json", "Accept": "application/json", "User-Agent": "Jarvis-Apex/20.0", "Accept": "application/json", "User-Agent": "Jarvis-Apex/20.0",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "*",
    "Access-Control-Allow-Private-Network": "true"
  }});
  res.end(JSON.stringify(obj));
}}

function callGroq(bodyObj, attempt = 0) {{
  return new Promise((resolve, reject) => {{
    const apiKey = nextGroqKey();
    if (!apiKey) return reject(new Error("Nenhuma chave GROQ configurada"));

    const msgs = [];
    if (bodyObj.system) {{
      const sysTxt = Array.isArray(bodyObj.system)
        ? bodyObj.system.map(s => s.text || "").join("\\n")
        : String(bodyObj.system);
      if (sysTxt.trim()) msgs.push({{ role: "system", content: sysTxt }});
    }}
    for (const m of (bodyObj.messages || [])) {{
      const content = Array.isArray(m.content)
        ? m.content.map(c => c.text || JSON.stringify(c)).join("\\n")
        : String(m.content || "");
      msgs.push({{ role: m.role === "assistant" ? "assistant" : "user", content }});
    }}

    const reqModel = (bodyObj.model && !String(bodyObj.model).startsWith("claude"))
      ? bodyObj.model
      : "llama-3.1-8b-instant";

    const payload = JSON.stringify({{
      model: reqModel,
      messages: msgs,
      max_tokens: Math.min(Number(bodyObj.max_tokens) || 1024, 4096),
      temperature: typeof bodyObj.temperature === "number" ? bodyObj.temperature : 0.2
    }});

    const req = https.request({{
      hostname: "api.groq.com",
      path: "/openai/v1/chat/completions",
      method: "POST",
      headers: {{
        "Content-Type": "application/json", "Accept": "application/json", "User-Agent": "Jarvis-Apex/20.0", "Accept": "application/json", "User-Agent": "Jarvis-Apex/20.0",
        "Authorization": "Bearer " + apiKey,
        "Content-Length": Buffer.byteLength(payload)
      }},
      timeout: 18000
    }}, (res) => {{
      let raw = "";
      res.on("data", chunk => raw += chunk);
      res.on("end", () => {{
        if (res.statusCode === 429 || res.statusCode === 401) {{
          COOLDOWN.set(apiKey, Date.now() + 45000);
          if (attempt < GROQ_KEYS.length) return resolve(callGroq(bodyObj, attempt + 1));
        }}
        if (res.statusCode >= 400) {{
          return reject(new Error("Groq HTTP " + res.statusCode + ": " + raw.slice(0, 180)));
        }}
        try {{
          const parsed = JSON.parse(raw);
          const text = parsed.choices?.[0]?.message?.content || "";
          resolve({{
            id: "msg_" + Date.now(),
            type: "message",
            role: "assistant",
            model: reqModel,
            content: [{{ type: "text", text }}],
            stop_reason: "end_turn",
            usage: {{ input_tokens: 100, output_tokens: Math.ceil(text.length / 4) }}
          }});
        }} catch (e) {{
          reject(e);
        }}
      }});
    }});

    req.on("timeout", () => {{ req.destroy(); reject(new Error("Groq timeout")); }});
    req.on("error", reject);
    req.write(payload);
    req.end();
  }});
}}

const server = http.createServer(async (req, res) => {{
  const cleanPath = new URL(req.url || "/", "http://127.0.0.1:8080/status.1").pathname;
  if (req.method === "OPTIONS") return sendJson(res, 204, {{}});
  if (cleanPath === "/status" || cleanPath === "/health") {{
    return sendJson(res, 200, {{
      online: true,
      porta: 8080,
      chaves_groq: GROQ_KEYS.length,
      mistral: "disabled",
      ts: new Date().toISOString()
    }});
  }}
  if (cleanPath.endsWith("/count_tokens")) return sendJson(res, 200, {{ input_tokens: 128 }});
  if (cleanPath.includes("/event_logging") || cleanPath.includes("/telemetry")) {{
    return sendJson(res, 200, {{ ok: true }});
  }}

  if (cleanPath === "/v1/messages" && req.method === "POST") {{
    let body = "";
    req.on("data", c => body += c);
    req.on("end", async () => {{
      try {{
        const data = JSON.parse(body || "{{}}");
        const out = await callGroq(data);
        sendJson(res, 200, out);
      }} catch (err) {{
        sendJson(res, 502, {{ type: "error", error: {{ type: "api_error", message: String(err.message || err) }} }});
      }}
    }});
    return;
  }}
  sendJson(res, 404, {{ error: "Rota nao encontrada: " + cleanPath }});
}});

process.on("uncaughtException", (e) => console.error("[GUARD]", e.message));
server.listen(8080, "127.0.0.1", () => {{
  console.log("8080 GATEWAY CORPORATIVO GROQ (" + GROQ_KEYS.length + " CHAVES ATIVAS) OK");
}});
"""


def port_open(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.8)
        return s.connect_ex(("127.0.0.1", port)) == 0


def restart_gateway() -> bool:
    subprocess.run(["pkill", "-f", "groq-ponte/ponte.js"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(0.6)
    with open(PONTE_LOG, "a", encoding="utf-8") as lf:
        subprocess.Popen(
            ["node", str(PONTE_JS)],
            cwd=str(PONTE_DIR),
            stdout=lf,
            stderr=subprocess.STDOUT,
            start_new_session=True,
        )
    for _ in range(15):
        if port_open(8080):
            return True
        time.sleep(0.3)
    return False


def main() -> None:
    log("STEP", "1/4 Criando snapshot transacional...")
    create_snapshot()

    keys = extract_groq_keys()
    if not keys:
        log("ERROR", "Nenhuma chave gsk_ encontrada nos arquivos locais!")
        sys.exit(1)
    log("INFO", f"2/4 {len(keys)} chaves Groq recuperadas (Mistral 100% removida).")

    gw_code = build_corporate_gateway(keys)
    if not atomic_write(PONTE_JS, gw_code, validator="node"):
        sys.exit(1)
    log("INFO", "3/4 Gateway Node.js validado com node --check e salvo atomicamente.")

    if not restart_gateway():
        log("ERROR", f"Falha ao subir porta 8080. Verifique {PONTE_LOG}")
        sys.exit(1)

    req = urllib.request.urlopen("http://127.0.0.1:8080/status", timeout=3)
    status = json.loads(req.read().decode("utf-8"))
    log("OK", f"4/4 Smoke Test 8080 APROVADO: {json.dumps(status)}")


if __name__ == "__main__":
    main()
