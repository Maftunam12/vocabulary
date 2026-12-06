@echo off
echo Starting Smart Vocabulary Master. Keep this window open.
echo Open http://localhost:3000 in your browser (first load may take 30 seconds).
start "" http://localhost:3000
call npm run dev
pause
