@echo off
cd /d "%~dp0"
python -m pip install -q -r scripts\requirements.txt
python scripts\crop_hk_cards.py --era G
pause
