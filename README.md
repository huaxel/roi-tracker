# @juanbenjumea/roi-tracker

Token counting and subscription ROI. It scans local agent sessions, collects
quota and prices, scores models, and works out what each subscription returned.
[AgentQ](https://github.com/huaxel/agentq) depends on this package; this package knows nothing about AgentQ's queue,
routing or interfaces.

## Contract

| Surface | What |
| --- | --- |
| `exports` in `package.json` | the only modules a consumer may import |
| `<home>/data/quota.json` | quota per path, written by `collect/quota.js` |
| `<home>/data/roi-output.json` | scores, economics and alerts, written by `pipeline.js` |

`<home>` is `$AGENTQ_HOME`, else `${XDG_CONFIG_HOME}/agentq`, else
`~/.config/agentq` (`src/lib/home.js`).

## Use

```bash
npm ci
npm run refresh -- --tokscale --daily   # collect, price, score, render
npm run tracker                         # terminal roll-up
npm run ci:isolated                     # full gate on a temporary fixture home
npm run verify:fixtures                 # golden check on testdata/home
```

`test/boundary.test.js` keeps the package self-contained: no import leaves it,
and every bare import is a declared dependency.

## Docs

- [ROI tracker and data collection](docs/roi-tracker.md)
- [Data pipeline design and source caveats](docs/data-pipeline.md)
- [Pi session cost attribution](docs/session-attribution.md)
- [Pipeline data flow](docs/pipeline-data.md)
- [Benchmark backlog](docs/benchmark-backlog.md)

## Safety

- Usage bundles, fees and quota stay in the home. If you sync the home with git,
  keep that repository private.
- Git sync is off unless you pass `--sync-git` or run a `:sync` script.
- The dashboard binds to loopback. Reads are unauthenticated; `REFRESH_TOKEN`
  gates mutations only.
