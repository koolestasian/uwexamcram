# Architecture and release

## Data flow

The Python compiler reads local, typed metadata. Source URLs are provenance only. It cannot determine ownership from a URL or detect falsely asserted rights. Instructor, term and assessment evidence is held in course records. Coverage is historical and partial. No university login, crawler or document upload service is included.

A course selects a registered generator, an ordered blueprint of operations and a seed range. Every problem contains one world and linked parts. Plain prompt text can include inline math delimited by dollar signs. React escapes text and KaTeX renders math with trust disabled. Numerical answer checking uses integer ratios. Hexadecimal addresses and restricted C assignments use separate parsers. The app never executes student code.

The CSE generator computes padding and a minimizing order. A second algorithm enumerates all field permutations and reconstructs offsets. C11 static assertions on generated declarations provide an additional release check. For layouts with no improvement, the student identifies the aligned lower bound. The UI accepts alternative optimal orders. Pointer assignment syntax includes indexed access and explicit dereferencing. Unsupported expressions receive self-check feedback.

Both graph courses use the same rational line model, slope, height, integration, zero-crossing logic, independent unit-grid oracle, chart renderer and answer fields. Physics adds axis permutations, initial conditions, units in prompts and misconception-based choices. It uses no separate integration solver or graph component. Coordinates currently lie on an integer grid with exact rational intermediate values. This supports endpoints and corner derivatives but cannot verify arbitrary symbolic solutions. Physics numeric inputs assume the units in the prompt.

The history exercise offers self-assessment only. Timing and checklists are study aids. No model provides a grade.

## Browser behavior

The compiler creates canonical JSON with SHA-256 file identities. The browser checks pack compatibility and the digest on secure origins. This catches stale assets, not a malicious server. All keys are present in public practice files. Do not use this client as a high-stakes assessment system.

Practice prioritizes points, prior errors, prerequisites, active time estimates and structural novelty. The first problems double as a diagnostic. A missed shape can recur after two intervening items if another matching instance exists. Help marks the question as assisted. The last portion of longer sessions removes hints. The budget is an estimate in practice mode. Timed mock sessions use a wall-clock deadline and withhold feedback until submission. These policies are heuristics awaiting the pilot.

One session per course is saved locally, including unfinished answers. A synchronous recovery journal protects edits while IndexedDB writes finish. Use one active tab. Storage clearing or browser eviction can erase progress. Pack revisions invalidate incompatible drafts and preserve prior attempt records. The worker caches all assets by build version and switches after tabs close. Changes or withdrawals reach offline users on their next online update.

## Checks and deployment

Use `npm run check` for a local preview. Tests exercise 10,000 seeds per computational family, malformed submissions, source metadata, oracle disagreements, offline sessions, mock timing and browser workflows. Automated accessibility checks supplement manual testing. Results from software checks do not establish educational effectiveness.

Independent reviewers should first inspect the preview and its generated index at `apps/web/public/packs/index.json`. A reviewer records a nonempty reviewer identifier and the exact sha256 and spec values from the relevant entry in `courses/<id>/review.json`. Include review notes in the pull request. Review files are attestations and require human oversight. The release command checks content and specification hashes. No fabricated approvals are included.

Run `npm run release` before publishing. Only on success, deploy the resulting `apps/web/dist` directory as static assets using the root Wrangler configuration. A Cloudflare account is only needed for publishing. Preserve the previous immutable deployment for rollback. Restore it if a regression is detected, exclude affected seeds and repeat the checks. No deployment or CI secret is created by the local workflow.

The production application has no analytics endpoints. Collect anonymized aggregate study observations separately with consent. The evaluator is an offline custodian tool and is never bundled in the site.
