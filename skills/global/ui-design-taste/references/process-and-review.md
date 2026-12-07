# Design Process, Research & Review Lessons (Google Design Library)

How Google design teams research, prototype, review and ship, from [design.google/library](https://design.google/library) (crawled 2026-12-07). Use this with the critique gate in `SKILL.md` §5. Each rule cites its source.

## 1. Frame the problem

- Write the problem as a user need and a desired future state before sketching; in deep ambiguity, describe that future in detail first. ([src 1](https://design.google/library/ux-ai), [src 2](https://design.google/library/what-the-fog))
- Run two tracks: versioning (incremental fixes) and visioning (long-term leaps). Work backwards from a written product narrative so the team shares a north star, and move the goal post when it stops being relevant. ([src 1](https://design.google/library/youtube-visioning), [src 2](https://design.google/library/video-design-vision))
- Don't jump to solutions: map what you learned into a journey map before ideating. ([src](https://design.google/library/youtube-visioning))
- Write design principles early, ideally in the field; they settle later detail arguments (naming, layout). ([src](https://design.google/library/designing-google-maps-motorbikes))
- Ask "who else?" at every stage: who is excluded by this choice, device, language or ability? ([src](https://design.google/library/building-for-everyone))
- Ask early how long the product will last, what it's made of and how long it will get support. ([src](https://design.google/library/sustainability-isnt-a-space-to-compete))
- Speculative futures are for discussion: project today's problem forward, then work back to preventive designs, with regular engineering reality checks. ([src](https://design.google/library/rehearse-the-future))

## 2. Research

- Send mixed teams (engineers, PMs, designers) on short field immersions, about 5 days with 8–10 people; ride along or do the task yourself. ([src 1](https://design.google/library/beyond-the-desktop-field-research), [src 2](https://design.google/library/designing-google-maps-motorbikes), [src 3](https://design.google/library/youtube-visioning))
- In the field, use activities (sketch a 24-hour tech timeline) instead of only questions, get consent first, ask about the person's life rather than your product, and don't wear branded clothes. ([src](https://design.google/library/beyond-the-desktop-field-research))
- Share findings as stories (video, photos, audio, a team event) so distant teams feel them, not just read numbers. ([src 1](https://design.google/library/beyond-the-desktop-field-research), [src 2](https://design.google/library/designing-google-maps-motorbikes))
- Keep co-design participants as ongoing remote testing partners. ([src](https://design.google/library/designing-google-maps-motorbikes))
- Surveys: interview first, run a 2–3 person think-aloud pass, have local language experts check the wording, pick the method by population (online, in person, or IVR voice for low literacy), and pilot for a day before full launch. ([src](https://design.google/library/connecting-with-a-global-audience-survey-methods))
- Test on low-end devices, slow and offline networks, and in airplane mode; paper prototypes work well for copy and flow tests in the field. ([src 1](https://design.google/library/sketch-scroll-or-swipe), [src 2](https://design.google/library/designing-global-accessibility-part-2))

## 3. Prototype

- Prototype interactions in code or on the device; static mocks hide timing, gesture and feel. Tune colour and animation live on real hardware. ([src 1](https://design.google/library/why-google-needs-ux-engineers), [src 2](https://design.google/library/tooling-up-prototyping), [src 3](https://design.google/library/streamlining-the-process-material-guidelines))
- Use real data and edge cases (long names, empty, error, slow) instead of lorem ipsum, so study findings carry over to production. ([src 1](https://design.google/library/tooling-up-prototyping), [src 2](https://design.google/library/why-google-needs-ux-engineers))
- Match fidelity to the question: show either a clearly rough sketch or something near-finished. Middling polish gets pixel feedback on unsettled ideas. ([src](https://design.google/library/tooling-up-prototyping))
- Don't over-polish; build only what answers the question, then put it in front of real users. Watch faces for excitement, confusion or frustration. ([src 1](https://design.google/library/why-google-needs-ux-engineers), [src 2](https://design.google/library/design-sprints))
- Design sprints: about 5 days from problem to a tested prototype, no devices in the room, a prepared sprint lead, tight scope as a creative tool. ([src](https://design.google/library/design-sprints))
- For voice products, write sample dialogs before code; for generative UI, stress-test against live model output. ([src 1](https://design.google/library/sample-dialogs), [src 2](https://design.google/library/the-next-interface-gemini))
- Start from a minimal shell app; features must earn their place. ([src](https://design.google/library/design-notes-podcast-episode-9))

## 4. Explore and decide

- Explore → narrow → refine. Use silent dot voting so the loudest voice doesn't decide. ([src](https://design.google/library/brand-new))
- Brands and redesigns: prefer evolution to revolution, keep recognisable equities and change what's broken. ([src 1](https://design.google/library/youtube-new-red-color), [src 2](https://design.google/library/google-logo-brand-robert-wong))
- Keep imagery distinct by looking for "special weirdness"; commission artists from outside tech, brief with keywords rather than mood boards, and credit them in the UI. ([src](https://design.google/library/why-google-needs-art-directors))
- Don't confuse delightful simplicity with a bare-minimum product; use tools (including AI) to support craft, not replace it. ([src](https://design.google/library/config-2024))

## 5. Review

- Hold reviews in three stages: early (is this the right problem?), mid (does the flow work?), late (polish and edge cases). Say which stage a review is. ([src](https://design.google/library/reviewing-the-design-review))
- Present against goals: user goal, business goal and engineering constraint, plus what changed because of the design. ([src](https://design.google/library/building-better-design-culture))
- Give hard feedback that's true and gives the person something to grow on, never cutting. ([src](https://design.google/library/ux-research-chrome-os-todd-hausman))
- Watch for the signal "too many calls to action" = an unfocused problem. ([src](https://design.google/library/reviewing-the-design-review))

## 6. Systems and handoff

- Theme the system rather than fork it; deviate only with a documented reason. ([src 1](https://design.google/library/making-more-with-material), [src 2](https://design.google/library/namaste-deadlines-asana-productivity))
- In the design file, collapse component variants into properties and QA every variant (states, themes, sizes) before handoff; resolve comments in the file. ([src 1](https://design.google/library/euphrates-dahout-material-design-figma), [src 2](https://design.google/library/figma-comments-material-ux-euphrates-dahout))
- Keep one shared component library so a fix spreads everywhere; generate redlines and specs automatically rather than by hand. ([src 1](https://design.google/library/why-google-needs-ux-engineers), [src 2](https://design.google/library/making-more-with-material))
- Never port designs 1:1 across platforms; adapt to each platform's conventions. ([src](https://design.google/library/design-ios-android-and-back-again))
- With AI code generation, design and engineering become a single loop asking "is this good yet?". Keep the critique gate in that loop. ([src](https://design.google/library/config-2024))
