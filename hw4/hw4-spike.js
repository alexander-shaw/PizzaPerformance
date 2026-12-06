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

export const options = {
  // With stages, vus is the number of VUs the test starts with: a quiet shop of 2.
  vus: 2,
  // Stages: the spike. Never above 20 VUs on the shared site (110 s in total).
  stages: [
    { duration: '30s', target: 2 },  // quiet shop: stay at 2 VUs
    { duration: '10s', target: 20 }, // the rush: up to 20 VUs within 10 s
    { duration: '30s', target: 20 }, // hold the rush at 20 VUs
    { duration: '10s', target: 2 },  // back down to 2 VUs within 10 s
    { duration: '20s', target: 2 },  // quiet again at 2 VUs
    { duration: '10s', target: 0 },  // ramp down to 0 (10 s is our choice; not given)
  ],
};

// The default function is one ITERATION.
// Each VU runs it again and again until the test ends.
export default function () {
  // Think time: a real user pauses between actions.
  sleep(1);
}
