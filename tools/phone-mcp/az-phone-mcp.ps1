# AZ PHONE - local MCP server (stdio) for AZ SPORT.
# Controls the Android phone directly through adb.exe (same folder) - no mouse, no window focus.
# Started by the Claude desktop app (claude_desktop_config.json -> mcpServers.az-phone).
# Log: az-mcp-log.txt (same folder).

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Adb  = Join-Path $Root 'adb.exe'
$Log  = Join-Path $Root 'az-mcp-log.txt'
$Utf8 = New-Object System.Text.UTF8Encoding($false)
[Console]::InputEncoding  = $Utf8
[Console]::OutputEncoding = $Utf8
$stdin  = New-Object System.IO.StreamReader([Console]::OpenStandardInput(), $Utf8)
$stdout = New-Object System.IO.StreamWriter([Console]::OpenStandardOutput(), $Utf8)
$stdout.AutoFlush = $true
Add-Type -AssemblyName System.Drawing

$script:Serial = $null
$script:Factor = $null      # device pixels per screenshot pixel
$script:ShotW  = 540        # width of the screenshots we return
$AdbIme = 'com.android.adbkeyboard/.AdbIME'

function Write-Log([string]$m) {
  try { [IO.File]::AppendAllText($Log, ((Get-Date -Format 's') + ' ' + $m + "`r`n"), $Utf8) } catch {}
}

function Quote-Arg([string]$s) {
  if ($s -eq '') { return '""' }
  if ($s -notmatch '[\s"]') { return $s }
  $e = $s -replace '(\\*)"', '$1$1\"'
  $e = $e -replace '(\\+)$', '$1$1'
  return '"' + $e + '"'
}

function Run-Adb([string[]]$a, [int]$timeoutMs = 60000) {
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $Adb
  $psi.Arguments = (($a | ForEach-Object { Quote-Arg $_ }) -join ' ')
  $psi.UseShellExecute = $false
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $true
  $psi.CreateNoWindow = $true
  $psi.StandardOutputEncoding = $Utf8
  $psi.StandardErrorEncoding = $Utf8
  $p = [System.Diagnostics.Process]::Start($psi)
  $o = $p.StandardOutput.ReadToEndAsync()
  $e = $p.StandardError.ReadToEndAsync()
  if (-not $p.WaitForExit($timeoutMs)) {
    try { $p.Kill() } catch {}
    throw ('adb timeout: ' + ($a -join ' '))
  }
  $p.WaitForExit()
  return [pscustomobject]@{ Code = $p.ExitCode; Out = ($o.Result + $e.Result) }
}

function Get-Devices {
  $r = Run-Adb @('devices') 15000
  $list = @()
  foreach ($l in ($r.Out -split "`r?`n")) { if ($l -match '^(\S+)\s+device\s*$') { $list += $Matches[1] } }
  return ,$list
}

function Try-Connect([string]$addr) {
  $null = Run-Adb @('connect', $addr) 15000
  return ((Get-Devices) -contains $addr)
}

function Save-Addr([string]$addr) {
  try { [IO.File]::WriteAllText((Join-Path $Root 'az-phone-address.txt'), ($addr + "`r`n"), (New-Object System.Text.ASCIIEncoding)) } catch {}
  Write-Log ('address saved ' + $addr)
}

# After a reboot or a Wi-Fi port change: switch the phone back to the fixed port 5555.
function Make-Fixed([string]$s) {
  if ($s -match ':5555$') { Save-Addr $s; return $s }
  $ipOut = (Run-Adb @('-s', $s, 'shell', 'ip -f inet addr show wlan0') 15000).Out
  if ($ipOut -match 'inet (\d+\.\d+\.\d+\.\d+)') {
    $fixed = $Matches[1] + ':5555'
    $null = Run-Adb @('-s', $s, 'tcpip', '5555') 15000
    Start-Sleep -Seconds 4
    if (Try-Connect $fixed) { Save-Addr $fixed; return $fixed }
  }
  if ($s -match '^\d+\.\d+\.\d+\.\d+:\d+$') { Save-Addr $s }
  return $s
}

