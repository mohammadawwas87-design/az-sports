# Adds the az-phone MCP server to the Claude desktop app config (backup: *.bak-az).
$ErrorActionPreference = 'Stop'
$ps1 = Join-Path $PSScriptRoot 'az-phone-mcp.ps1'
$targets = @(Join-Path $env:APPDATA 'Claude\claude_desktop_config.json')
$pk = Join-Path $env:LOCALAPPDATA 'Packages'
if (Test-Path $pk) {
  Get-ChildItem $pk -Directory -Filter 'Claude_*' -ErrorAction SilentlyContinue | ForEach-Object {
    $targets += (Join-Path $_.FullName 'LocalCache\Roaming\Claude\claude_desktop_config.json')
  }
}
Get-ChildItem $env:LOCALAPPDATA -Directory -Filter 'claude_*' -ErrorAction SilentlyContinue | ForEach-Object {
  $c = Join-Path $_.FullName 'Claude-Data\claude_desktop_config.json'
  if (Test-Path $c) { $targets = @($c) + $targets }
}
foreach ($base in @((Join-Path $env:LOCALAPPDATA 'Claude-Data'), (Join-Path $env:APPDATA 'Claude-Data'))) {
  if (Test-Path $base) {
    Get-ChildItem $base -Recurse -Depth 3 -Filter 'claude_desktop_config.json' -ErrorAction SilentlyContinue | ForEach-Object { $targets = @($_.FullName) + $targets }
  }
}
$done = 0
foreach ($f in $targets) {
  $dir = Split-Path $f
  if (-not (Test-Path $dir)) {
    if ($f -like '*\Packages\*') { continue }
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
  }
  $cfg = New-Object psobject
  if (Test-Path $f) {
    Copy-Item $f ($f + '.bak-az') -Force
    $raw = [IO.File]::ReadAllText($f)
    if ($raw.Trim()) { $cfg = $raw | ConvertFrom-Json }
  }
  $entry = New-Object psobject -Property @{ command = 'powershell.exe'; args = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $ps1) }
  if (-not ($cfg.PSObject.Properties.Name -contains 'mcpServers')) { $cfg | Add-Member -NotePropertyName 'mcpServers' -NotePropertyValue (New-Object psobject) }
  if ($cfg.mcpServers.PSObject.Properties.Name -contains 'az-phone') { $cfg.mcpServers.'az-phone' = $entry }
  else { $cfg.mcpServers | Add-Member -NotePropertyName 'az-phone' -NotePropertyValue $entry }
  $bps1 = Join-Path $PSScriptRoot 'az-blender-mcp.ps1'
  if (Test-Path $bps1) {
    $bentry = New-Object psobject -Property @{ command = 'powershell.exe'; args = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $bps1) }
    if ($cfg.mcpServers.PSObject.Properties.Name -contains 'az-blender') { $cfg.mcpServers.'az-blender' = $bentry }
    else { $cfg.mcpServers | Add-Member -NotePropertyName 'az-blender' -NotePropertyValue $bentry }
  }
  [IO.File]::WriteAllText($f, ($cfg | ConvertTo-Json -Depth 50), (New-Object Text.UTF8Encoding($false)))
  Write-Output ('OK ' + $f)
  $done++
}
if ($done -eq 0) { Write-Output 'FAIL: Claude config folder not found' ; exit 1 }
