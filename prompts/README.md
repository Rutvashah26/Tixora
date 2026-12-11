# Raw AI chat exports

The assessment requires the **raw, unedited** AI chat history for every session used to
build this project.

## Sessions

| File | Description |
|------|-------------|
| [`2026-12-12-build-session.md`](2026-12-12-build-session.md) | Full build session: PRD analysis, backend, tests, frontend, migrations and docs |

## Redactions

The PRD permits redacting credentials, personal information and local paths. The export above
was produced directly from the OpenCode session database and left otherwise unedited. Redacted:

- local absolute paths under the user home directory (`<HOME>`)
- database password (`<DB_PASSWORD>`)
- local JWT secret (`<JWT_SECRET>`)
- seeded admin password (`<ADMIN_PASSWORD>`)
- personal name, git username and email (`<USER_NAME>`, `<GIT_USER>`, `<EMAIL>`)
- base64-encoded binary attachments and non-printable binary tool output (omitted, with a note)

## Exporting another session

Sessions are stored by OpenCode in its local SQLite database. To add a new session, export the
`session_message` and `session_part` rows for that session ID in `seq`/`ordinal` order, keeping
user prompts, assistant text, tool calls and tool results verbatim.

See `../README.md` ("My AI Usage") for how AI was used.