function Get-Serial {
  $want = $null
  $f = Join-Path $Root 'az-phone-address.txt'
  if (Test-Path $f) { $want = ([string](Get-Content $f -TotalCount 1)).Trim() }
  $devs = Get-Devices
  if ($want -and ($devs -contains $want)) { return $want }
  if ($want -and (Try-Connect $want)) { return $want }
  # USB cable or any already-connected device
  $devs = Get-Devices
  $ip = @($devs | Where-Object { $_ -match '^\d+\.\d+\.\d+\.\d+:\d+$' })
  $usb = @($devs | Where-Object { $_ -notmatch ':' -and $_ -notmatch '_adb-tls' })
  if ($usb.Count -ge 1) { return $usb[0] }
  if ($ip.Count -ge 1) { return (Make-Fixed $ip[0]) }
  # Wireless debugging after a reboot: find the new port on the network (already paired, no code needed)
  $m = (Run-Adb @('mdns', 'services') 15000).Out
  foreach ($l in ($m -split "`r?`n")) {
    if ($l -match '_adb-tls-connect\S*\s+(\d+\.\d+\.\d+\.\d+:\d+)') {
      $a = $Matches[1]
      Write-Log ('mdns found ' + $a)
      if (Try-Connect $a) { return (Make-Fixed $a) }
    }
  }
  # same IP, maybe only the port changed and mdns is blocked: nothing more to try without the phone
  $devs = Get-Devices
  if ($devs.Count -ge 1) { return $devs[0] }
  throw 'No phone reachable. Check that Wireless debugging is ON on the phone and both are on the same Wi-Fi; if the phone was never paired with this PC run AZ-FIX.bat.'
}

function A([string[]]$a, [int]$t = 60000) {
  if (-not $script:Serial) { $script:Serial = Get-Serial }
  $r = Run-Adb (@('-s', $script:Serial) + $a) $t
  if ($r.Out -match '(?m)^(adb: )?error: .*(not found|offline|no devices|unauthorized|closed)') {
    $script:Serial = Get-Serial
    $r = Run-Adb (@('-s', $script:Serial) + $a) $t
  }
  return $r
}

function Sh([string]$cmd, [int]$t = 60000) { return (A @('shell', $cmd) $t).Out }

function Get-Size {
  $o = Sh 'wm size'
  $m = [regex]::Matches($o, '(\d+)x(\d+)')
  if ($m.Count -eq 0) { throw ('wm size failed: ' + $o) }
  $last = $m[$m.Count - 1]
  return @([int]$last.Groups[1].Value, [int]$last.Groups[2].Value)
}

function Ensure-Factor {
  if (-not $script:Factor) { $s = Get-Size; $script:Factor = $s[0] / [double]$script:ShotW }
}

function Dv($v) { Ensure-Factor; return [int][math]::Round(([double]$v) * $script:Factor) }

function Text-Result([string]$t) { return @{ content = @(@{ type = 'text'; text = $t }) } }


# ---------------- phone booking (one task at a time) ----------------
$LockF = Join-Path $Root 'az-phone-lock.json'
function Get-Lock {
  if (-not (Test-Path $LockF)) { return $null }
  try { $l = [IO.File]::ReadAllText($LockF) | ConvertFrom-Json } catch { return $null }
  if ([datetime]::Parse($l.until) -lt (Get-Date)) { return $null }
  return $l
}
function Check-Lock($p) {
  $l = Get-Lock
  if ($null -eq $l) { return }
  $me = [string]$p.owner
  if ($me -and $me -eq $l.owner) { return }
  throw ('PHONE BUSY: booked by "' + $l.owner + '" until ' + ([datetime]::Parse($l.until)).ToString('HH:mm') + ' (PC time). Do your other work (TikTok/YouTube/site) and come back, or leave Instagram items for the hourly Instagram task. If this is your own booking, pass the same owner.')
}
function Tool-Claim($p) {
  $owner = [string]$p.owner
  if (-not $owner) { throw 'owner is required (e.g. the task name)' }
  $mins = 15; if ($p.minutes) { $mins = [math]::Min(45, [math]::Max(1, [int]$p.minutes)) }
  $l = Get-Lock
  if ($l -and $l.owner -ne $owner) { throw ('PHONE BUSY: booked by "' + $l.owner + '" until ' + ([datetime]::Parse($l.until)).ToString('HH:mm') + ' (PC time). Try again after that.') }
  $until = (Get-Date).AddMinutes($mins)
  [IO.File]::WriteAllText($LockF, (@{ owner = $owner; until = $until.ToString('o'); since = (Get-Date).ToString('o') } | ConvertTo-Json -Compress), $Utf8)
  Write-Log ('claim ' + $owner + ' until ' + $until.ToString('HH:mm'))
  return Text-Result ('phone booked for "' + $owner + '" until ' + $until.ToString('HH:mm') + ' (PC time). Pass owner="' + $owner + '" to every action; call phone_release when done (re-claim to extend).')
}
function Tool-Release($p) {
  $l = Get-Lock
  if ($null -eq $l) { return Text-Result 'phone was free' }
  if ([string]$p.owner -ne $l.owner) { throw ('booked by "' + $l.owner + '" - only that owner can release (it also expires by itself at ' + ([datetime]::Parse($l.until)).ToString('HH:mm') + ')') }
  Remove-Item $LockF -Force -ErrorAction SilentlyContinue
  Write-Log ('release ' + $l.owner)
  return Text-Result 'phone released'
}

