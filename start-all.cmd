@echo off
rem One command: backend (4000) + web (3000) + Cloudflare tunnel (public HTTPS domain).
rem One-time Cloudflare setup: see the notes at the bottom of this file.
set "TUNNEL=%GURU_TUNNEL%"
if "%TUNNEL%"=="" set "TUNNEL=guru-desk"
set "CF=%ProgramFiles(x86)%\cloudflared\cloudflared.exe"
if not exist "%CF%" set "CF=%ProgramFiles%\cloudflared\cloudflared.exe"
if not exist "%CF%" set "CF=cloudflared"

call "%~dp0start.cmd"
if errorlevel 1 exit /b 1

if not exist "%USERPROFILE%\.cloudflared\cert.pem" (
  echo Cloudflare: ยังไม่ได้ล็อกอินบนเครื่องนี้ ดูวิธีตั้งค่าครั้งเดียวท้ายไฟล์นี้
  pause & exit /b 1
)
start "Guru tunnel" /min cmd /c ""%CF%" tunnel run %TUNNEL%"
echo Tunnel "%TUNNEL%" started. Public site = your domain (HTTPS).
exit /b 0

rem ===== ตั้งค่าครั้งเดียว (รันใน cmd ทีละบรรทัด) =====
rem 1) cloudflared tunnel login                         (เลือกโดเมนที่ใช้ในหน้าเว็บ Cloudflare)
rem 2) cloudflared tunnel create guru-desk
rem 3) cloudflared tunnel route dns guru-desk <โดเมนของคุณ เช่น desk.example.com>
rem 4) สร้างไฟล์ %USERPROFILE%\.cloudflared\config.yml :
rem      tunnel: guru-desk
rem      credentials-file: %USERPROFILE%\.cloudflared\<UUID ที่ขั้น 2 แสดง>.json
rem      ingress:
rem        - hostname: <โดเมนของคุณ>
rem          service: http://localhost:3000
rem        - service: http_status:404
rem เปลี่ยนชื่อ tunnel ได้ด้วยตัวแปรแวดล้อม GURU_TUNNEL
