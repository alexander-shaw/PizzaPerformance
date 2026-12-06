# PizzaPerformance

CPT_S 422 Homework 4: k6 performance tests for
[QuickPizza](https://quickpizza.grafana.com), Grafana's public k6 demo shop.

- `hw4/hw4-customer.js`: a logged-in customer under average load. Each VU registers its
  own account and logs in once, then repeats a six-group visit: browse menu, recommend,
  rate, review my ratings, change my mind, remove rating. Up to 5 VUs, 100 s.
- `hw4/hw4-spike.js`: a spike on pizza recommendations. 2 VUs, a rush to 20 VUs, and back
  down to 2, then 0, over 110 s.
- `hw4/hw4-results.txt`: the official end-of-test summaries, the results table, the answer,
  and supplemental notes.

## Install

- k6: `brew install k6` (macOS) or `winget install k6 --source winget` (Windows); check with
  `k6 version`. The results were produced with k6 v2.4.0.
- Optional, for local testing: Docker and
  `docker pull ghcr.io/grafana/quickpizza-local:latest`.

No Node.js, npm packages or build step are needed.

## Run

From `hw4/`:

```
k6 run --summary-mode=full hw4-spike.js                                         # public site
k6 run -e BASE_URL=http://localhost:3333 --summary-mode=full hw4-customer.js    # local shop
```

The local shop: `docker run --rm -p 3333:3333 ghcr.io/grafana/quickpizza-local:latest`.
For a quick check, add `--vus 1 --iterations 1`. Exit code 0 means every threshold
passed; 99 means a threshold was crossed.

The public site is shared. Never go above the configured VUs (5 for the customer
script, 20 for the spike script), and never run stress, soak or breakpoint tests
against it.

## Testing and evidence

`hw4/testing/README.md` describes every run and where its output is kept:
- `hw4/testing/smoke/`: 1-VU checks
- `hw4/testing/official/`: the graded public runs
- `hw4/testing/local/`: full-profile runs against the local container

## Structure

```
CLAUDE.md                          instructions for AI agents working in this repo
homework-4-performance-testing.md  the assignment
slides-performance-testing.pptx    lecture slides
examples/                          the professor's in-class k6 scripts and notes (unchanged)
hw4/                               the homework: scripts, results, testing evidence
hw4/logs/                          AI conversation logs, built and kept locally (only the README is committed)
tools/logtool.py                   local importer and validator for those logs (see tools/README.md)
```
