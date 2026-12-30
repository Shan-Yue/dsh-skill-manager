# DSH Skill manager 0.2.0

A local DSH bundle that adds a **Skills** entry to the sidebar. It manages the DSH-native global skill library (`~/.dsh/skills`) and the workspace skill library (`<project root>/.dsh/skills`) while showing other discovered skill sources read-only.

Skills can be created, edited, renamed, deleted, and moved as ZIP packages. Directory packages also expose their text resource files in the browser editor. The Host half owns filesystem access, validation, archive safety, and optimistic concurrency. The browser half is a small React panel that uses DSH theme tokens and the Client locale service. See `docs/DETAIL.md` for user-facing behavior and limitations.

## Development check

Run `node test/skills.test.mjs`, `node test/archive.test.mjs`, and `node test/host.test.mjs` from this directory. The tests use temporary directories and never write to the real global or workspace skill libraries.

## AI-generated code

The code in this plugin was written and tested by AI(deepseek-v4.1-flash).
