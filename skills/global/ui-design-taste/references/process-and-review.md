> Read when: framing a UI problem, choosing prototype fidelity, or running a staged heuristic review before shipping.

# Process & Review (agent-actionable)
Source: Google Design Library articles (design.google/library). Use with the `SKILL.md` §5 critique gate.

- **Frame:** write the user need and desired future state before sketching; ask "who else?" (excluded by device, language, ability). Too many CTAs = scope not settled.
- **Prototype:** in code/on device (static mocks hide timing, gestures); real data and edge cases (long names, empty, error, slow, offline/airplane mode, low-end device), never lorem. Fidelity matches the question: clearly rough or near-final. Start from a minimal shell; features earn their place. Voice: sample dialogs first; generative UI: stress-test live model output.
- **Heuristic review by stage:** early (right problem?), mid (does the flow work?), late (spec fidelity, jank, accessibility, i18n/RTL, orientation, screen sizes). State the stage; judge against user goal, business goal, engineering constraint.
- **State coverage:** every screen in default, loading, empty, error, populated, offline, long-content, `font_scale = 1.5`, light/dark, narrow/wide.
- **Systems:** theme, don't fork (deviate only with a documented reason); QA every component variant (states, themes, sizes); one shared component library; adapt per platform, never 1:1. Redesigns: evolve, keep recognisable equities.
