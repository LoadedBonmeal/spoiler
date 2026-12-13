#!/bin/zsh
# Asks for the Claude API key, checks it (free), and puts it where the app reads it: .dev.vars for this Mac, a Worker secret online.
# The key is never shown, never in a command line and never in git.
cd "${0:A:h}/.." || exit 1
git check-ignore -q .dev.vars || { echo 'Stopped: .dev.vars is not ignored by git.'; exit 1 }
read -rs 'K?Paste the Claude key, then press Enter (nothing shows while you type): '; echo
K=${K//[[:space:]]/}
[[ -n $K ]] || { echo 'No key given. Nothing changed.'; exit 1 }
code=$(printf 'x-api-key: %s\nanthropic-version: 2023-06-01\n' "$K" | curl -s -o /dev/null -w '%{http_code}' -H @- https://api.anthropic.com/v1/models/claude-opus-5-5)
[[ $code == 200 ]] || { echo "Anthropic refused this key (answer $code). Nothing changed."; exit 1 }
umask 077
rest=$(grep -v '^ANTHROPIC_API_KEY=' .dev.vars)
printf '%s\nANTHROPIC_API_KEY=%s\n' "$rest" "$K" > .dev.vars
echo 'Key works. Saved on this Mac.'
W=~/.local/wrangler-tool/node_modules/wrangler/bin/wrangler.js
[[ -x $W ]] || W=node_modules/.bin/wrangler
printf '%s' "$K" | $W secret put ANTHROPIC_API_KEY && echo 'Saved in the online app too. Done: tell Claude.'
