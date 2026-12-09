import subprocess, json

def curl_health(port):
    try:
        r = subprocess.run([
            "curl",
            "-s",
            "-o",
            "/dev/null",
            "-w",
            "%{http_code}",
            f"http://127.0.0.1:{port}/health"
        ], capture_output=True, text=True, timeout=5)
        return r.stdout.strip()
    except Exception as e:
        return f"error:{e}"

def run_jarvis_brain():
    try:
        r = subprocess.run([
            "jarvis-brain",
            "build"
        ], capture_output=True, text=True, timeout=120)
        return r.stdout.strip(), r.stderr.strip()
    except Exception as e:
        return "", f"error:{e}"

def main():
    statuses = {port: curl_health(port) for port in (8080, 8081)}
    out, err = run_jarvis_brain()
    summary = {
        "health": statuses,
        "jarvis_brain_build_stdout": out,
        "jarvis_brain_build_stderr": err
    }
    print(json.dumps(summary, ensure_ascii=False))

if __name__ == "__main__":
    main()