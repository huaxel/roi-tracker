# AGENTS.md

Node.js 22.19+, CommonJS, no build step. `npm ci`, then `npm run ci:isolated`
(or `just ci`) is the full gate.

- **Paths:** `src/lib/home.js` owns every runtime path. Nothing reads or writes
  the checkout's `data/` or `config/`, except `config/defaults/`
  (`test/no-repo-data-paths.test.js`).
- **Consumers:** AgentQ imports the modules in `exports` and reads
  `quota.json` and `roi-output.json` from the home. Changing any of these is a
  breaking change: bump the version and run AgentQ's suite against it.
- **Boundary:** no import leaves this package, and every bare import is a
  declared dependency (`test/boundary.test.js`).
- **Fixtures:** `testdata/home/` is fictional and AgentQ's tests use it too.
  Never point a test at a real home, and never commit real usage or fees.
- `npm run fixtures:golden` re-freezes the golden file after a deliberate
  scoring change.
