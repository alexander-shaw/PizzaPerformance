// 02-recommend.js
// Average load on the real action: ask QuickPizza for a pizza recommendation.
// Question it answers: how does the main feature behave with a few users at once?
//
// Run:  k6 run 02-recommend.js

import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'https://quickpizza.grafana.com';

// 5 VUs at the same time, for 30 seconds.
export const options = {
  vus: 5,
  duration: '30s',
};

export default function () {
  // The request body: what the customer will and will not eat.
  const restrictions = {
    maxCaloriesPerSlice: 500,
    mustBeVegetarian: false,
    excludedIngredients: ['pepperoni'],
    excludedTools: ['knife'],
    maxNumberOfToppings: 6,
    minNumberOfToppings: 2,
  };

  // QuickPizza wants an Authorization header on every API call.
  // Any 16 character token works for an anonymous visitor.
  const params = {
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'token abcdef0123456789',
    },
  };

  const res = http.post(`${BASE_URL}/api/pizza`, JSON.stringify(restrictions), params);

  // Check the status AND the body: a 200 with an empty body is still a bug.
  check(res, {
    'status is 200': (r) => r.status === 200,
    'a pizza came back': (r) => r.json('pizza.name') !== undefined,
  });

  sleep(1);
}
