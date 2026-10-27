@echo off
rem Runs every pending database migration (002-014). Asks for the postgres password. Safe to run again.
cd /d "%~dp0backend"
call npm run migrate
exit /b %errorlevel%
