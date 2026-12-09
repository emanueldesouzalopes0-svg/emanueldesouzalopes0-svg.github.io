import pathlib, re, sys
file_path = pathlib.Path('/data/data/com.termux/files/home/claude-sistema/central-rymuro/apis.html')
content = file_path.read_text(encoding='utf-8')
new_content = re.sub(r'<laben>', '<label>', content)
new_content = re.sub(r'</laben>', '</label>', new_content)
if content == new_content:
    print('Nenhuma correção necessária.')
else:
    file_path.write_text(new_content, encoding='utf-8')
    print('Tag corrigida e arquivo salvo em', file_path)