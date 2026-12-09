import pathlib, re, sys

def corrigir_e_validar():
    caminho = pathlib.Path('/data/data/com.termux/files/home/claude-sistema/central-rymuro/apis.html')
    conteudo = caminho.read_text(encoding='utf-8')
    # substitui abertura e fechamento incorretos
    conteudo_corrigido = re.sub(r'<laben\b', '<label', conteudo)
    conteudo_corrigido = re.sub(r'</laben>', '</label>', conteudo_corrigido)
    caminho.write_text(conteudo_corrigido, encoding='utf-8')
    # validação simples: garante que não existam mais tags "laben"
    if re.search(r'<laben|</laben>', conteudo_corrigido):
        print('Erro: ainda há tags <laben> no arquivo.')
    else:
        print('Correção concluída. Nenhuma tag <laben> encontrada.')

if __name__ == '__main__':
    corrigir_e_validar()