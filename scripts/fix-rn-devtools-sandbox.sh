#!/usr/bin/env bash
set -euo pipefail
# Corrige o chrome-sandbox do React Native DevTools (Linux) para o debugger no navegador.
mapfile -t files < <(find "${HOME}/.cache/dotslash" -name 'chrome-sandbox' 2>/dev/null || true)
if [[ ${#files[@]} -eq 0 ]]; then
  echo "Nenhum chrome-sandbox em ~/.cache/dotslash — abra o DevTools uma vez (expo → j) e rode este script de novo."
  exit 1
fi
for f in "${files[@]}"; do
  echo "Corrigindo: $f"
  sudo chown root:root "$f"
  sudo chmod 4755 "$f"
  ls -la "$f"
done
echo "OK. Reinicie o Expo (Ctrl+C e npx expo start) e pressione j."
