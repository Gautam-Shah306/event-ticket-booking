# Agent Rules

## R1 Scope
Do only what the current prompt asks. No extra features, libraries or rewrites. Each prompt is the approval to proceed; do not start the next one.

## R2 Plan, then build
Start with a short plan (files, tests, commits), then continue without waiting unless R11 applies.

## R3 TDD (backend and frontend logic)
- Red: write tests with only the stubs needed to compile. Run them. They must fail on assertions, for the expected reason. Commit `test:`.
- Green: smallest implementation that passes. Commit `feat:` or `fix:`.
- Refactor: only with tests green. Commit `refactor:` when there is a real change.
Never weaken, skip or delete a test to get green. Every bug fix starts with a failing test.

## R4 Git
- Commit after each red, green and refactor step, using Conventional Commits. The body says what and why.
- Stage files by name. Check `git diff --staged` before each commit.
- Every commit ends with two empty lines, then the trailers:

      Co-authored-by: Antigravity <AI@users.noreply.github.com>
      Co-authored-by: Claude <AI@users.noreply.github.com>

  Write the message to `msg.txt` (git-ignored) and run `git commit --cleanup=verbatim -F msg.txt`.
- Never amend, rebase, squash, force-push or change commit dates.
- Push at the end of each prompt.

## R5 Architecture
routes -> controllers -> services -> repositories. Business rules live only in services. Services depend on repository interfaces and an injected clock. No Prisma calls outside repositories.

## R6 Code quality
TypeScript strict, no `any`, ESLint and Prettier clean. Clear names, small functions, SOLID where it helps. Comments explain why, not what.

## R7 Security
Validate all input (zod). Hash passwords. Secrets only in `.env`; commit `.env.example`. Never accept role, userId or price from the client. Enforce authorization on the server. No stack traces or internal errors in responses.

## R8 Data integrity
Money is integer paise. Times are UTC. Seat changes are atomic and transactional. Schema changes go through committed migrations.

## R9 Testing
One named test per scenario. Integration tests use a real PostgreSQL test database. Coverage gate: 90% lines and branches for backend services, 80% overall.

## R10 Dependencies
Use stable releases at least 14 days old, pinned to exact versions, with the lockfile committed. State why each was added.

## R11 Stop and failures
STOP and ask on a conflict with the assessment, design or security, or before any destructive action. After two failed attempts at the same problem, record the exact error, continue with independent parts and report it. Never claim a check passed unless you ran it.

## R12 Docs and report
Update docs in the same prompt as the code. At the end of each prompt:
- Copy the raw, unedited transcript files of every session so far into `prompts/antigravity/`. Do not summarise or convert them. Check for secrets first; if found, STOP and ask. If you cannot locate the files, say so.
- Commit and push.
- Report: (1) done per part, (2) commands run with real output summary, (3) test count and coverage, (4) `git log --oneline` for this prompt, (5) failures, deviations and assumptions.