#!/usr/bin/env python3
import subprocess, json, sys
from pathlib import Path
import urllib.request

def check_health(port):
    url = f'http://127.0.0.1:{port}/health'
    try:
        with urllib.request.urlopen(url, timeout=5) as resp:
            return resp.read().decode()
    except Exception as e:
        return f'Error: {e}'

def run_cmd(cmd, cwd=None):
    result = subprocess.run(cmd, shell=True, cwd=cwd, capture_output=True, text=True)
    return (result.stdout + result.stderr).strip()

def main():
    # Diretórios base
    home = Path.home()
    ponte_js = home/'groq-ponte'/'ponte.js'
    ponte_jarvis_js = home/'jarvis-sistema'/'ponte-jarvis.js'
    jarvis_brain_dir = home/'jarvis-sistema'/'jarvis-brain'

    # 1. Verificar rotas de saúde
    health = {str(p): check_health(p) for p in (8080, 8081)}

    # 2. Lint dos arquivos críticos
    lint_cmd = 'jarvis-brain lint'
    lint_targets = [ponte_js, ponte_jarvis_js]
    lint_results = {}
    for target in lint_targets:
        if target.is_file():
            lint_results[str(target)] = run_cmd(f"{lint_cmd} {target}")
        else:
            lint_results[str(target)] = 'Arquivo não encontrado.'

    # 3. Build do índice do Jarvis‑Brain
    build_output = run_cmd('jarvis-brain build')

    # 4. Sincronizar repositório
    sync_output = run_cmd('jarvis-sync')

    # 5. Backup duplo
    backup_output = run_cmd('salvar-backup')

    # 6. Relatório consolidado
    report = {
        'health': health,
        'lint': lint_results,
        'build': build_output,
        'sync': sync_output,
        'backup': backup_output
    }
    print(json.dumps(report, ensure_ascii=False, indent=2))

if __name__ == '__main__':
    main()