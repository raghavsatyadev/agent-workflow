# plan-keeper hook dispatcher for Claude Code (Windows PowerShell 5.1+ / PowerShell 7).
# Usage: plan-hook.ps1 <session-start|prompt|stop|stop-llm>
# Shares one canonical plan location across all agents (Claude Code, Antigravity, Codex, Cursor): .agents/PLAN.md.
param([string]$Hook)

$ErrorActionPreference = 'SilentlyContinue'
$utf8 = New-Object System.Text.UTF8Encoding($false)
[Console]::InputEncoding = $utf8    # hook JSON is UTF-8; default OEM codepage mangles emoji/accents
[Console]::OutputEncoding = $utf8   # no BOM on stdout

$root = if ($env:CLAUDE_PROJECT_DIR) { $env:CLAUDE_PROJECT_DIR } else { (Get-Location).Path }

$j = $null
if ([Console]::IsInputRedirected) {
  $raw = [Console]::In.ReadToEnd()
  if ($raw) { try { $j = $raw | ConvertFrom-Json } catch { $j = $null } }
}

# $wt = the session's own git top level (hook "cwd"; may be a linked worktree), $main = the main checkout.
# Each worktree keeps its own .agents/PLAN.md; DECISIONS.md and HISTORY.md are shared (linked into the
# worktree's .agents/ by link-agent-files.sh, else read from the main checkout's .agents/).
$wt = $root
$probe = if ($j -and $j.cwd) { [string]$j.cwd } else { $root }
$top = & git -C $probe rev-parse --show-toplevel 2>$null
if ($LASTEXITCODE -eq 0 -and $top) { $wt = $top }
$main = $wt
$common = & git -C $wt rev-parse --git-common-dir 2>$null
if ($LASTEXITCODE -eq 0 -and $common) {
  if (-not [IO.Path]::IsPathRooted($common)) { $common = Join-Path $wt $common }
  if ((Split-Path -Leaf $common) -eq '.git') { $main = Split-Path -Parent $common }
}
$norm = { param($x) ([string]$x -replace '\\', '/').TrimEnd('/') }
$inWorktree = ((& $norm $wt) -ne (& $norm $main))

$dir = Join-Path $wt '.agents'
$rel = '.agents'
$legacyDir = Join-Path $wt '.claude'
if ((Test-Path -LiteralPath (Join-Path $legacyDir 'PLAN.md')) -or
    (Test-Path -LiteralPath (Join-Path $legacyDir 'DECISIONS.md')) -or
    (Test-Path -LiteralPath (Join-Path $legacyDir 'HISTORY.md'))) {
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  foreach ($f in @('PLAN.md','DECISIONS.md','HISTORY.md','.history-archive.md','plan-archive','.PLAN.md.bak','.last-ask','.last-prompt','.turn','.turn-start','.plan-pending','.plan-agy.log')) {
    $src = Join-Path $legacyDir $f
    $dst = Join-Path $dir $f
    if ((Test-Path -LiteralPath $src) -and -not (Test-Path -LiteralPath $dst)) {
      try { Move-Item -LiteralPath $src -Destination $dst -ErrorAction Stop } catch {}
    }
  }
}

# Shared file: the worktree's .agents/<name> if present (or not in a linked worktree), else the main checkout's.
function Get-Shared([string]$name) {
  $local = Join-Path $dir $name
  if ((Test-Path -LiteralPath $local) -or -not $inWorktree) { return $local }
  Join-Path (Join-Path $main '.agents') $name
}
$sid = if ($j -and $j.session_id) { ([string]$j.session_id -replace '[^A-Za-z0-9_.-]', '') } else { '' }
if ($sid.Length -gt 64) { $sid = $sid.Substring(0, 64) }
$plan    = Join-Path $dir 'PLAN.md'
$dec     = Get-Shared 'DECISIONS.md'
$drel    = if ($dec -eq (Join-Path $dir 'DECISIONS.md')) { "$rel/DECISIONS.md" } else { & $norm $dec }
$lastAsk = Join-Path $dir $(if ($sid) { ".last-ask-$sid" } else { '.last-ask' })
$legacyLastAsk = Join-Path $dir '.last-ask'
$turn    = Join-Path $dir '.turn'
$tstate  = Join-Path $dir $(if ($sid) { ".turn-start-$sid" } else { '.turn-start' })   # git fingerprint when the prompt was sent (per session)
$hist    = Get-Shared 'HISTORY.md'          # timeline, never loaded at session start
$maxLines = 150
$planLimit = 60                            # warn at session start when PLAN.md is longer
$histMax = 150; $histKeep = 100           # HISTORY.md over histMax lines: older lines move to .history-archive.md

