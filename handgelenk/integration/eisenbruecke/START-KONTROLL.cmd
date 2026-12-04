@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo Node.js 22 eller nyare maa installerast fra nodejs.org.
 pause
 exit /b 1
)
node -e "if(Number(process.versions.node.split('.')[0])^<22)process.exit(1)"
if errorlevel 1 (
 echo Node.js 22 eller nyare er paakravd.
 pause
 exit /b 1
)
node pilot-local.mjs
set "RESULT=%ERRORLEVEL%"
pause
exit /b %RESULT%
