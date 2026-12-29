@echo off
setlocal
title MILO - Mistral local
echo Milo - preparation du cerveau Mistral
echo Ce programme utilise uniquement ton ordinateur et le site TIVI5 Studio.
set "OLLAMA_HOST=127.0.0.1:11435"
set "OLLAMA_ORIGINS=https://tivi5.github.io"
set "OLLAMA_NO_CLOUD=1"
set "OLLAMA_NUM_PARALLEL=1"
set "OLLAMA_MAX_LOADED_MODELS=1"
set "OLLAMA=%LOCALAPPDATA%\Programs\Ollama\ollama.exe"
if exist "%OLLAMA%" goto ready
where ollama.exe >nul 2>nul
if not errorlevel 1 (set "OLLAMA=ollama.exe" & goto ready)
echo Ollama doit etre installe une fois. Autorise son installation si Windows te le demande.
where winget >nul 2>nul
if errorlevel 1 goto manual
choice /C ON /N /M "Installer Ollama depuis le catalogue Windows ? [O/N]"
if errorlevel 2 goto manual
winget install --exact --id Ollama.Ollama --source winget
if exist "%OLLAMA%" goto ready
where ollama.exe >nul 2>nul
if not errorlevel 1 (set "OLLAMA=ollama.exe" & goto ready)
:manual
start "" "https://ollama.com/download/windows"
echo Installe Ollama puis relance ce fichier.
pause
exit /b 1
:ready
echo Demarrage du serveur local sur le Lenovo...
curl.exe -fsS http://127.0.0.1:11435/api/tags >nul 2>nul
if errorlevel 1 start "Milo - serveur local (garder ouvert)" "%OLLAMA%" serve
for /L %%i in (1,1,20) do (
  curl.exe -fsS http://127.0.0.1:11435/api/tags >nul 2>nul && goto model
  timeout /t 2 /nobreak >nul
)
echo Le serveur local n'a pas demarre. Regarde sa fenetre.
pause
exit /b 1
:model
echo Preparation de Ministral 3B - environ 3 Go au premier lancement.
"%OLLAMA%" pull ministral-3:3b
if errorlevel 1 (
  echo Le telechargement a echoue. Mets Ollama a jour puis relance.
  pause
  exit /b 1
)
start "" "https://tivi5.github.io/studio/milo-host.html"
echo Pret. Dans Studio, clique sur Connecter Mistral.
echo Garde le serveur local et la page de liaison ouverts.
pause
