// 01-smoke.js
// Smoke test: one virtual user, minimal load.
// Question it answers: does the script work, and is the system up at all?
//
// Run:  k6 run 01-smoke.js

import http from 'k6/http';
import { check, sleep } from 'k6';

// Target. Override with:  k6 run -e BASE_URL=http://localhost:3333 01-smoke.js
const BASE_URL = __ENV.BASE_URL || 'https://quickpizza.grafana.com';

// Options: how the test runs.
// 1 VU (virtual user) looping over the default function for 10 seconds.
export const options = {
  vus: 1,
  duration: '10s',
};

// The default function is one ITERATION.
// Each VU runs it again and again until the duration is over.
export default function () {
  const res = http.get(BASE_URL);

  // A check is an assertion that does NOT stop the test.
  // Its pass rate shows up in the summary as "checks".
  check(res, {
    'home page status is 200': (r) => r.status === 200,
  });

  // Think time: a real user pauses between actions.
  // Without sleep, one VU fires requests as fast as it can.
  sleep(1);
}
