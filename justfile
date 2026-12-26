# Thin aliases only: every recipe calls an npm script. Add new work there first.
set shell := ["bash", "-euo", "pipefail", "-c"]

# Full isolated gate.
ci:
    npm run ci:isolated

check:
    npm run check

test:
    npm test

build:
    npm run build

clean:
    npm run clean

# Collect this machine (tokscale daily). Extra arguments are forwarded.
collect *ARGS:
    npm run collect -- --tokscale --daily {{ARGS}}

# Collect, then explicitly commit and push the bundle.
collect-sync *ARGS:
    npm run collect -- --tokscale --daily --sync-git {{ARGS}}

docker-up:
    npm run docker-up

docker-down:
    npm run docker-down
