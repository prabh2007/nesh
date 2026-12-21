#!/usr/bin/env sh
set -e
OUT=app/src/main/assets
rm -rf "$OUT" && mkdir -p "$OUT" && cp -r webapp-src/. "$OUT"/
for f in app net nostr-crypto qr strip blossom scan ui shell shield boot media kb watch vault prabh; do
  npx --yes esbuild "$OUT/$f.js" --minify --target=chrome100 --legal-comments=none --outfile="$OUT/$f.js.tmp" --log-level=error && mv "$OUT/$f.js.tmp" "$OUT/$f.js"
done
for f in style shell; do
  npx --yes esbuild "$OUT/$f.css" --minify --target=chrome100 --legal-comments=none --outfile="$OUT/$f.css.tmp" --log-level=error && mv "$OUT/$f.css.tmp" "$OUT/$f.css"
done
echo "assets rebuilt"
