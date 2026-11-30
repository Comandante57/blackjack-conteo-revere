@echo off
rem Abre Blackjack en su propia ventana (modo aplicacion de Microsoft Edge).
setlocal
set "APP=%~dp0index.html"
set "URL=file:///%APP:\=/%"
start "" msedge --app="%URL%" --window-size=1440,960
if errorlevel 1 start "" "%APP%"
endlocal
