// hw4-customer.js
// A logged-in customer under average load: every VU registers its own account,
// logs in once, then repeats one visit: browse, recommend, rate, review, change, remove.
//
// Run:  k6 run --summary-mode=full hw4-customer.js
// (full mode adds one block per group to the summary; the default summary shows totals only)

import http from 'k6/http';
import { check, group, sleep } from 'k6';

// Target. Override with:  k6 run -e BASE_URL=http://localhost:3333 hw4-customer.js
const BASE_URL = __ENV.BASE_URL || 'https://quickpizza.grafana.com';
const JSON_HEADERS = { 'Content-Type': 'application/json' };

export const options = {
  // Stages: how the number of VUs changes over time (average load, 100 s in total).
  stages: [
    { duration: '20s', target: 5 }, // ramp up from 0 to 5 VUs
    { duration: '1m', target: 5 },  // stay at 5 VUs
    { duration: '20s', target: 0 }, // ramp down to 0
  ],
  // Thresholds: the requirements. If any one is broken, the whole test FAILS.
  thresholds: {
    http_req_duration: ['p(95)<500'], // 95% of requests faster than 500 ms
    http_req_failed: ['rate<0.01'],   // fewer than 1% of requests fail
    checks: ['rate>0.99'],            // more than 99% of checks pass
  },
  // p(99) is not in the default summary; list the stats to show, p(99) included.
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

// DEFAULT FUNCTION: one iteration, run over and over by every VU.
export default function () {
  // Think time: a real user pauses between actions.
  sleep(1);
}
