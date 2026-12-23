@echo off
rem Double-click to start the Flow Studio panel on Windows. Close this window to stop it.
cd /d "%~dp0"
node -e "const fs=require('fs'),p=require('path');const m=f=>{try{return fs.statSync(f).mtimeMs}catch{return 0}};const d=Math.min(m('dist/studio.js'),m('dist/server.js'));const w=r=>fs.existsSync(r)?fs.readdirSync(r,{withFileTypes:true}).reduce((a,e)=>{const f=p.join(r,e.name);return Math.max(a,e.isDirectory()?w(f):m(f))},0):0;process.exit(d>0&&d>=Math.max(w('src'),w('studio'))?0:1)" >nul 2>&1
if not errorlevel 1 goto :run
if not exist node_modules (
  echo Installing Flow Studio dependencies...
  call npm ci
  if errorlevel 1 goto :npm_fail
)
echo Building Flow Studio...
call npm run build
if errorlevel 1 goto :npm_fail
:run
node dist\studio.js
pause
exit /b %errorlevel%
:npm_fail
echo.
echo ERROR: Flow Studio build failed. Make sure Node.js and npm are installed, then run "npm ci && npm run build" in "%~dp0".
pause
exit /b 1
