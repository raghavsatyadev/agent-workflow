# plan-keeper quota status line, PowerShell port of quota-statusline.sh (Windows without Git Bash).
# "statusLine": { "type": "command", "command": "powershell.exe -NoProfile -ExecutionPolicy Bypass -File \"<plugin>/scripts/quota-statusline.ps1\"" }
$ErrorActionPreference = 'SilentlyContinue'
$raw = [Console]::In.ReadToEnd()
$j = $null; try { $j = $raw | ConvertFrom-Json } catch {}
$cache = if ($env:PLAN_KEEPER_QUOTA_FILE) { $env:PLAN_KEEPER_QUOTA_FILE } else { "$env:USERPROFILE/.claude/quota.env" }
$f = $j.rate_limits.five_hour; $w = $j.rate_limits.seven_day
if ($f -and $null -ne $f.used_percentage -and $f.resets_at) {
  $now = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
  $lines = "QUOTA_PCT=$([int][math]::Floor($f.used_percentage))", "QUOTA_RESETS=$([long]$f.resets_at)",
    "QUOTA_WEEK_PCT=$(if ($w) { [int][math]::Floor($w.used_percentage) })", "QUOTA_WEEK_RESETS=$(if ($w) { [long]$w.resets_at })",
    "QUOTA_UPDATED=$now", 'QUOTA_SRC=statusline'
  $tmp = "$cache.$PID"   # LF, no BOM: quota-hook.sh sources this file
  [System.IO.File]::WriteAllText($tmp, (($lines -join "`n") + "`n"), (New-Object System.Text.UTF8Encoding $false)); Move-Item -Force $tmp $cache
}
if ($env:PLAN_KEEPER_STATUSLINE_NEXT) { $raw | powershell.exe -NoProfile -Command $env:PLAN_KEEPER_STATUSLINE_NEXT; exit 0 }
$parts = @()
if ($f) { $parts += "5h $([int][math]::Floor($f.used_percentage))%" }
if ($w) { $parts += "7d $([int][math]::Floor($w.used_percentage))%" }
if ($null -ne $j.context_window.used_percentage) { $parts += "ctx $([int][math]::Floor($j.context_window.used_percentage))%" }
if ($parts.Count) { $parts -join ' | ' } else { 'plan-keeper' }