function Resolve-RealPath([string]$p) {
  try {
    $it = Get-Item -LiteralPath $p -Force -ErrorAction Stop
    if ($it.LinkType -and $it.Target) {
      $t = @($it.Target)[0]
      if (-not [IO.Path]::IsPathRooted($t)) { $t = Join-Path (Split-Path -Parent $p) $t }
      return [IO.Path]::GetFullPath($t)
    }
    return $it.FullName
  } catch { return $p }
}

# Atomically replace .last-ask (stop and stop-llm may race).
function Write-Asks([string[]]$lines) {
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  $tmp = "$lastAsk.tmp.$PID"
  [IO.File]::WriteAllLines($tmp, $lines, $utf8)
  Move-Item -LiteralPath $tmp -Destination $lastAsk -Force
}

# PLAN.md with the Log section cut to its first 2 entries (140 chars each) plus a count line.
function Get-PlanText {
  $out = New-Object System.Collections.Generic.List[string]
  $inLog = $false; $n = 0
  foreach ($l in [IO.File]::ReadAllLines($plan)) {
    if ($l -match '^## ') {
      if ($inLog -and $n -gt 2) { $out.Add("- ... (+$($n - 2) older log entries in .agents/PLAN.md)") }
      $inLog = $l -match '^## Log'; $n = 0; $out.Add($l); continue
    }
    if ($inLog -and $l -match '^- ') {
      $n++
      if ($n -le 2) { if ($l.Length -gt 140) { $l = $l.Substring(0, 137) + '...' }; $out.Add($l) }
      continue
    }
    if ($inLog -and $n -gt 2) { continue }
    $out.Add($l)
  }
  if ($inLog -and $n -gt 2) { $out.Add("- ... (+$($n - 2) older log entries in .agents/PLAN.md)") }
  $out | Select-Object -First $maxLines
}

function Get-Asks([string]$msg) {
  if (-not $msg) { return @() }
  $marked = New-Object System.Collections.Generic.List[string]
  $last = $null; $prev = $null; $code = $false
  foreach ($l in ($msg -split "`r?`n")) {
    if ($l -match '^\s*```') { $code = -not $code; continue }
    if ($code) { continue }
    $line = ($l -replace '^[\s>*_#-]+', '') -replace '[\s*_]+$', ''
    if (-not $line) { continue }
    if ($line -match '^DECIDE:') {
      $q = $line -replace '^DECIDE:[*_ ]*', ''
      if ($marked.Count -lt 5 -and $q.Length -lt 600) { $marked.Add($q) }
      continue
    }
    $prev = $last; $last = $line
  }
  if ($marked.Count -gt 0) { return $marked.ToArray() }
  if ($last -and $last -match '\?[^A-Za-z0-9.!]*$' -and $last.Length -lt 400) {
    if ($prev -and $prev -notmatch '\?[^A-Za-z0-9.!]*$') { $last += ' -- context: ' + $prev.Substring(0, [Math]::Min(300, $prev.Length)) }
    return @($last)
  }
  return @()
}

