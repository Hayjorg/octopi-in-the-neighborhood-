#!/bin/sh
# Give every script a new version tag so browsers and GitHub Pages' 10-minute cache load the new code.
# Run before each release: sh tools/bump.sh
V=$(date +%s)
sed -i.bak -E "s#(js/[a-z]+\.js)(\?v=[0-9]+)?#\1?v=$V#g" index.html phone.html && rm -f index.html.bak phone.html.bak
for f in js/*.js; do sed -i.bak -E "s#(from '\./[a-z]+\.js)(\?v=[0-9]+)?'#\1?v=$V'#g" "$f" && rm -f "$f.bak"; done
sed -i.bak -E "s#octopi-v[0-9]+#octopi-v$V#" sw.js && rm -f sw.js.bak
echo "version $V"
