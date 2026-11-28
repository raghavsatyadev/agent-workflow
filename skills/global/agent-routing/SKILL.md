---
name: agent-routing
description: Pick the cheapest model for each subtask before delegating. Claude plans, implements and reviews (Opus as lead and advisor, Haiku for small Claude subagents that never call the advisor, Sonnet for implementation that needs judgment); yes/no verdicts and tiny jobs go to local models (lm-ask, Ollama qwen3.6:35b-a3b) first. Never delegate to agy. Use before spawning any subagent or delegating work.
---

# Agent routing: local models first, then Claude

Lives in `~/.agents/skills/agent-routing`. Goal: as little Claude usage as possible. Local models
answer small questions; Claude does the rest. Escalate only when the lower tier fails or the task
clearly needs more. Record a routing that worked well (or failed) in the Log at the end.

**Never run agy (`agy -p` or any headless agy call) from Claude, hooks or scripts.** Automated,
headless use of agy risks a ban on the user's account. Do not use it to delegate, write plans or test.

| Work | Goes to |
| - | - |
| yes/no, pick-one, "did it pass", short rewording, small commit message | Tier 0, local |
| search, reading docs or long files, small edits to named files | Tier 1, Haiku subagent or the lead |
| plan, design, implementation that needs judgment, review, tricky debugging | Tier 2, Claude lead / Sonnet |

## Tier 0 — local, free (this PC, Ollama). Try first.

For: yes/no and pick-one verdicts, classifying, "did this pass", short summaries or rewording,
commit message from a small diff, filling a template, simple regex/shell one-liners.

- Verdicts on logs/files: `~/.local-model/lm-ask yesno|choice ...` (skill `local-model`; decision model
  `nimble`). Decision 2.0 models (vllm-sr) only as a second opinion until evaluated against nimble.
- Short generation: Qwen 3.6 35B-A3B (22 GB, ~15 s cold, faster warm). Python, not jq (not installed);
  the prompt is a normal argument, so quotes in it are safe. `num_ctx` 8192 keeps more of it on the
  GPU (Ollama's default here is 262k, which put 66% on the CPU):
  ```bash
  python -c "import json,sys,urllib.request as u;r=u.urlopen(u.Request('http://127.0.0.1:11434/api/generate',json.dumps({'model':'qwen3.6:35b-a3b','prompt':sys.argv[1],'stream':False,'think':False,'keep_alive':'5m','options':{'num_ctx':8192}}).encode()));print(json.load(r)['response'])" "..."
  ```
- Check the output yourself before using it; never send secrets. Unload when done
  (`ollama stop qwen3.6:35b-a3b`) so the GPU is free for nimble.

## Tier 1 — Haiku subagents: search, reading, small edits

- **Claude subagents: Haiku** by default (`CLAUDE_CODE_SUBAGENT_MODEL=haiku`) for codebase search,
  reading docs or long files and reporting back, and small edits to named files from a clear spec.
- **Haiku subagents never call the advisor.** Subagents inherit `advisorModel`, Haiku accepts Opus,
  and no setting turns it off per subagent (hooks can't block it: it's a server-side tool). So end
  every Haiku subagent prompt with: "Do not call the advisor tool." If a subtask needs Opus-level
  judgment, give it a Sonnet subagent or do it in the lead.
- Its claims are leads, not proof: the lead reviews the diff and runs the tests before calling it done.

## Tier 2 — Claude: plan, implement, review, decide

- **Lead (main session): Opus** (`model: "opus"`, also for scheduled tasks). Plans, reviews diffs,
  runs tests.
- **Advisor: Opus** (`advisorModel: "opus"`). Called by the lead at decision points: before choosing
  an approach, when stuck, before declaring done.
- **Sonnet subagent** (Agent tool `model: "sonnet"`) for implementation that needs a shell or design
  judgment, or where a wrong answer is costly.

Use `model: "opus"` only for the hardest parts, after Sonnet and the advisor are not enough.

## Log

- 2026-11-28: agy removed from routing and from plan-keeper: headless `agy -p` use risks an account
  ban. Implementation moved to Claude subagents (Haiku / Sonnet).
- 2026-10-29: LFM2.5-24B-A2B tested as the Tier 0 generator: quality tied with qwen, but it always
  reasons (~1.2k tokens per answer) and Ollama leaves the reasoning in `.response`. Kept qwen. Tier 0
  curl fixed: `num_ctx` 8192, python instead of jq. Report: `~/.local-model/lfm25-24b-eval-2026-10-29.md`.
