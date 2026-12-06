# HW4 testing: procedure and evidence

Commands assume the terminal is in `hw4/` (IntelliJ: View → Tool Windows → Terminal,
then `cd hw4`). Every file listed below holds real k6 output. Nothing in it was
edited, except that the derived tables were computed from k6's JSON output.

## Limits (never exceed)

- `hw4-customer.js`: at most 5 VUs. `hw4-spike.js`: at most 20 VUs.
- No stress, soak or breakpoint runs against https://quickpizza.grafana.com.
- Intentional failures only against the local Docker shop.
- **No more customer load runs against the public site:** the official run got 403s and
  probably left 46 ratings behind (see `hw4-results.txt`, supplemental notes).

## Prerequisites (macOS)

- k6 (`brew install k6`). The runs used k6 v2.4.0 (`official/k6-version.txt`).
- Docker Desktop and the local shop image: `docker pull ghcr.io/grafana/quickpizza-local:latest`.

## Evidence

| Folder / file | What | Script version | Result |
| --- | --- | --- | --- |
| `smoke/customer-local.txt`, `smoke/spike-local.txt` | 1 VU, 1 iteration, local | before 1f05ec2 | all checks pass, exit 0 |
| `smoke/customer-auth-2vu-local.txt` | 2 VUs × 2 iterations, local: one register and login per VU | before 1f05ec2 | 78/78 checks, 36 requests, exit 0 |
| `smoke/customer-public.txt`, `smoke/spike-public.txt` | 1 VU, 1 iteration, public site | a6ff916 | all checks pass, exit 0 |
| `official/` | **Graded runs**: full profiles, public site, `--summary-mode=full` | a6ff916 | customer exit 99 (checks 83.73%, http_req_failed 18.18%); spike exit 0 |
| `official/group-duration.txt` | customer `group_duration` per group, from the run's JSON | a6ff916 | browse menu slowest, avg 176.20 ms |
| `official/rating-lifecycle.txt` | rating requests by method and status | a6ff916 | 62 POST 201; 46 PUT and 46 DELETE returned 403 |
| `local/deletion-check-before-fix.txt`, `local/deletion-check-after-fix.txt` | 1 VU, local; a test-only copy swaps in a rating id the account does not own, as in the public 403s | old vs 1f05ec2 | old: "deleted rating is gone" passes after a failed DELETE; fixed: it fails |
| `local/` (summaries, exit codes, group durations, rating lifecycle) | Full profiles against the local container | 1f05ec2 (final) | both exit 0; customer 1239/1239 checks, 68 ratings created and 68 deleted (204); spike 1772/1772 checks |

The `*.k6.json` files (every metric sample) are only on the machine that ran the
tests (`*.k6.json` is gitignored); the tables derived from them are committed.

## Commands

1-VU smoke test (local first, then public, after each change):

```
docker run --rm -d --name qp-hw4 -p 3333:3333 ghcr.io/grafana/quickpizza-local:latest
k6 run -e BASE_URL=http://localhost:3333 --vus 1 --iterations 1 --summary-mode=full hw4-customer.js
```

Full-profile local verification (what produced `local/`). Stop the container afterwards with
`docker stop qp-hw4`.

```
k6 run -e BASE_URL=http://localhost:3333 --summary-mode=full --out json=testing/local/customer.k6.json hw4-customer.js > testing/local/customer-summary.txt 2>&1; echo $? > testing/local/customer-exit-code.txt
k6 run -e BASE_URL=http://localhost:3333 --summary-mode=full hw4-spike.js > testing/local/spike-summary.txt 2>&1; echo $? > testing/local/spike-exit-code.txt
```

Official public runs, one after the other, once each (already done; do not repeat the customer run):

```
env -u BASE_URL k6 run --summary-mode=full --out json=testing/official/customer.k6.json hw4-customer.js
env -u BASE_URL k6 run --summary-mode=full hw4-spike.js
```

Average `group_duration` per group from a JSON output file:

```
jq -r 'select(.type=="Point" and .metric=="group_duration") | [.data.tags.group, .data.value] | @tsv' testing/local/customer.k6.json \
  | awk -F'\t' '{s[$1]+=$2; n[$1]++} END {for (g in s) printf "%s\t%.2f ms avg over %d\n", g, s[g]/n[g], n[g]}'
```

Exit codes: 0 means every threshold passed; 99 means at least one threshold was crossed.

## Controlled failures (local only, not run)

These Docker settings make the local shop slow or flaky, to watch thresholds fail:
`-e QUICKPIZZA_DELAY_RECOMMENDATIONS_API_PIZZA_POST=600ms` (P95 threshold) or
`-e QUICKPIZZA_FAIL_RATE_RECOMMENDATIONS_API_PIZZA_POST=5` (error-rate and checks
thresholds). They were not needed for the homework and have not been run.

## Video run (spike, public site)

Run once, during the recording, from the project root (where IntelliJ's terminal opens):

```
env -u BASE_URL k6 run --summary-mode=full hw4/hw4-spike.js; echo "exit code: $?"
```
