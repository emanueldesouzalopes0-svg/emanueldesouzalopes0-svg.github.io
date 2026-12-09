import pathlib,re,subprocess

def replace_tag(file_path,pattern,repl):
    p=pathlib.Path(file_path).expanduser()
    if not p.is_file():
        return False
    txt=p.read_text(encoding='utf-8')
    new_txt=re.sub(pattern,repl,txt)
    if txt!=new_txt:
        p.write_text(new_txt,encoding='utf-8')
        return True
    return False

def validate_html(file_path):
    p=pathlib.Path(file_path).expanduser()
    txt=p.read_text(encoding='utf-8')
    open_tags=len(re.findall(r'<label[^>]*>',txt))
    close_tags=len(re.findall(r'</label>',txt))
    return open_tags==close_tags

def main():
    base=pathlib.Path('~/claude-sistema/central-rymuro').expanduser()
    apis_html=base/'apis.html'
    changed=False
    changed|=replace_tag(apis_html,r'<laben>','<label>')
    changed|=replace_tag(apis_html,r'</laben>','</label>')
    if changed:
        print('Tags corrigidas em',apis_html)
        if not validate_html(apis_html):
            print('Aviso: validação HTML falhou')
    for port in (8080,8081):
        try:
            res=subprocess.run(['curl','-s','-o','/dev/null','-w','%{http_code}',f'http://localhost:{port}/health'],capture_output=True,text=True,timeout=5)
            print(f'Port {port} health status:',res.stdout.strip())
        except Exception as e:
            print(f'Erro ao checar porta {port}:',e)
    subprocess.run(['jarvis-sync'],shell=True)
    subprocess.run(['salvar-backup'],shell=True)

if __name__=='__main__':
    main()