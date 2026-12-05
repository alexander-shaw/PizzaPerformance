// 03-thresholds.js
// Same action as 02, now with a load profile (stages) and pass/fail rules (thresholds).
// This is the profile Milestone 3 asks for.
// Question it answers: does the system meet its performance requirements?
//
// Run:  k6 run 03-thresholds.js
// Then make it fail on purpose: change p(95)<500 to p(95)<50 and run again.
// A failed threshold makes k6 exit with a nonzero code (99), which is what CI sees.

import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'https://quickpizza.grafana.com';

export const options = {
  // Stages: how the number of VUs changes over time.
  stages: [
    { duration: '30s', target: 10 }, // ramp up from 0 to 10 VUs
    { duration: '1m', target: 10 },  // stay at 10 VUs
    { duration: '30s', target: 0 },  // ramp down to 0
  ],
  // Thresholds: the requirements. If any one is broken, the whole test FAILS.
  thresholds: {
    http_req_duration: ['p(95)<500'], // 95% of requests faster than 500 ms
    http_req_failed: ['rate<0.01'],   // fewer than 1% of requests fail
    checks: ['rate>0.99'],            // more than 99% of checks pass
  },
};

export default function () {
  const restrictions = {
    maxCaloriesPerSlice: 500,
    mustBeVegetarian: false,
    excludedIngredients: ['pepperoni'],
    excludedTools: ['knife'],
    maxNumberOfToppings: 6,
    minNumberOfToppings: 2,
  };
  const params = {
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'token abcdef0123456789',
    },
  };

  const res = http.post(`${BASE_URL}/api/pizza`, JSON.stringify(restrictions), params);

  check(res, {
    'status is 200': (r) => r.status === 200,
    'a pizza came back': (r) => r.json('pizza.name') !== undefined,
  });

  sleep(1);
}
