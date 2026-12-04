@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo Node.js 22 eller nyare maa installerast fra nodejs.org.
 pause
 exit /b 1
)
node -e "process.exit(Math.max(22,parseInt(process.versions.node,10))===parseInt(process.versions.node,10)?0:1)"
if errorlevel 1 (
 echo Node.js 22 eller nyare er paakravd.
 pause
 exit /b 1
)
node probe-activity.mjs
set "RESULT=%ERRORLEVEL%"
pause
exit /b %RESULT%
