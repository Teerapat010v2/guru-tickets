@echo off
rem Stops only the backend and web that start.cmd started (pids in .run\). Other programs are left alone.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\run.ps1" -Stop
