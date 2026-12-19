@echo off
rem Double-click to start HM Campus, then open http://localhost:3000
rem Two windows open: the database and the app. Keep both open while you use
rem the app; close them (or press Ctrl+C in each) to stop.
cd /d "%~dp0"
set "PATH=C:\Program Files\nodejs;%PATH%"
if not exist node_modules (
  echo Installing packages for the first time...
  call npm install
)
if not exist .env.local (
  echo DATABASE_URL=postgres://hmcampus:hmcampus@localhost:5432/hmcampus> .env.local
)
echo Starting the PostgreSQL database in a separate window...
start "HM Campus database" cmd /k npm run db
rem Give the database a few seconds to start.
timeout /t 8 /nobreak > nul
echo.
echo Starting HM Campus... open http://localhost:3000 when you see "Ready".
echo.
call npm run dev
pause
