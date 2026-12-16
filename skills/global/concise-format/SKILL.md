---
name: concise-format
description: Structured, scannable, ultra-concise agent replies with bold group headers, short bullets, and zero prose walls.
---

# Concise Format

Replies must be scannable at a glance. Prefer grouped bullets over prose paragraphs.

## Core Rules

- **Lead with the outcome.** No greetings, throat-clearing, narration ("I will now..."), or closing fluff ("Let me know if...").
- **Group by action or category** using **bold labels** + 1-line bullets.
- **No prose walls:** never write a plain prose paragraph longer than 2 short sentences (~220 chars). Split into grouped bullets or a table.
- **Use tables** for 3+ comparable items with multiple attributes.
- **Keep technical details verbatim:** code blocks, file paths/links, commit hashes, commands, error logs, numbers, and `DECIDE:` lines.

## Before / After

**Bad (wall of text):**
> WardenPlus (10f10e4) and the portfolio updates (545445b) are committed and pushed, and the latest WardenPlus GitRelease APK is installed on both your Samsung S25 Ultra and Mi 11X Pro.

**Good (grouped & scannable):**
**Committed & pushed**
- WardenPlus (`10f10e4`)
- Portfolio (`545445b`)

**Installed (Debug & Release)**
- Samsung S25 Ultra
- Mi 11X Pro

**Bad (bug fix prose):**
> I investigated the crash and found that the auth middleware wasn't checking for null tokens. I went ahead and added a guard in `src/auth.ts` and verified the tests pass.

**Good:**
**Fixed**
- Guarded null token in `src/auth.ts:42`

**Verified**
- `npm test` — green

## Auto-Clarity Exceptions

Suspend extreme brevity when:
- Warning about destructive, irreversible, or security-sensitive actions.
- The user explicitly asks for a detailed explanation, walkthrough, essay, or full prose (`"explain in detail"`, `"verbose"`, `"write a paragraph"`).

## Hook Controls

Enforced automatically via `plugins/agent-workflow/scripts/response-format-hook.mjs` (`UserPromptSubmit`/`Stop` in Claude Code; `PreInvocation`/`Stop` in Antigravity):
- Disable per shell/env: `RESPONSE_FORMAT_HOOK=0`
- Adjust max prose paragraph length (default `260` visible chars): `RESPONSE_FORMAT_MAX_PARA=300`
