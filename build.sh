#!/bin/sh
# Ricostruisce l'app in /gioca partendo dai sorgenti in ../pc-app2
set -e
SRC=/home/claude/pc-app2
python3 - <<'PY'
src='/home/claude/pc-app2/'
s=open(src+'index.tpl.html').read().replace('/*__STYLE__*/',open(src+'style.part').read()).replace('/*__RAW__*/',open(src+'raw.js.part').read())
if '.status{align-self' not in s: s=s.replace('.status{','.status{align-self:flex-start;',1)
open(src+'index.html','w').write(s)
PY
mkdir -p gioca/icons gioca/.well-known
cp $SRC/index.html $SRC/manifest.webmanifest $SRC/sw.js $SRC/qrcode.js gioca/
cp $SRC/icons/*.png gioca/icons/
[ -f $SRC/.well-known/assetlinks.json ] && cp $SRC/.well-known/assetlinks.json gioca/.well-known/ || echo "[]" > gioca/.well-known/assetlinks.json
mkdir -p .well-known && cp gioca/.well-known/assetlinks.json .well-known/
echo "ok"