# ---------------- tools ----------------

function Tool-Status($p) {
  $script:Serial = Get-Serial
  $size = Get-Size
  $bat = (Sh 'dumpsys battery | grep level').Trim()
  $wake = (Sh 'dumpsys power | grep -m1 mWakefulness=').Trim()
  $focus = (Sh 'dumpsys window | grep -m1 mCurrentFocus').Trim()
  $kb = 'no'
  if ((Sh 'pm list packages com.android.adbkeyboard') -match 'adbkeyboard') { $kb = 'yes' }
  $lk = Get-Lock; $ls = 'free'; if ($lk) { $ls = 'booked by "' + $lk.owner + '" until ' + ([datetime]::Parse($lk.until)).ToString('HH:mm') }
  $t = "booking: $ls`nserial: $($script:Serial)`nscreen: $($size[0])x$($size[1]) (tool coordinates use a $($script:ShotW)px-wide space)`n$bat`n$wake`n$focus`nADBKeyboard (Arabic typing): $kb"
  return Text-Result $t
}

function Tool-Screenshot($p) {
  $tmp = Join-Path $env:TEMP 'az_cap.png'
  if (Test-Path $tmp) { Remove-Item $tmp -Force }
  $null = Sh 'rm -f /sdcard/az_cap.png /sdcard/az_ui.xml; screencap -p /data/local/tmp/az_cap.png'
  $r = A @('pull', '/data/local/tmp/az_cap.png', $tmp)
  if (-not (Test-Path $tmp)) { throw ('screenshot pull failed: ' + $r.Out) }
  $img = [System.Drawing.Image]::FromFile($tmp)
  try {
    $dw = $img.Width; $dh = $img.Height
    $w = $script:ShotW
    $h = [int][math]::Round($dh * $w / [double]$dw)
    $bmp = New-Object System.Drawing.Bitmap($w, $h)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.DrawImage($img, 0, 0, $w, $h)
    $g.Dispose()
    $ms = New-Object System.IO.MemoryStream
    $enc = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' } | Select-Object -First 1
    $ep = New-Object System.Drawing.Imaging.EncoderParameters(1)
    $ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]75)
    $bmp.Save($ms, $enc, $ep)
    $bmp.Dispose()
    $b64 = [Convert]::ToBase64String($ms.ToArray())
  } finally { $img.Dispose() }
  $script:Factor = $dw / [double]$w
  $note = "Screenshot ${w}x${h} (device ${dw}x${dh}). Use these image coordinates for phone_tap / phone_swipe / phone_long_press. If it is all black, call phone_key wake."
  return @{ content = @(@{ type = 'image'; data = $b64; mimeType = 'image/jpeg' }, @{ type = 'text'; text = $note }) }
}

