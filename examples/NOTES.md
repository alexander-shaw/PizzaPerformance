# k6 demo: QuickPizza and campus parking

Target: https://quickpizza.grafana.com (Grafana's public demo app, built for k6 practice; keep VU counts small).
Scripts checked on k6 v1.8.2 and v2.2.0; any k6 from v1.0 on should behave the same.

## Install

- Mac: `brew install k6`
- Windows: `winget install k6 --source winget`
- Check: `k6 version`

## Run order

1. `k6 run 01-smoke.js` (10 s)
   - 1 VU, GET home page, check for 200, sleep(1)
   - read the summary: checks, http_req_duration (med = p50, p(90), p(95)), http_req_failed, http_reqs per second, iterations
   - 1 VU + sleep(1) = about 1 request per second
2. `k6 run 02-recommend.js` (30 s)
   - POST /api/pizza with a JSON body; Authorization header with any 16 character token
   - two checks: status AND body
   - 5 VUs + sleep(1) = about 5 requests per second; avg vs med vs p(95)
3. `k6 run 03-thresholds.js` (2 min, the Milestone 3 profile)
   - stages: up to 10, hold, down to 0
   - THRESHOLDS block at the top of the summary, all green
   - edit p(95)<500 to p(95)<50, run again: red line, "thresholds ... have been crossed", exit code 99 (`echo $?` on Mac, `echo $LASTEXITCODE` in PowerShell)
4. `k6 run --summary-mode=full 04-lifecycle.js` (30 s)
   - setup(): register a fresh user, log in, return the token (runs once)
   - default(data): group recommend, then group rate, using the token
   - teardown(data): DELETE /api/ratings (runs once), so nothing is left behind
   - full mode shows a GROUP block for recommend and for rate

5. `k6 run --summary-mode=full 05-citations.js` (30 s, campus parking app on port 8080)
   - server-rendered: HTML pages and forms, no JSON
   - group officer issues citation: GET /officer, submitForm on #officer-form with licensePlate CPK1001
   - group driver pays citation: GET /users/1, read the Unpaid status cells from #citations-table, submitForm on #pay-form-<id>, reload and check the cell says Paid
   - user 1's page grows by one citation per iteration, so it gets heavier as the run goes on
   - the app's database keeps the citations; restart the app for a clean slate

## Things worth pointing at

- A run where every check fails still exits 0 and prints a green check mark next to the scenario, unless a threshold covers the checks rate (script 03 has one).
- p(99) is not in the default summary; add `summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)']` to options to get it.
- Running against my own machine: `k6 run -e BASE_URL=http://localhost:8080 01-smoke.js`

## QuickPizza locally (Docker)

### Pick an engine
- **Windows, or a Mac you own (admin rights): Docker Desktop**
  - Install from docker.com (Mac: `brew install --cask docker` also works)
  - Start the app and wait for the whale icon to settle
  - Windows: Docker Desktop runs on WSL 2 (Windows Subsystem for Linux) and installs or enables it if missing
  - Skip the Colima commands below; everything else is the same
- **Mac without admin rights: Colima** (already installed: `brew install colima docker`)
  ```
  colima start --cpu 4 --memory 4
  ```
  - 4 CPUs and 4 GB RAM for the VM (defaults are 2 and 2); too little and the numbers measure the VM, not QuickPizza

Check either way:
```
docker version
```
- A Server section means the engine is up

### Pull the image (before class)
```
docker pull ghcr.io/grafana/quickpizza-local:latest
```
- ghcr.io = GitHub Container Registry; quickpizza-local = all QuickPizza services in one container

### Run it normally
```
docker run --rm -it -p 3333:3333 ghcr.io/grafana/quickpizza-local:latest
```
- `--rm` deletes the container on stop; `-it` shows logs, Ctrl+C stops it
- `-p 3333:3333` = host port : container port
- Check: http://localhost:3333

### Point k6 at it
```
k6 run -e BASE_URL=http://localhost:3333 01-smoke.js
```
- k6's `-e` sets `__ENV.BASE_URL`; without it the scripts hit the public site

### Slow: P95 threshold fails
```
docker run --rm -it -p 3333:3333 -e QUICKPIZZA_DELAY_RECOMMENDATIONS_API_PIZZA_POST=600ms ghcr.io/grafana/quickpizza-local:latest
k6 run -e BASE_URL=http://localhost:3333 03-thresholds.js
echo $?
```
- Docker's `-e` sets a variable inside the container
- Fixed 600 ms added to every POST /api/pizza, so P95 > 600 ms, past the 500 ms threshold
- Exit code 99 = threshold crossed (PowerShell: `echo $LASTEXITCODE`)

### Flaky: error rate and checks thresholds fail
```
docker run --rm -it -p 3333:3333 -e QUICKPIZZA_FAIL_RATE_RECOMMENDATIONS_API_PIZZA_POST=5 ghcr.io/grafana/quickpizza-local:latest
k6 run -e BASE_URL=http://localhost:3333 03-thresholds.js
```
- 5% of recommendations return 503; the limit is 1%, so it fails while 95% still succeed
- About 40 failures in 800 requests; status and body checks both fail on them
- Both `-e` flags can go in one run: slow and flaky together

### Clean up
```
docker ps
```
- Ctrl+C stops the container (`--rm` removes it); an empty `docker ps` means nothing is left
- Docker Desktop: quit the app to free memory
- Colima: `colima stop` frees the VM's memory; the next `colima start` keeps the settings
