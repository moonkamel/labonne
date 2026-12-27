@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Install-NSR.ps1" %*
pause
