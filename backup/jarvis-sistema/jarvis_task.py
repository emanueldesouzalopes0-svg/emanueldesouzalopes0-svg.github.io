#!/usr/bin/env python3
import pathlib, json, subprocess, sys, http.client

BASE_DIR = pathlib.Path.home() / "jarvis-sistema"
AGENTS_DIR = BASE_DIR / "agents"
MEM_FILE = BASE_DIR / "JARVIS-MEMORY.md"
PONTE_JS = pathlib.Path.home() / "groq-ponte" / "ponte.js"
PONTE_JARVIS_JS = BASE_DIR / "ponte-jarvis.js"

def check_file(path: pathlib.Path, needle: str) -> bool:
    try:
        return needle in path.read_text(encoding="utf8")
    except Exception as e:
        print(f"Erro ao ler {path}: {e}", file=sys.stderr)
        return False

def test_api(port: int, endpoint: str = "/") -> dict:
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    try:
        conn.request("GET", endpoint)
        resp = conn.getresponse()
        body = resp.read().decode(errors="ignore")
        return {"status": resp.status, "reason": resp.reason, "preview": body[:200]}
    except Exception as e:
        return {"error": str(e)}
    finally:
        conn.close()

def run_git_sync(repo_path: pathlib.Path) -> bool:
    try:
        subprocess.run(["git", "add", "."], cwd=str(repo_path), check=True, stdout=subprocess.DEVNULL)
        subprocess.run(["git", "commit", "-m", "jarvis-sync: auto sync after tests"], cwd=str(repo_path), check=False, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        subprocess.run(["git", "push"], cwd=str(repo_path), check=False, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return True
    except Exception as e:
        print(f"Git sync falhou em {repo_path}: {e}", file=sys.stderr)
        return False

def main():
    results = {
        "api_8080": test_api(8080),
        "api_8081": test_api(8081),
        "files": {
            "ponte_js_label_fixed": check_file(PONTE_JS, "<label"),
            "ponte_js_exists": PONTE_JS.is_file(),
            "ponte_jarvis_js_exists": PONTE_JARVIS_JS.is_file()
        },
        "git_sync": {
            "jarvis": run_git_sync(BASE_DIR),
            "groq_ponte": run_git_sync(pathlib.Path.home() / "groq-ponte"),
            "claude": run_git_sync(pathlib.Path.home() / "claude-sistema")
        }
    }
    print(json.dumps(results, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()