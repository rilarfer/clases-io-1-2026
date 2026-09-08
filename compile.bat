@echo off
setlocal enabledelayedexpansion

:: Validar si se paso un argumento
if "%~1"=="" (
    echo =====================================================
    echo Uso: compile.bat nombre_del_archivo
    echo Ejemplos:
    echo   compile.bat clase13
    echo   compile.bat clase13.tex
    echo ======================================================
    exit /b 1
)

:: Obtener el nombre base sin extension usando el modificador de batch %~n1
set "BASENAME=%~n1"

if not exist "%BASENAME%.tex" (
    echo [ERROR] No se encontro el archivo "%BASENAME%.tex".
    exit /b 1
)

echo ======================================================
echo Compilando %BASENAME%.tex ...
echo ======================================================

:: Primera pasada
pdflatex -interaction=nonstopmode -halt-on-error "%BASENAME%.tex" > nul
if %ERRORLEVEL% neq 0 goto :error

:: Segunda pasada (para actualizar indice, referencias y navegacion de Beamer)
pdflatex -interaction=nonstopmode -halt-on-error "%BASENAME%.tex" > nul
if %ERRORLEVEL% neq 0 goto :error

echo [OK] Compilacion exitosa.
echo Limpiando archivos auxiliares...

:: Eliminar archivos temporales generados por LaTeX y Beamer
for %%e in (aux log nav out snm toc vrb synctex.gz fls fdb_latexmk pre bcf run.xml xdv bll blg) do (
    if exist "%BASENAME%.%%e" (
        del /f /q "%BASENAME%.%%e" >nul 2>&1
    )
)

echo ======================================================
echo Listo: Se genero "%BASENAME%.pdf" exitosamente.
echo Se conservaron unicamente los archivos .tex y .pdf.
echo ======================================================
exit /b 0

:error
echo ======================================================
echo [ERROR] La compilacion de "%BASENAME%.tex" ha fallado.
echo Consulta el archivo "%BASENAME%.log" para ver los detalles del error.
echo ======================================================
exit /b 1
