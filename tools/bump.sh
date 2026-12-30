#!/bin/sh
# Give every script a new version tag so browsers and GitHub Pages' 10-minute cache load the new code.
# Run before each release: sh tools/bump.sh
V=$(date +%s)
sed -i.bak -E "s#(js/[a-z]+\.js)(\?v=[0-9]+)?#\1?v=$V#g" index.html phone.html && rm -f index.html.bak phone.html.bak
for f in js/*.js; do sed -i.bak -E "s#(from '\./[a-z]+\.js)(\?v=[0-9]+)?'#\1?v=$V'#g" "$f" && rm -f "$f.bak"; done
v=$V
# Offline copy: new version name and the full list of game files for sw.js (kept in step automatically).
files=$(find index.html phone.html manifest.webmanifest icon.svg js vendor fonts textures -type f 2>/dev/null | grep -vE '\.(md|txt|bak)$' | sort | sed "s#.*#'&'#" | paste -sd, -)
sed -i.bak -E "s#^const V = PREFIX \+ '[0-9]*';#const V = PREFIX + '$v';#; s#^const FILES = .*#const FILES = ['./', $files];#" sw.js && rm -f sw.js.bak
echo "version $V"