function Tool-Ui($p) {
  Ensure-Factor
  $o = Sh 'uiautomator dump /data/local/tmp/az_ui.xml' 40000
  $xt = (A @('exec-out', 'cat', '/data/local/tmp/az_ui.xml')).Out
  $i = $xt.IndexOf('<?xml')
  if ($i -lt 0) { $i = $xt.IndexOf('<hierarchy') }
  if ($i -lt 0) { throw ('UI dump failed (screens with playing video often fail; use phone_screenshot): ' + $o) }
  [xml]$x = $xt.Substring($i)
  $flt = [string]$p.filter
  $out = New-Object System.Collections.Generic.List[string]
  foreach ($n in $x.SelectNodes('//node')) {
    $t = $n.GetAttribute('text'); $d = $n.GetAttribute('content-desc')
    $rid = $n.GetAttribute('resource-id'); $clk = ($n.GetAttribute('clickable') -eq 'true')
    if (-not $t -and -not $d -and -not $clk) { continue }
    if ($flt -and -not ((($t + ' ' + $d + ' ' + $rid)).ToLower().Contains($flt.ToLower()))) { continue }
    if ($n.GetAttribute('bounds') -notmatch '\[(\d+),(\d+)\]\[(\d+),(\d+)\]') { continue }
    $cx = [int][math]::Round((([int]$Matches[1] + [int]$Matches[3]) / 2.0) / $script:Factor)
    $cy = [int][math]::Round((([int]$Matches[2] + [int]$Matches[4]) / 2.0) / $script:Factor)
    $label = @()
    if ($t) { $label += ('text="' + $t + '"') }
    if ($d) { $label += ('desc="' + $d + '"') }
    if ($rid) { $label += ('id=' + ($rid -replace '^.*:id/', '')) }
    if ($clk) { $label += 'clickable' }
    $out.Add(('(' + $cx + ',' + $cy + ') ' + ($label -join ' ')))
    if ($out.Count -ge 200) { break }
  }
  if ($out.Count -eq 0) { return Text-Result 'No matching elements.' }
  return Text-Result ("Elements (center x,y in the $($script:ShotW)px space):`n" + ($out -join "`n"))
}

function Tool-Tap($p) {
  Check-Lock $p
  $x = Dv $p.x; $y = Dv $p.y
  $null = Sh "input tap $x $y"
  return Text-Result "tapped ($($p.x),$($p.y)) -> device ($x,$y)"
}

function Tool-LongPress($p) {
  Check-Lock $p
  $ms = 800; if ($p.ms) { $ms = [int]$p.ms }
  $x = Dv $p.x; $y = Dv $p.y
  $null = Sh "input swipe $x $y $x $y $ms"
  return Text-Result "long-pressed ($($p.x),$($p.y)) for $ms ms"
}

function Tool-Swipe($p) {
  Check-Lock $p
  $ms = 400; if ($p.ms) { $ms = [int]$p.ms }
  $null = Sh ("input swipe {0} {1} {2} {3} {4}" -f (Dv $p.x1), (Dv $p.y1), (Dv $p.x2), (Dv $p.y2), $ms)
  return Text-Result 'swiped'
}

function Tool-Key($p) {
  Check-Lock $p
  $map = @{ home = 3; back = 4; recents = 187; enter = 66; wake = 224; sleep = 223; delete = 67; tab = 61; menu = 82; space = 62 }
  $k = ([string]$p.key).ToLower()
  if (-not $map.ContainsKey($k)) { throw ('unknown key: ' + $k + ' (use: ' + (($map.Keys | Sort-Object) -join ', ') + ')') }
  $null = Sh ('input keyevent ' + $map[$k])
  return Text-Result ('key ' + $k)
}

function Tool-Type($p) {
  Check-Lock $p
  $text = [string]$p.text
  if ((Sh 'pm list packages com.android.adbkeyboard') -notmatch 'adbkeyboard') { throw 'ADBKeyboard is not installed on the phone. Run AZ-MCP-SETUP.bat once.' }
  $null = Sh "ime enable $AdbIme"
  $prev = (Sh 'settings get secure default_input_method').Trim()
  $null = Sh "ime set $AdbIme"
  Start-Sleep -Milliseconds 700
  try {
    if ($p.clear) { $null = Sh 'am broadcast -a ADB_CLEAR_TEXT'; Start-Sleep -Milliseconds 300 }
    $b64 = [Convert]::ToBase64String($Utf8.GetBytes($text))
    $o = Sh ('am broadcast -a ADB_INPUT_B64 --es msg ' + $b64)
    Start-Sleep -Milliseconds 500
  } finally {
    if ($prev -and $prev -ne 'null' -and $prev -ne $AdbIme -and -not $p.keep_keyboard) { $null = Sh "ime set $prev" }
  }
  return Text-Result ('typed ' + $text.Length + ' chars into the focused field. ' + ($o -replace '\s+', ' ').Trim())
}

