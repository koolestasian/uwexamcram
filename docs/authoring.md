# Propose a practice family

Run `uv run python -m compiler.authoring docs/brief.json` from the repository root. This generates a deterministic outline locally. The mock provider needs no credential or network. Change the course and objective in a copy of [the sample](brief.json) to explore `cse351`, `math125`, or `phys121`.

## Content boundary

Write a short objective in your own words. Use the fields in the sample only. The origin, content license and processing approval are author attestations. The validator cannot detect falsely declared material. Do not paste exam questions, solutions, lecture notes, student data, active assessments, evaluation material or links for a model to retrieve. Files, URLs and credentials are never required in a brief. The command has no document loader.

## Optional model use

Only when authorized to transmit **that original objective** to OpenAI, set `OPENAI_API_KEY` in the process environment and add `--provider openai`. The adapter sends the objective and fixed operation names. This is a paid network call. It uses [structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs/) with a fixed snapshot and requests `store: false`. This flag alone does not promise zero retention. Never set a provider key in the browser or commit credentials. There are no automatic retries. If a call fails, check provider usage before retrying.

The adapter estimates USD for reported input and output counts at $0.25 and $2 per million respectively. Recheck [model pricing](https://developers.openai.com/api/docs/models/gpt-5-mini) before budgeting. Estimates do not include discounts. Record the emitted estimate even for rejected proposals. Failed requests without returned usage require manual reconciliation. To add a provider, implement the async `Provider` protocol in `compiler/authoring.py`, supplying a name, rates, and a `Reply` with token counts and a serialized draft. Run it through `propose`. Keep the CLI default as the mock.

## Review

1. Inspect the output as untrusted plain text. A schema violation, refusal, missing operation or new operation yields `rejected` and a nonzero CLI exit. A successful proposal has status `pending-human-review`. It has no authority to grant rights, award credit or change a solver.
2. Check that all subparts use one consistent problem world. Challenge each proposed pitfall with a plausible student answer. Compare each suggested edge case to existing generators and record gaps.
3. A maintainer manually translates useful ideas into original course specifications and regression tests. Never place the draft directly in a course pack or execute its text. Use the normal verification and release process.
4. In the review record, aggregate cost across all attempts, rejected attempts divided by total attempts, reviewer minutes, missing subparts, and changes needed to shared operations. Keep approval evidence separate from model output.
