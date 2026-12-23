# plan-keeper quota handoff, PowerShell port of quota-hook.sh (Windows without Git Bash).
# Usage: quota-hook.ps1 <post|prompt|stop>   (PostToolUse, UserPromptSubmit, Stop)
# Same behaviour and files as quota-hook.sh: see that script for the full description.
# Reads ~/.claude/quota.env and T3 Code's local ~/.t3/caches/claudeAgent.json (passive file reads, no network).
param([string]$Hook, [string]$SavePct, [string]$SaveResets)
$ErrorActionPreference = 'SilentlyContinue'

$in = $null
if ($Hook -ne 'save' -and [Console]::IsInputRedirected) {
  $raw = [Console]::In.ReadToEnd()
  if ($raw) { try { $in = $raw | ConvertFrom-Json } catch {} }
}

$root = if ($env:CLAUDE_PROJECT_DIR) { $env:CLAUDE_PROJECT_DIR } else { (Get-Location).Path }
$probe = if ($in -and $in.cwd) { [string]$in.cwd } else { $root }
$top = & git -C $probe rev-parse --show-toplevel 2>$null
$wt = if ($LASTEXITCODE -eq 0 -and $top) { $top } else { $root }
$wt = $wt -replace '\\', '/'
$dir = "$wt/.agents"
if ((Test-Path "$wt/.claude/PLAN.md") -and -not (Test-Path "$dir/PLAN.md")) {
  New-Item -ItemType Directory -Force $dir | Out-Null
  foreach ($f in @('PLAN.md','DECISIONS.md','HISTORY.md','.history-archive.md','plan-archive','.PLAN.md.bak','.last-ask','.last-prompt','.turn','.turn-start','.plan-pending','.plan-agy.log')) {
    if ((Test-Path "$wt/.claude/$f") -and -not (Test-Path "$dir/$f")) {
      try { Move-Item -LiteralPath "$wt/.claude/$f" -Destination "$dir/$f" -ErrorAction Stop } catch {}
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
$qOn = if ($env:PLAN_KEEPER_QUOTA) { $env:PLAN_KEEPER_QUOTA } else { $pkCfg['PLAN_KEEPER_QUOTA'] }
if ($qOn -eq '0' -and $Hook -ne 'save') { exit 0 }
# cross-delegate settings: pause off, or Claude plan not windowed -> no quota handoff.
$cdCfg = "$home_/.agents/cross-delegate.json"
if ((Test-Path $cdCfg) -and $Hook -ne 'save') {
  try {
    $cq = (Get-Content -Raw -Encoding UTF8 $cdCfg | ConvertFrom-Json).quota
    if ($cq -and ($cq.pauseWithPlanKeeper -eq $false -or @('none', 'unlimited') -contains "$($cq.providerPlans.claudeAgent)")) { exit 0 }
  } catch {}
}
$cache = if ($env:PLAN_KEEPER_QUOTA_FILE) { $env:PLAN_KEEPER_QUOTA_FILE } else { "$home_/.claude/quota.env" }
$state = "$home_/.claude/quota-handoff"
$at1 = if ($env:PLAN_KEEPER_QUOTA_HANDOFF) { [int]$env:PLAN_KEEPER_QUOTA_HANDOFF } elseif ($pkCfg['PLAN_KEEPER_QUOTA_HANDOFF']) { [int]$pkCfg['PLAN_KEEPER_QUOTA_HANDOFF'] } else { 90 }
$at2 = if ($env:PLAN_KEEPER_QUOTA_FINAL) { [int]$env:PLAN_KEEPER_QUOTA_FINAL } elseif ($pkCfg['PLAN_KEEPER_QUOTA_FINAL']) { [int]$pkCfg['PLAN_KEEPER_QUOTA_FINAL'] } else { 95 }
$backstop = if ($env:PLAN_KEEPER_QUOTA_BACKSTOP) { [int]$env:PLAN_KEEPER_QUOTA_BACKSTOP } else { 15 }
$stale = 900; $askEvery = 600
$t3Dirs = if ($env:T3_CACHES_DIR) { @($env:T3_CACHES_DIR) } else {
  @("$home_/.t3/caches", "$($env:APPDATA)/T3 Code/caches", "$($env:APPDATA)/t3-code/caches", "$($env:LOCALAPPDATA)/t3-code/caches", "$home_/.cache/t3") }
$t3Cache = @($t3Dirs | ForEach-Object { "$_/claudeAgent.json" } | Where-Object { Test-Path $_ })[0]
if (-not $t3Cache) { $t3Cache = "$($t3Dirs[0])/claudeAgent.json" }
$now = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
$self = ($PSCommandPath -replace '\\', '/')

# Epoch seconds from a DateTime (pwsh 7 parses ISO JSON strings to DateTime) or an ISO string; culture-invariant.
function To-UnixSec($v) {
  if ($null -eq $v) { return $null }
  if ($v -is [DateTime]) { return ([DateTimeOffset]$v).ToUnixTimeSeconds() }
  ([DateTimeOffset]::Parse([string]$v, [Globalization.CultureInfo]::InvariantCulture)).ToUnixTimeSeconds()
}

# save <percentUsed> <resetsAt>: run by a session after get_usage (ISO time or epoch seconds).
if ($Hook -eq 'save') {
  if ($SavePct -notmatch '^\d+') { [Console]::Error.WriteLine('usage: quota-hook.ps1 save <percentUsed> <resetsAt>'); exit 1 }
  $p = [int][math]::Floor([double]$SavePct)
  try { $r = if ($SaveResets -match '^\d+$') { [long]$SaveResets } else { (To-UnixSec $SaveResets) } }
  catch { [Console]::Error.WriteLine("quota-hook.ps1: cannot read resetsAt '$SaveResets'"); exit 1 }
  $tmp = "$cache.$PID"
  [System.IO.File]::WriteAllText($tmp, "QUOTA_PCT=$p`nQUOTA_RESETS=$r`nQUOTA_UPDATED=$now`nQUOTA_SRC=get_usage`n", (New-Object System.Text.UTF8Encoding $false))
  Move-Item -Force $tmp $cache; "quota saved: $p%"; exit 0
}

function Read-Quota {
  $q = @{}
  if (Test-Path $cache) { foreach ($l in Get-Content $cache) { if ($l -match '^(\w+)=(.*)$') { $q[$matches[1]] = $matches[2] } } }
  $q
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
  $lock = "$state/.ask-lock"
  if (Test-Path -LiteralPath $lock) {
    $age = ((Get-Date) - (Get-Item -LiteralPath $lock -Force).LastWriteTime).TotalSeconds
    if ($age -gt 60) { Remove-Item -LiteralPath $lock -Force -ErrorAction SilentlyContinue }
  }
  try { New-Item -ItemType Directory $lock -ErrorAction Stop | Out-Null } catch { return }
  $at = "$state/.ask-at"
  if ((Test-Path $at) -and ($now - [long](Get-Content $at)) -lt $askEvery) {
    Remove-Item -Force $lock -ErrorAction SilentlyContinue
    return
  }
  "$now" | Set-Content -Encoding ascii $at; Remove-Item -Force $lock -ErrorAction SilentlyContinue
  $cmd = "powershell -NoProfile -ExecutionPolicy Bypass -File `"$self`" save"
  Write-Hook "[quota-check] plan-keeper needs the account's 5-hour plan usage. Call the mcp__ccd_session_mgmt__get_usage tool (load it with ToolSearch `"select:mcp__ccd_session_mgmt__get_usage`" if it is deferred), then run: $cmd <percentUsed> <resetsAt>, using the `"5-hour limit`" window (for example: $cmd 35 2026-11-29T03:50:00.246Z). Do it once, do not mention it to the user, and continue your task."
}

# Used % (rounded up) and reset epoch of one window from T3's cache, or $null.
function Get-T3Window($u, $id, $kind) {
  $w = @($u.windows | Where-Object { $_ -and ($_.id -eq $id -or $_.kind -eq $kind) -and $null -ne $_.usedPercent })[0]
  if (-not $w) { return $null }
  try { @{ pct = [int][math]::Ceiling([double]$w.usedPercent); resets = (To-UnixSec $w.resetsAt) } } catch { $null }
}

$q = Read-Quota
$upd = if ($q['QUOTA_UPDATED'] -match '^[0-9]+$') { [long]$q['QUOTA_UPDATED'] } else { 0 }
$wins = @(
  @{ id = '5h'; label = '5-hour'; pct = $q['QUOTA_PCT']; resets = $q['QUOTA_RESETS'] })
if (Test-Path $t3Cache) {                                           # fresher of quota.env and the T3 cache wins
  try {
    $j = Get-Content -Raw -Encoding UTF8 $t3Cache | ConvertFrom-Json
    $t3u = To-UnixSec $(if ($j.usageLimits.checkedAt) { $j.usageLimits.checkedAt } else { $j.checkedAt })
    if ($t3u -gt $upd -and $j.usageLimits.windows) {
      $f = Get-T3Window $j.usageLimits 'five_hour' 'session'
      if ($f) {
        $upd = $t3u
        $wins = @(@{ id = '5h'; label = '5-hour'; pct = $f.pct; resets = $f.resets })
      }
    }
  } catch {}
}
# Active 5-hour window only (weekly limits are ignored).
$winId = $null; $winLabel = ''; $pct = 0; $resets = 0
if (($now - $upd) -lt $stale) {
  foreach ($c in $wins) {
    if ("$($c.pct)" -notmatch '^\d+(\.\d+)?$' -or "$($c.resets)" -notmatch '^\d+$') { continue }
    $cp = [int][math]::Floor([double]"$($c.pct)"); $cr = [long]"$($c.resets)"
    if ($cr -le $now) { continue }
    if ($null -eq $winId -or $cp -gt $pct) { $winId = $c.id; $winLabel = $c.label; $pct = $cp; $resets = $cr }
  }
}
if ($null -eq $winId) { Request-Usage; exit 0 }                    # missing, stale or 5-hour window reset
$tier = 0; if ($pct -ge $at1) { $tier = 1 }; if ($pct -ge $at2) { $tier = 2 }
if ($tier -eq 0) { exit 0 }

$sid = if ($in -and $in.session_id) { $in.session_id } else { 'nosession' }
New-Item -ItemType Directory -Force $state | Out-Null
$key = "$state/$sid-$winId-$resets"
$when = [DateTimeOffset]::FromUnixTimeSeconds($resets).ToLocalTime().ToString('HH:mm')

if (Test-Path "$key-$tier") {
  if ($tier -ne 2 -or $Hook -ne 'post' -or $backstop -le 0 -or (Test-Path "$key-stopped")) { exit 0 }
  $n = [int](Get-Content "$key-2") + 1; "$n" | Set-Content -Encoding ascii "$key-2"
  if ($n -le $backstop) { exit 0 }
  New-Item -ItemType File -Force "$key-stopped" | Out-Null
  $reason = "quota-handoff: $pct% of the $winLabel limit used; handoff written. Resume in a new session after $when."
  "{`"continue`":false,`"stopReason`":$(ConvertTo-JsonText $reason)}"
  exit 0
}
if ($Hook -eq 'stop' -and $in -and $in.stop_hook_active) { exit 0 }

'0' | Set-Content -Encoding ascii "$key-$tier"; if ($tier -eq 2) { '0' | Set-Content -Encoding ascii "$key-1" }
if ($tier -eq 1) {
  $msg = "[quota-handoff] Claude plan at $pct% of the $winLabel limit (resets $when). Write a handoff now per plan-writing-rules: in $plan set Now = in-progress items with exact next action and files, half-done or broken state; Next = what remains, in order. Shell-append finished items to HISTORY.md unread; only open questions in DECISIONS.md (use Bash if Write refuses the path). Then finish only the current step, start nothing new, and end with a two-line summary."
} else {
  $msg = "[quota-handoff] Claude plan nearly used up ($pct% of $winLabel, resets $when). Update the handoff in $plan with any changes (Bash if Write refuses), then stop and say in one line that it is saved."
}
Write-Hook $msg
exit 0
