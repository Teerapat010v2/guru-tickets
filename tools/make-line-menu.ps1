# สร้างภาพเมนู LINE แบบที่บางปุ่มถูกปิด จาก assets/line-menu/1040.png (4 ปุ่ม 2x2)
# ชื่อไฟล์ m<mask>-<กว้าง>.png · mask: รีโมท=1 ด่วน=2 ทั่วไป=4 ติดต่อ=8 · ตำแหน่งต้องตรงกับ menuLayout ใน line.flow.ts
# รันใหม่เมื่อเปลี่ยนภาพ 1040.png:  powershell -File tools/make-line-menu.ps1
Add-Type -AssemblyName System.Drawing
$dir = Join-Path $PSScriptRoot '..\backend\assets\line-menu'
$src = [System.Drawing.Image]::FromFile((Resolve-Path (Join-Path $dir '1040.png')))
function Save-Png($img, $w, $h, $path) {
  $b = New-Object System.Drawing.Bitmap $w, $h, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($b); $g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'
  $g.DrawImage($img, 0, 0, $w, $h); $g.Dispose(); $b.Save($path, [System.Drawing.Imaging.ImageFormat]::Png); $b.Dispose()
}
foreach ($mask in 1..14) {
  $keys = @(0..3 | Where-Object { $mask -band (1 -shl $_) })
  $n = $keys.Count; $H = if ($n -gt 2) { 693 } else { 346 }
  $canvas = New-Object System.Drawing.Bitmap 1040, $H, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($canvas)
  for ($i = 0; $i -lt $n; $i++) {
    $k = $keys[$i]
    $x = if ($i -eq $n - 1 -and $n % 2) { 260 } else { ($i % 2) * 520 }
    $y = [math]::Floor($i / 2) * 346
    $th = if ($y) { 347 } else { 346 }
    $from = New-Object System.Drawing.Rectangle (($k % 2) * 520), ([math]::Floor($k / 2) * 346), 520, $th
    $to = New-Object System.Drawing.Rectangle $x, $y, 520, $th
    $g.DrawImage($src, $to, $from, [System.Drawing.GraphicsUnit]::Pixel)
  }
  $g.Dispose()
  foreach ($w in 240, 300, 460, 700, 1040) { Save-Png $canvas $w ([int][math]::Round($H * $w / 1040)) (Join-Path $dir "m$mask-$w.png") }
  $canvas.Dispose()
}
$src.Dispose()
