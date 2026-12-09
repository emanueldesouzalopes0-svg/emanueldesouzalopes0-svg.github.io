import os, subprocess, json, time, socket, pathlib, sys

def run(cmd):
    result = subprocess.run(cmd, shell=True, capture_output=True, text=True)
    return result.stdout.strip(), result.stderr.strip(), result.returncode

def curl_url(url):
    out, err, rc = run(f'curl -s -L {url}')
    if rc!=0:
        raise RuntimeError(f'Curl failed for {url}: {err}')
    return out

def read_file(path):
    with open(os.path.expanduser(path), 'r', encoding='utf-8') as f:
        return f.read()

def write_file(path, content):
    with open(os.path.expanduser(path), 'w', encoding='utf-8') as f:
        f.write(content)

def ensure_status_route(js_path):
    content = read_file(js_path)
    route_snippet = "\napp.get('/status', (req, res) => {\n  res.setHeader('Access-Control-Allow-Origin', '*');\n  res.setHeader('Access-Control-Allow-Private-Network', 'true');\n  const uptime = process.uptime();\n  const ports = {8080: true, 8081: true};\n  const keys = require('./chaves.json');\n  const agents = require('./agents/agents.json');\n  res.json({uptime, ports, keys, agents});\n});\n"
    if '/status' not in content:
        # Append before module.exports or at end
        if 'module.exports' in content:
            parts = content.split('module.exports')
            content = parts[0] + route_snippet + '\nmodule.exports' + parts[1]
        else:
            content += route_snippet
        write_file(js_path, content)

def fix_html_typo(path):
    txt = read_file(path)
    txt = txt.replace('AUTO-RODíZIO', 'AUTO-RODÍZIO')
    write_file(path, txt)

def sync_to_claude(src, dst):
    run(f'cp -r {src} {dst}')

def node_check(path):
    out, err, rc = run(f'node --check {path}')
    if rc!=0:
        raise RuntimeError(f'Node check failed for {path}: {err}')

def git_commit_push(repo_path, message):
    cmds = [
        f'cd {repo_path} && git add .',
        f'cd {repo_path} && git commit -m "{message}"',
        f'cd {repo_path} && git push'
    ]
    for c in cmds:
        out, err, rc = run(c)
        if rc!=0 and 'nothing to commit' not in err:
            raise RuntimeError(f'Git command failed: {c}\n{err}')

def main():
    # 1. Verify remote links
    urls = ['https://github.io','https://github.io']
    remote_contents = [curl_url(u) for u in urls]
    local_paths = ['~/site-hub/index.html','~/site-hub/apis.html']
    local_contents = [read_file(p) for p in local_paths]
    for i,(rc,lc) in enumerate(zip(remote_contents, local_contents)):
        if rc.strip()!=lc.strip():
            print(f'Content mismatch for {urls[i]} vs {local_paths[i]}')
        else:
            print(f'Content matches for {urls[i]}')
    # 2. Ensure GET /status route
    ensure_status_route('~/jarvis-sistema/ponte-jarvis.js')
    # 3. Update site-hub HTML files
    for p in local_paths:
        fix_html_typo(p)
    # Sync to claude-sistema
    sync_to_claude('~/site-hub/', '~/claude-sistema/central-rymuro/')
    # 4. Validate JS files with node
    js_files = ['~/site-hub/index.html','~/site-hub/apis.html']
    for jf in js_files:
        node_check(jf)
    # Git add, commit, push
    git_commit_push('~/site-hub', 'Auto update: sync remote links, fix status route, typo correction')
    # Final verification
    for u in urls:
        print('Final curl check:', u)
        print(curl_url(u)[:200])

if __name__=='__main__':
    try:
        main()
    except Exception as e:
        sys.stderr.write(str(e)+'\n')
        sys.exit(1)
