# plan-keeper quota handoff, PowerShell port of quota-hook.sh (Windows without Git Bash).
# Usage: quota-hook.ps1 <post|prompt|stop>   (PostToolUse, UserPromptSubmit, Stop)
# Same behaviour and files as quota-hook.sh: see that script for the full description.
param([string]$Hook, [string]$SavePct, [string]$SaveResets)
$ErrorActionPreference = 'SilentlyContinue'
if ($env:PLAN_KEEPER_QUOTA -eq '0') { exit 0 }

$root = if ($env:CLAUDE_PROJECT_DIR) { $env:CLAUDE_PROJECT_DIR } else { (Get-Location).Path }
$root = $root -replace '\\', '/'
$dir = "$root/.agents"
if ((Test-Path "$root/.claude/PLAN.md") -and -not (Test-Path "$dir/PLAN.md")) {
  New-Item -ItemType Directory -Force $dir | Out-Null
  foreach ($f in @('PLAN.md','DECISIONS.md','HISTORY.md','.history-archive.md','plan-archive','.PLAN.md.bak','.last-ask','.last-prompt','.turn','.turn-start','.plan-pending','.plan-agy.log')) {
    if ((Test-Path "$root/.claude/$f") -and -not (Test-Path "$dir/$f")) {
      try { Move-Item -LiteralPath "$root/.claude/$f" -Destination "$dir/$f" -ErrorAction Stop } catch {}
    }
  }
}
$plan = "$dir/PLAN.md"
$home_ = $env:USERPROFILE
$pkCfg = @{}
if (Test-Path "$home_/.plan-keeper.env") {
  foreach ($line in (Get-Content "$home_/.plan-keeper.env")) {
    if ($line -match '^(PLAN_KEEPER_[A-Z_]+)=(.*)$') { $pkCfg[$matches[1]] = $matches[2].Trim() }
  }
}
$cache = if ($env:PLAN_KEEPER_QUOTA_FILE) { $env:PLAN_KEEPER_QUOTA_FILE } else { "$home_/.claude/quota.env" }
$state = "$home_/.claude/quota-handoff"
$creds = "$home_/.claude/.credentials.json"
$at1 = if ($env:PLAN_KEEPER_QUOTA_HANDOFF) { [int]$env:PLAN_KEEPER_QUOTA_HANDOFF } elseif ($pkCfg['PLAN_KEEPER_QUOTA_HANDOFF']) { [int]$pkCfg['PLAN_KEEPER_QUOTA_HANDOFF'] } else { 90 }
$at2 = if ($env:PLAN_KEEPER_QUOTA_FINAL) { [int]$env:PLAN_KEEPER_QUOTA_FINAL } elseif ($pkCfg['PLAN_KEEPER_QUOTA_FINAL']) { [int]$pkCfg['PLAN_KEEPER_QUOTA_FINAL'] } else { 95 }
$backstop = if ($env:PLAN_KEEPER_QUOTA_BACKSTOP) { [int]$env:PLAN_KEEPER_QUOTA_BACKSTOP } else { 15 }
$stale = 600; $fetchEvery = 300; $askEvery = 600
$now = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
$self = ($PSCommandPath -replace '\\', '/')

# save <percentUsed> <resetsAt>: run by a session after get_usage (ISO time or epoch seconds).
if ($Hook -eq 'save') {
  if ($SavePct -notmatch '^\d+') { [Console]::Error.WriteLine('usage: quota-hook.ps1 save <percentUsed> <resetsAt>'); exit 1 }
  $p = [int][math]::Floor([double]$SavePct)
  try { $r = if ($SaveResets -match '^\d+$') { [long]$SaveResets } else { ([DateTimeOffset]::Parse($SaveResets)).ToUnixTimeSeconds() } }
  catch { [Console]::Error.WriteLine("quota-hook.ps1: cannot read resetsAt '$SaveResets'"); exit 1 }
  $tmp = "$cache.$PID"
  "QUOTA_PCT=$p`nQUOTA_RESETS=$r`nQUOTA_UPDATED=$now`nQUOTA_SRC=get_usage`n" | Set-Content -NoNewline -Encoding ascii $tmp
  Move-Item -Force $tmp $cache; "quota saved: $p%"; exit 0
}

