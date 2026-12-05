// 04-lifecycle.js
// A logged-in customer: register and log in once, then recommend and rate pizzas, then clean up.
// Shows the three lifecycle stages (setup, default, teardown) and groups.
//
// Run:  k6 run --summary-mode=full 04-lifecycle.js
// (full mode adds one block per group to the summary; the default summary shows totals only)

import http from 'k6/http';
import { check, group, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'https://quickpizza.grafana.com';
const JSON_HEADERS = { 'Content-Type': 'application/json' };

export const options = {
  vus: 5,
  duration: '30s',
  thresholds: {
    checks: ['rate>0.99'],
  },
};

// SETUP: runs ONCE, before any VU starts.
// Whatever it returns is handed to every VU (default function) and to teardown.
export function setup() {
  // A fresh user for every run, so two runs never collide on the same name.
  const username = `demo_${Date.now()}`;
  const password = 'pizza-demo-pass';

  const reg = http.post(`${BASE_URL}/api/users`,
    JSON.stringify({ username, password }), { headers: JSON_HEADERS });
  check(reg, { 'user registered (201)': (r) => r.status === 201 });

  const login = http.post(`${BASE_URL}/api/users/token/login`,
    JSON.stringify({ username, password }), { headers: JSON_HEADERS });
  check(login, { 'logged in (200)': (r) => r.status === 200 });

  // If login failed there is no point in running the test.
  if (login.status !== 200) {
    throw new Error(`login failed with status ${login.status}`);
  }

  return { token: login.json('token') };
}

// DEFAULT FUNCTION: one iteration, run over and over by every VU.
// data is what setup() returned.
export default function (data) {
  const authHeaders = {
    headers: { ...JSON_HEADERS, Authorization: `token ${data.token}` },
  };

  let pizzaId;

  // A group names a step of the flow.
  // With --summary-mode=full, the summary reports each group on its own.
  group('recommend', () => {
    const res = http.post(`${BASE_URL}/api/pizza`,
      JSON.stringify({ maxCaloriesPerSlice: 800, mustBeVegetarian: false }), authHeaders);
    check(res, { 'pizza recommended (200)': (r) => r.status === 200 });
    pizzaId = res.json('pizza.id');
  });

  sleep(1);

  group('rate', () => {
    const res = http.post(`${BASE_URL}/api/ratings`,
      JSON.stringify({ pizza_id: pizzaId, stars: 5 }), authHeaders);
    check(res, { 'rating saved (201)': (r) => r.status === 201 });
  });

  sleep(1);
}

// TEARDOWN: runs ONCE, after all VUs are done.
// Clean up after yourself: the site is shared with everyone else testing it.
export function teardown(data) {
  const res = http.del(`${BASE_URL}/api/ratings`, null, {
    headers: { Authorization: `token ${data.token}` },
  });
  check(res, { 'ratings cleaned up (204)': (r) => r.status === 204 });
}
