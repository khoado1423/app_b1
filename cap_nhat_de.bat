@echo off
cd /d "%~dp0"
python update_decks.py --push
pause
