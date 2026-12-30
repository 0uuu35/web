#!/bin/bash
cd "$(dirname "$0")"

# Ensure Homebrew (Apple Silicon & Intel), Volta, fnm, asdf, nodenv & nvm paths are visible in non-login Terminal shells
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.volta/bin:$HOME/.fnm/current/bin:$HOME/.asdf/shims:$HOME/.nodenv/shims:$PATH"
if [ -d "$HOME/.nvm/versions/node" ]; then
  LATEST_NVM_VER="$(ls -1 "$HOME/.nvm/versions/node" 2>/dev/null | sed 's/^v//' | sort -t. -k1,1n -k2,2n -k3,3n | tail -n 1)"
  if [ -n "$LATEST_NVM_VER" ] && [ -d "$HOME/.nvm/versions/node/v${LATEST_NVM_VER}/bin" ]; then
    export PATH="$HOME/.nvm/versions/node/v${LATEST_NVM_VER}/bin:$PATH"
  elif [ -n "$LATEST_NVM_VER" ] && [ -d "$HOME/.nvm/versions/node/${LATEST_NVM_VER}/bin" ]; then
    export PATH="$HOME/.nvm/versions/node/${LATEST_NVM_VER}/bin:$PATH"
  fi
fi

echo ""
echo "  ======================================================"
echo "    ✨ 正在为你启动「Notion 关系网 · 星图工坊」..."
echo "  ======================================================"
echo ""

# If port 3789 is already listening, open browser warmly instead of failing with EADDRINUSE
PORT_IN_USE=0
if command -v lsof >/dev/null 2>&1 && lsof -nP -iTCP:3789 -sTCP:LISTEN >/dev/null 2>&1; then
  PORT_IN_USE=1
elif command -v nc >/dev/null 2>&1 && nc -z 127.0.0.1 3789 >/dev/null 2>&1; then
  PORT_IN_USE=1
fi

if [ "$PORT_IN_USE" -eq 1 ]; then
  echo "  ✨ 检测到「Notion 关系网」已经在后台运行啦！"
  echo "  正在直接为你打开浏览器：http://localhost:3789"
  echo ""
  open "http://localhost:3789"
  exit 0
fi

if ! command -v node >/dev/null 2>&1; then
  echo "  [提示] Mac 上还没检测到 Node.js，将直接用浏览器打开离线体验版！"
  echo "  （离线版支持体验 5 套模板、DIY 装扮、拖入 Obsidian/MD 与导出 .zip；"
  echo "   如需同步真实 Notion 或路径直连，请安装 Node.js：https://nodejs.org 或执行 brew install node）"
  echo ""
  open "./public/index.html"
  exit 0
fi

echo "  🚀 本地服务即将启动，浏览器将在 2 秒后自动打开：http://localhost:3789"
echo "  （使用期间请保留此终端窗口，按 Control+C 或关闭窗口即可停止服务）"
echo ""
(sleep 2 && open "http://localhost:3789") &
node "./server.js"
