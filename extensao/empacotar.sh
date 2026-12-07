#!/bin/sh
# Gera o .zip da extensão para instalar ou enviar às lojas do Chrome e do Edge.
cd "$(dirname "$0")"
V=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' manifest.json)
rm -f nt-quina-extensao-*.zip
zip -q -r "nt-quina-extensao-$V.zip" manifest.json jogos.js ponte.js caixa.js popup.html popup.js icone-*.png
echo "nt-quina-extensao-$V.zip"