function Tool-Open($p) {
  Check-Lock $p
  $aliases = @{ instagram = 'com.instagram.android'; browser = 'com.sec.android.app.sbrowser'; phone = 'com.samsung.android.dialer'; gallery = 'com.sec.android.gallery3d'; tiktok = 'com.zhiliaoapp.musically'; youtube = 'com.google.android.youtube' }
  $a = [string]$p.app
  $pkg = $a; if ($aliases.ContainsKey($a.ToLower())) { $pkg = $aliases[$a.ToLower()] }
  if ($pkg -notmatch '^[A-Za-z0-9_.]+$') { throw 'bad package name' }
  $o = Sh "monkey -p $pkg -c android.intent.category.LAUNCHER 1"
  if ($o -match 'No activities found') { throw ('app not found: ' + $pkg) }
  return Text-Result ('opened ' + $pkg)
}

function Allowed-Url([string]$u) {
  return ($u -match '^https://(www\.)?azsport\.net/' -or $u -match '^https://mohammadawwas87-design\.github\.io/' -or $u -match '^https://raw\.githubusercontent\.com/mohammadawwas87-design/')
}

function Tool-OpenUrl($p) {
  Check-Lock $p
  $u = [string]$p.url
  if (-not (Allowed-Url $u)) { throw 'Only azsport.net and the project GitHub URLs are allowed.' }
  if ($u -match "['`"\s]") { throw 'bad url' }
  $null = Sh ("am start -a android.intent.action.VIEW -d '" + $u + "'")
  return Text-Result ('opened in the phone browser: ' + $u)
}

function Tool-PushUrl($p) {
  Check-Lock $p
  $u = [string]$p.url
  if (-not (Allowed-Url $u)) { throw 'Only azsport.net and the project GitHub URLs are allowed.' }
  $name = [string]$p.name
  if (-not $name) { $name = [IO.Path]::GetFileName(([uri]$u).AbsolutePath) }
  if ($name -notmatch '^[A-Za-z0-9._-]+$') { throw ('bad file name: ' + $name) }
  $tmp = Join-Path $env:TEMP $name
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $ProgressPreference = 'SilentlyContinue'
  Invoke-WebRequest -Uri $u -OutFile $tmp -UseBasicParsing
  $len = (Get-Item $tmp).Length
  $ext = [IO.Path]::GetExtension($name).ToLower()
  $dir = '/sdcard/Pictures/AZSPORT'
  if ($ext -eq '.mp4' -or $ext -eq '.mov') { $dir = '/sdcard/Movies/AZSPORT' }
  $null = Sh "mkdir -p $dir"
  $r = A @('push', $tmp, "$dir/$name") 600000
  $null = Sh "touch '$dir/$name'"
  $null = Sh "am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d 'file://$dir/$name'"
  Remove-Item $tmp -Force -ErrorAction SilentlyContinue
  return Text-Result ("pushed $name ($len bytes) to $dir/$name - it should be the newest item in the gallery. " + ($r.Out -replace '\s+', ' ').Trim())
}


# Remove one file from the phone and from the gallery index.
function Remove-PhoneFile([string]$path) {
  if ($path -match "['`"]") { return }
  $null = Sh ("rm -f '" + $path + "'")
  $abs = $path -replace '^/sdcard/', '/storage/emulated/0/'
  $null = Sh ("content delete --uri content://media/external/file --where ""_data='" + $abs + "'""")
  $null = Sh ("am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d 'file://" + $path + "'")
}

function List-Dir([string]$dir) {
  $o = Sh ("ls -1 '" + $dir + "' 2>/dev/null")
  return @(($o -split "`r?`n") | Where-Object { $_ -and $_ -notmatch 'No such file' } | ForEach-Object { $_.Trim() })
}

# After a round: delete the files we copied to the phone (Movies/AZSPORT, Pictures/AZSPORT) so the gallery stays clean.
function Tool-Cleanup($p) {
  Check-Lock $p
  $removed = @()
  foreach ($d in @('/sdcard/Movies/AZSPORT', '/sdcard/Pictures/AZSPORT')) {
    foreach ($f in (List-Dir $d)) { if ($f -match '^[A-Za-z0-9._-]+$') { Remove-PhoneFile ($d + '/' + $f); $removed += $f } }
  }
  if ($p.downloads) {
    foreach ($f in @($p.downloads)) {
      $n = [string]$f
      if ($n -notmatch '^[^/\\]+\.(mp4|mov|jpg|jpeg|png|webp)$') { continue }
      Remove-PhoneFile ('/sdcard/Download/' + $n); $removed += ('Download/' + $n)
    }
  }
  Write-Log ('cleanup ' + ($removed -join ', '))
  if ($removed.Count -eq 0) { return Text-Result 'nothing to clean' }
  return Text-Result ('deleted from the phone and gallery: ' + ($removed -join ', '))
}

