<#
.SYNOPSIS
  Install llama.cpp CUDA binaries and run a fast local OpenAI-compatible server
  (http://127.0.0.1:8080/v1) for JobFinder and agent-workflow.

.DESCRIPTION
  Benchmarked on RTX 5080 (16 GB VRAM):
    - ista-iq3-xxs (-ngl 99):   ~155-159 tok/s, ~1 GB RAM, 4/4 accuracy (recommended)
    - ollama-qwen4 (--moe-cache-fit): ~127 tok/s, zero download, reuses Ollama qwen4 blob
    - golden-nemotron (--moe-cache-fit): ~166-170 tok/s, 17.8 GB GGUF

.EXAMPLE
  .\scripts\llama-server-setup.ps1 -Preset ista-iq3-xxs -Start
  .\scripts\llama-server-setup.ps1 -Preset ollama-qwen4 -Start
#>
[CmdletBinding()]
param(
  [ValidateSet("ista-iq3-xxs", "ollama-qwen4", "golden-nemotron")]
  [string]$Preset = "ista-iq3-xxs",

  [string]$InstallDir = "$env:LOCALAPPDATA\llama-cpp",
  [string]$ModelsDir = "C:\Raghav\Models\gguf",
  [string]$LlamaTag = "b13839",
  [ValidateSet("12.4", "13.5")]
  [string]$CudaVersion = "13.5",
  [int]$Port = 8080,
  [int]$ContextSize = 16384,
  [switch]$FreeVram,
  [switch]$Background,
  [string]$PidFile = "",
  [switch]$Start
)

$ErrorActionPreference = "Stop"

function Unload-OllamaModels {
  if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) { return }
  try {
    $ps = Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/ps" -TimeoutSec 2 -ErrorAction Stop
    foreach ($m in $ps.models) {
      $body = @{ model = $m.name; keep_alive = 0 } | ConvertTo-Json -Compress
      Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:11434/api/generate" -Body $body -ContentType "application/json" -TimeoutSec 10 | Out-Null
      Write-Host "[vram] Unloaded Ollama model $($m.name)" -ForegroundColor DarkGray
    }
  } catch {}
}

function Ensure-LlamaBinaries {
  $serverExe = Join-Path $InstallDir "llama-server.exe"
  if (Test-Path $serverExe) {
    Write-Host "[ok] llama-server already installed at $serverExe" -ForegroundColor Green
    return $serverExe
  }
  New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
  $z1 = Join-Path $InstallDir "llama-$LlamaTag-cuda-$CudaVersion.zip"
  $z2 = Join-Path $InstallDir "cudart-$LlamaTag-cuda-$CudaVersion.zip"
  $base = "https://github.com/ggml-org/llama.cpp/releases/download/$LlamaTag"
  Write-Host "[dl] Downloading llama.cpp $LlamaTag (CUDA $CudaVersion)..."
  curl.exe -4 -L --fail --retry 3 -o $z1 "$base/llama-$LlamaTag-bin-win-cuda-$CudaVersion-x64.zip"
  curl.exe -4 -L --fail --retry 3 -o $z2 "$base/cudart-llama-bin-win-cuda-$CudaVersion-x64.zip"
  Expand-Archive -Force -Path $z1 -DestinationPath $InstallDir
  Expand-Archive -Force -Path $z2 -DestinationPath $InstallDir
  Remove-Item -Force $z1, $z2 -ErrorAction SilentlyContinue
  Write-Host "[ok] Installed llama-server to $InstallDir" -ForegroundColor Green
  return $serverExe
}

function Resolve-OllamaQwen4Blob {
  $mf = (& ollama show qwen4:latest --modelfile 2>$null)
  if (-not $mf) { throw "Ollama model 'qwen4:latest' not found. Pull it or use -Preset ista-iq3-xxs." }
  foreach ($line in $mf) {
    if ($line -match '^FROM\s+(.+)$') {
      $p = $Matches[1].Trim()
      if ((Test-Path $p) -and ((Get-Item $p).Length -gt 1GB)) { return $p }
    }
  }
  throw "Could not locate GGUF blob for qwen4:latest from 'ollama show qwen4:latest --modelfile'."
}

