# AI UX & Conversation Lessons (Google Design Library)

Rules for AI features, generative UI and voice/chat interfaces, from [design.google/library](https://design.google/library) (crawled 2026-12-07). Each rule cites its source. `SKILL.md` §3 (luminous AI processing, not spinners) still applies; these rules add the product and trust layer around it.

## 1. Start from the need, not the model

- Start from a real human need. ML won't pick the problem for you, and a strong model aimed at a non-problem is wasted. ([src 1](https://design.google/library/ux-ai), [src 2](https://design.google/library/design-is-smart))
- Write down how a human expert would do the task. If a person can't do it, the AI can't either, and the expert's method guides the data and labels. ([src](https://design.google/library/ux-ai))
- Prototype with users' own content (and Wizard-of-Oz the model) before a real model exists; it shows the value much faster. ([src 1](https://design.google/library/ux-ai), [src 2](https://design.google/library/intro-to-hcml))
- Design for augmentation, not automation: keep the human in charge of the parts they care about, and measure co-learning, not just clicks. ([src 1](https://design.google/library/ux-ai), [src 2](https://design.google/library/control-and-simplicity))
- First ask whether conversation fits at all; often a tap in the app is better. Don't port a GUI to voice. ([src 1](https://design.google/library/conversation-design-intro), [src 2](https://design.google/library/io-2017-design-coverage))

## 2. Trust, control and transparency

- Make the AI's goal and the user's role in tuning it explicit; otherwise people invent folk theories and trust drops. ([src 1](https://design.google/library/ux-ai), [src 2](https://design.google/library/ai-design-roundtable-discussion))
- Always offer a manual override (manual capture, live preview) and let users make the final curation choice. ([src 1](https://design.google/library/ux-ai), [src 2](https://design.google/library/control-and-simplicity), [src 3](https://design.google/library/method-google-clips-josh-lovejoy))
- Show slightly more than the model's best picks so users learn what it looks for and calibrate their expectations. ([src](https://design.google/library/ux-ai))
- Leave the last mile to the user: put fine controls (single frame, trim) one level deeper so they can fix near-misses. ([src](https://design.google/library/control-and-simplicity))
- Tune precision versus recall by human cost: if a false positive is costly, ask first; if a miss is costly, over-suggest. ([src](https://design.google/library/intro-to-hcml))
- Use confidence thresholds: decide when to act or only recommend, and when confidence is low ask the user to verify instead of acting silently. ([src](https://design.google/library/six-ai-terms))
- Show what the system sees and intends (what a car detected, why a suggestion appeared), and state its limits plainly. ([src 1](https://design.google/library/ai-design-roundtable-discussion), [src 2](https://design.google/library/waymo-design-self-driving-car-ui-ryan-powell), [src 3](https://design.google/library/trusting-driverless-cars))
- Add a status layer that explains *why* something happened, not only *what*; show less to communicate more, and never show half-rendered visuals. ([src](https://design.google/library/trusting-driverless-cars))
- Ambient or proactive AI must earn trust with small, correct help before it starts predicting; interrupt only when it matters. ([src 1](https://design.google/library/mastering-ambiance-ambient-computing), [src 2](https://design.google/library/waymo-design-self-driving-car-ui-ryan-powell))
- Results that arrive too fast can confuse; add a deliberate beat so users can follow what happened. ([src](https://design.google/library/ai-design-roundtable-discussion))
- Be honest about capability; closing the gap between sci-fi expectations and reality protects trust. ([src](https://design.google/library/speak-easy-helpful-design))
- Emotion sensing is easy to misread: use it sparingly, never fake empathy, and weigh the implications before adding emotional cues. ([src](https://design.google/library/evoking-emotions-pamela-pavliscak))
- Prefer on-device and federated learning so data stays local and the feature keeps working offline; real-time on-device ML enables playful, instant features. ([src 1](https://design.google/library/towards-resilient-systems), [src 2](https://design.google/library/fast-real-time-and-fully-interactive-emoji))

## 3. Teaching and cognitive budget

- Spend novelty carefully: the newer the AI behaviour, the more familiar the surrounding UI patterns should be. ([src](https://design.google/library/ux-ai))
- Teach capabilities in context with examples and soft onboarding, not a feature tour. ([src 1](https://design.google/library/control-and-simplicity), [src 2](https://design.google/library/gemini-ai-visual-design))
- Present AI as a modest helper (familiar, not magical or monstrous); split complex AI tools into simple parts for wider audiences. ([src](https://design.google/library/ai-designs-latest-material))
- Explain abstract AI with visual metaphors tied to something familiar; avoid robot and glowing-brain clichés. ([src](https://design.google/library/artistic-intelligence))
- Legible, creature-like behaviour (curious, cautious) helps people predict machines and builds empathy. ([src](https://design.google/library/new-industrialists))

## 4. Visual language for AI

- Use the sparkle icon only together with a feature glyph or text label. Users trust clear value more than the "AI" label itself. ([src](https://design.google/library/ai-sparkle-icon-research-pozos-schmidt))
- Pick one visual metaphor for AI across the product and use AI cues (gradient, glow, sparkle) only where they help, not on every surface. ([src](https://design.google/library/google-ai-era-visual-identity))
- Give voice/assistant states distinct visuals (listening, thinking, responding); make thinking motion organic, not mechanical. ([src 1](https://design.google/library/google-ai-era-visual-identity), [src 2](https://design.google/library/the-next-interface-gemini))
- Directional gradients that flow toward the result show progress and intent; motion begins and ends with the user's action. ([src](https://design.google/library/gemini-ai-visual-design))
- Generated layouts should look edited, not dumped: editorial hierarchy, blended text and media modes, and an art direction for generated imagery (stylised rather than uncanny). ([src](https://design.google/library/the-next-interface-gemini))
- Define what the system must *not* generate (styles, subjects, layouts) as part of the design spec. ([src](https://design.google/library/the-next-interface-gemini))
- Stress-test type and layout against real, long, messy model output, not ideal sample text. ([src](https://design.google/library/the-next-interface-gemini))
- AI likenesses of people (avatars, selfies) should be stylised rather than near-photoreal, offered in several styles, and customisable (hair, skin tone, features). ([src](https://design.google/library/check-yourselfie-ai-selfies))

## 5. Fairness and data

- Audit for bias at each stage: who is in the data, who labels it, and whom errors hurt. "Default" is not neutral. ([src 1](https://design.google/library/fair-not-default), [src 2](https://design.google/library/racial-equity-everyday-products))
- Use diverse, global datasets and perspectives; everyday objects and gestures differ across cultures. ([src 1](https://design.google/library/inclusive-insights-open-global-dataset), [src 2](https://design.google/library/towards-resilient-systems))
- Treat data raters as first users and design their tools: keyboard shortcuts and batch actions, label pickers in the margin, undo and comments, and an error list before submit instead of pop-ups (errors fell 96%). ([src](https://design.google/library/first-raters))
- With generated output in the thousands, the human role moves to curation and editing; design curation tools. ([src](https://design.google/library/design-notes-ai-mediated-art))
- A polished AI prototype is not production architecture; plan the real system separately. ([src](https://design.google/library/code-is-a-design-material))

## 6. Voice & conversation design

- Write sample dialogs before any code, do table reads with outsiders, and give the assistant a defined persona. ([src 1](https://design.google/library/sample-dialogs), [src 2](https://design.google/library/speaking-the-same-language-vui))
- Follow human conversation rules: clear turn-taking, short turns, the important information at the end of the sentence, simple grammar. ([src 1](https://design.google/library/speaking-the-same-language-vui), [src 2](https://design.google/library/margaret-urban-vui-google-assistant), [src 3](https://design.google/library/speak-easy-helpful-design))
- Map many natural phrasings ("sure", "heck no") to one intent; make the technology talk like people, never teach users command syntax. ([src 1](https://design.google/library/conversation-design-intro), [src 2](https://design.google/library/speaking-the-same-language-vui))
- Rule of three: offer about three options at a time, concierge style; push long lists and extras to a screen when one exists. ([src 1](https://design.google/library/rule-of-three), [src 2](https://design.google/library/conversation-design-intro))
- Skip spoken confirmation when the result is already visible (the light turned on). ([src](https://design.google/library/conversation-design-intro))
- Make error prompts context-specific and escalating (re-ask, then offer an easier way) instead of one generic "I didn't understand". ([src](https://design.google/library/sample-dialogs))
