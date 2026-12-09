import os, subprocess, sys

def run(cmd):
    result = subprocess.run(cmd, shell=True, capture_output=True, text=True)
    return result.stdout.strip(), result.stderr.strip(), result.returncode

def curl_url(url):
    out, err, rc = run(f'curl -s -L {url}')
    if rc!=0:
        raise RuntimeError(f'Curl failed for {url}: {err}')
    return out

def write_file(path, content):
    with open(os.path.expanduser(path), 'w', encoding='utf-8') as f:
        f.write(content)

def ensure_status_route(js_path):
    content = open(os.path.expanduser(js_path), 'r', encoding='utf-8').read()
    if "app.get('/status'" not in content:
        route = "\napp.get('/status', (req, res) => {\n  res.setHeader('Access-Control-Allow-Origin', '*');\n  res.setHeader('Access-Control-Allow-Private-Network', 'true');\n  const uptime = process.uptime();\n  const ports = {8080: true, 8081: true};\n  const keys = require('./chaves.json');\n  const agents = require('./agents/agents.json');\n  res.json({uptime, ports, keys, agents});\n});\n"
        if 'module.exports' in content:
            parts = content.split('module.exports')
            content = parts[0] + route + '\nmodule.exports' + parts[1]
        else:
            content += route
        write_file(js_path, content)

def fix_html_typo(path):
    txt = open(os.path.expanduser(path), 'r', encoding='utf-8').read()
    txt = txt.replace('AUTO-RODíZIO', 'AUTO-RODÍZIO')
    write_file(path, txt)

def sync_to_claude(src, dst):
    run(f'cp -r {src} {dst}')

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
    urls = ['https://github.io', 'https://github.io']
    local_paths = ['~/site-hub/index.html', '~/site-hub/apis.html']
    for url, local in zip(urls, local_paths):
        content = curl_url(url)
        write_file(local, content)
    ensure_status_route('~/jarvis-sistema/ponte-jarvis.js')
    for p in local_paths:
        fix_html_typo(p)
    sync_to_claude('~/site-hub/', '~/claude-sistema/central-rymuro/')
    git_commit_push('~/site-hub', 'Auto update: sync remote links, status route, typo fix')
    print('Update completed successfully.')

if __name__=='__main__':
    try:
        main()
    except Exception as e:
        sys.stderr.write(str(e)+'\n')
        sys.exit(1)
