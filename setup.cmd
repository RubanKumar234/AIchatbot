@echo off
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe (
    python -m venv .venv || goto failed
)
.venv\Scripts\python.exe -m pip install faiss-cpu pypdf || goto failed
set "PATH=%PATH%;%LOCALAPPDATA%\Programs\Ollama"
where ollama >nul 2>&1
if errorlevel 1 (
    winget install --id Ollama.Ollama -e || goto failed
)
ollama list >nul 2>&1
if errorlevel 1 (
    start "Local AI" /min ollama serve
    timeout /t 6 >nul
)
ollama pull all-minilm || goto failed
ollama pull qwen2.5:1.5b || goto failed
node verify.js || goto failed
call start.cmd
exit /b
:failed
echo Setup incomplete. Check Internet, Python, Node and Ollama. See README.md.
pause
exit /b 1

