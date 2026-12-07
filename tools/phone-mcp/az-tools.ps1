param([string]$Mode = 'fix')
# AZ PHONE helper with Arabic dialogs. Modes: fix (reconnect phone), setup (fix + ADBKeyboard + register az-phone MCP).
$ErrorActionPreference = 'Continue'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root
$Adb = Join-Path $Root 'adb.exe'
$LogF = Join-Path $Root 'az-fix-log.txt'
$Utf8 = New-Object System.Text.UTF8Encoding($false)
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName Microsoft.VisualBasic
[IO.File]::WriteAllText($LogF, ("=== " + (Get-Date -Format s) + " mode=" + $Mode + "`r`n"), $Utf8)

function L([string]$m) { [IO.File]::AppendAllText($LogF, ($m + "`r`n"), $Utf8) }
function Msg([string]$t, [string]$icon = 'Information') {
  [void][System.Windows.Forms.MessageBox]::Show($t, 'AZ PHONE', 'OK', $icon, 'Button1', 'RtlReading, RightAlign')
}
function Ask([string]$prompt, [string]$def = '') {
  return ([Microsoft.VisualBasic.Interaction]::InputBox($prompt, 'AZ PHONE', $def)).Trim()
}
function Adb([string[]]$a) {
  $o = & $Adb @a 2>&1 | Out-String
  L ('> adb ' + ($a -join ' ') + "`r`n" + $o.Trim())
  return $o
}
function Online([string]$s) { return ((Adb @('-s', $s, 'get-state')) -match '(?m)^device\s*$') }
function Devices {
  $list = @()
  foreach ($l in ((Adb @('devices')) -split "`r?`n")) { if ($l -match '^(\S+)\s+device\s*$') { $list += $Matches[1] } }
  return ,$list
}
function Save-Addr([string]$a) { [IO.File]::WriteAllText((Join-Path $Root 'az-phone-address.txt'), ($a + "`r`n"), (New-Object System.Text.ASCIIEncoding)) ; L ('saved ' + $a) }

function Make-Fixed([string]$ser) {
  # switch to fixed port 5555 so it survives Wi-Fi port changes until the next reboot
  if ($ser -match ':5555$') { Save-Addr $ser; return $ser }
  $ipOut = Adb @('-s', $ser, 'shell', 'ip -f inet addr show wlan0')
  if ($ipOut -match 'inet (\d+\.\d+\.\d+\.\d+)') {
    $ip = $Matches[1]
    Adb @('-s', $ser, 'tcpip', '5555') | Out-Null
    Start-Sleep -Seconds 5
    Adb @('connect', "${ip}:5555") | Out-Null
    Start-Sleep -Seconds 2
    if (Online "${ip}:5555") { Save-Addr "${ip}:5555"; return "${ip}:5555" }
  }
  if ($ser -match '^\d+\.\d+\.\d+\.\d+:\d+$') { Save-Addr $ser }
  return $ser
}

