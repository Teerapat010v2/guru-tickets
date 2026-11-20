# Guru IT: เปิดร่างอีเมลใน Outlook คลาสสิกทันที — ใส่ลายเซ็นเริ่มต้นของ Outlook และแนบ PDF จากโฟลเดอร์ Downloads
# เรียกจากลิงก์ guru-outlook://compose?to=..&subject=..&body=..&file=ชื่อไฟล์.pdf (ตัวติดตั้งลงทะเบียนลิงก์นี้ให้ — ดูปุ่ม "ติดตั้งตัวช่วย Outlook" ในเว็บ)
# guru-outlook://meeting?to=..&cc=..&subject=..&body=..&start=2026-10-27T09:00&end=2026-10-27T17:00&location=.. = คำเชิญนัดหมาย (ผู้เข้าร่วมหลัก = to, เสริม = cc) เปิดเป็นร่าง ผู้ใช้กดส่งเอง
# ทดสอบโดยไม่เปิด Outlook: powershell -File outlook.ps1 "guru-outlook://compose?..." -DryRun
param([Parameter(Position = 0)][string]$Link, [switch]$DryRun)
Add-Type -AssemblyName System.Web
# โหลดกล่องข้อความเฉพาะตอนมีปัญหา (โหลดล่วงหน้าทำให้เปิด Outlook ช้าลง)
function Fail($m) { Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.MessageBox]::Show($m, 'Guru IT') | Out-Null; exit 1 }

# ข้อมูลจากลิงก์ไม่น่าเชื่อถือ: ตรวจรูปแบบก่อนใช้ — สร้างได้แค่ "ร่าง" ไม่ส่งเอง และแนบได้เฉพาะ .pdf ในโฟลเดอร์ Downloads
$uri = [Uri]$Link
$q = [System.Web.HttpUtility]::ParseQueryString($uri.Query)
# Helper version: keep equal to HELPER_VERSION in frontend/src/web/app.ts.
# The web page passes cb=<server>/api/helper/ack and t=<one-time code> in "ping" links and in compose/meeting links. We answer by calling the server
# back with our version so the page knows the helper is installed and working (no UI). The callback must be an http(s) address ending in
# /api/helper/ack and the code a 24-char hex string: nothing else is ever requested.
$HelperVersion = 8
$cb = $q['cb']; $t = $q['t']
# ตอบกลับแบบไม่รอ (เดิมรอสูงสุด 5 วินาทีก่อนเปิด Outlook) — เปิด Outlook ไปพร้อมกัน แล้วรอให้ส่งเสร็จตอนท้าย (AckWait)
$script:ackTask = $null
function Ack {
  if ($cb -match '^https?://[A-Za-z0-9.:\[\]-]+/api/helper/ack$' -and $t -match '^[0-9a-f]{24}$') {
    if ($DryRun) { "ack cb=$cb t=$t v=$HelperVersion"; return }
    try { $script:ackTask = (New-Object System.Net.WebClient).DownloadStringTaskAsync("${cb}?t=$t&v=$HelperVersion") } catch { }
  }
}
function AckWait { if ($script:ackTask) { try { $null = $script:ackTask.Wait(4000) } catch { } } }
if ($uri.Host -eq 'ping') { Ack; AckWait; exit 0 }
# guru-outlook://openeml?file=ชื่อ.eml : เปิดร่างอีเมล (.eml ที่หน้าเว็บเพิ่งดาวน์โหลดไว้ใน Downloads) ใน Outlook คลาสสิกทันที (รุ่น 7)
if ($uri.Host -eq 'openeml') {
  $f = $q['file']
  if ($f -notmatch '^[A-Za-z0-9._-]{1,80}\.eml$') { Fail 'ชื่อไฟล์ร่างอีเมลไม่ถูกต้อง' }
  Ack
  $dl = (New-Object -ComObject Shell.Application).NameSpace('shell:Downloads').Self.Path
  $p = Join-Path $dl $f
  for ($i = 0; $i -lt 40; $i++) {
    if (Test-Path $p) { try { [IO.File]::Open($p, 'Open', 'Read', 'None').Close(); break } catch { } }
    Start-Sleep -Milliseconds 500
  }
  if (-not (Test-Path $p)) { Fail "ไม่พบไฟล์ $f ในโฟลเดอร์ Downloads" }
  if ($DryRun) { "mode=openeml"; "file=$p"; exit 0 }
  $exe = $null
  foreach ($k in 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\OUTLOOK.EXE', 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\OUTLOOK.EXE') {
    try { $exe = (Get-ItemProperty $k -ErrorAction Stop).'(default)'; if ($exe -and (Test-Path $exe)) { break } else { $exe = $null } } catch { }
  }
  if ($exe) { Start-Process -FilePath $exe -ArgumentList @('/eml', ('"' + $p + '"')) } else { Fail 'ไม่พบ Outlook คลาสสิกในเครื่องนี้ (ตัวช่วยนี้ใช้กับ Outlook แบบ Desktop เท่านั้น)' }
  AckWait; exit 0
}
$to = $q['to']; $cc = $q['cc']; $subject = $q['subject']; $body = $q['body']; $files = @($q['file'], $q['file2']) | Where-Object { $_ }
$start = $q['start']; $end = $q['end']; $loc = $q['location']
$meeting = $uri.Host -eq 'meeting'
if ($to -notmatch '^[^\s@,;]+@[^\s@,;]+(,[^\s@,;]+@[^\s@,;]+)*$') { Fail 'ผู้รับอีเมลไม่ถูกต้อง' }
if ($cc -and $cc -notmatch '^[^\s@,;]+@[^\s@,;]+(,[^\s@,;]+@[^\s@,;]+)*$') { Fail 'ผู้รับสำเนาไม่ถูกต้อง' }
if ($meeting -and ($start -notmatch '^\d{4}-\d\d-\d\dT\d\d:\d\d$' -or $end -notmatch '^\d{4}-\d\d-\d\dT\d\d:\d\d$')) { Fail 'เวลานัดหมายไม่ถูกต้อง' }
foreach ($f in $files) { if ($f -notmatch '^[A-Za-z0-9._-]{1,80}\.pdf$') { Fail 'ชื่อไฟล์แนบไม่ถูกต้อง' } }
Ack   # tell the web page we are alive before the slow parts (waiting for the PDF, starting Outlook)

