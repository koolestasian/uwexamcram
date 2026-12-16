# Independent transfer pilot

**Status** Proposed feasibility protocol. No participants or outcomes have been collected. This is separate from the public site and compiler.

## Custodian checklist

- Use an independent custodian for assessment selection, assignment and analysis. Confirm eligibility, permissions, consent and any required institutional review before recruitment. Keep the assignment file away from graders and the assessment away from authors, models, application builds, logs and test fixtures. Use access-controlled storage outside the checkout.
- Reserve an entire offering before development. Record SHA-256 of each authorized local document and, separately, stable cluster identifiers for reskins. The same question with altered constants, labels or artwork shares a cluster. General concepts like integration do not count as reskins. Visually check the papers and solutions for overlap. A hash cannot detect reformatting or renamed duplicates.
- Record **all** development material, including diagnostic items, demos and any exam seen in design research. The CLI also rejects known exposed terms from the initial audit and prototype in `evaluation/pilot.py`. Inspect the actual file edition. For example, two [CSE 351 archive](https://courses.cs.washington.edu/courses/cse351/26au/exams/) midterm labels pointed to the same Winter 2026 document at the time of the audit.
- Freeze the study plan, seeds for practice content, allowed references, covered-question list, secondary subparts, and marking rubric before randomization. Use a separate assessment per course. If a credible holdout does not exist, use an independently authored parallel assessment and report it separately from authentic exam results.
- Screen for prior exposure before assignment. Use a disjoint ten-minute diagnostic and record baseline percentages. Recruit 24 eligible volunteers per course. Use only opaque IDs. Keep any identifying key in a separate restricted location.

## Allocation and scoring

Run `uv run python -m evaluation.pilot --help`. The study file is UTF-8 JSON with the following shape. This abbreviated example illustrates the fields only. Substitute real hashes and the full list of 24 eligible participants. Use lowercase canonical course identifiers such as `math125`, terms in YYYYwi, YYYYsp, YYYYsu or YYYYau format, and lowercase opaque cluster identifiers.

```json
{
  "manifest": {
    "course": "math125",
    "development": [
      {"term": "2024au", "sha256": "<64 lowercase hexadecimal digits>", "clusters": ["curve-14"]}
    ],
    "holdout": {
      "term": "2025wi", "sha256": "<64 lowercase hexadecimal digits>", "clusters": ["curve-23"]
    },
    "screened_against_archive": true
  },
  "roster": [{"id": "p04", "baseline": 43.5, "exposed": false}]
}
```

1. Run `uv run python -m evaluation.pilot allocate STUDY.json ALLOCATION.json` once. The command refuses to overwrite an existing allocation. It randomizes ties, forms adjacent pairs by baseline, and randomly assigns one member of each pair to each arm. Seal the allocation including the generated seed and study digest. Record the Python version used.
2. Give both arms two 30-minute study sessions on one day with equal access to permitted aids. The intervention uses uwexamcram. The comparison uses released practice and worked solutions. Record actual attendance, study time and deviations separately.
3. At approximately 24 hours, administer the unseen timed assessment under the same conditions to both arms. Grade blindly using authentic method and partial credit. Mark with opaque ID only. Compute each percentage against its own preregistered maximum. The primary outcome is the covered-point percentage. Secondary outcomes are the B/C/D-equivalent subpart percentage and whole-paper percentage.
4. Freeze a JSON score array such as `[{"id":"p04","covered":75,"secondary":65,"total":70}]`. Omit missing participants and document reasons separately. Include actual zeros for attempted papers that earned no credit. Do not substitute zero for a missing paper.
5. Run `uv run python -m evaluation.pilot report STUDY.json ALLOCATION.json SCORES.json`. Keep inputs private. The report includes only course-level summaries. Preserve any protocol deviations and all exclusions with the report.

## Interpretation

The report checks the saved allocation against the study and seed. It counts completion and attrition by arm. For each outcome, it fits the app-minus-comparison score difference within complete pairs against the corresponding baseline difference. The intercept estimates the difference in percentage points at equal baseline. A two-sided 95% interval uses ordinary least squares and [Student's t critical values](https://www.itl.nist.gov/div898/handbook/eda/section3/eda3672.htm) with pairs minus two degrees of freedom. If every pair has identical baselines, the paired mean uses pairs minus one degrees of freedom. Fewer than three complete pairs or an inseparable nonzero baseline offset yield no estimate.

These intervals assume independent pairs and approximately normal, constant-variance residuals. Attrition can bias complete-pair estimates. Check outliers and report missingness. With exactly one assigned hour, the estimated difference also describes percentage points per assigned study hour. Do not interpret it as a gain per actual hour if attendance differed. Report each course separately. This feasibility pilot estimates workflow quality and variability for future power calculations. It cannot establish passing rates, individual predicted grades or campus-wide effectiveness.