function Tool-ListDownloads($p) {
  $o = Sh "ls -lt /sdcard/Download/ 2>/dev/null | head -100"
  return Text-Result ("/sdcard/Download (newest first):`n" + $o)
}

# ---------------- MCP plumbing ----------------

function O([hashtable]$props, [string[]]$req) {
  $s = @{ type = 'object'; properties = $props }
  if ($req) { $s.required = $req }
  return $s
}
$num = @{ type = 'number' }
$own = @{ type = 'string'; description = 'your booking name (from phone_claim)' }
$Tools = @(
  @{ name = 'phone_claim'; description = 'Book the phone for your task before acting (owner = task name, minutes default 15, max 45). Other tasks are refused while it is booked, so two tasks never tap over each other. Re-claim to extend; it expires by itself.'; inputSchema = (O @{ owner = @{ type = 'string' }; minutes = $num } @('owner')) },
  @{ name = 'phone_release'; description = 'Release your phone booking as soon as you finish (owner = same name).'; inputSchema = (O @{ owner = @{ type = 'string' } } @('owner')) },
  @{ name = 'phone_cleanup'; description = 'END OF EVERY ROUND (Mohammad''s rule): delete the files you copied to the phone with phone_push_url (Movies/AZSPORT and Pictures/AZSPORT) from the phone and the gallery. Optional downloads = list of file names in /sdcard/Download to delete too (media files only; see phone_list_downloads). Deletion is permanent.'; inputSchema = (O @{ owner = $own; downloads = @{ type = 'array'; items = @{ type = 'string' } } } $null) },
  @{ name = 'phone_list_downloads'; description = 'List /sdcard/Download on the phone (newest first) - files downloaded with the phone browser.'; inputSchema = (O @{} $null) },
  @{ name = 'phone_status'; description = 'AZ PHONE (Samsung A15) status, including who has it booked: adb serial, screen size, battery, wakefulness, focused app, whether Arabic typing (ADBKeyboard) is ready.'; inputSchema = (O @{} $null) },
  @{ name = 'phone_screenshot'; description = 'Screenshot of the phone screen (540px wide JPEG). All tap/swipe coordinates use this image space. Does not touch the PC mouse or windows.'; inputSchema = (O @{} $null) },
  @{ name = 'phone_ui'; description = 'List on-screen UI elements (text, description, id, clickable) with their center coordinates in the 540px screenshot space. Optional filter (substring, case-insensitive). May fail while a video is playing.'; inputSchema = (O @{ filter = @{ type = 'string' } } $null) },
  @{ name = 'phone_tap'; description = 'Tap the phone at (x,y) in screenshot coordinates.'; inputSchema = (O @{ owner = $own; x = $num; y = $num } @('x', 'y')) },
  @{ name = 'phone_long_press'; description = 'Long-press at (x,y) in screenshot coordinates (default 800 ms).'; inputSchema = (O @{ owner = $own; x = $num; y = $num; ms = $num } @('x', 'y')) },
  @{ name = 'phone_swipe'; description = 'Swipe/drag from (x1,y1) to (x2,y2) in screenshot coordinates (default 400 ms). Use to scroll.'; inputSchema = (O @{ owner = $own; x1 = $num; y1 = $num; x2 = $num; y2 = $num; ms = $num } @('x1', 'y1', 'x2', 'y2')) },
  @{ name = 'phone_key'; description = 'Press a key: home, back, recents, enter, wake, sleep, delete, tab, menu, space.'; inputSchema = (O @{ owner = $own; key = @{ type = 'string' } } @('key')) },
  @{ name = 'phone_type'; description = 'Type text (Arabic, emoji and newlines supported) into the focused field via ADBKeyboard; clear=true empties the field first. Restores the normal keyboard afterwards.'; inputSchema = (O @{ owner = $own; text = @{ type = 'string' }; clear = @{ type = 'boolean' }; keep_keyboard = @{ type = 'boolean' } } @('text')) },
  @{ name = 'phone_open_app'; description = 'Launch an app: instagram, browser (Samsung Internet), phone, gallery, tiktok, youtube, or an Android package name.'; inputSchema = (O @{ owner = $own; app = @{ type = 'string' } } @('app')) },
  @{ name = 'phone_open_url'; description = 'Open an azsport.net / project GitHub URL in the phone browser.'; inputSchema = (O @{ owner = $own; url = @{ type = 'string' } } @('url')) },
  @{ name = 'phone_push_url'; description = 'Download a file from azsport.net / project GitHub on the PC and copy it straight into the phone gallery (Movies/AZSPORT or Pictures/AZSPORT), ready to pick in Instagram. Optional name.'; inputSchema = (O @{ owner = $own; url = @{ type = 'string' }; name = @{ type = 'string' } } @('url')) }
)

