@echo off
title JanSetu Server
echo ===================================================
echo           Starting JanSetu Application
echo ===================================================
echo.
cd /d "%~dp0client"
echo Opening browser at http://localhost:5173 ...
start http://localhost:5173
echo.
npm run dev
pause
