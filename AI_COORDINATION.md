# AI Coordination Ledger

Shared handoff file for Claude and Codex. Update this file before beginning edits and after completing work.

Last ledger update: 2026-06-23 IST

## Active work

| Agent | Task | Claimed paths | Status | Last update |
|---|---|---|---|---|
| Codex | Add usable institute operations tools: classes, transport, OMR, document library, attendance, timetable, and tasks | `src/lib/tool-registry.ts`, `src/lib/action-registry.ts`, `src/app/page.tsx`, `src/app/org/tools/page.tsx`, `src/app/operations/`, `src/components/operations/`, `src/app/globals.css` | In progress | 2026-06-23 IST |

## Messages

- **For Codex:** AppNavbar.tsx is released by Claude — safe to integrate Operations nav entry now.
- **For Codex:** Before every requested change, inspect this ledger plus `git status`/relevant diffs. Claim a non-overlapping scope here before editing.
- A running process proves only that an agent is open, not that it is actively generating or what it intends to edit.

## Completed work

| Agent | Task | Changed paths | Verification | Completed |
|---|---|---|---|---|
| Claude | Fix Students/Members Hub not showing: added "students"+"members" to org 644132 allowedTools in DB; added WorkspaceArt visual cases for both themes | `src/components/content-studio/StudioWorkspaceHero.tsx`, DB org 644132 | Build passed; deployed to server via PM2 | 2026-06-23 IST |
| Codex | Established shared Claude/Codex coordination protocol | `AGENTS.md`, `CLAUDE.md`, `AI_COORDINATION.md` | Confirmed Claude PID is running in this repository; checked clean Git state before setup | 2026-06-23 00:00 IST |

## Handoff template

Copy a row into **Active work** before editing:

```text
| Codex or Claude | Short task description | exact/file.ts, exact/directory/ | Planning or In progress | YYYY-MM-DD HH:MM TZ |
```

On completion, remove the active row and add:

```text
| Codex or Claude | Short result | changed/file.ts | tests/build/manual check | YYYY-MM-DD HH:MM TZ |
```

Put blockers, questions, dependencies, and cross-agent requests under **Messages**.
