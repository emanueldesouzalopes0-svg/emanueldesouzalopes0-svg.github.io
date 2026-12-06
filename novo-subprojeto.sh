#!/data/data/com.termux/files/usr/bin/bash
set -e
NOME="${1:-projeto-extra}"
TITULO="${2:-Projeto Rymuro}"
DEST="$HOME/claude-sistema/site/$NOME"
mkdir -p "$DEST/assets"
cp -n "$HOME/claude-sistema/site/assets/estilo.css" "$DEST/assets/" 2>/dev/null || true
printf '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>%s</title><link rel="stylesheet" href="assets/estilo.css"></head><body><header><h1>%s</h1><span>24/7</span></header><div class="pill">PROJETO INDEPENDENTE ONLINE</div></body></html>' "$TITULO" "$TITULO" > "$DEST/index.html"
echo "Subprojeto criado em: $DEST (publique com claude-no-ar)"
