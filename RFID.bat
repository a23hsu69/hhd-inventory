@echo off
chcp 65001 >nul
title RFID Inventory
cd /d "%~dp0"
node cli\menu.js
if errorlevel 1 (echo.& echo Could not start. Is Node.js installed? & pause)
