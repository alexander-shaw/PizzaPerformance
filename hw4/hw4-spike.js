// hw4-spike.js
// Spike test on the real action: a quiet shop, a sudden rush of customers asking
// for vegetarian pizzas, then quiet again.
// Question it answers: does the shop survive a surge, and does it recover?
//
// Run:  k6 run --summary-mode=full hw4-spike.js

import http from 'k6/http';
import { check, sleep } from 'k6';

// Target. Override with:  k6 run -e BASE_URL=http://localhost:3333 hw4-spike.js
const BASE_URL = __ENV.BASE_URL || 'https://quickpizza.grafana.com';

// The default function is one ITERATION.
// Each VU runs it again and again until the test ends.
export default function () {
  // Think time: a real user pauses between actions.
  sleep(1);
}
