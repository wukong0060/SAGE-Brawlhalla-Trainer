# QA acceptance and release gates

Every release must pass formatting/lint, type checks, unit tests, integration tests, browser journey tests, data migration tests, import/export tests and a production build.

Critical workflows: first-run profile, goal creation, training session, replay import, replay timeline navigation, annotation save/reload, report export, codex search, recommendation evidence display, data export and deletion.

Every visible control must work. Every metric must have a formula and test. Every external integration must have a failure state. Every feature marked `VERIFIED` must link to code and test evidence.
