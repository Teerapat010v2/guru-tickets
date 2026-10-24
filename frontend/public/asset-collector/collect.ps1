# Guru asset collector: reads the specs of this PC and shows them as a QR code.
# The technician scans the QR with the Guru web app (camera) to save the specs to the asset.
param([Parameter(Mandatory)][string]$Key)
$cs = Get-CimInstance Win32_ComputerSystem
$bios = Get-CimInstance Win32_BIOS
$disk = Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='$env:SystemDrive'"
$phys = Get-PhysicalDisk -ErrorAction SilentlyContinue | Select-Object -First 1
$payload = @{
  key   = $Key
  specs = @{
    model    = "$($cs.Manufacturer) $($cs.Model)".Trim()
    cpu      = (Get-CimInstance Win32_Processor | Select-Object -First 1).Name
    os       = (Get-CimInstance Win32_OperatingSystem).Caption
    diskType = if ($phys) { "$($phys.MediaType)" } else { '' }
    ramGB    = [math]::Round((Get-CimInstance Win32_PhysicalMemory | Measure-Object Capacity -Sum).Sum / 1GB)
    diskGB   = [math]::Round($disk.Size / 1GB)
    year     = if ($bios.ReleaseDate) { $bios.ReleaseDate.Year } else { $null }
  }
}
$json = $payload | ConvertTo-Json -Depth 4 -Compress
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
