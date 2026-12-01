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
$HelperVersion = 11
$cb = $q['cb']; $t = $q['t']
# ตอบกลับแบบไม่รอ (เดิมรอสูงสุด 5 วินาทีก่อนเปิด Outlook) — เปิด Outlook ไปพร้อมกัน แล้วรอให้ส่งเสร็จตอนท้าย (AckWait)
$script:ackTask = $null
function Ack {
  if ($cb -match '^https?://[A-Za-z0-9.:\[\]-]+/api/helper/ack$' -and $t -match '^[0-9a-f]{24}$') {
    if ($DryRun) { "ack cb=$cb t=$t v=$HelperVersion"; return }
    $script:ackUrl = "${cb}?t=$t&v=$HelperVersion"
    # PowerShell 5.1 on some PCs still defaults to TLS 1.0 (server needs 1.2) = the reply silently fails: turn TLS 1.2 on
    try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch { }
    try { $script:ackTask = (New-Object System.Net.WebClient).DownloadStringTaskAsync($script:ackUrl) } catch { }
  }
}
# reply failed (TLS/proxy) = try once more with Windows' own curl.exe (Windows 10 1803+)
function AckWait {
  if (-not $script:ackUrl) { return }
  $ok = $false; if ($script:ackTask) { try { $ok = $script:ackTask.Wait(4000) } catch { } }
  if (-not $ok) { try { & curl.exe -s -m 5 -o NUL $script:ackUrl } catch { } }
}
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

