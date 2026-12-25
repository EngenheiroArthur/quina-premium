#!/bin/sh
# Gera o .zip da extensão para instalar ou enviar às lojas do Chrome e do Edge.
cd "$(dirname "$0")"
V=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' manifest.json)
rm -f quina-vision-extensao-*.zip
zip -q -r "quina-vision-extensao-$V.zip" manifest.json jogos.js ponte.js caixa.js popup.html popup.js icone-*.png
echo "quina-vision-extensao-$V.zip"
