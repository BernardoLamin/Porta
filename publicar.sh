#!/bin/sh
# Marca uma versão nova (os apps abertos se atualizam sozinhos) e publica.
V=$(date -u +%Y%m%d%H%M%S)
sed -i.bak -e "s/const APP_V = '[0-9]*'/const APP_V = '$V'/" -e "s/docs\.js?v=[0-9]*/docs.js?v=$V/" -e "s/rotinas\.js?v=[0-9]*/rotinas.js?v=$V/" -e "s/contrato\.js?v=[0-9]*/contrato.js?v=$V/" index.html && rm -f index.html.bak
printf '{"v":"%s"}\n' "$V" > version.json
git add -A && git commit -m "${1:-Atualização}" && git push
