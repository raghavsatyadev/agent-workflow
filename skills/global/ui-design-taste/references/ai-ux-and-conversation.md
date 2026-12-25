> Read when: designing AI features, generative UI, trust/confidence UX, AI visual cues, or voice/chat flows.

# AI UX & Conversation Lessons
Source: Google Design Library articles (design.google/library, crawled 2026-12-07). `SKILL.md` §4 (luminous processing, not spinners) still applies.

## 1. Need first
- Start from a real human need; write how a human expert does the task (no human method, no AI). Prototype with users' own content and Wizard-of-Oz before a model exists.
- Augment, don't automate: keep humans in charge of what they care about. Ask whether conversation fits at all; never port a GUI to voice.

## 2. Trust & control
- State the AI's goal and the user's role in tuning it. Always a manual override (manual capture, live preview); user makes the final pick.
- Show slightly more than the best picks so users learn what it looks for; fine controls (single frame, trim) one level deeper for near-misses.
- Tune precision vs recall by human cost (costly false positive -> ask first; costly miss -> over-suggest). Confidence thresholds decide act vs recommend; low confidence asks to verify.
- Show what it sees and why it acted; state limits plainly; never show half-rendered visuals. Proactive AI earns trust with small correct help first; interrupt only when it matters.
- Too-fast results confuse: add a deliberate beat. Be honest about capability. Use emotion sensing sparingly, never fake empathy. Prefer on-device/federated learning (local data, works offline).

## 3. Teaching & cognitive budget
- The newer the AI behaviour, the more familiar the surrounding UI. Teach in context with examples, not tours. Present AI as a modest helper; split complex tools into simple parts. Visual metaphors tied to the familiar; no robot or glowing-brain clichés.

## 4. Visual language
- Sparkle icon only with a feature glyph or text label. One AI metaphor product-wide; gradient/glow/sparkle only where they help — always derived from the app's own hue-shifted domain seed, never Google's 4-colour RGBY rainbow.
- **Bioluminescent "soul" & edge-lit cadence:** strip back surrounding container chrome so luminance carries presence; follow 4 beats: *idle* (calm, receded) -> *listening/engaged* (soft bottom/edge-lit radial bloom + `1px` specular rim on dark, gentle receding horizon wash on light) -> *thinking/generating* (organic breathing silhouette or directional hue-shifted sweep flowing toward the result) -> *ready* (brief luminous confirmation, then recede so content stays king).
- Generated layouts look edited (editorial hierarchy, art-directed stylised imagery); spec what must *not* be generated; stress-test with long, messy real model output. AI likenesses stylised, several styles, customisable.

## 5. Fairness & data
- Audit bias at each stage (who is in the data, who labels, whom errors hurt); "default" is not neutral; diverse global datasets.
- Rater tools: keyboard shortcuts, batch actions, margin label pickers, undo/comments, pre-submit error list instead of pop-ups (errors fell 96%). At scale, design curation/editing tools. A prototype is not production architecture.

## 6. Voice & conversation
- Sample dialogs before code; defined persona. Clear short turns, key info at sentence end, simple grammar. Map many phrasings to one intent; never teach command syntax.
- Offer ~three options at a time; long lists go to a screen. Skip spoken confirmation when the result is visible. Context-specific, escalating error prompts.

## 7. Agent & tool-call UI (`affectui`)
- **Truthful waits & motion cap:** show nothing for `< 1s` or optimistic updates; phase-rolling loaders display only real runtime stages (never hardcoded demo steps). Max one animated element per message/card/composer; swap status text in place without resizing rows/cards.
- **Quiet telemetry:** keep counts, summaries, and progress neutral grey, reserving colour strictly for status badges; never place a second progress bar or count beside an item that already shows one.
- **Tool-call threads:** collapse each tool call to one human summary line + live self-timer, folded by default (expand shows args/output + retry); group consecutive tool parts into one `ToolCallGroup` (broken by assistant text); guard composer `onSend` on `status === "ready"`.
- **HITL approvals & observability:** replace generic `confirm()` with decision-shaped inline UI (`approval-card`, `permission-request`, `decision-inbox`, `agent-ledger`) and keep resolved approval cards visible in the thread (`approved`/`denied`) above tool output. For multi-agent ops use `trace/cost-waterfall` (never invent node costs when only run totals exist), `context-map`, `agent-handoff` (carried vs dropped), and `conflict-radar`.