$dl = (New-Object -ComObject Shell.Application).NameSpace('shell:Downloads').Self.Path
$paths = @()
foreach ($f in $files) {
  $p = Join-Path $dl $f
  # เบราว์เซอร์อาจยังดาวน์โหลดไม่เสร็จ: รอไฟล์ปรากฏและเปิดอ่านได้ (สูงสุด 20 วินาที/ไฟล์)
  for ($i = 0; $i -lt 40; $i++) {
    if (Test-Path $p) { try { [IO.File]::Open($p, 'Open', 'Read', 'None').Close(); break } catch { } }
    Start-Sleep -Milliseconds 500
  }
  if (-not (Test-Path $p)) { Fail "ไม่พบไฟล์ $f ในโฟลเดอร์ Downloads" }
  $paths += $p
}
if ($DryRun) { "mode=$($uri.Host)"; "to=$to"; "cc=$cc"; "subject=$subject"; "start=$start"; "end=$end"; "location=$loc"; "files=$($paths -join ';')"; "body=$body"; exit 0 }

# จัดรูปแบบข้อความเป็น HTML แบบทางการ: ย่อหน้าที่ทุกบรรทัดเป็น "หัวข้อ: ค่า" = กล่องรายละเอียด (หัวข้อตัวหนา มีเส้นสีน้ำเงินด้านซ้าย) · บรรทัดสั้น ๆ ที่ไม่มีเครื่องหมาย = หัวข้อย่อยตัวหนา
# Non-ASCII (Thai) is written as numeric entities so Outlook cannot mangle it through the signature's code page.
# ใช้ทั้งอีเมลปกติและนัดประชุม (มีทติ้ง) ให้หน้าตาเหมือนกัน
function BodyHtml($body) {
  $enc = { param($t) $h = [System.Net.WebUtility]::HtmlEncode($t); $sb = New-Object System.Text.StringBuilder; for ($i = 0; $i -lt $h.Length; $i++) { $c = $h[$i]; if ([int]$c -lt 128) { [void]$sb.Append($c) } elseif ([char]::IsHighSurrogate($c) -and $i + 1 -lt $h.Length) { [void]$sb.Append('&#' + [char]::ConvertToUtf32($c, $h[$i + 1]) + ';'); $i++ } else { [void]$sb.Append('&#' + [int]$c + ';') } }; $sb.ToString() }
  $parts = foreach ($para in (($body -replace "`r", '') -split "`n[ `t]*`n")) {
    $ls = @($para -split "`n")
    if (($ls | Where-Object { $_ -notmatch '^[A-Za-z][A-Za-z ]{1,24}:\s' }).Count -eq 0) {
      '<div style="margin:0 0 16px;padding:3px 0 3px 12px;border-left:3px solid #0f2a5c">' + (($ls | ForEach-Object { $i = $_.IndexOf(':'); '<b>' + (& $enc $_.Substring(0, $i + 1)) + '</b>' + (& $enc $_.Substring($i + 1)) }) -join '<br>') + '</div>'
    } elseif ($ls[0].Length -le 24 -and $ls[0] -notmatch '[,.:]') {
      '<p style="margin:0 0 4px;font-family:Cambria,Georgia,serif;font-size:12pt;font-weight:bold;color:#0f2a5c">' + (& $enc $ls[0]) + '</p>' + $(if ($ls.Count -gt 1) { '<p style="margin:0 0 16px">' + ((& $enc ($ls[1..($ls.Count - 1)] -join "`n")) -replace "`n", '<br>') + '</p>' } else { '' })
    } else {
      '<p style="margin:0 0 16px">' + ((& $enc $para) -replace "`n", '<br>') + '</p>'
    }
  }
  '<div style="font-family:Calibri,Segoe UI,sans-serif;font-size:11pt;line-height:1.5;color:#1f2937">' + ($parts -join '') + '</div>'
}
# ไฟล์ลายเซ็นเริ่มต้นสำหรับข้อความใหม่ (ตั้งใน Outlook: ไฟล์ > ตัวเลือก > จดหมาย > ลายเซ็น) จาก registry ของโปรไฟล์ Outlook
# (เร็วกว่าเปิดอีเมลซ่อนให้ Outlook ใส่ลายเซ็น ซึ่งใช้เวลาหลายวินาที)
function SignatureFile {
  $dirName = 'Signatures'
  try { $v = (Get-ItemProperty 'HKCU:\Software\Microsoft\Office\16.0\Common\General' -ErrorAction Stop).Signatures; if ($v) { $dirName = $v } } catch { }
  $dir = Join-Path $env:APPDATA "Microsoft\$dirName"
  foreach ($pr in @(Get-ChildItem 'HKCU:\Software\Microsoft\Office\16.0\Outlook\Profiles' -ErrorAction SilentlyContinue)) {
    foreach ($ac in @(Get-ChildItem (Join-Path $pr.PSPath '9375CFF0413111d3B88A00104B2A6676') -ErrorAction SilentlyContinue)) {
      $ns = (Get-ItemProperty $ac.PSPath -ErrorAction SilentlyContinue).'New Signature'
      if (-not $ns) { continue }
      $name = if ($ns -is [byte[]]) { [Text.Encoding]::Unicode.GetString($ns).TrimEnd([char]0) } else { [string]$ns }
      $p = Join-Path $dir "$name.htm"
      if (Test-Path -LiteralPath $p) { return $p }
    }
  }
  $null
}
# แทรกข้อความไว้ต้นเนื้อความ (ก่อนลายเซ็นที่ Outlook ใส่ให้)
function InsertBody($item, $html) {
  $cur = $item.HTMLBody; $b = $cur.IndexOf('<body'); $at = if ($b -ge 0) { $cur.IndexOf('>', $b) + 1 } else { 0 }
  $item.HTMLBody = $cur.Insert($at, $html)
}