# ใช้ทั้งอีเมลปกติและนัดประชุม (มีทติ้ง) ให้หน้าตาเหมือนกัน
function BodyHtml($body) {
  # แบบฟอร์ม: ย่อหน้า "หัวข้อ: ค่า" ทุกบรรทัด = ตารางรายละเอียด (ป้ายสีเทา · ค่าตัวหนา) · ที่เหลือเป็นย่อหน้า — เว้นบรรทัดว่าง = ขึ้นย่อหน้าใหม่
  # ฟอนต์: อังกฤษ Segoe UI 10pt · ภาษาไทย Leelawadee UI 9.5pt (ไม่กำหนด = Outlook ใช้ฟอนต์ไทยเริ่มต้นตัวใหญ่) · ภาษาไทยเป็น &#...; กัน Outlook แปลงรหัสอักษรผิด
  $enc = { param($t) $h = [System.Net.WebUtility]::HtmlEncode($t); $sb = New-Object System.Text.StringBuilder; for ($i = 0; $i -lt $h.Length; $i++) { $c = $h[$i]; if ([int]$c -lt 128) { [void]$sb.Append($c) } elseif ([char]::IsHighSurrogate($c) -and $i + 1 -lt $h.Length) { [void]$sb.Append('&#' + [char]::ConvertToUtf32($c, $h[$i + 1]) + ';'); $i++ } else { [void]$sb.Append('&#' + [int]$c + ';') } }; $sb.ToString() }
  $F = 'font-family:''Segoe UI'',sans-serif;font-size:10.0pt;color:#1F2937;mso-bidi-font-family:''Leelawadee UI'';mso-bidi-font-size:9.5pt'
  $TH = 'font-family:''Leelawadee UI'',Tahoma,sans-serif;font-size:9.5pt;mso-bidi-font-family:''Leelawadee UI'';mso-bidi-font-size:9.5pt'
  $txt = { param($t) (([regex]::Split($t, '([฀-๿]+(?:[ ]+[฀-๿]+)*)') | ForEach-Object { if ($_ -match '^[฀-๿]') { '<span lang=TH style="' + $TH + '">' + (& $enc $_) + '</span>' } else { [regex]::Replace((& $enc $_), 'https?://[^\s<]+', { param($m) $u = $m.Value; $t = if ($u -match 'google\.[a-z.]+/maps|maps\.app\.goo\.gl|goo\.gl/maps') { 'View location on Google Maps' } elseif ($u.Length -gt 60) { $u.Substring(0, 57) + '...' } else { $u }; '<a href="' + $u + '">' + $t + '</a>' }) } }) -join '') }
  $kvRe = '^[A-Za-z][A-Za-z ./]{1,28}:\s'
  $parts = foreach ($para in (($body -replace "`r", '') -split "`n[ `t]*`n")) {
    $ls = @($para -split "`n")
    if (@($ls | Where-Object { $_ -notmatch $kvRe }).Count -eq 0) {
      $rows = foreach ($l in $ls) { $i = $l.IndexOf(':')
        '<tr><td width=110 valign=top style="width:82.5pt;padding:4.0pt 10.0pt 4.0pt 0;border-bottom:solid #ECEFF3 1.0pt"><p class=MsoNormal style="margin:0;' + $F + ';color:#6B7480">' + (& $txt $l.Substring(0, $i)) + '</p></td>' +
        '<td valign=top style="padding:4.0pt 0;border-bottom:solid #ECEFF3 1.0pt"><p class=MsoNormal style="margin:0;' + $F + '"><b>' + (& $txt $l.Substring($i + 1).Trim()) + '</b></p></td></tr>' }
      '<table border=0 cellspacing=0 cellpadding=0 style="border-collapse:collapse;margin:0 0 10.0pt">' + ($rows -join '') + '</table><p class=MsoNormal style="margin:0;font-size:4.0pt">&nbsp;</p>'
    } else { '<p class=MsoNormal style="margin:0 0 10.0pt;' + $F + '">' + (($ls | ForEach-Object { & $txt $_ }) -join '<br>') + '</p>' }
  }
  ($parts -join '')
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
  $a.BusyStatus = 1        # olTentative: แสดงในปฏิทินเป็นสีจางลายเส้น (แบบนัด MA อื่น ๆ) ไม่ทึบเป็น "ไม่ว่าง"
  $a.Subject = $subject
  $fmt = "yyyy-MM-dd'T'HH:mm"; $inv = [Globalization.CultureInfo]::InvariantCulture
  $a.Start = [datetime]::ParseExact($start, $fmt, $inv); $a.End = [datetime]::ParseExact($end, $fmt, $inv)
  if ($loc) { $a.Location = $loc }
  $a.RequiredAttendees = $to.Replace(',', ';')
  if ($cc) { $a.OptionalAttendees = $cc.Replace(',', ';') }
  $a.Display()
  # เนื้อหาเหมือนอีเมลปกติ + ลายเซ็นของ Outlook: นัดประชุมใส่ HTML/ลายเซ็นเองไม่ได้ จึงสร้างในอีเมลชั่วคราว (ไม่แสดง ไม่บันทึก)
  # แล้วคัดลอกทั้งเนื้อหา (รวมรูปในลายเซ็น) มาแทนเนื้อความของนัดประชุม (รวมลิงก์ Teams ที่ add-in ใส่ให้ — นัดหน้างานไม่ต้องใช้) · ทำไม่ได้ = ข้อความธรรมดา
  $ok = $false
  try {
    $mi = $ol.CreateItem(0); $mins = $mi.GetInspector   # เปิดตัวแก้ไขแบบไม่แสดง = Outlook ใส่ลายเซ็นเริ่มต้นให้
    InsertBody $mi (BodyHtml $body)
    # Teams add-in ใส่ลิงก์ประชุมทับเนื้อความหลังเปิดหน้าต่าง: รอให้ใส่เสร็จก่อน (สูงสุด 4 วินาที) แล้วค่อยวางทับ
    $teams = $false; try { foreach ($ad in $ol.COMAddIns) { if ($ad.Connect -and $ad.ProgId -match 'Teams') { $teams = $true } } } catch { }
    if ($teams) { for ($k = 0; $k -lt 40 -and $a.Body -notmatch 'teams\.microsoft\.com'; $k++) { Start-Sleep -Milliseconds 100 } }
    $mins.WordEditor.Content.Copy()
    $a.GetInspector.WordEditor.Content.Paste()
    $mi.Close(1)   # olDiscard: ไม่บันทึกอีเมลชั่วคราว
    $ok = $true
  } catch { }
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
