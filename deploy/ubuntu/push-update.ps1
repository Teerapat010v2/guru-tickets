# อัปเดตเซิร์ฟเวอร์ Ubuntu จากเครื่อง Windows นี้ โดยไม่ต้องตั้ง git บนเซิร์ฟเวอร์ (ส่งโค้ดที่ commit ล่าสุดไปวางทับ แล้วรัน update.sh)
# ใช้: powershell -File deploy\ubuntu\push-update.ps1 -Server guruit@192.168.78.222
# ถามรหัสผ่านเอง: scp 1 ครั้ง, ssh 1 ครั้ง, sudo 1 ครั้ง — พิมพ์เองในหน้าต่างนี้ (สคริปต์ไม่เก็บรหัสผ่าน) · .env และข้อมูลบนเซิร์ฟเวอร์ไม่ถูกแตะ
param([Parameter(Mandatory)][string]$Server)
$ErrorActionPreference = 'Stop'
$root = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$tar = Join-Path $env:TEMP 'guru-src.tar'
git -C $root archive --format=tar HEAD -o $tar        # เฉพาะไฟล์ที่ commit แล้ว (ไม่มี .env / node_modules)
scp -o StrictHostKeyChecking=accept-new $tar "${Server}:/tmp/guru-src.tar"
ssh -t -o StrictHostKeyChecking=accept-new $Server "sudo tar -xf /tmp/guru-src.tar -C /opt/guru-service && rm -f /tmp/guru-src.tar && sudo chown -R guru:guru /opt/guru-service && sudo SKIP_PULL=1 bash /opt/guru-service/deploy/ubuntu/update.sh"
Remove-Item $tar -Force