try { $ol = New-Object -ComObject Outlook.Application } catch { Fail 'ไม่พบ Outlook คลาสสิกในเครื่องนี้ (ตัวช่วยนี้ใช้กับ Outlook แบบ Desktop เท่านั้น)' }
if ($meeting) {
  $a = $ol.CreateItem(1)   # olAppointmentItem
  $a.MeetingStatus = 1     # olMeeting: ใส่ผู้เข้าร่วมแล้วเป็นคำเชิญ (ยังไม่ส่ง จนกว่าผู้ใช้กดส่ง)
  $a.Subject = $subject
  $fmt = "yyyy-MM-dd'T'HH:mm"; $inv = [Globalization.CultureInfo]::InvariantCulture
  $a.Start = [datetime]::ParseExact($start, $fmt, $inv); $a.End = [datetime]::ParseExact($end, $fmt, $inv)
  if ($loc) { $a.Location = $loc }
  $a.RequiredAttendees = $to.Replace(',', ';')
  if ($cc) { $a.OptionalAttendees = $cc.Replace(',', ';') }
  $a.Display()
  # เนื้อหาเหมือนอีเมลปกติ + ลายเซ็นเริ่มต้นของ Outlook: นัดประชุมใส่ HTML/ลายเซ็นเองไม่ได้ จึงประกอบไฟล์ HTML (ข้อความ + ไฟล์ลายเซ็น)
  # วางไฟล์ชั่วคราวไว้ในโฟลเดอร์ลายเซ็น (รูปในลายเซ็นอ้างที่อยู่แบบ relative) แล้วแทรกเข้าตัวแก้ไขของนัดประชุม · ทำไม่ได้ = ข้อความธรรมดา
  $ok = $false; $tmp = $null
  try {
    $html = BodyHtml $body
    $sig = SignatureFile
    if ($sig) {
      $raw = [IO.File]::ReadAllBytes($sig); $cs = 'utf-8'
      $head = [Text.Encoding]::ASCII.GetString($raw, 0, [Math]::Min(4000, $raw.Length))
      if ($head -match 'charset=["'']?([A-Za-z0-9_-]+)') { $cs = $Matches[1] }
      try { $encS = [Text.Encoding]::GetEncoding($cs) } catch { $encS = [Text.Encoding]::UTF8 }
      $txt = $encS.GetString($raw); $bi = $txt.IndexOf('<body'); $at = if ($bi -ge 0) { $txt.IndexOf('>', $bi) + 1 } else { 0 }
      $txt = $txt.Insert($at, $html)   # ข้อความเป็น ASCII ล้วน (ตัวอักษรไทยเป็น &#...;) ใช้รหัสอักษรเดียวกับไฟล์ลายเซ็นได้
      $tmp = Join-Path (Split-Path $sig) ('~guru-invite-' + [guid]::NewGuid().ToString('N') + '.htm')
      [IO.File]::WriteAllBytes($tmp, $encS.GetBytes($txt))
    } else {
      $tmp = Join-Path $env:TEMP ('guru-invite-' + [guid]::NewGuid().ToString('N') + '.htm')
      [IO.File]::WriteAllText($tmp, '<html><head><meta charset="utf-8"></head><body>' + $html + '</body></html>', [Text.Encoding]::UTF8)
    }
    # Teams add-in ใส่ลิงก์ประชุมออนไลน์ทับเนื้อความหลังเปิดหน้าต่าง: รอให้ใส่เสร็จก่อน (สูงสุด 4 วินาที) แล้วแทนที่ทั้งเนื้อความ — นัดหน้างานไม่ต้องมีลิงก์ Teams
    $teams = $false; try { foreach ($ad in $ol.COMAddIns) { if ($ad.Connect -and $ad.ProgId -match 'Teams') { $teams = $true } } } catch { }
    $doc = $a.GetInspector.WordEditor
    if ($teams) { for ($k = 0; $k -lt 40 -and $a.Body -notmatch 'teams\.microsoft\.com'; $k++) { Start-Sleep -Milliseconds 100 } ; Start-Sleep -Milliseconds 150 }
    $doc.Content.Delete() | Out-Null
    $doc.Range(0, 0).InsertFile($tmp)
    $ok = $true
  } catch { }
  if ($tmp) { Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue }
  if (-not $ok) { $a.Body = $body -replace "`r?`n", "`r`n" }
  AckWait; exit 0
}
$m = $ol.CreateItem(0)
$m.To = $to.Replace(',', ';')
$m.Subject = $subject
if ($cc) { $m.CC = $cc.Replace(',', ';') }
foreach ($p in $paths) { $m.Attachments.Add($p) | Out-Null }
$m.Display()   # เปิดหน้าต่างก่อน เพื่อให้ Outlook ใส่ลายเซ็นเริ่มต้นของบัญชีนี้ลงในเนื้อความ แล้วค่อยเติมข้อความไว้ก่อนลายเซ็น
InsertBody $m (BodyHtml $body)
AckWait
