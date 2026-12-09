#!/data/data/com.termux/files/usr/bin/python3
import ast, json, pathlib, re, subprocess, sys

def auditar(alvo):
    p = pathlib.Path(alvo).expanduser()
    if not p.exists(): return {"ok": False, "erro": "nao existe"}
    txt = p.read_text(errors="ignore")
    if not txt.strip(): return {"ok": False, "erro": "arquivo vazio"}
    first = txt.splitlines()[0]
    if str(p).endswith(".py") or (first.startswith("#!") and "python" in first):
        try:
            ast.parse(txt)
            return {"ok": True, "tipo": "python", "linhas": len(txt.splitlines())}
        except SyntaxError as e:
            return {"ok": False, "tipo": "python", "linha": e.lineno, "erro": e.msg}
    if str(p).endswith(".js"):
        r = subprocess.run(["node", "--check", str(p)], capture_output=True, text=True)
        return {"ok": r.returncode == 0, "tipo": "js", "erro": r.stderr.strip()}
    if str(p).endswith(".html"):
        scs = re.findall(r"<script[^>]*>([\s\S]*?)</script>", txt, re.I)
        return {"ok": True, "tipo": "html", "scripts": len(scs)}
    return {"ok": True, "tipo": "outro"}

if __name__ == "__main__":
    alvos = sys.argv[1:] or [
        "~/.local/bin/jarvis",
        "~/.local/bin/jarvis-exec",
        "~/groq-ponte/ponte.js",
        "~/jarvis-sistema/ponte-jarvis.js",
        "~/site-hub/index.html",
        "~/site-hub/apis.html",
    ]
    res = {a: auditar(a) for a in alvos}
    print(json.dumps(res, indent=2, ensure_ascii=False))
