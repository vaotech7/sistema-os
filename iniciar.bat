@echo off 
cd C:\sistema-os 
start node server.js 
timeout /t 3 /nobreak 
start ngrok.exe http 3000 
