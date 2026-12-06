# HW4 development testing procedure

Commands below assume the terminal is in `hw4/` (IntelliJ: View → Tool Windows →
Terminal, then `cd hw4`). Nothing here has been run yet.

## Prerequisites (macOS, per examples/NOTES.md)

- k6: `brew install k6`, then `k6 version` (professor checked v1.8.2 and v2.2.0).
- Docker Desktop is already installed and running. Pull the local shop once:
  `docker pull ghcr.io/grafana/quickpizza-local:latest`

## Limits (never exceed)

- `hw4-customer.js`: at most 5 VUs. `hw4-spike.js`: at most 20 VUs.
- No stress, soak or breakpoint runs against https://quickpizza.grafana.com.
- Intentional failures (delay, fail rate) only against the local Docker shop.

## 1. After each customer group: smoke test, 1 VU, 1 iteration

k6 has no `--once` flag (to be confirmed with `k6 run --help` once k6 is
installed). The standard overrides are `--vus 1 --iterations 1`; on the command
line they replace the `stages` from `options` for that run only.

Local first (repeat as often as needed):

```
docker run --rm -it -p 3333:3333 ghcr.io/grafana/quickpizza-local:latest
k6 run -e BASE_URL=http://localhost:3333 --vus 1 --iterations 1 --summary-mode=full hw4-customer.js
```

Then once against the public site (required incremental verification, about a dozen requests):

```
k6 run --vus 1 --iterations 1 --summary-mode=full hw4-customer.js
```

Read: every check passes, each group appears in the summary, exit code 0 (`echo $?`).

## 2. Controlled failures (local only)

Slow recommendations (P95 threshold should fail, exit code 99):

```
docker run --rm -it -p 3333:3333 -e QUICKPIZZA_DELAY_RECOMMENDATIONS_API_PIZZA_POST=600ms ghcr.io/grafana/quickpizza-local:latest
```

Flaky recommendations (error-rate and checks thresholds should fail, and body
checks must not crash the iteration):

```
docker run --rm -it -p 3333:3333 -e QUICKPIZZA_FAIL_RATE_RECOMMENDATIONS_API_PIZZA_POST=5 ghcr.io/grafana/quickpizza-local:latest
```

Run the script with `-e BASE_URL=http://localhost:3333` and the full `stages`
(still within the VU limits above).

## 3. Final runs (public site, once each)

```
k6 run --summary-mode=full hw4-customer.js
k6 run --summary-mode=full hw4-spike.js
```

Copy each end-of-test summary, exactly as printed, into `hw4-results.txt`.

## 4. Record what happened

Paste the commands and real output into the AI log (`logs/`). Write your own
observations; never invent results.

## 5. Official runs, captured

`zsh testing/run-official.sh` (from `hw4/`) runs the customer script, then the spike
script, against the public site. It clears `BASE_URL` and `K6_*` variables first, so
nothing can change the target or the stages. It saves into `testing/official-<timestamp>/`:
`k6-version.txt`, `<name>-summary.txt` (as printed), `<name>-exit-code.txt` (0 or 99),
and `customer.k6.json` (every metric sample, including `group_duration` for each group).

Average `group_duration` per group from the JSON:

```
jq -r 'select(.type=="Point" and .metric=="group_duration") | [.data.tags.group, .data.value] | @tsv' testing/official-*/customer.k6.json \
  | awk -F'\t' '{s[$1]+=$2; n[$1]++} END {for (g in s) printf "%s\t%.1f ms avg over %d\n", g, s[g]/n[g], n[g]}'
```
