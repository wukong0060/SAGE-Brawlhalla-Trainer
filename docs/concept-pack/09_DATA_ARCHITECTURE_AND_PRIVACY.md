# Data architecture and privacy

- Prefer local-first storage for profiles, notes, replay metadata and practice history.
- Version every persistent schema and provide tested migrations.
- Keep raw imported files immutable and store derived records separately.
- Store source provenance, retrieval date, game version and confidence.
- Provide user-controlled export, deletion and backup/restore.
- Request access only to files the user selects.
- Do not collect credentials, private messages or unrelated device data.
- Make optional analytics, cloud services and media linking explicit opt-ins.
- Never include API keys or secrets in source control, logs or exported reports.
