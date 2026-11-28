# Guru asset collector: reads the detailed specs of this PC and shows them as a QR code.
# The technician scans the QR with the Guru web app (camera) to save the specs to the asset.
param([Parameter(Mandatory)][string]$Key)
$cs = Get-CimInstance Win32_ComputerSystem
$bios = Get-CimInstance Win32_BIOS
$os = Get-CimInstance Win32_OperatingSystem
$disk = Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='$env:SystemDrive'"
$phys = @(Get-PhysicalDisk -ErrorAction SilentlyContinue)
$mem = @(Get-CimInstance Win32_PhysicalMemory)
$gpu = (Get-CimInstance Win32_VideoController | Select-Object -First 1).Name
$nic = Get-NetAdapter -Physical -ErrorAction SilentlyContinue | Where-Object Status -eq 'Up' | Select-Object -First 1
$ip = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } | Select-Object -First 1
$ramGB = [math]::Round(($mem | Measure-Object Capacity -Sum).Sum / 1GB)
$ramDesc = (($mem | ForEach-Object { '{0}GB {1}MHz' -f [math]::Round($_.Capacity / 1GB), $_.Speed }) -join ' + ')
$disks = @($phys | ForEach-Object { @{ name = "$($_.FriendlyName)"; type = "$($_.MediaType)"; sizeGB = [math]::Round($_.Size / 1GB) } })
$payload = @{
  key   = $Key
  specs = @{
    model    = "$($cs.Manufacturer) $($cs.Model)".Trim()
    hostname = $env:COMPUTERNAME
    cpu      = (Get-CimInstance Win32_Processor | Select-Object -First 1).Name
    gpu      = "$gpu"
    ram      = "$ramDesc"
    ramGB    = $ramGB
    diskType = if ($phys) { "$($phys[0].MediaType)" } else { '' }
    diskGB   = [math]::Round($disk.Size / 1GB)
    diskFreeGB = [math]::Round($disk.FreeSpace / 1GB)
    disks    = $disks
    os       = $os.Caption
    osBuild  = $os.Version
    bios     = "$($bios.SMBIOSBIOSVersion)"
    mac      = if ($nic) { "$($nic.MacAddress)" } else { '' }
    ip       = if ($ip) { "$($ip.IPAddress)" } else { '' }
    lastBoot = $os.LastBootUpTime.ToString('yyyy-MM-dd HH:mm')
    year     = if ($bios.ReleaseDate) { $bios.ReleaseDate.Year } else { $null }
  }
}
$json = $payload | ConvertTo-Json -Depth 5 -Compress
$html = @"
<!doctype html><meta charset="utf-8"><title>Guru QR</title>
<body style="font-family:sans-serif;text-align:center">
<h3>??????????? QR ??????????? Guru</h3><div id="q" style="display:inline-block"></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script>
<script>const P = $json; new QRCode(document.getElementById('q'), { text: JSON.stringify(P), width: 320, height: 320 });</script>
"@
$file = Join-Path $env:TEMP 'guru-asset-qr.html'
Set-Content -Path $file -Value $html -Encoding utf8
Start-Process $file
Write-Output "Showing QR for the specs in $file"
