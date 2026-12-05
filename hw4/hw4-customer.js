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

// DEFAULT FUNCTION: one iteration, run over and over by every VU.
export default function () {
  // Think time: a real user pauses between actions.
  sleep(1);
}
