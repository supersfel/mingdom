@echo off
rem Hourly YouTube numbers for hq (#430): reel view chips + channel ops.json. No Claude needed.
rem Registered by: schtasks /Create /SC HOURLY /TN mingdom-reels-refresh /TR "C:\dev\mingdom\scripts\reels\refresh.cmd"
cd /d "%~dp0..\..\apps\reels"
echo [%date% %time%] refresh >> "%USERPROFILE%\.mingdom\reels-refresh.log"
call pnpm -s youtube:stats >> "%USERPROFILE%\.mingdom\reels-refresh.log" 2>&1
call pnpm -s ops:report >> "%USERPROFILE%\.mingdom\reels-refresh.log" 2>&1
