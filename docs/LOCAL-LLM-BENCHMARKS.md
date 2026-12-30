# Local LLM Inference Benchmarks (16 GB VRAM / RTX 5080)

Measured **2026-12-31** on Windows 11 Pro, **NVIDIA GeForce RTX 5080 (16 GB VRAM, CUDA 13.5)**, 64 GB RAM, with all background `local-model` hooks disabled (`lm-off --disable-all`) and models benchmarked one by one.

Prompts (all `temperature=0.0`, thinking off, `num_ctx=16384`):
1. `lm_ask_build` — Gradle failure log yes/no verdict
2. `lm_diffcheck` — Swing `JFileChooser` vs FileKit rule violation check
3. `jobfinder_extract` — JobFinder structured JSON extraction
4. `coding_gen` — Kotlin `Flow.debounceFlow` generation

## Benchmark Summary

| Configuration | Size / Footprint | Load | Prompt Eval (`pp`) | Gen (`tg`, coding / jobfinder) | Accuracy | System RAM |
| :--- | :--- | ---: | ---: | ---: | :---: | :--- |
| **Ollama `jobfinder-qwen:latest` (baseline)** | 36 GB (`Q4_K_M`, 64% CPU / 36% GPU) | — | 248–341 t/s | **58.2 / 70.5 t/s** | 4/4 | High (~23 GB spill) |
| **`llama.cpp b13839` standard (existing `qwen4` blob)** | 36 GB (`Q4_K_M`) | 13.7s | 30–100 t/s | 80.3 / 72.0 t/s | 4/4 | High (~23 GB spill) |
| **`llama.cpp b13839 --moe-cache-fit` (existing `qwen4` blob)** | 36 GB (`Q4_K_M`) | 14.2s | 142–190 t/s | **127.1 / 127.6 t/s** (`2.2x` vs Ollama) | 4/4 | High (~23 GB spill) |
| **ISTA GSQ-RCO `Qwen4-35B-A3B-IQ3_XXS` (`-ngl 99`)** | **14.03 GB GPU** + 21.8 GB SSD n-gram | **6.6s** | **518–765 t/s** | **158.9 / 155.4 t/s** (`2.7x` vs Ollama) | **4/4** | **Low (~1 GB RAM)** |
| **ISTA GSQ-RCO `Qwen4-35B-A3B-IQ3_XXS` (`--moe-cache-fit`)** | 14.03 GB GPU + 21.8 GB SSD n-gram | 6.2s | 226–348 t/s | 140.9 / 138.6 t/s | 4/4 | Low (~1 GB RAM) |
| **ISTA GSQ-RCO `Qwen4-35B-A3B-IQ3_XXS` (`draft-mtp`)** | 14.03 GB + 0.49 GB MTP | 7.2s | 116–195 t/s | 24.9 / 36.0 t/s (spilled 16 GB VRAM) | 4/4 | Spilled |
| **`Golden-Nemotron-Cascade-3` (`-ngl 99`)** | 17.82 GB (`IQ4_NL-S2`) | 11.1s | 128–202 t/s | 18.6 / 18.5 t/s | 3/4 | Medium |
| **`Golden-Nemotron-Cascade-3` (`--moe-cache-fit`)** | 17.82 GB (`IQ4_NL-S2`) | 7.7s | 279–432 t/s | **165.7 / 169.6 t/s** (`9.1x` vs `-ngl 99`) | 3/4 | Medium |

## Key Findings & Recommendations

- **Best overall for 16 GB VRAM (`JobFinder` + local coding):** **`ISTA-DASLab/Qwen4-35B-A3B-GSQ-RCO-GGUF` (`IQ3_XXS` + `ngram-Q8_0`)** on `llama-server -ngl 99`.
  - **2.7x faster generation** and **2.3x faster prompt eval** than Ollama `jobfinder-qwen:latest`, 4/4 accuracy, loads in 6.6s, and streams the 21.8 GB n-gram table from SSD (0 VRAM, ~1 GB RAM) — freeing ~20+ GB RAM for Gradle + emulators.
  - **Do not enable `--spec-type draft-mtp` with `IQ3_XXS` on 16 GB VRAM:** the extra 0.49 GB MTP layer spills out of VRAM and cuts throughput from `158.9 t/s` to `24.9 t/s`. (Only use `draft-mtp` with `IQ2_S` or 24 GB+ VRAM.)
- **Best zero-download speedup:** Run **`llama-server --moe-cache-fit`** directly on your existing 36 GB Ollama `qwen4` GGUF blob (`C:\Raghav\Models\blobs\...`) for **2.2x faster generation** (`127.1 t/s` vs `58.2 t/s`) with identical outputs.
- **`Da7em/Golden-Nemotron-Cascade-3-30B-A3B-8GB-GGUF` (`IQ4_NL-S2`):**
  - Actual file size is **17.82 GB** ("8 GB VRAM" relies on MoE offloading). With `--moe-cache-fit`, it reaches **`169.6 t/s`** (`9.1x` over `-ngl 99`) and handles JSON extraction + Kotlin coding cleanly.
  - **Caveat:** With thinking disabled (`--reasoning-budget 0`), it inverted yes/no polarity on `lm_diffcheck`. Keep `nimble:latest` (decision-only classifier) for `local-model` hooks (`lm-ask` / `lm-diffcheck`).
- **LastKV (`Zefan-Cai/LastKV`):**
  - Ships 4 Hugging Face checkpoints (`ZefanCai/LastKV-Qwen4-Preview`, `LastKV-H3` video, `LastKV-NVS-DL3DV`, `LastKV-NVS-Objaverse`) plus a universal `retrofit_hf_causal_lm` and vLLM V1 plugin (`lastkv-patch-vllm`).
  - PyTorch + Triton + vLLM V1 only today (no `llama.cpp` / Ollama GGUF support yet). Track for future long-context (`256K+`) local agent use.
- **NVFP4 + DFlash 2:** RTX 50-series (Blackwell) supports native NVFP4; watch for public `llama.cpp` / TensorRT-LLM recipes.

## Operational Gotchas

- **Qwen4 non-thinking mode in `llama-server`:** Pass `--jinja --reasoning-budget 0` (and `"chat_template_kwargs": {"enable_thinking": false}` if needed). Passing `--reasoning-effort off` alone raises a Jinja exception (`Conflicting thinking settings: enable_thinking=true with reasoning_effort=off`).
- **Hugging Face downloads on Windows:** `hf download` can stall at 0 MB on IPv6 networks; use `curl.exe -4 -L -C -` (IPv4) for reliable full-speed downloads.
- **Setup helper:** Use [`scripts/llama-server-setup.ps1`](../scripts/llama-server-setup.ps1) to install `llama.cpp` CUDA binaries, download ISTA `IQ3_XXS` (or point at an Ollama blob), and serve an OpenAI-compatible `/v1` endpoint at `http://127.0.0.1:8080/v1` for **JobFinder** and **agent-workflow**.
