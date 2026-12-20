#!/bin/zsh
set -e
cd -- "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
  echo '请先安装 Node.js，建议使用 22 或更高版本。'
  read -r '?按回车键退出。'
  exit 1
fi
exec node tools/serve.mjs "$@"
