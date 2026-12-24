@echo off
rem Runs the PlateRelay daemon in this window. Upgrades keep this file, so changes stay.

rem 1: start again 5 seconds after a crash. 0: stay stopped.
set AUTO_RESTART=1

setlocal
title PlateRelay Daemon
set "PLATERELAY_HOME=%~dp0"
set "PLATERELAY_HOME=%PLATERELAY_HOME:~0,-1%"
set PLATERELAY_RESTARTED=

:run
"%~dp0app\python\python.exe" -I -m platerelay_daemon run
set CODE=%ERRORLEVEL%
if "%CODE%"=="0" exit /b 0
rem Exit code 2: a person has to change something first
if "%CODE%"=="2" goto stopped
echo.
echo See the log file for details.
if not "%AUTO_RESTART%"=="1" goto stopped
echo Restarting in 5 seconds.
echo.
timeout /t 5 /nobreak >nul
set PLATERELAY_RESTARTED=1
goto run

:stopped
echo.
echo Press any key to close this window.
pause >nul
exit /b %CODE%
