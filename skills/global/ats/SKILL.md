---
name: ats
description: >-
  ATS resume scoring (reproducible 0-100 Python baseline) and optional recruiter-grade
  review (keyword scan, formatting audit, 6-second screen, SHORTLISTED/NOT SHORTLISTED
  verdict, and exact before/after rewrite plan). Use only when the user asks to score,
  review, or optimize a resume (or invokes /ats).
argument-hint: "[smart] [resume.pdf] [job description text or file]"
---

# ATS resume scoring & recruiter review

Two modes in one skill:
- **Score mode (default):** fast, reproducible 0–100 scripted baseline + ranked point-gain fixes.
- **Smart / Recruiter mode** (when the user asks for a deep/smart/recruiter review, verdict, or rewrites): scripted baseline **plus** conservative judgement keyword scan, visual PDF audit, 6-second recruiter screen, binary verdict, and exact before → after rewrite plan.

Scripts live beside this skill (also linked at `~/.agents/skills/ats/`). Always report the breakdown, not just a single number.

## Inputs & personal config

1. Read `~/.agent-local/ats.md` first (personal resume path, employer rules, target score — kept outside this public repo). If missing, ask the user for the resume path.
2. **Resume:** path in arguments, else from `~/.agent-local/ats.md`. PDF preferred (`pdftotext` required; `.txt` skips format checks).
3. **Job description:** strongly preferred (a title alone is not a JD). If omitted, note once that the generic Senior Android role bank is used and is less reliable, and skip JD-specific disqualifiers.

## Step 1 — Scripted baseline (both modes)

1. If a JD is given, write `jd_keywords.json` in a temp/scratch folder:
   `{"title": "...", "required": [...], "preferred": [...], "synonyms": {"term": ["variant", ...]}}`
   Use the JD's exact spelling; hard skills/tools/methodologies only (no soft-skill fluff); add `synonyms` for variants.
2. Run:
   ```bash
   python -I ~/.agents/skills/ats/ats_score.py <resume> [jd_keywords.json] [--role=android] [--json]
   ```
3. **Rubric (100 pts):**
   - **Parseability (20):** clean text, email/phone/LinkedIn, standard headings (Summary, Experience, Skills, Education), `Month YYYY` dates.
   - **Keyword match (45):** required 75% + preferred 25%, -5% if exact job title missing. Exact = 1.0, variant = 0.5; 15% rewards keywords appearing in Summary/Experience/Projects (not Skills-only).
   - **Content quality (20):** action-verb openers, 40%+ quantified, no weak phrases ("responsible for", "worked on"), no first-person pronouns, bullets `<= 35` words.
   - **Format (15):** text-based PDF, 1–2 pages, ~450–1000 words.
   Also note required terms appearing only once (aim 2–4x), stuffed terms (`>6x`), and non-verb openers.

In **Score mode**, report the total, 4 sub-scores, missing/variant/Skills-only terms, issues, and concrete fixes ranked by points gained (~1.8 pts per required term, ~0.45 pts per preferred) — then stop unless asked to edit.

## Step 2 — Recruiter review (Smart mode only)

1. **Keyword scan (conservative — doubt rounds down):** extract JD hard skills, verbatim soft skills, experience/credentials, and role terms. Classify `✓ exact` (1.0), `~ partial` (0.5), `✗ missing` (0). `ATS match = (exact + 0.5 * partial) / total` (80%+ strong). Check placement (Summary/Experience > Skills-only) and flag stuffing.
2. **Visual formatting audit:** inspect the PDF pages directly (not just `pdftotext`). Flag tables/multi-column layouts, info in headers/footers, graphics, non-standard headings, date gaps/inconsistencies, broken glyphs, or `pdftotext -layout` reordering glitches.
3. **Recruiter screen:** 6-second scan (title, employer, seniority, clarity), per-role relevance, quantified impact vs responsibilities, education/credentials, tech fit (stack, scale, tier, portfolio), and **hard disqualifiers** (below required years, mandatory requirement missing, ATS match `< 40%`, date/role inconsistencies).
4. **Score (/10):** ATS match 30%, experience relevance 30%, achievement quality 25%, formatting 5%, education 5%, trajectory 5%. Be honest (7 = likely gets a call; 5 = uncomfortable). **Verdict:** `SHORTLISTED` only if overall `>= 7.0`, ATS match `>= 60%`, and no hard disqualifier; else `NOT SHORTLISTED`.
5. **Output format:** one code block (lines `<= 60` chars), listing every `✗` in JD-importance order without truncating:
   ```text
   VERDICT: SHORTLISTED / NOT SHORTLISTED
   Overall X.X/10 | ATS match XX% | Script XX.X/100
   Role: <title>  Company: <if known>

   ASSESSMENT  2-4 direct sentences, no softening.

   KEYWORD SCAN (n/m)
    Hard skills   ✓ ..  ~ ..  ✗ ..
    Soft skills   ✓ ..  ✗ ..
    Experience    ✓ ..  ✗ ..
    Role terms    ✓ ..  ✗ ..
    Formatting flags: ... or None

   TECH FIT  stack | scale | tier | portfolio
   SCORE BREAKDOWN  component, weight, score
   ```
   Outside the block, provide the **ranked fix plan** with exact `before -> after` rewrites and estimated new ATS match / script score.

## Apply & rebuild (only when asked)

- Rules: only add skills the user actually has (ask if unsure); never invent metrics; weave terms into real bullets over padding Skills; keep bullets `<= 35` words and resume `<= 2` pages.
- Rebuild PDF after `.tex` edits (reads `RESUME_TEX` from `~/.agent-local/ats.env` if no arg given):
  ```bash
  bash ~/.agents/skills/ats/build_resume.sh [file.tex]
  ```
- Verify page count (`pdfinfo`), eyeball page 1 (`pdftoppm -r 60 -png -f 1 -l 1`), re-run Step 1, and report before/after scores. To add another role bank, extend `ROLE_BANKS` in `ats_score.py`.
