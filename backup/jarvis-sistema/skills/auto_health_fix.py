import os, json, subprocess, socket, sys

def check_port(port):
    try:
        with socket.create_connection(("127.0.0.1", port), timeout=2):
            return True
    except Exception:
        return False

def http_health(port):
    try:
        result = subprocess.run(["curl","-s","-o","/dev/null","-w","%{http_code}",f"http://127.0.0.1:{port}/health"], capture_output=True, text=True, timeout=5)
        return result.stdout.strip()
    except Exception:
        return None

def validate_python(file_path):
    try:
        subprocess.run([sys.executable, "-m", "py_compile", file_path], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return True
    except subprocess.CalledProcessError:
        return False

report = {
    "ports": {
        "8080": {"tcp": check_port(8080), "http_status": http_health(8080)},
        "8081": {"tcp": check_port(8081), "http_status": http_health(8081)}
    },
    "syntax": {}
}

for base in [os.path.expanduser("~/.local/bin"), os.path.expanduser("~/jarvis-sistema/skills")]:
    for root, _, files in os.walk(base):
        for f in files:
            path = os.path.join(root, f)
            if f.endswith('.py'):
                report["syntax"][path] = {"python_compile": validate_python(path)}
            elif f.endswith('.sh'):
                try:
                    subprocess.run(["bash","-n",path], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                    ok = True
                except subprocess.CalledProcessError:
                    ok = False
                report["syntax"][path] = {"bash_syntax": ok}

print(json.dumps(report, indent=2))
