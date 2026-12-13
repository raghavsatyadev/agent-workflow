# Recruiter review (Smart mode)

> Read when: the user asks for a smart/deep/recruiter review, a SHORTLISTED verdict, or before -> after rewrites; run after the Step 1 scripted baseline.

1. **Keyword scan (conservative, doubt rounds down):** JD hard skills, verbatim soft skills,
   experience/credentials, role terms. `✓ exact` (1.0), `~ partial` (0.5), `✗ missing` (0).
   `ATS match = (exact + 0.5 * partial) / total` (80%+ strong). Placement: Summary/Experience >
   Skills-only; flag stuffing.
2. **Visual audit:** inspect the PDF pages directly (not just `pdftotext`): tables/multi-column,
   header/footer info, graphics, non-standard headings, date gaps/inconsistencies, broken glyphs,
   `pdftotext -layout` reordering.
3. **Recruiter screen:** 6-second scan (title, employer, seniority, clarity), per-role relevance,
   quantified impact vs responsibilities, education/credentials, tech fit (stack, scale, tier,
   portfolio), **hard disqualifiers** (below required years, mandatory requirement missing, ATS match
   `< 40%`, date/role inconsistencies).
4. **Score (/10):** ATS match 30%, experience relevance 30%, achievements 25%, formatting 5%,
   education 5%, trajectory 5%. Honest (7 = likely call; 5 = uncomfortable). `SHORTLISTED` only if
   overall `>= 7.0`, ATS match `>= 60%` and no hard disqualifier; else `NOT SHORTLISTED`.
5. **Output:** one code block (lines `<= 60` chars), every `✗` in JD-importance order, untruncated:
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
   Outside it: **ranked fix plan** with exact `before -> after` rewrites and estimated new ATS match / script score.
