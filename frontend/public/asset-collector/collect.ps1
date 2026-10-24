# Guru asset collector: reads basic specs of this PC and sends them to the desk with the asset key.
param([Parameter(Mandatory)][string]$Server, [Parameter(Mandatory)][string]$Key)
$cs = Get-CimInstance Win32_ComputerSystem
$bios = Get-CimInstance Win32_BIOS
$disk = Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='$env:SystemDrive'"
$phys = Get-PhysicalDisk -ErrorAction SilentlyContinue | Select-Object -First 1
$specs = @{
  model    = "$($cs.Manufacturer) $($cs.Model)".Trim()
  cpu      = (Get-CimInstance Win32_Processor | Select-Object -First 1).Name
  os       = (Get-CimInstance Win32_OperatingSystem).Caption
  diskType = if ($phys) { "$($phys.MediaType)" } else { '' }
  ramGB    = [math]::Round((Get-CimInstance Win32_PhysicalMemory | Measure-Object Capacity -Sum).Sum / 1GB)
  diskGB   = [math]::Round($disk.Size / 1GB)
  year     = if ($bios.ReleaseDate) { $bios.ReleaseDate.Year } else { $null }
}
$body = @{ key = $Key; specs = $specs } | ConvertTo-Json -Depth 3
Invoke-RestMethod -Uri "$Server/api/assets/collect" -Method Post -Body $body -ContentType 'application/json' | Out-Null
Write-Output "Sent specs to $Server"