function Send-Msg($obj) { $stdout.WriteLine(($obj | ConvertTo-Json -Depth 40 -Compress)) }

Write-Log 'server start'
while ($true) {
  $line = $stdin.ReadLine()
  if ($null -eq $line) { break }
  if (-not $line.Trim()) { continue }
  try { $msg = $line | ConvertFrom-Json } catch { Write-Log ('bad json: ' + $line); continue }
  $hasId = ($msg.PSObject.Properties.Name -contains 'id')
  $id = $null; if ($hasId) { $id = $msg.id }
  try {
    switch ([string]$msg.method) {
      'initialize' {
        $pv = '2024-11-05'
        if ($msg.params -and $msg.params.protocolVersion) { $pv = [string]$msg.params.protocolVersion }
        Send-Msg @{ jsonrpc = '2.0'; id = $id; result = @{ protocolVersion = $pv; capabilities = @{ tools = @{} }; serverInfo = @{ name = 'az-phone'; version = '1.0.0' } } }
      }
      'tools/list' { Send-Msg @{ jsonrpc = '2.0'; id = $id; result = @{ tools = $Tools } } }
      'ping' { Send-Msg @{ jsonrpc = '2.0'; id = $id; result = @{} } }
      'tools/call' {
        $name = [string]$msg.params.name
        $p = $msg.params.arguments
        if ($null -eq $p) { $p = New-Object psobject }
        Write-Log ('call ' + $name)
        try {
          $res = $null
          switch ($name) {
            'phone_claim'      { $res = Tool-Claim $p }
            'phone_release'    { $res = Tool-Release $p }
            'phone_cleanup'    { $res = Tool-Cleanup $p }
            'phone_list_downloads' { $res = Tool-ListDownloads $p }
            'phone_status'     { $res = Tool-Status $p }
            'phone_screenshot' { $res = Tool-Screenshot $p }
            'phone_ui'         { $res = Tool-Ui $p }
            'phone_tap'        { $res = Tool-Tap $p }
            'phone_long_press' { $res = Tool-LongPress $p }
            'phone_swipe'      { $res = Tool-Swipe $p }
            'phone_key'        { $res = Tool-Key $p }
            'phone_type'       { $res = Tool-Type $p }
            'phone_open_app'   { $res = Tool-Open $p }
            'phone_open_url'   { $res = Tool-OpenUrl $p }
            'phone_push_url'   { $res = Tool-PushUrl $p }
            default            { throw ('unknown tool: ' + $name) }
          }
          Send-Msg @{ jsonrpc = '2.0'; id = $id; result = $res }
        } catch {
          Write-Log ('error ' + $name + ': ' + $_.Exception.Message)
          Send-Msg @{ jsonrpc = '2.0'; id = $id; result = @{ content = @(@{ type = 'text'; text = ('Error: ' + $_.Exception.Message) }); isError = $true } }
        }
      }
      default {
        if ($hasId) { Send-Msg @{ jsonrpc = '2.0'; id = $id; error = @{ code = -32601; message = ('Method not found: ' + $msg.method) } } }
      }
    }
  } catch {
    Write-Log ('fatal: ' + $_.Exception.Message)
    if ($hasId) { Send-Msg @{ jsonrpc = '2.0'; id = $id; error = @{ code = -32603; message = $_.Exception.Message } } }
  }
}
Write-Log 'server stop'
