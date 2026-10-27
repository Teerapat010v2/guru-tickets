@echo off
rem Start the whole system (backend + web) and open it.   start.cmd [webPort] [apiPort]   defaults 3000 / 4000
rem Needs: PostgreSQL running, backend\.env filled in. Stop with stop.cmd. Never kills programs it did not start.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\run.ps1" %*
exit /b %errorlevel%
