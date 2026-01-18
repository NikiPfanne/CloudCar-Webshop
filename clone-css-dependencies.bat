@echo off
REM CSS Dependency Cloner Batch Script
REM Dieses Script klont externe CSS-Dependencies lokal

echo ========================================
echo  CSS Dependency Cloner
echo ========================================
echo.

REM Prüfe ob Node.js verfügbar ist
node --version >nul 2>&1
if errorlevel 1 (
  echo ❌ Node.js ist nicht installiert oder nicht im PATH
  echo  Bitte installiere Node.js von https://nodejs.org
  pause
  exit /b 1
)

echo ✅ Node.js gefunden
echo.

REM Wechsle zum Script-Verzeichnis
cd /d "%~dp0"

REM Prüfe ob HTML-Dateien vorhanden sind
if not exist "*.html" (
  echo ❌ Keine HTML-Dateien im aktuellen Verzeichnis gefunden
  pause
  exit /b 1
)

echo 🔍 Gefundene HTML-Dateien:
for %%f in (*.html) do echo  - %%f
echo.

REM Führe CSS Dependency Cloner aus
echo 🚀 Starte CSS Dependency Cloning...
echo.

node css-dependency-cloner.js --verbose *.html

if errorlevel 1 (
  echo.
  echo ❌ Fehler beim Klonen der Dependencies
  pause
  exit /b 1
)

echo.
echo ✅ CSS Dependencies erfolgreich geklont!
echo.
echo 📁 Überprüfe die folgenden Verzeichnisse:
echo  - assets/css/  (CSS-Dateien)
echo  - assets/fonts/  (Font-Dateien)
echo  - assets/clone-report.json (Bericht)
echo.

REM Zeige Bericht an
if exist "assets\clone-report.json" (
  echo 📊 Kloning-Bericht:
  type "assets\clone-report.json"
  echo.
)

echo Fertig! Du kannst jetzt die lokalisierten CSS-Dateien verwenden.
pause
