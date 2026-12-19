#!/usr/bin/env bash
# PostToolUse (Edit|Write): formata com Prettier o arquivo que o Claude acabou de alterar.
# Só age em arquivos dentro do repositório; tipos que o Prettier não conhece são ignorados.
f=$(node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const j=JSON.parse(s);process.stdout.write((j.tool_response&&j.tool_response.filePath)||(j.tool_input&&j.tool_input.file_path)||"")})')
root="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}"
case "$f" in
  "$root"/*) "$root/node_modules/.bin/prettier" --write --ignore-unknown --log-level warn "$f" ;;
esac
