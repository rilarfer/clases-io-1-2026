@echo off
setlocal enabledelayedexpansion

if "%~1"=="" (
    echo Uso: compile.bat nombre_del_documento
    echo Ejemplo: compile.bat clase01
    exit /b 1
)

set "DOCNAME=%~1"
:: Remove .tex extension if it was provided
set "BASENAME=%DOCNAME:.tex=%"

if not exist "%BASENAME%.tex" (
    echo Error: El archivo "%BASENAME%.tex" no existe.
    exit /b 1
)

echo Compilando %BASENAME%.tex...
latexmk -pdf -interaction=nonstopmode "%BASENAME%.tex"

if %ERRORLEVEL% equ 0 (
    echo Compilacion exitosa. Limpiando archivos auxiliares...
    latexmk -c "%BASENAME%.tex"
    
    :: Clean additional extensions
    for %%e in (nav snm pre xdv run.xml bcf synctex.gz) do (
        if exist "%BASENAME%.%%e" (
            del "%BASENAME%.%%e"
        )
    )
    echo Listo. Se han conservado unicamente los archivos .tex y .pdf.
) else (
    echo Error: La compilacion ha fallado. Revisa el archivo %BASENAME%.log.
    exit /b 1
)
