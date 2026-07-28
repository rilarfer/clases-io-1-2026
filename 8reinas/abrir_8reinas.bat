@echo off
title Lanzador 8 Reinas - IO1
echo ===================================================
echo   Iniciando Servidor Web para las 8 Reinas...
echo ===================================================

:: Cambiar al directorio del script
cd /d "%~dp0"

:: Abrir la pagina web en el navegador predeterminado
start http://localhost:8000

:: Iniciar servidor Python HTTP en segundo plano
python -m http.server 8000

pause
