# Contributing

### Report an issue

In Study options choose Report an issue. Copy the instance ID, family version, seed and pack digest. Add a short explanation of what happened and what you expected. Omit personal data, answers to live assessments and copied course materials. Reports stay local until you choose to share them.

### Improve a course

1. Identify a particular reasoning step using a public link, a term, an assessment and a question number. Check course rules, access terms and rights before using any material. No private uploads, scraping, AI ingestion of exams or copying of protected wording.
2. Edit the course's family.json. Link-only sources use their own stable IDs. Record the date and describe the historical offering and limits. Write the lesson in your own words. The operation list must match the registered generator. The app rejects incomplete subpart lists.
3. Adjust seed_start, bank_size, exclude_seeds or allowed_structures to curate existing variants. An empty allowed_structures accepts all configurations. Keep at least six distinct configurations. Exclude a reported bad seed immediately, reproduce it with the generator and keep a regression test. Bump the family version when semantics change.
4. New mechanics need a reviewed Python generator, an independent verification method, a supported browser interaction and tests. Reuse a registered operation when possible. Add a course to the compiler registry and the course icon map when introducing a new course ID.
5. Run the complete check command. Review a sample of every structural case including diagrams, wording, units, equivalent answers, feedback, reference restrictions and mobile input. Reject ambiguous items. Have an independent reviewer record their decision using the [release process](docs/architecture.md).

Proposed drafts never execute in the browser. All code changes are reviewed as code. Use separate worktrees for concurrent edits. Include authoring minutes, reviewer minutes, rejected proposals, model cost if any, covered subparts and changes to shared operations in the review notes.
