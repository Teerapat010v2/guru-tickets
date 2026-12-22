@echo off
chcp 65001 >nul
set "DIR=%LOCALAPPDATA%\GuruLineHelper"
if not exist "%DIR%" mkdir "%DIR%"
curl -fsSL -o "%TEMP%\guru-line-helper.zip" https://guru-tickets.com/line-helper/guru-line-helper.zip || goto fail
tar -xf "%TEMP%\guru-line-helper.zip" -C "%DIR%" || goto fail
echo chrome://extensions| clip
echo.
echo ดาวน์โหลดตัวช่วยเรียบร้อย เหลือทำในเบราว์เซอร์ครั้งเดียว:
echo   1. เปิด Chrome หรือ Edge แล้ววางที่อยู่ (Ctrl+V) กด Enter
echo   2. เปิด "โหมดนักพัฒนาซอฟต์แวร์"
echo   3. กด "โหลดส่วนขยายที่ยังไม่ได้แพ็ก" แล้วเลือกโฟลเดอร์ guru-line-helper ที่เปิดขึ้นมา
echo      (เคยติดตั้งแล้ว: ลบตัวเก่าออกก่อน)
echo   4. เข้าสู่ระบบ guru-tickets.com และรีเฟรชหน้าแชท LINE
explorer "%DIR%"
pause
exit /b 0
:fail
echo ติดตั้งไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่
pause
exit /b 1
