@echo off
chcp 65001 >nul
title 43T Kiosk Portal — Local & LAN Server
cd /d "%~dp0.."
echo กำลังเริ่มเซิร์ฟเวอร์ 43T Kiosk Portal...
node server.js 8080
pause
