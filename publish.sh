#!/bin/sh
set -eu
cd /workspace/builds/cribqr
echo "=== CribQR publish (shop untouched, no second repos) ==="
grep -q dist-pages .gitignore || printf '\ndist-pages\ntokens\n.wrangler\n.vercel\n' >> .gitignore
./node_modules/.bin/vite build
cp -f public/favicon.svg dist/favicon.svg
test -f public/apple-touch-icon.png && cp -f public/apple-touch-icon.png dist/apple-touch-icon.png || true
python3 -c 'from pathlib import Path; Path("wrangler.jsonc").write_text("{\n  \"name\": \"cribqr\",\n  \"account_id\": \"c9ecd43e5e7edfb300f05096b7966e06\",\n  \"compatibility_date\": \"2026-08-26\",\n  \"workers_dev\": true,\n  \"assets\": { \"directory\": \"./dist\", \"not_found_handling\": \"single-page-application\" },\n  \"routes\": [{ \"pattern\": \"crib.premiumrewards.vip/*\", \"zone_name\": \"premiumrewards.vip\" }]\n}\n")'
EMAIL=$(sed -n '1p' /home/box/cf.global.token)
KEY=$(sed -n '2p' /home/box/cf.global.token)
export CLOUDFLARE_EMAIL="$EMAIL"
export CLOUDFLARE_API_KEY="$KEY"
export CLOUDFLARE_ACCOUNT_ID=c9ecd43e5e7edfb300f05096b7966e06
npx --yes wrangler@3.114.15 deploy
echo "=== worker hosts ==="
curl -sS -o /dev/null -w 'worker %{http_code}\n' --max-time 12 -A 'MoneyMaker/1.0' https://cribqr.audiemedhurstcre.workers.dev/
curl -sS -o /dev/null -w 'wfav %{http_code} %{size_download}\n' --max-time 12 -A 'MoneyMaker/1.0' https://cribqr.audiemedhurstcre.workers.dev/favicon.svg
curl -sS -4 --resolve crib.premiumrewards.vip:443:104.21.18.200 -o /dev/null -w 'host %{http_code}\n' --max-time 12 -A 'MoneyMaker/1.0' https://crib.premiumrewards.vip/
curl -sS -o /dev/null -w 'api %{http_code}\n' --max-time 10 -A 'MoneyMaker/1.0' https://api.premiumrewards.vip/fx
echo "=== GitHub Pages ==="
./node_modules/.bin/vite build --base /cribqr/ --outDir dist-pages
cp -f public/favicon.svg dist-pages/favicon.svg
test -f public/apple-touch-icon.png && cp -f public/apple-touch-icon.png dist-pages/apple-touch-icon.png || true
grep -E 'cribqr/assets|/assets' dist/index.html dist-pages/index.html
wc -c public/favicon.svg dist/favicon.svg dist-pages/favicon.svg
git init -b main
git -c user.name='Audie-glitch' -c user.email='Audie-glitch@users.noreply.github.com' add .
git -c user.name='Audie-glitch' -c user.email='Audie-glitch@users.noreply.github.com' commit -m "Initial public source for CribQR."
export GH_TOKEN="$(sed -n '2p' /home/box/gh)"
gh api repos/Audie-glitch/cribqr --jq .html_url 2>/dev/null || gh repo create Audie-glitch/cribqr --public --source=. --remote=origin --description "CribQR"
git remote remove origin 2>/dev/null || true
git remote add origin https://github.com/Audie-glitch/cribqr.git
printf '%s\n' '#!/bin/sh' 'case "$1" in' '  *Username*) echo x-access-token ;;' '  *Password*) sed -n "2p" /home/box/gh ;;' 'esac' > /tmp/gh-askpass.sh
chmod 700 /tmp/gh-askpass.sh
export GIT_ASKPASS=/tmp/gh-askpass.sh
export GIT_TERMINAL_PROMPT=0
git -c credential.helper= push -u origin main
rm -rf /tmp/cribqr-pages
mkdir -p /tmp/cribqr-pages
cp -a dist-pages/. /tmp/cribqr-pages/
cd /tmp/cribqr-pages
git init -b gh-pages
git -c user.name='Audie-glitch' -c user.email='Audie-glitch@users.noreply.github.com' add .
git -c user.name='Audie-glitch' -c user.email='Audie-glitch@users.noreply.github.com' commit -m "CribQR GitHub Pages"
git remote add origin https://github.com/Audie-glitch/cribqr.git
git -c credential.helper= push -f origin gh-pages
gh api -X POST repos/Audie-glitch/cribqr/pages -f 'source[branch]=gh-pages' -f 'source[path]=/' || true
gh api repos/Audie-glitch/cribqr/pages --jq '{url:.html_url,status:.status}'
echo "=== Vercel ==="
cd /workspace/builds/cribqr
export VERCEL_TOKEN="$(python3 -c 'from pathlib import Path; print(Path("/home/box/vercel").read_text().strip().split(":")[-1])')"
npx --yes vercel@latest --yes --prod || echo VERCEL_FAIL
rm -f /tmp/gh-askpass.sh
echo DONE
