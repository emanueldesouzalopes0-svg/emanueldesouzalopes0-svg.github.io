#!/data/data/com.termux/files/usr/bin/bash
set -e
NOME="${1:-projeto-extra}"
TITULO="${2:-Projeto Rymuro}"
B="$HOME/claude-sistema"
DEST="$B/site/$NOME"
mkdir -p "$DEST"
cp "$B/templates/base-cyberpunk.html" "$DEST/index.html"
sed -i "s|Projeto Rymuro Online|$TITULO|g" "$DEST/index.html"
sed -i "s|Projeto Rymuro|$TITULO|g" "$DEST/index.html"
echo "Subprojeto criado em $DEST (publique com claude-no-ar)"