function Download-IfMissing([string]$Url, [string]$Dest) {
  if (Test-Path $Dest) {
    Write-Host "[ok] Found $Dest" -ForegroundColor Green
    return
  }
  New-Item -ItemType Directory -Force -Path (Split-Path $Dest) | Out-Null
  Write-Host "[dl] Downloading $(Split-Path $Dest -Leaf) (IPv4)..."
  curl.exe -4 -L -C - --fail --retry 3 -o $Dest $Url
}

$serverExe = Ensure-LlamaBinaries
$serverArgs = @("--host", "127.0.0.1", "--port", "$Port", "-c", "$ContextSize", "--jinja", "--reasoning-budget", "0")

switch ($Preset) {
  "ista-iq3-xxs" {
    $dir = Join-Path $ModelsDir "ista-qwen4-iq3-xxs"
    $f1 = Join-Path $dir "Qwen4-35B-A3B-GSQ-RCO-IQ3_XXS-00001-of-00002.gguf"
    $f2 = Join-Path $dir "Qwen4-35B-A3B-GSQ-RCO-IQ3_XXS-00002-of-00002.gguf"
    Download-IfMissing "https://huggingface.co/ISTA-DASLab/Qwen4-35B-A3B-GSQ-RCO-GGUF/resolve/main/Qwen4-35B-A3B-GSQ-RCO-IQ3_XXS-00001-of-00002.gguf" $f1
    Download-IfMissing "https://huggingface.co/ISTA-DASLab/Qwen4-35B-A3B-GSQ-RCO-GGUF/resolve/main/ngram/Qwen4-35B-A3B-ngram-Q8_0.gguf" $f2
    $serverArgs += @("-m", $f1, "-ngl", "99", "--alias", "jobfinder-qwen:latest")
  }
  "ollama-qwen4" {
    $blob = Resolve-OllamaQwen4Blob
    $serverArgs += @("-m", $blob, "--moe-cache-fit", "--alias", "jobfinder-qwen:latest")
  }
  "golden-nemotron" {
    $dir = Join-Path $ModelsDir "golden-nemotron"
    $f1 = Join-Path $dir "Golden-Nemotron-Cascade-3-30B-A3B-IQ4_NL-S2.gguf"
    Download-IfMissing "https://huggingface.co/Da7em/Golden-Nemotron-Cascade-3-30B-A3B-8GB-GGUF/resolve/main/Golden-Nemotron-Cascade-3-30B-A3B-IQ4_NL-S2.gguf" $f1
    $serverArgs += @("-m", $f1, "--moe-cache-fit", "--alias", "golden-nemotron")
  }
}

Write-Host ""
Write-Host "Endpoint: http://127.0.0.1:$Port/v1" -ForegroundColor Cyan
Write-Host "JobFinder Settings -> AI -> Provider: Ollama, Base URL: http://127.0.0.1:$Port/v1, Model: jobfinder-qwen:latest" -ForegroundColor Cyan
Write-Host "Command:  `"$serverExe`" $($serverArgs -join ' ')" -ForegroundColor DarkGray

if ($FreeVram) { Unload-OllamaModels }

if ($Background) {
  $logDir = if ($PidFile) { Split-Path $PidFile } else { $InstallDir }
  New-Item -ItemType Directory -Force -Path $logDir | Out-Null
  $logFile = Join-Path $logDir "llama-server-$Port.log"
  $proc = Start-Process -FilePath $serverExe -ArgumentList $serverArgs -WindowStyle Hidden -RedirectStandardOutput $logFile -RedirectStandardError ($logFile + ".err") -PassThru
  if ($PidFile) { Set-Content -Path $PidFile -Value $proc.Id -Encoding ascii }
  $deadline = (Get-Date).AddSeconds(90)
  while ((Get-Date) -lt $deadline) {
    if ($proc.HasExited) { throw "llama-server exited early (code $($proc.ExitCode)). See $logFile" }
    try {
      $h = Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:$Port/health" -TimeoutSec 2 -ErrorAction Stop
      if ($h.StatusCode -eq 200) {
        Write-Host "[ok] llama-server ready (pid=$($proc.Id)) at http://127.0.0.1:$Port/v1" -ForegroundColor Green
        exit 0
      }
    } catch { Start-Sleep -Milliseconds 500 }
  }
  throw "Timed out waiting for llama-server on :$Port. See $logFile"
}

if ($Start) {
  Write-Host "[run] Starting llama-server (Ctrl+C to stop)..." -ForegroundColor Yellow
  & $serverExe @serverArgs
}
