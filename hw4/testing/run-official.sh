#!/bin/zsh
# Official HW4 runs against the public QuickPizza site, one after the other (never at once).
# Saves each end-of-test summary exactly as printed, plus k6's real exit code
# (0 = all thresholds passed, 99 = a threshold was crossed).
#
# Run from hw4/:  zsh testing/run-official.sh
# Only run when both 1-VU smoke tests pass. Do not run it twice in a row against the shared site.

cd "${0:A:h}/.." || exit 1              # hw4/
STAMP=$(date +%Y-%m-%d_%H-%M-%S)
OUT="testing/official-$STAMP"
mkdir -p "$OUT"

# Clear anything that could change the target or the load profile:
# BASE_URL would redirect the scripts, and K6_* variables (K6_VUS, K6_ITERATIONS, ...) override options.
unset BASE_URL
for v in ${(k)parameters[(I)K6_*]}; do unset "$v"; done

k6 version | tee "$OUT/k6-version.txt"

run() {
  local script=$1 name=$2; shift 2
  echo "=== $script  (started $(date '+%H:%M:%S'))"
  k6 run --summary-mode=full "$@" "$script" 2>&1 | tee "$OUT/$name-summary.txt"
  local code=${pipestatus[1]}           # k6's exit code, not tee's
  echo "$code" > "$OUT/$name-exit-code.txt"
  echo "=== $script exit code: $code"
}

# 1. Customer (5 VUs, 100 s). JSON metric output keeps every group_duration sample.
run hw4-customer.js customer --out "json=$OUT/customer.k6.json"

# 2. Spike (max 20 VUs, 110 s), only after the customer run has finished.
run hw4-spike.js spike

echo "Saved in $OUT"
