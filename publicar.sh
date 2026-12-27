#!/bin/sh
# Roda dentro da pasta do site, na hora de montar a imagem. Põe os arquivos numa pasta com o código desta publicação, v/<código>/,
# e faz a página e o sw.js pedirem só dela. Sem isso, um cache no caminho pode juntar a página de hoje com o código de ontem.
set -e
v="v/$(find . -type f -exec md5sum {} + | sort | md5sum | cut -c1-8)"
mkdir -p "$v"
cp -r estilo.css fontes js "$v/"
rm -rf estilo.css fontes js
sed -i -E "s#(href|src)=\"(estilo\.css|fontes/|js/)#\1=\"$v/\2#g" index.html
sed -i "s#^const PASTA = ''#const PASTA = '$v/'#" sw.js
grep -q "src=\"$v/js/principal.js\"" index.html && grep -q "href=\"$v/estilo.css\"" index.html && grep -q "^const PASTA = '$v/'" sw.js
