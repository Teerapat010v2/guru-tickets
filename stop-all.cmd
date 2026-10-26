@echo off
rem Stops the backend, web and Cloudflare tunnel.
call "%~dp0stop.cmd"
taskkill /IM cloudflared.exe /F >nul 2>&1
echo Tunnel stopped.
