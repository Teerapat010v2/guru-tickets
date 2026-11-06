# ติดตั้งขึ้นเซิร์ฟเวอร์ Ubuntu จากเครื่อง Windows นี้ในรอบเดียว (ไม่ต้องมี token ของ GitHub)
# ใช้: powershell -File deploy\ubuntu\remote-install.ps1 -Server guruit@192.168.78.222 -Site 192.168.78.222
# จะถามรหัสผ่านเอง: scp 1 ครั้ง, ssh 1 ครั้ง, sudo 1 ครั้ง — พิมพ์เองในหน้าต่างนี้ (สคริปต์ไม่เก็บรหัสผ่าน)
param([Parameter(Mandatory)][string]$Server, [Parameter(Mandatory)][string]$Site)
$ErrorActionPreference = 'Stop'
$root = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$tar = Join-Path $env:TEMP 'guru-src.tar'
git -C $root archive --format=tar HEAD -o $tar        # เฉพาะไฟล์ที่ commit แล้ว (ไม่มี .env / node_modules)
scp -o StrictHostKeyChecking=accept-new $tar "${Server}:/tmp/guru-src.tar"
ssh -t -o StrictHostKeyChecking=accept-new $Server "sudo mkdir -p /opt/guru-service && sudo tar -xf /tmp/guru-src.tar -C /opt/guru-service && rm -f /tmp/guru-src.tar && sudo SITE=$Site bash /opt/guru-service/deploy/ubuntu/setup.sh"
Remove-Item $tar -Force
