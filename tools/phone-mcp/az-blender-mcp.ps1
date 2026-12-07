# AZ BLENDER - local MCP server (stdio) for AZ SPORT.
# Runs Blender in the background (no window, no mouse) at low priority, so Mohammad's own work is not disturbed.
# Started by the Claude desktop app (claude_desktop_config.json -> mcpServers.az-blender). Log: az-blender-log.txt

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Log  = Join-Path $Root 'az-blender-log.txt'
$Utf8 = New-Object System.Text.UTF8Encoding($false)
[Console]::InputEncoding  = $Utf8
[Console]::OutputEncoding = $Utf8
$stdin  = New-Object System.IO.StreamReader([Console]::OpenStandardInput(), $Utf8)
$stdout = New-Object System.IO.StreamWriter([Console]::OpenStandardOutput(), $Utf8)
$stdout.AutoFlush = $true
Add-Type -AssemblyName System.Drawing

# Folders Blender work is allowed in (projects + output). Everything else is refused.
$UserHome = [Environment]::GetFolderPath('UserProfile')
$Allowed = @(
  (Join-Path $UserHome 'Downloads\برنامج 90 ثانية'),
  (Join-Path $UserHome 'Downloads\توقعات الجماهير'),
  (Join-Path $UserHome 'Videos\AZ_LOGO'),
  (Join-Path $UserHome 'Videos\AZ_BLENDER')
)
$OutDir = Join-Path $UserHome 'Videos\AZ_BLENDER'
if (-not (Test-Path $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
$JobDir = Join-Path $OutDir '_jobs'
if (-not (Test-Path $JobDir)) { New-Item -ItemType Directory -Path $JobDir -Force | Out-Null }
$Threads = 2   # of 4 CPU cores - leaves the rest for Mohammad

function Write-Log([string]$m) { try { [IO.File]::AppendAllText($Log, ((Get-Date -Format 's') + ' ' + $m + "`r`n"), $Utf8) } catch {} }

function Find-Blender {
  $cands = @()
  foreach ($b in @("$env:ProgramFiles\Blender Foundation", "${env:ProgramFiles(x86)}\Blender Foundation")) {
    if ($b -and (Test-Path $b)) { $cands += Get-ChildItem $b -Recurse -Depth 2 -Filter 'blender.exe' -ErrorAction SilentlyContinue }
  }
  if ($cands.Count -eq 0) { throw 'blender.exe not found under Program Files\Blender Foundation' }
  return ($cands | Sort-Object { $_.Directory.Name } -Descending | Select-Object -First 1).FullName
}
$Blender = Find-Blender

function Full([string]$p) { return [IO.Path]::GetFullPath($p) }
function Check-Path([string]$p) {
  if (-not $p) { throw 'path is required' }
  $f = Full $p
  foreach ($a in $Allowed) { $af = (Full $a).TrimEnd('\') + '\'; if ($f.StartsWith($af, [StringComparison]::OrdinalIgnoreCase) -or $f -eq $af.TrimEnd('\')) { return $f } }
  throw ('path outside the allowed folders: ' + $f + "`nAllowed: " + ($Allowed -join ' | '))
}

function Text-Result([string]$t) { return @{ content = @(@{ type = 'text'; text = $t }) } }

function Preview-Image([string]$file, [int]$w = 960) {
  $img = [System.Drawing.Image]::FromFile($file)
  try {
    $h = [int][math]::Round($img.Height * $w / [double]$img.Width)
    if ($img.Width -lt $w) { $w = $img.Width; $h = $img.Height }
    $bmp = New-Object System.Drawing.Bitmap($w, $h)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.DrawImage($img, 0, 0, $w, $h); $g.Dispose()
    $ms = New-Object System.IO.MemoryStream
    $enc = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' } | Select-Object -First 1
    $ep = New-Object System.Drawing.Imaging.EncoderParameters(1)
    $ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]80)
    $bmp.Save($ms, $enc, $ep); $bmp.Dispose()
    return [Convert]::ToBase64String($ms.ToArray())
  } finally { $img.Dispose() }
}

function Quote-Arg([string]$s) {
  if ($s -eq '') { return '""' }
  if ($s -notmatch '[\s"]') { return $s }
  $e = $s -replace '(\\*)"', '$1$1\"'
  $e = $e -replace '(\\+)$', '$1$1'
  return '"' + $e + '"'
}

# Blender jobs run ONE AT A TIME (queue) in the background: hidden, low priority, log written from .NET threads.
Add-Type -TypeDefinition @"
using System; using System.IO; using System.Text; using System.Threading; using System.Diagnostics; using System.Collections.Generic;
public class AzJob {
  public string Id; public string Exe; public string Args; public string Log;
  public string State = "queued"; public int Code = -999;
  public DateTime Created = DateTime.Now; public DateTime Started; public DateTime Ended;
  public Process P;
}
public static class AzQueue {
  static readonly object lk = new object();
  static readonly Queue<AzJob> q = new Queue<AzJob>();
  static Thread worker;
  public static AzJob Current;
  public static AzJob Add(string id, string exe, string args, string log) {
    var j = new AzJob(); j.Id = id; j.Exe = exe; j.Args = args; j.Log = log;
    lock (lk) {
      q.Enqueue(j);
      if (worker == null) { worker = new Thread(Loop); worker.IsBackground = true; worker.Start(); }
      Monitor.PulseAll(lk);
    }
    return j;
  }
  public static int Position(AzJob j) {
    lock (lk) { int i = 1; foreach (var x in q) { if (x == j) return i; if (x.State == "queued") i++; } }
    return 0;
  }
  public static void Cancel(AzJob j) {
    lock (lk) { if (j.State == "queued") { j.State = "cancelled"; j.Ended = DateTime.Now; return; } }
    if (j.State == "running") { try { j.P.Kill(); } catch {} j.State = "cancelled"; }
  }
  static void Loop() {
    while (true) {
      AzJob j;
      lock (lk) { while (q.Count == 0) Monitor.Wait(lk); j = q.Dequeue(); }
      if (j.State == "cancelled") continue;
      Run(j);
    }
  }
  static void Run(AzJob j) {
    StreamWriter sw = null; var wl = new object();
    try {
      var fs = new FileStream(j.Log, FileMode.Create, FileAccess.Write, FileShare.ReadWrite);
      sw = new StreamWriter(fs, new UTF8Encoding(false)); sw.AutoFlush = true;
      var psi = new ProcessStartInfo(j.Exe, j.Args);
      psi.UseShellExecute = false; psi.CreateNoWindow = true;
      psi.RedirectStandardOutput = true; psi.RedirectStandardError = true;
      psi.StandardOutputEncoding = Encoding.UTF8; psi.StandardErrorEncoding = Encoding.UTF8;
      var p = new Process(); p.StartInfo = psi;
      var w = sw;
      DataReceivedEventHandler h = (s, e) => { if (e.Data != null) { lock (wl) { try { w.WriteLine(e.Data); } catch {} } } };
      p.OutputDataReceived += h; p.ErrorDataReceived += h;
      j.Started = DateTime.Now; j.State = "running"; j.P = p;
      p.Start();
      try { p.PriorityClass = ProcessPriorityClass.BelowNormal; } catch {}
      p.BeginOutputReadLine(); p.BeginErrorReadLine();
      p.WaitForExit();
      j.Code = p.ExitCode;
      if (j.State != "cancelled") j.State = "done";
    } catch (Exception ex) {
      j.State = "failed";
      if (sw != null) { lock (wl) { try { sw.WriteLine("AZ RUNNER ERROR: " + ex.Message); } catch {} } }
    } finally {
      j.Ended = DateTime.Now;
      if (sw != null) { lock (wl) { try { sw.Flush(); sw.Close(); } catch {} } }
    }
  }
}
"@

$script:Jobs = @{}
$script:Seq = 0
function Start-Blender([string[]]$bargs, [string]$label) {
  $script:Seq++
  $id = (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + $script:Seq + '-' + $label
  $logf = Join-Path $JobDir ($id + '.log')
  $argline = (($bargs | ForEach-Object { Quote-Arg $_ }) -join ' ')
  $j = [AzQueue]::Add($id, $Blender, $argline, $logf)
  $script:Jobs[$id] = $j
  Write-Log ('queued ' + $id + ' : ' + $argline)
  return $id
}

function Job-State([string]$id) {
  if (-not $script:Jobs.ContainsKey($id)) { throw ('unknown job: ' + $id) }
  $j = $script:Jobs[$id]
  $tail = ''
  if (Test-Path $j.Log) {
    try {
      $fs = New-Object System.IO.FileStream($j.Log, 'Open', 'Read', 'ReadWrite')
      $sr = New-Object System.IO.StreamReader($fs, $Utf8); $all = $sr.ReadToEnd(); $sr.Close()
      if ($all.Length -gt 4000) { $all = $all.Substring($all.Length - 4000) }
      $tail = $all
    } catch {}
  }
  $done = ($j.State -eq 'done' -or $j.State -eq 'failed' -or $j.State -eq 'cancelled')
  $code = $null; if ($done) { $code = $j.Code }
  $ref = $j.Created; if ($j.State -ne 'queued') { $ref = $j.Started }
  $mins = [math]::Round(((Get-Date) - $ref).TotalMinutes, 1)
  $pos = 0; if ($j.State -eq 'queued') { $pos = [AzQueue]::Position($j) }
  return [pscustomobject]@{ done = $done; code = $code; tail = $tail; mins = $mins; state = $j.State; pos = $pos }
}

function Wait-Job2([string]$id, [int]$sec) {
  $deadline = (Get-Date).AddSeconds($sec)
  while ((Get-Date) -lt $deadline) {
    $s = Job-State $id
    if ($s.done) { Start-Sleep -Milliseconds 300; return (Job-State $id) }
    Start-Sleep -Milliseconds 700
  }
  return (Job-State $id)
}
function State-Text($s) {
  if ($s.state -eq 'queued') { return ('queued (position ' + $s.pos + ', waiting ' + $s.mins + ' min) - another Blender job is running; it starts automatically') }
  if ($s.state -eq 'running') { return ('running ' + $s.mins + ' min') }
  return ($s.state + ', exit code ' + $s.code)
}

# ---------------- tools ----------------

function Tool-Info($p) {
  $ver = ''
  try { $ver = (& $Blender --version 2>$null | Select-Object -First 1) } catch {}
  $files = @()
  foreach ($a in $Allowed) {
    if (Test-Path $a) { $files += Get-ChildItem $a -Recurse -Depth 4 -Include '*.blend' -File -ErrorAction SilentlyContinue | Select-Object -First 100 | ForEach-Object { $_.FullName + '  (' + [math]::Round($_.Length / 1MB, 1) + ' MB, ' + $_.LastWriteTime.ToString('yyyy-MM-dd HH:mm') + ')' } }
  }
  $running = @($script:Jobs.Keys | Where-Object { $script:Jobs[$_].State -eq 'running' -or $script:Jobs[$_].State -eq 'queued' } | ForEach-Object { $_ + ' (' + $script:Jobs[$_].State + ')' })
  $t = "blender: $Blender`nversion: $ver`noutput folder: $OutDir`nallowed folders:`n  " + ($Allowed -join "`n  ") + "`nthreads per job: $Threads (low priority)`nrunning jobs: " + ($running -join ', ') + "`n.blend files:`n  " + ($(if ($files.Count) { $files -join "`n  " } else { '(none)' }))
  return Text-Result $t
}

function Tool-List($p) {
  $dir = $OutDir; if ($p.folder) { $dir = Check-Path ([string]$p.folder) }
  if (-not (Test-Path $dir)) { throw ('not found: ' + $dir) }
  $items = Get-ChildItem $dir -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 150 | ForEach-Object {
    if ($_.PSIsContainer) { '[dir] ' + $_.Name } else { $_.Name + '  (' + [math]::Round($_.Length / 1KB) + ' KB, ' + $_.LastWriteTime.ToString('yyyy-MM-dd HH:mm') + ')' }
  }
  return Text-Result ($dir + "`n" + ($items -join "`n"))
}

function Tool-Run($p) {
  $script = [string]$p.script
  if (-not $script) { throw 'script is required' }
  $sid = (Get-Date -Format 'yyyyMMdd-HHmmss-fff')
  $sf = Join-Path $JobDir ('script-' + $sid + '.py')
  $script = "import os`nOUT_DIR = r'" + $OutDir + "'`n" + $script
  [IO.File]::WriteAllText($sf, $script, $Utf8)
  $bargs = @('-b')
  if ($p.blend) { $bargs += (Check-Path ([string]$p.blend)) }
  $bargs += @('-t', [string]$Threads, '--python-exit-code', '1', '--python', $sf)
  if ($p.args) { $bargs += '--'; $bargs += @($p.args | ForEach-Object { [string]$_ }) }
  $id = Start-Blender $bargs 'run'
  $wait = 100; if ($p.wait_seconds -ne $null) { $wait = [math]::Min(110, [int]$p.wait_seconds) }
  if ($wait -le 0) { return Text-Result ("started job $id (background). Check it with blender_job.") }
  $s = Wait-Job2 $id $wait
  if (-not $s.done) { return Text-Result ("job ${id}: " + (State-Text $s) + ". Check it later with blender_job.`n--- log tail ---`n" + $s.tail) }
  $res = Text-Result ("job $id finished, exit code $($s.code) ($($s.mins) min).`nScript runs with OUT_DIR available as the folder: $OutDir`n--- log tail ---`n" + $s.tail)
  if ($s.code -ne 0) { $res.isError = $true }
  return $res
}

function Tool-RenderStill($p) {
  $blend = Check-Path ([string]$p.blend)
  $frame = 1; if ($p.frame -ne $null) { $frame = [int]$p.frame }
  $scale = 50; if ($p.scale) { $scale = [int]$p.scale }
  $name = 'still-' + (Get-Date -Format 'yyyyMMdd-HHmmss'); if ($p.name) { $name = ([string]$p.name -replace '[^\w\-]', '_') }
  $out = Join-Path $OutDir ($name + '.png')
  $cam = ''; if ($p.camera) { $cam = [string]$p.camera }
  $py = @"
import bpy, sys
a = sys.argv[sys.argv.index('--') + 1:]
out, frame, scale, cam = a[0], int(a[1]), int(a[2]), (a[3] if len(a) > 3 else '')
sc = bpy.context.scene
if cam and cam in bpy.data.objects: sc.camera = bpy.data.objects[cam]
sc.frame_set(frame)
sc.render.resolution_percentage = scale
sc.render.image_settings.file_format = 'PNG'
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
print('AZ_STILL_OK', out)
"@
  $sf = Join-Path $JobDir ('still-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + '.py')
  [IO.File]::WriteAllText($sf, $py, $Utf8)
  $bargs = @('-b', $blend, '-t', [string]$Threads, '--python-exit-code', '1', '--python', $sf, '--', $out, [string]$frame, [string]$scale)
  if ($cam) { $bargs += $cam }
  $id = Start-Blender $bargs 'still'
  $s = Wait-Job2 $id 100
  if (-not $s.done) { return Text-Result ("still render job ${id}: " + (State-Text $s) + ". Check with blender_job, then blender_preview on: $out") }
  if (-not (Test-Path $out)) { $r = Text-Result ("render failed (exit $($s.code)).`n" + $s.tail); $r.isError = $true; return $r }
  $b64 = Preview-Image $out 960
  return @{ content = @(@{ type = 'image'; data = $b64; mimeType = 'image/jpeg' }, @{ type = 'text'; text = ("rendered frame $frame at $scale% -> $out ($($s.mins) min)") }) }
}

function Tool-RenderAnim($p) {
  $blend = Check-Path ([string]$p.blend)
  $name = 'anim-' + (Get-Date -Format 'yyyyMMdd-HHmmss'); if ($p.name) { $name = ([string]$p.name -replace '[^\w\-]', '_') }
  $dir = Join-Path $OutDir $name
  New-Item -ItemType Directory -Path $dir -Force | Out-Null
  $bargs = @('-b', $blend, '-t', [string]$Threads, '-o', (Join-Path $dir ($name + '_####')))
  if ($p.format) { $bargs += @('-F', ([string]$p.format).ToUpper()) }
  if ($p.start -ne $null) { $bargs += @('-s', [string][int]$p.start) }
  if ($p.end -ne $null) { $bargs += @('-e', [string][int]$p.end) }
  $bargs += '-a'
  $id = Start-Blender $bargs 'anim'
  return Text-Result ("animation render queued in the background: job $id (Blender jobs run one at a time)`noutput: $dir`nCheck progress with blender_job (it can take a long time on this PC).")
}

function Tool-Job($p) {
  $id = [string]$p.id
  if (-not $id) {
    $lines = @($script:Jobs.Keys | Sort-Object | ForEach-Object { $s = Job-State $_; $_ + ' : ' + (State-Text $s) })
    if ($lines.Count -eq 0) { return Text-Result 'no jobs in this session' }
    return Text-Result ($lines -join "`n")
  }
  if ($p.cancel) {
    $j = $script:Jobs[$id]; if ($j) { [AzQueue]::Cancel($j) }
    return Text-Result ('cancelled ' + $id)
  }
  $s = Job-State $id
  return Text-Result ($id + ' : ' + (State-Text $s) + "`n--- log tail ---`n" + $s.tail)
}

function Tool-Preview($p) {
  $f = Check-Path ([string]$p.path)
  if (-not (Test-Path $f)) { throw ('not found: ' + $f) }
  $w = 960; if ($p.width) { $w = [int]$p.width }
  $b64 = Preview-Image $f $w
  return @{ content = @(@{ type = 'image'; data = $b64; mimeType = 'image/jpeg' }, @{ type = 'text'; text = $f }) }
}

# ---------------- MCP plumbing ----------------

function O([hashtable]$props, [string[]]$req) {
  $s = @{ type = 'object'; properties = $props }
  if ($req) { $s.required = $req }
  return $s
}
$str = @{ type = 'string' }; $num = @{ type = 'number' }
$Tools = @(
  @{ name = 'blender_info'; description = 'Blender path/version, allowed folders, output folder (Videos\AZ_BLENDER) and the .blend files found. Everything runs hidden in the background at low priority with 2 CPU threads - it never opens a window or touches the mouse.'; inputSchema = (O @{} $null) },
  @{ name = 'blender_list'; description = 'List a folder (default: the output folder), newest first. Only allowed folders.'; inputSchema = (O @{ folder = $str } $null) },
  @{ name = 'blender_run'; description = 'Run a Blender Python (bpy) script in background Blender, optionally on a .blend file (inside the allowed folders). Save edits as a NEW .blend (bpy.ops.wm.save_as_mainfile) - never overwrite Mohammad''s originals. Waits up to wait_seconds (default 100, max 110 because of the bridge timeout; 0 = return at once) then returns the log tail; longer work continues as a job (blender_job). args are passed after --.'; inputSchema = (O @{ script = $str; blend = $str; args = @{ type = 'array'; items = $str }; wait_seconds = $num } @('script')) },
  @{ name = 'blender_render_still'; description = 'Render one frame of a .blend to PNG in the output folder and return a preview image (if it takes over ~100 s it continues as a job: blender_job then blender_preview). scale = resolution percent (default 50 for a quick check), optional camera object name and output name.'; inputSchema = (O @{ blend = $str; frame = $num; scale = $num; camera = $str; name = $str } @('blend')) },
  @{ name = 'blender_render_anim'; description = 'Render an animation in the background (job). Uses the file''s own output settings unless format is given (PNG, FFMPEG...). Optional start/end frames and output name. Returns a job id at once.'; inputSchema = (O @{ blend = $str; start = $num; end = $num; format = $str; name = $str } @('blend')) },
  @{ name = 'blender_job'; description = 'Status and log tail of a background job (id), list all jobs (no id), or cancel=true to stop one.'; inputSchema = (O @{ id = $str; cancel = @{ type = 'boolean' } } $null) },
  @{ name = 'blender_preview'; description = 'Return a preview of an image file (PNG/JPG) from the allowed folders, e.g. a rendered frame.'; inputSchema = (O @{ path = $str; width = $num } @('path')) }
)

function Send-Msg($obj) { $stdout.WriteLine(($obj | ConvertTo-Json -Depth 40 -Compress)) }

Write-Log ('server start, blender=' + $Blender)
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
        Send-Msg @{ jsonrpc = '2.0'; id = $id; result = @{ protocolVersion = $pv; capabilities = @{ tools = @{} }; serverInfo = @{ name = 'az-blender'; version = '1.0.0' } } }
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
            'blender_info'         { $res = Tool-Info $p }
            'blender_list'         { $res = Tool-List $p }
            'blender_run'          { $res = Tool-Run $p }
            'blender_render_still' { $res = Tool-RenderStill $p }
            'blender_render_anim'  { $res = Tool-RenderAnim $p }
            'blender_job'          { $res = Tool-Job $p }
            'blender_preview'      { $res = Tool-Preview $p }
            default                { throw ('unknown tool: ' + $name) }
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
