#!/bin/sh
# Stamp every local script and stylesheet of index.html with a new version,
# so that browsers never mix old cached files with new ones. Run before each commit.
cd "$(dirname "$0")" || exit 1
v=$(date -u +%Y%m%d%H%M%S)
sed -i.bak -E "s#(src|href)=\"((js/[^\"?]+\.js)|style\.css)(\?v=[0-9]+)?\"#\1=\"\2?v=$v\"#" index.html && rm index.html.bak
echo "Version $v"