$raw = [Console]::In.ReadToEnd()
$in = $null; try { $in = $raw | ConvertFrom-Json } catch {}

function Read-Quota {
  $q = @{}
  if (Test-Path $cache) { foreach ($l in Get-Content $cache) { if ($l -match '^(\w+)=(.*)$') { $q[$matches[1]] = $matches[2] } } }
  $q
}
function Save-Quota($pct, $resets, $weekPct = $null, $weekResets = $null) {
  $tmp = "$cache.$PID"
  $lines = @("QUOTA_PCT=$pct", "QUOTA_RESETS=$resets")
  if ($null -ne $weekPct) { $lines += "QUOTA_WEEK_PCT=$weekPct" }
  if ($null -ne $weekResets) { $lines += "QUOTA_WEEK_RESETS=$weekResets" }
  $lines += @("QUOTA_UPDATED=$now", "QUOTA_SRC=endpoint")
  ($lines -join "`n") + "`n" | Set-Content -NoNewline -Encoding ascii $tmp
  Move-Item -Force $tmp $cache
}
# Fallback: the usage endpoint, at most every 5 minutes across sessions, only with an unexpired token.
function Invoke-Fetch {
  if (-not (Test-Path $creds)) { return }
  New-Item -ItemType Directory -Force $state | Out-Null
  $tried = "$state/.fetch-tried"
  if ((Test-Path $tried) -and ($now - [long](Get-Content $tried)) -lt $fetchEvery) { return }
  $lock = "$state/.fetch-lock"
  try { New-Item -ItemType Directory $lock -ErrorAction Stop | Out-Null } catch { return }
  try {
    "$now" | Set-Content -Encoding ascii $tried
    $o = (Get-Content -Raw $creds | ConvertFrom-Json).claudeAiOauth
    if ($o -and [long]($o.expiresAt / 1000) -gt ($now + 60)) {
      $h = @{ Authorization = "Bearer $($o.accessToken)"; 'anthropic-beta' = 'oauth-2025-04-20' }
      $r = Invoke-RestMethod -Uri 'https://api.anthropic.com/api/oauth/usage' -Headers $h -TimeoutSec 5
      if ($r.five_hour -and $null -ne $r.five_hour.utilization) {
        $resets = ([DateTimeOffset]::Parse([string]$r.five_hour.resets_at)).ToUnixTimeSeconds()
        $wp = if ($r.seven_day -and $null -ne $r.seven_day.utilization) { [int][math]::Floor($r.seven_day.utilization) } else { $null }
        $wr = if ($r.seven_day -and $r.seven_day.resets_at) { ([DateTimeOffset]::Parse([string]$r.seven_day.resets_at)).ToUnixTimeSeconds() } else { $null }
        Save-Quota ([int][math]::Floor($r.five_hour.utilization)) $resets $wp $wr
      }
    }
  } catch {} finally { Remove-Item -Force $lock }
}
function ConvertTo-JsonText($s) { ($s | ConvertTo-Json -Compress) }
function Write-Hook($msg) {
  $m = ConvertTo-JsonText $msg
  switch ($Hook) {
    'post'   { "{`"hookSpecificOutput`":{`"hookEventName`":`"PostToolUse`",`"additionalContext`":$m}}" }
    'prompt' { "{`"hookSpecificOutput`":{`"hookEventName`":`"UserPromptSubmit`",`"additionalContext`":$m}}" }
    'stop'   { "{`"decision`":`"block`",`"reason`":$m}" }
  }
}
# No fresh data: ask this session (one at a time, every $askEvery s) to read the app's usage card.
function Request-Usage {
  $a = if ($env:PLAN_KEEPER_QUOTA_ASK) { $env:PLAN_KEEPER_QUOTA_ASK } elseif ($pkCfg['PLAN_KEEPER_QUOTA_ASK']) { $pkCfg['PLAN_KEEPER_QUOTA_ASK'] } else { 'auto' }
  if ($a -eq 'auto') { $a = if ($env:CLAUDE_CODE_ENTRYPOINT -eq 'claude-desktop') { '1' } else { '0' } }
  if ($a -ne '1' -or ($Hook -ne 'post' -and $Hook -ne 'prompt')) { return }
  New-Item -ItemType Directory -Force $state | Out-Null
  $at = "$state/.ask-at"
  if ((Test-Path $at) -and ($now - [long](Get-Content $at)) -lt $askEvery) { return }
  try { New-Item -ItemType Directory "$state/.ask-lock" -ErrorAction Stop | Out-Null } catch { return }
  "$now" | Set-Content -Encoding ascii $at; Remove-Item -Force "$state/.ask-lock"
  $cmd = "powershell -NoProfile -ExecutionPolicy Bypass -File `"$self`" save"
  Write-Hook "[quota-check] plan-keeper needs the account's 5-hour plan usage. Call the mcp__ccd_session_mgmt__get_usage tool (load it with ToolSearch `"select:mcp__ccd_session_mgmt__get_usage`" if it is deferred), then run: $cmd <percentUsed> <resetsAt>, using the `"5-hour limit`" window (for example: $cmd 35 2026-11-29T03:50:00.246Z). Do it once, do not mention it to the user, and continue your task."
}