function Fix-Phone {
  Adb @('start-server') | Out-Null
  $saved = ''
  if (Test-Path 'az-phone-address.txt') { $saved = ([string](Get-Content 'az-phone-address.txt' -TotalCount 1)).Trim() }
  if ($saved) { Adb @('connect', $saved) | Out-Null; if (Online $saved) { return (Make-Fixed $saved) } }
  foreach ($l in ((Adb @('mdns', 'services')) -split "`r?`n")) {
    if ($l -match '_adb-tls-connect\S*\s+(\d+\.\d+\.\d+\.\d+:\d+)') { Adb @('connect', $Matches[1]) | Out-Null }
  }
  $d = Devices
  if ($d.Count -ge 1) { return (Make-Fixed $d[0]) }

  for ($try = 1; $try -le 2; $try++) {
    $addr = Ask "في الجوال: الإعدادات ← خيارات المطوّر ← تصحيح الأخطاء اللاسلكي.`n`nاكتب «عنوان IP والمنفذ» الظاهر في أعلى تلك الصفحة (ليس رمز الإقران)، مثل:`n192.168.10.109:41234" '192.168.10.109:'
    $addr = $addr -replace '\s', ''
    if (-not $addr) { return $null }
    $o = Adb @('connect', $addr)
    Start-Sleep -Seconds 2
    if (Online $addr) { return (Make-Fixed $addr) }
    # not paired (or pairing lost): pair now
    Msg "لم يتصل الجوال على $addr.`n`nسنقوم بالإقران الآن: في نفس صفحة تصحيح الأخطاء اللاسلكي اضغط «إقران الجهاز باستخدام رمز الإقران» واترك النافذة مفتوحة، ثم اضغط موافق." 'Warning'
    $pair = (Ask "اكتب عنوان IP والمنفذ الظاهرين تحت رمز الإقران (في نافذة الإقران)، مثل:`n192.168.10.109:37123" '192.168.10.109:') -replace '\s', ''
    if (-not $pair) { return $null }
    $code = (Ask "اكتب رمز الإقران المكوّن من 6 أرقام:") -replace '\s', ''
    $po = Adb @('pair', $pair, $code)
    if ($po -notmatch 'Successfully') { Msg "فشل الإقران. تأكد من الرمز والعنوان وأعد المحاولة.`n`n$po" 'Error'; continue }
    Msg "تم الإقران بنجاح. الآن أغلق نافذة الإقران في الجوال لتعود لصفحة تصحيح الأخطاء اللاسلكي، ثم اضغط موافق."
  }
  return $null
}

$ser = Fix-Phone
if (-not $ser) {
  Msg "لم أتمكن من الاتصال بالجوال. تأكد أن الجوال والكمبيوتر على نفس الواي فاي وأن «تصحيح الأخطاء اللاسلكي» مفعّل، ثم أعد التشغيل.`nالتفاصيل في az-fix-log.txt" 'Error'
  exit 1
}
L ('connected ' + $ser)

if ($Mode -eq 'fix') {
  Msg "تم الاتصال بالجوال: $ser`n`nستظهر نافذة AZ PHONE خلال 30 ثانية من نافذة AZ-PHONE.bat المفتوحة. إن لم تكن مفتوحة فشغّل AZ-PHONE.bat مرة واحدة فقط."
  exit 0
}

# ---------- setup ----------
$apk = Join-Path $Root 'ADBKeyboard.apk'
if (-not (Test-Path $apk)) {
  try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $ProgressPreference = 'SilentlyContinue'
    Invoke-WebRequest -UseBasicParsing -Uri 'https://github.com/senzhk/ADBKeyBoard/raw/master/ADBKeyboard.apk' -OutFile $apk
  } catch { L ('apk download failed: ' + $_.Exception.Message) }
}
$kb = 'لم تُثبَّت (الكتابة بالعربي لن تعمل حالياً)'
if (Test-Path $apk) {
  $io = Adb @('-s', $ser, 'install', '-r', $apk)
  Adb @('-s', $ser, 'shell', 'ime enable com.android.adbkeyboard/.AdbIME') | Out-Null
  if ($io -match 'Success') { $kb = 'جاهزة' }
}

$reg = & (Join-Path $Root 'az-mcp-register.ps1') 2>&1 | Out-String
L ('register: ' + $reg.Trim())
if ($reg -notmatch 'OK') {
  Msg "تم الاتصال بالجوال ولوحة المفاتيح: $kb`n`nلكن لم أجد ملف إعدادات تطبيق Claude. التفاصيل في az-fix-log.txt" 'Error'
  exit 1
}
Msg "تم التجهيز:`n• الجوال متصل: $ser`n• لوحة مفاتيح الكتابة بالعربي: $kb`n• أُضيف خادم az-phone إلى تطبيق Claude`n`nالخطوة الأخيرة: أغلق تطبيق Claude تماماً (زر الفأرة الأيمن على أيقونته بجانب الساعة ثم Quit) وافتحه من جديد، ثم اكتب لي «جاهز»."