function In-Git { & git -C $wt rev-parse --is-inside-work-tree 2>$null | Out-Null; $LASTEXITCODE -eq 0 }
function Get-Fingerprint {
  $t = (@(& git -C $wt rev-parse HEAD 2>$null) +
        @(& git -C $wt status --porcelain -- . ':!.claude' ':!.agents/PLAN.md' ':!.agents/DECISIONS.md' ':!.agents/HISTORY.md' ':!.agents/plan-archive' ':!.agents/.*' 2>$null) +
        @(& git -C $wt diff -- . ':!.claude' ':!.agents/PLAN.md' ':!.agents/DECISIONS.md' ':!.agents/HISTORY.md' ':!.agents/plan-archive' ':!.agents/.*' 2>$null)) -join "`n"
  $sha = [Security.Cryptography.SHA1]::Create()
  [BitConverter]::ToString($sha.ComputeHash($utf8.GetBytes($t)))
}
function Work-Done {
  if (-not (Test-Path -LiteralPath $tstate) -or -not (In-Git)) { return $false }
  (Get-Fingerprint) -ne [IO.File]::ReadAllText($tstate)
}
function Plan-Touched {
  (Test-Path -LiteralPath $plan) -and (Test-Path -LiteralPath $tstate) -and
    ((Get-Item -LiteralPath $plan).LastWriteTimeUtc -gt (Get-Item -LiteralPath $tstate).LastWriteTimeUtc)
}
function Has-Items($path) { (Test-Path -LiteralPath $path) -and (Select-String -LiteralPath $path -Pattern '^- ' -Quiet) }