$q = Read-Quota
if (($now - [long]$q['QUOTA_UPDATED']) -ge $fetchEvery) { Invoke-Fetch; $q = Read-Quota }
if (-not $q['QUOTA_PCT'] -or -not $q['QUOTA_RESETS'] -or ($now - [long]$q['QUOTA_UPDATED']) -ge $stale -or
    $now -ge [long]$q['QUOTA_RESETS']) { Request-Usage; exit 0 }    # missing, stale or window reset
$pct = [int]$q['QUOTA_PCT']; $resets = [long]$q['QUOTA_RESETS']
$tier = 0; if ($pct -ge $at1) { $tier = 1 }; if ($pct -ge $at2) { $tier = 2 }
if ($tier -eq 0) { exit 0 }

$sid = if ($in -and $in.session_id) { $in.session_id } else { 'nosession' }
New-Item -ItemType Directory -Force $state | Out-Null
$key = "$state/$sid-$resets"
$when = [DateTimeOffset]::FromUnixTimeSeconds($resets).ToLocalTime().ToString('HH:mm')

if (Test-Path "$key-$tier") {
  if ($tier -ne 2 -or $Hook -ne 'post' -or $backstop -le 0 -or (Test-Path "$key-stopped")) { exit 0 }
  $n = [int](Get-Content "$key-2") + 1; "$n" | Set-Content -Encoding ascii "$key-2"
  if ($n -le $backstop) { exit 0 }
  New-Item -ItemType File -Force "$key-stopped" | Out-Null
  $reason = "quota-handoff: $pct% of the 5-hour limit used; handoff written. Resume in a new session after $when."
  "{`"continue`":false,`"stopReason`":$(ConvertTo-JsonText $reason)}"
  exit 0
}
if ($Hook -eq 'stop' -and $in -and $in.stop_hook_active) { exit 0 }

'0' | Set-Content -Encoding ascii "$key-$tier"; if ($tier -eq 2) { '0' | Set-Content -Encoding ascii "$key-1" }
if ($tier -eq 1) {
  $msg = "[quota-handoff] Claude plan usage is at $pct% of the 5-hour limit (resets $when). Before anything else, write a handoff so a new session can take over: update $plan with Now = what is in progress, each with the exact next action and the files it touches; half-done edits, uncommitted files and anything currently broken; Next = what remains, in order. Follow the plan-writing-rules: keep PLAN.md under 60 lines (Now items carry the resume state; no extra sections); append one line per finished item to $($plan -replace '/PLAN.md$','')/HISTORY.md with a shell append, without reading it; put only open questions in $($plan -replace '/PLAN.md$','')/DECISIONS.md and delete settled ones. If the Write or Edit tool refuses that path (worktree), write it with Bash. Then wind down: finish only the step you are in, start no new work, leave the code in a consistent state (or say in the plan what is broken), and end your turn with a two-line summary for the user."
} else {
  $msg = "[quota-handoff] Claude plan usage is at $pct% of the 5-hour limit (resets $when); it is nearly used up. Update the handoff in $plan with anything that changed since you last wrote it (write it with Bash if the Write tool refuses the path), then stop: do not start or continue other work, and end your turn with one line saying the handoff is saved."
}
Write-Hook $msg
exit 0
