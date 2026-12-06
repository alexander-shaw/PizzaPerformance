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
  // Thresholds: the requirements. If any one is broken, the whole test FAILS.
  thresholds: {
    http_req_duration: ['p(95)<1000'], // 95% of requests faster than 1000 ms, even in the rush
    http_req_failed: ['rate<0.01'],    // fewer than 1% of requests fail
    checks: ['rate>0.99'],             // more than 99% of checks pass
  },
  // p(99) is not in the default summary; list the stats to show, p(99) included.
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

// The default function is one ITERATION.
// Each VU runs it again and again until the test ends.
export default function () {
  // The request body: the customer only asks for a vegetarian pizza.
  const restrictions = {
    mustBeVegetarian: true,
  };

  // QuickPizza wants an Authorization header on every API call.
  // The anonymous token from class: no registration or login needed.
  const params = {
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'token abcdef0123456789',
    },
  };

  const res = http.post(`${BASE_URL}/api/pizza`, JSON.stringify(restrictions), params);

  // Check the status AND the body: a 200 with the wrong pizza is still a bug.
  // vegetarian sits at the top of the response, next to pizza. The body is read only
  // after a 200, and a body that is not JSON fails the check instead of the iteration.
  check(res, {
    'pizza recommended (200)': (r) => r.status === 200,
    'pizza is vegetarian': (r) => {
      if (r.status !== 200) {
        return false;
      }
      try {
        return r.json('vegetarian') === true;
      } catch (e) {
        return false;
      }
    },
  });

  // Think time: a real user pauses between actions.
  sleep(1);
}