switch ($Hook) {
  'session-start' {
    $src = if ($j) { $j.source } else { '' }
    if ($src -eq 'startup' -or $src -eq 'clear') {
      $cutoff = (Get-Date).ToUniversalTime().AddMinutes(-30)
      $askFiles = @(Get-ChildItem -LiteralPath $dir -Force -ErrorAction SilentlyContinue | Where-Object {
        -not $_.PSIsContainer -and $_.Name -notlike '*.tmp.*' -and $_.Length -gt 0 -and
        ($_.Name -eq '.last-ask' -or ($_.Name -like '.last-ask-*' -and $_.LastWriteTimeUtc -le $cutoff))
      })
      foreach ($af in $askFiles) {
        New-Item -ItemType Directory -Force -Path $dir | Out-Null
        if (-not (Test-Path -LiteralPath $dec)) { [IO.File]::WriteAllText($dec, "# Decisions waiting on you`n", $utf8) }
        $existing = @([IO.File]::ReadAllLines($dec) | ForEach-Object { $_ -replace '^- [0-9-]+: ', '' })
        $today = Get-Date -Format 'yyyy-MM-dd'
        foreach ($q in [IO.File]::ReadAllLines($af.FullName)) {
          if ($q -and $existing -notcontains $q) { [IO.File]::AppendAllText($dec, "- ${today}: $q`n", $utf8); $existing += $q }
        }
        Remove-Item -LiteralPath $af.FullName -Force
      }
    }

    if (Test-Path -LiteralPath $plan) {
      Write-Output "[plan-keeper] Saved plan from $rel/PLAN.md. Resume from 'Now' unless the user asks for something else."
      Get-PlanText
      $n = @([IO.File]::ReadAllLines($plan)).Count
      if ($n -gt $planLimit) { Write-Output "[plan-keeper] PLAN.md is $n lines (limit $planLimit). Before other work, compact it in one edit per the plan-writing-rules skill: delete finished items, merge related ones, Log = last 5 lines, Notes = durable facts only." }
      if (Test-Path -LiteralPath (Join-Path $legacyDir 'PLAN.md')) { Write-Output "[plan-keeper] Legacy .claude/PLAN.md also exists alongside $rel/PLAN.md — merge any unique items into $rel/PLAN.md and move .claude/PLAN.md to the Recycle Bin/trash." }
    } else {
      $docs = @(Get-ChildItem -Path (Join-Path $wt 'docs') -Filter '*plan*.md' | ForEach-Object { "docs/$($_.Name)" })
      foreach ($f in @('task_plan.md','progress.md','findings.md','PLAN.md','PROGRESS.md','TODO.md','TASKS.md','HANDOFF.md','.planning','memory/PLAN.md') + $docs) {
        if (Test-Path -LiteralPath (Join-Path $wt $f)) {
          Write-Output "[plan-keeper] Found old plan/progress docs (e.g. $f) but no $rel/PLAN.md. Tell the user they can run /agent-workflow:import-old-plan-docs to convert them."
          break
        }
      }
    }

    # Rotate HISTORY.md (never loaded, but sessions append to it): keep line 1 header and the newest lines.
    # Resolve symlinks first, lock beside the real file (stale after 60 s), and write via a per-process temp file.
    if (Test-Path -LiteralPath $hist) {
      $realHist = Resolve-RealPath $hist
      $histDir = Split-Path -Parent $realHist
      $histLock = Join-Path $histDir '.history-rotate.lock'
      if (Test-Path -LiteralPath $histLock) {
        $age = ((Get-Date) - (Get-Item -LiteralPath $histLock -Force).LastWriteTime).TotalSeconds
        if ($age -gt 60) { Remove-Item -LiteralPath $histLock -Force -ErrorAction SilentlyContinue }
      }
      $gotLock = $false
      try { New-Item -ItemType Directory -Path $histLock -ErrorAction Stop | Out-Null; $gotLock = $true } catch {}
      if ($gotLock) {
        try {
          $h = @([IO.File]::ReadAllLines($realHist))
          if ($h.Count -gt $histMax) {
            $hasHead = ($h.Count -gt 0 -and $h[0] -match '^# ')
            $head = if ($hasHead) { @($h[0]) } else { @() }
            $body = if ($hasHead) { if ($h.Count -gt 1) { @($h[1..($h.Count - 1)]) } else { @() } } else { $h }
            $cut = [Math]::Max(0, $body.Count - $histKeep)
            if ($cut -gt 0) {
              [IO.File]::AppendAllText((Join-Path $histDir '.history-archive.md'), (($body[0..($cut - 1)] -join "`n") + "`n"), $utf8)
              $htmp = "$realHist.tmp.$PID"
              [IO.File]::WriteAllText($htmp, ((@($head) + $body[$cut..($body.Count - 1)]) -join "`n") + "`n", $utf8)
              Move-Item -LiteralPath $htmp -Destination $realHist -Force
            }
          }
        } finally {
          Remove-Item -LiteralPath $histLock -Force -ErrorAction SilentlyContinue
        }
      }
    }

    if (Has-Items $dec) {
      Write-Output "[plan-keeper] Decisions still waiting on the user ($drel):"
      Select-String -LiteralPath $dec -Pattern '^- ' -Encoding UTF8 | Select-Object -First 20 | ForEach-Object { $_.Line }
      Write-Output "Mention these in one short line at the start of your first reply. When the user settles one, delete its line from $drel."
    }
    if ($inWorktree) { Write-Output "[plan-keeper] Worktree: this checkout's plan is $rel/PLAN.md; DECISIONS.md and HISTORY.md are shared with $(& $norm $main)." }
    # Per-session baselines and (on startup/clear, after copying) leftover ask files from old sessions.
    Get-ChildItem -LiteralPath $dir -Force -ErrorAction SilentlyContinue | Where-Object { $_.Name -like '.turn-start-*' -and $_.LastWriteTime -lt (Get-Date).AddDays(-2) } | Remove-Item -Force
    if ($src -eq 'startup' -or $src -eq 'clear') {
      Get-ChildItem -LiteralPath $dir -Force -ErrorAction SilentlyContinue | Where-Object { $_.Name -like '.last-ask-*' -and $_.Name -notlike '*.tmp.*' -and $_.LastWriteTime -lt (Get-Date).AddDays(-2) } | Remove-Item -Force
    }
    Write-Output "[plan-keeper] Put each question for the user on its own line starting 'DECIDE: '. Write it self-contained for a future session: name the feature/file, what prompted it, and the options."
  }

  'prompt' {
    Write-Output "[plan-keeper] Multi-step? Update .agents/PLAN.md first."
    if (In-Git) { New-Item -ItemType Directory -Force -Path $dir | Out-Null; [IO.File]::WriteAllText($tstate, (Get-Fingerprint), $utf8) }
    $askSrc = $null
    if ((Test-Path -LiteralPath $lastAsk) -and (Get-Item -LiteralPath $lastAsk).Length -gt 0) { $askSrc = $lastAsk }
    elseif (($lastAsk -ne $legacyLastAsk) -and (Test-Path -LiteralPath $legacyLastAsk) -and (Get-Item -LiteralPath $legacyLastAsk).Length -gt 0) { $askSrc = $legacyLastAsk }
    if ($askSrc) {
      Write-Output "[plan-keeper] Your previous reply asked the user:"
      [IO.File]::ReadAllLines($askSrc) | ForEach-Object { "- $_" }
      Write-Output "Any this message leaves unsettled: append to $drel as '- YYYY-MM-DD: q -- context: <feature/file it concerns, what prompted it, options>'. A future session sees only that line, so it must make sense on its own."
      Remove-Item -LiteralPath $askSrc -Force
    }
    if ($env:PLAN_KEEPER_OLLAMA_MODEL -and (Test-Path -LiteralPath $dir)) { [IO.File]::WriteAllText($turn, "$([DateTime]::UtcNow.Ticks)-$PID", $utf8) }
  }

  'stop-llm' {
    if (-not $env:PLAN_KEEPER_OLLAMA_MODEL -or -not $j -or $j.stop_hook_active) { exit 0 }
    $msg = (([string]$j.last_assistant_message) -replace '(?ms)^\s*```.*?^\s*```[^\n]*', '').Trim()
    if (-not $msg -or $msg -match '(?m)^[\s>*_#-]*DECIDE:') { exit 0 }
    if ($msg.Length -gt 3000) { $msg = $msg.Substring($msg.Length - 3000) }
    $t0 = if (Test-Path -LiteralPath $turn) { [IO.File]::ReadAllText($turn) } else { '' }
    $prompt = "Below is an AI coding assistant's reply to its user. List every question in it that asks the user to decide, choose, confirm or answer something before work can continue. Rhetorical questions and questions the assistant answers itself do not count. Output one question per line, at most 5, each understandable by someone who never saw the reply: name the feature or file it concerns and the options offered. If there are none, output exactly NONE. No other text.`n`nREPLY:`n$msg"
    $keep = if ($env:LOCAL_MODEL_KEEP_ALIVE) { $env:LOCAL_MODEL_KEEP_ALIVE } else { '10m' }
    $body = @{ model = $env:PLAN_KEEPER_OLLAMA_MODEL; prompt = $prompt; stream = $false; think = $false; keep_alive = $keep; options = @{ temperature = 0; num_predict = 200 } } | ConvertTo-Json -Compress
    $url = if ($env:PLAN_KEEPER_OLLAMA_URL) { $env:PLAN_KEEPER_OLLAMA_URL } else { 'http://localhost:11434' }
    if ($env:PLAN_KEEPER_OLLAMA_LOAD -ne '1') {
      try { $ps = Invoke-RestMethod -Uri "$url/api/ps" -TimeoutSec 2 -ErrorAction Stop } catch { exit 0 }
      if (-not ($ps.models | Where-Object { $_.name -eq $env:PLAN_KEEPER_OLLAMA_MODEL })) { exit 0 }
    }
    $timeout = if ($env:PLAN_KEEPER_OLLAMA_TIMEOUT) { [int]$env:PLAN_KEEPER_OLLAMA_TIMEOUT } else { 60 }
    $useSystemOne = $env:PLAN_KEEPER_OLLAMA_MODEL -match '^nimble(:|$)'
    if (-not $useSystemOne) {
      try {
        $r = Invoke-RestMethod -Uri "$url/api/generate" -Method Post -ContentType 'application/json; charset=utf-8' -Body $utf8.GetBytes($body) -TimeoutSec $timeout -ErrorAction Stop
        $text = ([string]$r.response) -replace '(?s)<think>.*?</think>', ''
        $asks = @($text -split "`r?`n" | ForEach-Object { ($_ -replace '^\s*([-*>]|\d+[.)])?\s*', '').TrimEnd() } |
          Where-Object { $_ -and $_ -notmatch '^NONE\.?$' -and $_.Length -lt 600 } | Select-Object -First 5)
        $t1 = if (Test-Path -LiteralPath $turn) { [IO.File]::ReadAllText($turn) } else { '' }
        if ($t1 -ne $t0) { exit 0 }
        if ($asks.Count -gt 0) { Write-Asks ([string[]]$asks) } else { Remove-Item -LiteralPath $lastAsk -Force -ErrorAction SilentlyContinue }
        exit 0
      } catch {
        $errBody = if ($_.ErrorDetails) { $_.ErrorDetails.Message } else { '' }
        if ($errBody -notmatch 'does not support generate') { exit 0 }
        $useSystemOne = $true
      }
    }
    # Decision models (e.g. nimble:latest) only support /v1/systemone, not /api/generate.
    $sBody = @{
      model = $env:PLAN_KEEPER_OLLAMA_MODEL
      keep_alive = $keep
      state = $msg
      questions = @{ a = @{ type = 'noul'; instructions = 'Does this AI assistant reply ask the user to decide, choose, confirm, or answer a blocking question before work can continue? Rhetorical questions and self-answered questions do not count.' } }
    } | ConvertTo-Json -Depth 5 -Compress
    try {
      $sr = Invoke-RestMethod -Uri "$url/v1/systemone" -Method Post -ContentType 'application/json; charset=utf-8' -Body $utf8.GetBytes($sBody) -TimeoutSec ([Math]::Min($timeout, 30)) -ErrorAction Stop
    } catch { exit 0 }
    $noul = $sr.answers.a.noul
    if ($null -eq $noul) { exit 0 }
    $t1 = if (Test-Path -LiteralPath $turn) { [IO.File]::ReadAllText($turn) } else { '' }
    if ($t1 -ne $t0) { exit 0 }
    if ([double]$noul -lt 0.5) {
      Remove-Item -LiteralPath $lastAsk -Force -ErrorAction SilentlyContinue
    } elseif (-not (Test-Path -LiteralPath $lastAsk) -or (Get-Item -LiteralPath $lastAsk).Length -eq 0) {
      $lines = @($msg -split "`r?`n" | ForEach-Object { ($_ -replace '^[\s>*_#-]+|[\s*_]+$', '') } | Where-Object { $_ })
      $qs = @($lines | Where-Object { $_ -match '\?' -and $_.Length -lt 400 } | Select-Object -First 5)
      if ($qs.Count -eq 0 -and $lines.Count -gt 0 -and $lines[-1].Length -lt 400) { $qs = @($lines[-1]) }
      if ($qs.Count -gt 0) { Write-Asks ([string[]]$qs) }
    }
  }

  'stop' {
    $active = [bool]($j -and $j.stop_hook_active)
    if (-not $active) {
      $asks = @(Get-Asks ([string]$j.last_assistant_message))
      if ($asks.Count -gt 0) { Write-Asks ([string[]]$asks) } else { Remove-Item -LiteralPath $lastAsk -Force }
    }
    if ($active -or -not (Test-Path -LiteralPath $plan)) { exit 0 }
    if (-not (Work-Done) -or (Plan-Touched)) { exit 0 }
    Write-Output ('{"decision":"block","reason":"plan-keeper: files changed but ' + ($plan -replace '\\', '/') + ' not updated. In ONE edit per plan-writing-rules: drop finished items (one-line Log summary, keep 5; shell-append each to ' + ($hist -replace '\\', '/') + ' unread), set Now/Next, merge duplicates. Then stop."}')
  }
}
exit 0
