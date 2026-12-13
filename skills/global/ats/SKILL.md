---
name: ats
description: "ATS resume scoring (reproducible 0-100 Python baseline) plus optional recruiter review and SHORTLISTED verdict. Use only when asked to score, review or optimize a resume (/ats)."
argument-hint: "[smart] [resume.pdf] [job description text or file]"
---

# ATS resume scoring

- **Score mode (default):** reproducible 0–100 baseline + ranked point-gain fixes.
- **Smart / recruiter mode** (deep/smart/recruiter review, verdict, rewrites): baseline, then
  [references/recruiter-mode.md](references/recruiter-mode.md).

Scripts sit beside this file (linked at `~/.agents/skills/ats/`). Always report the breakdown, not one number.

## Inputs

1. Read `~/.agent-local/ats.md` (resume path, employer rules, target score; private). Missing → ask for the resume path.
2. Resume: argument, else `ats.md`. PDF preferred (`pdftotext` required; `.txt` skips format checks).
3. Job description strongly preferred (a title is not a JD). Without one, say once that the generic
   Senior Android role bank is used (less reliable) and skip JD-specific disqualifiers.

## Step 1: scripted baseline (both modes)

1. With a JD, write `jd_keywords.json` in scratch:
   `{"title": "...", "required": [...], "preferred": [...], "synonyms": {"term": ["variant", ...]}}`
   (JD's exact spelling; hard skills/tools/methods only; `synonyms` for variants).
2. `python -I ~/.agents/skills/ats/ats_score.py <resume> [jd_keywords.json] [--role=android] [--json]`
3. Rubric (100):
   - **Parseability 20:** clean text, email/phone/LinkedIn, standard headings (Summary, Experience, Skills, Education), `Month YYYY` dates.
   - **Keywords 45:** required 75% + preferred 25%, -5% without the exact job title; exact 1.0, variant 0.5; 15% rewards terms in Summary/Experience/Projects (not Skills-only).
   - **Content 20:** action-verb openers, 40%+ quantified, no weak phrases ("responsible for", "worked on"), no first person, bullets `<= 35` words.
   - **Format 15:** text PDF, 1–2 pages, ~450–1000 words.
   Also flag required terms seen once (aim 2–4x), stuffing (`>6x`), non-verb openers.

Score mode: report total, 4 sub-scores, missing/variant/Skills-only terms, issues, fixes ranked by
points (~1.8 per required term, ~0.45 per preferred); stop unless asked to edit.

## Apply & rebuild (only when asked)

- Only skills the user has (ask if unsure); never invent metrics; weave terms into real bullets; bullets `<= 35` words, `<= 2` pages.
- After `.tex` edits: `bash ~/.agents/skills/ats/build_resume.sh [file.tex]` (default `RESUME_TEX` from `~/.agent-local/ats.env`).
- Check pages (`pdfinfo`), eyeball page 1 (`pdftoppm -r 60 -png -f 1 -l 1`), re-run Step 1, report before/after. New role bank: extend `ROLE_BANKS` in `ats_score.py`.
