@echo off
rem ONE command for testing: run all migrations, then start the whole system and open it.   dev-all.cmd [webPort] [apiPort]
call "%~dp0migrate.cmd"
if errorlevel 1 exit /b 1
call "%~dp0start.cmd" %*
