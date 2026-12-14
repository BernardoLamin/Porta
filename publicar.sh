#!/bin/sh
# Marca uma versão nova (os apps abertos se atualizam sozinhos) e publica.
V=$(date -u +%Y%m%d%H%M%S)
sed -i.bak "s/const APP_V = '[0-9]*'/const APP_V = '$V'/" index.html && rm -f index.html.bak
printf '{"v":"%s"}\n' "$V" > version.json
git add -A && git commit -m "${1:-Atualização}" && git push
