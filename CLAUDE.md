# Project instructions (all agents, all sessions)

CPT_S 422 Homework 4: k6 performance tests for QuickPizza. Work lives in `hw4/`;
`examples/` holds the professor's in-class scripts (never modify them).

## Version control

- **Branching:** solo project. Commit directly to `main` and push to `origin`.
  Do not open issues or pull requests.
- **Atomic commits.** Each commit is one logically cohesive change that can be
  reviewed and reverted on its own. The prompt or task boundary never decides
  the commit boundary: one task may need several commits, and unrelated
  changes made during one task get separate commits.
- **Keep kinds apart:** features, bug fixes, refactors, tooling/config and
  documentation go in separate commits. Tests and documentation that belong to
  a change go in the same commit as that change.
- **Every commit leaves a working repository** (for example, scripts still parse;
  `node --check hw4/<script>.js` is a quick syntax check).
- **Stage on purpose:** name the files (or hunks) for each commit. Avoid
  `git add -A` / `git add .`, and never squash unrelated changes together.
- **Messages:** short, descriptive, Conventional Commits style:
  `type(scope): summary`, e.g. `feat(hw4): add rate group to customer script`.
  Types: feat, fix, refactor, docs, test, chore.
- Atomic commits are not atomic PRs: a cohesive set of changes may span many
  commits.

## AI logs

Follow `hw4/logs/README.md`: verbatim logs only, 10 prompts per `HH-MM.md` file,
never overwrite, never fabricate conversations or test results.

## Shared public site

At most 5 VUs for `hw4-customer.js` and 20 VUs for `hw4-spike.js`. No stress,
soak or breakpoint tests against https://quickpizza.grafana.com. See
`hw4/testing/README.md`.
