@echo off
rem Opens Treadmill Walks in your browser. A small window stays minimized while it runs and closes itself afterwards.
start "Treadmill Walks" /min powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\server.ps1"
