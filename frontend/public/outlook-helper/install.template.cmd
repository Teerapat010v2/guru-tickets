@echo off
rem Guru IT: installs the Outlook helper (once per PC, no admin rights: writes only HKCU and the user's own folder).
rem Uninstall: reg delete "HKCU\Software\Classes\guru-outlook" /f   and delete the folder %LOCALAPPDATA%\GuruITSM
set "D=%LOCALAPPDATA%\GuruITSM"
mkdir "%D%" 2>nul
rem The helper travels below as base64 lines appended to a temp file. It must not go into one variable:
rem a cmd line holds at most 8191 characters and the helper is bigger ("The input line is too long" = nothing installed).
set "T=%D%\outlook.b64"
del "%T%" "%D%\outlook.ps1" 2>nul
__CHUNKS__
powershell -NoProfile -ExecutionPolicy Bypass -Command "[IO.File]::WriteAllBytes((Join-Path $env:D 'outlook.ps1'), [Convert]::FromBase64String(([IO.File]::ReadAllText($env:T) -replace '\s','')))"
del "%T%" 2>nul
if not exist "%D%\outlook.ps1" (echo Guru Outlook helper was NOT installed - could not write %D%\outlook.ps1 - send a photo of this window to IT. & pause & exit /b 1)
reg add "HKCU\Software\Classes\guru-outlook" /ve /d "URL:Guru Outlook" /f >nul
reg add "HKCU\Software\Classes\guru-outlook" /v "URL Protocol" /d "" /f >nul
reg add "HKCU\Software\Classes\guru-outlook\shell\open\command" /ve /d "powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File \"%D%\outlook.ps1\" \"%%1\"" /f >nul
rem Tell the Guru web page that the install finished (it is waiting for this and continues by itself)
__PING__
echo Guru Outlook helper installed. You can close this window - go back to the Guru web page.
timeout /t 5 >nul
