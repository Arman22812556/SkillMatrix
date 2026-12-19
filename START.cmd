@echo off
setlocal
cd /d "%~dp0" || goto failed
if not exist ".venv\Scripts\python.exe" (
  python -m venv .venv || goto failed
)
if not exist ".venv\skillmatrix-ready" (
  ".venv\Scripts\python.exe" -m pip install -r requirements.txt || goto failed
  echo ok> .venv\skillmatrix-ready
)
if not exist "dist\index.html" (
  call npm.cmd ci --ignore-scripts --no-audit --no-fund || goto failed
  call npm.cmd run build || goto failed
)
".venv\Scripts\python.exe" -B -X utf8 portable.py --open
if errorlevel 1 goto failed
exit /b 0
:failed
echo SkillMatrix could not start. Check the message above and see README.md.
pause
exit /b 1
