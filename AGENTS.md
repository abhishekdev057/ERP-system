# Multi-Agent Coordination

This repository may be edited concurrently by Codex and Claude.

## Git workflow

- Work on `main`. Do not create feature, Codex, Claude, or pull-request branches for this repository.
- When the user authorizes publication, commit only the explicitly scoped changes and push them directly to `origin/main`.
- Do not open pull requests unless the user explicitly asks for one.
- Existing unrelated or concurrently owned working-tree changes must remain unstaged and uncommitted.

Before changing files:

1. Read `AI_COORDINATION.md`.
2. Run `git status --short` and inspect relevant diffs.
3. Add or update your row in the active-work table with the exact files or directories you expect to edit.
4. Do not edit a path actively claimed by the other agent. Record a message in the ledger or choose a non-overlapping task.

While working:

- Keep your claimed scope narrow and update it if the scope changes.
- Recheck the working tree before each substantial patch.
- Preserve all changes you did not create. Never reset, overwrite, stash, stage, or commit another agent's work.
- Prefer separate files for concurrent work. If both tasks need the same file, work sequentially.

When finished:

- Update the ledger with status, changed files, verification performed, and any remaining work.
- Release your active claim by moving it to the completed-work section.
- Commit only when the user asks, and include only your own changes.
