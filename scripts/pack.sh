#!/usr/bin/env bash
set -euo pipefail

VERSION="${1:-0.1.0}"
mkdir -p dist
rm -f "dist/cleanmark-${VERSION}.zip"
zip -r "dist/cleanmark-${VERSION}.zip" manifest.json background content icons popup shared LICENSE README.md -x "*.DS_Store"
echo "Packed dist/cleanmark-${VERSION}.zip"
ls -lh "dist/cleanmark-${VERSION}.zip"
