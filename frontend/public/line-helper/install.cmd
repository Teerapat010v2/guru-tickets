@echo off
chcp 65001 >nul
set "DIR=%LOCALAPPDATA%\GuruLineHelper"
set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" echo ไม่พบ Microsoft Edge ในเครื่องนี้& pause & exit /b 1
if not exist "%DIR%" mkdir "%DIR%"
curl -fsSL -o "%TEMP%\guru-line-helper.zip" https://guru-tickets.com/line-helper/guru-line-helper.zip || goto fail
tar -xf "%TEMP%\guru-line-helper.zip" -C "%DIR%" || goto fail
rem ไอคอนบนเดสก์ท็อป: Edge หน้าต่างแยกของงาน LINE ที่โหลดตัวช่วยเอง (ไม่ต้องเปิดหน้า extensions)
powershell -NoProfile -Command "$d=$env:DIR; $s=(New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'LINE OA (Guru).lnk')); $s.TargetPath=$env:EDGE; $s.Arguments='--user-data-dir=\"'+$d+'\edge\" --load-extension=\"'+$d+'\guru-line-helper\" --no-first-run https://guru-tickets.com/ https://chat.line.biz/'; $s.Save(); Start-Process $s.FullName" || goto fail
echo.
echo ติดตั้งเสร็จแล้ว ใช้ไอคอน "LINE OA (Guru)" บนเดสก์ท็อป
echo ครั้งแรก: เข้าสู่ระบบ guru-tickets.com และ LINE ในหน้าต่างที่เปิดขึ้นมา
pause
exit /b 0
:fail
echo ติดตั้งไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่ (ถ้าเคยติดตั้งแล้ว ให้ปิดหน้าต่าง LINE OA ก่อน)
pause
exit /b 1
