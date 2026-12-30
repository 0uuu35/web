@echo off
chcp 65001 >nul
title Notion 关系网 · Constellation Graph
echo.
echo   ======================================================
echo     ✨ 正在为你启动「Notion 关系网 · 星图工坊」...
echo   ======================================================
echo.

netstat -ano 2>nul | findstr ":3789 " | findstr "LISTENING" >nul 2>nul
if %errorlevel% equ 0 (
  echo   ✨ 检测到「Notion 关系网」已经在后台运行啦！
  echo   正在直接为你打开浏览器：http://localhost:3789
  echo.
  start "" "http://localhost:3789"
  timeout /t 2 /nobreak >nul
  exit /b 0
)

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo   [提示] 电脑上还没安装 Node.js，将直接用浏览器打开离线体验版！
  echo   （离线版支持内置模板、DIY 皮肤、拖入 Obsidian/MD 与 .zip 导出；
  echo    如需同步真实 Notion 或本机路径直连，请安装 Node.js：https://nodejs.org）
  echo.
  start "" "%~dp0public\index.html"
  pause
  exit /b 0
)

echo   🚀 本地服务即将启动，浏览器将在 2 秒后自动打开：http://localhost:3789
echo   （使用期间请保留此窗口，关闭窗口即可停止本地服务）
echo.
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:3789"
node "%~dp0server.js"
pause
