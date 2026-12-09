import os, subprocess, json

BASE_DIR = os.path.expanduser('~/')

# 1. Ensure GET /status route in ponte-jarvis.js
ponte_path = os.path.join(BASE_DIR, 'jarvis-sistema', 'ponte-jarvis.js')
with open(ponte_path, 'r', encoding='utf-8') as f:
    content = f.read()

if 'app.get("/status"' not in content:
    route = "\napp.get('/status', (req, res) => {\n  const uptime = process.uptime();\n  const ports = {port8080: 8080, port8081: 8081};\n  const agentCount = require('./agents_count'); // assume this module returns count\n  res.set('Access-Control-Allow-Origin', '*');\n  res.json({uptime, ports, agentCount});\n});\n"
    content += route
    with open(ponte_path, 'w', encoding='utf-8') as f:
        f.write(content)
    print('Added /status route to ponte-jarvis.js')
else:
    print('GET /status route already present')

# 2. Update index.html and apis.html URLs
for html_file in ['index.html', 'apis.html']:
    path = os.path.join(BASE_DIR, 'claude-sistema', 'central-rymuro', html_file)
    with open(path, 'r', encoding='utf-8') as f:
        data = f.read()
    new_data = data.replace('http://127.0.0.1:8080/status', 'http://127.0.0.1:8081/status')
    if new_data != data:
        with open(path, 'w', encoding='utf-8') as f:
            f.write(new_data)
        print(f'Updated URLs in {html_file}')
    else:
        print(f'No URL changes needed in {html_file}')

# 3. Validate JS with node --check
check_cmd = ['node', '--check', ponte_path]
result = subprocess.run(check_cmd, capture_output=True, text=True)
if result.returncode != 0:
    print('Node check failed:', result.stderr)
    raise SystemExit(1)
print('Node check passed')

# 4. Copy index.html and apis.html to site-hub
site_hub = os.path.join(BASE_DIR, 'site-hub')
os.makedirs(site_hub, exist_ok=True)
for html_file in ['index.html', 'apis.html']:
    src = os.path.join(BASE_DIR, 'claude-sistema', 'central-rymuro', html_file)
    dst = os.path.join(site_hub, html_file)
    subprocess.run(['cp', src, dst])
    print(f'Copied {html_file} to site-hub')

# 5. Git add, commit, push
repo_dir = os.path.join(BASE_DIR, 'claude-sistema')
subprocess.run(['git', '-C', repo_dir, 'add', 'index.html', 'apis.html'], check=True)
commit_msg = 'Update API status route and URLs'
subprocess.run(['git', '-C', repo_dir, 'commit', '-m', commit_msg], check=True)
subprocess.run(['git', '-C', repo_dir, 'push'], check=True)
print('Git commit and push completed')
