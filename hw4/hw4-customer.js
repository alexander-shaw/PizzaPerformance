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
  // With stages, vus is the number of VUs the test starts with: 0, so the first stage
  // ramps from 0 (k6 would otherwise start at 1).
  vus: 0,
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

// INIT CODE: each VU gets its own copy of these variables.
// They keep their values from one iteration to the next, but VUs never share them.
const PASSWORD = 'pizza-hw4-pass';
let loggedIn = false; // has this VU registered and logged in yet?
let username;         // this VU's own account name
let token;            // this VU's login token, reused on every later request
let registered = false; // so a failed login does not register the same account again

// A fresh username per VU and per run, at most 32 characters:
// hw4_<VU id>_<milliseconds since 1970>_<4 random chars>, e.g. hw4_3_1796514912345_k2f9 (24 chars).
function makeUsername() {
  const suffix = Math.random().toString(36).slice(2, 6);
  return `hw4_${__VU}_${Date.now()}_${suffix}`;
}

// Register this VU's account (once) and log in. Returns true when token holds a login token.
// No Authorization header here, as in 04-lifecycle.js: the customer has no token yet.
// (The assignment says every API call needs one; registration and login are the exception.)
function login() {
  username = username || makeUsername();

  if (!registered) {
    const reg = http.post(`${BASE_URL}/api/users`,
      JSON.stringify({ username, password: PASSWORD }), { headers: JSON_HEADERS });
    registered = check(reg, { 'user registered (201)': (r) => r.status === 201 });
    if (!registered) {
      username = undefined; // try a fresh name next time, in case this one was taken
      return false;
    }
  }

  const res = http.post(`${BASE_URL}/api/users/token/login`,
    JSON.stringify({ username, password: PASSWORD }), { headers: JSON_HEADERS });
  if (!check(res, { 'logged in (200)': (r) => r.status === 200 })) {
    return false;
  }

  // Read the body only after the status passed. A body that is not JSON makes
  // res.json() throw, so catch it and let the check below fail instead of the iteration.
  let newToken;
  try {
    newToken = res.json('token');
  } catch (e) {
    newToken = undefined;
  }
  if (!check(res, { 'login returned a token': () => typeof newToken === 'string' && newToken.length > 0 })) {
    return false;
  }

  token = newToken;
  return true;
}

// res.json(path), but undefined instead of an exception when the body is not JSON,
// so a broken response fails its check instead of ending the iteration.
function safeJson(res, path) {
  try {
    return res.json(path);
  } catch (e) {
    return undefined;
  }
}

// DEFAULT FUNCTION: one iteration, run over and over by every VU.
export default function () {
  let authHeaders;
  let excludedTool; // a tool name from the menu, excluded in the recommend group
  let pizzaId;      // the recommended pizza, rated in the rate group
  let ratingId;     // the rating this iteration created, deleted before the visit ends

  // A group names a step of the flow.
  // With --summary-mode=full, the summary reports each group on its own.
  group('browse menu', () => {
    // First iteration of this VU: register and log in (slide 42's loggedIn pattern).
    // Inside this group so every request belongs to one of the six groups.
    if (!loggedIn) {
      loggedIn = login();
    }
    if (!loggedIn) {
      return; // no token: skip the menu, the visit ends below
    }

    authHeaders = {
      headers: { ...JSON_HEADERS, Authorization: `token ${token}` },
    };

    // Body checks start with the status, so a failed request fails them too.
    const res = http.get(`${BASE_URL}/api/ingredients/topping`, authHeaders);
    check(res, {
      'toppings listed (200)': (r) => r.status === 200,
      'toppings list is not empty': (r) => {
        const toppings = r.status === 200 ? safeJson(r, 'ingredients') : undefined;
        return Array.isArray(toppings) && toppings.length > 0;
      },
    });

    // The tools list is an array of names (strings). Keep one for the recommend group.
    const toolsRes = http.get(`${BASE_URL}/api/tools`, authHeaders);
    const tools = toolsRes.status === 200 ? safeJson(toolsRes, 'tools') : undefined;
    const toolsOk = check(toolsRes, {
      'tools listed (200)': (r) => r.status === 200,
      'tools list is not empty': () => Array.isArray(tools) && tools.length > 0,
    });
    if (toolsOk) {
      excludedTool = tools[Math.floor(Math.random() * tools.length)];
    }
  });

  // Think time: a real user pauses between groups (and at the end of the iteration).
  sleep(1);

  // No tool name means login or browsing failed (their checks already failed):
  // end this iteration here. A return inside a group only leaves that group.
  if (!excludedTool) {
    return;
  }

  group('recommend', () => {
    // What the customer will and will not eat: vegetarian, without the tool kept above.
    const restrictions = {
      mustBeVegetarian: true,
      excludedTools: [excludedTool],
    };
    const res = http.post(`${BASE_URL}/api/pizza`, JSON.stringify(restrictions), authHeaders);

    // Parse the body only after a 200. vegetarian sits at the top of the response,
    // next to pizza (not inside it); the tool is pizza.tool.
    const ok = res.status === 200;
    const vegetarian = ok ? safeJson(res, 'vegetarian') : undefined;
    const tool = ok ? safeJson(res, 'pizza.tool') : undefined;
    const id = ok ? safeJson(res, 'pizza.id') : undefined;
    const passed = check(res, {
      'pizza recommended (200)': (r) => r.status === 200,
      'pizza is vegetarian': () => vegetarian === true,
      'pizza avoids the excluded tool': () =>
        typeof tool === 'string' && tool.length > 0 && tool !== excludedTool,
      'pizza has an id': () => Number.isInteger(id) && id > 0,
    });
    // Keep the id only for a pizza that passed every check; otherwise nothing gets rated.
    if (passed) {
      pizzaId = id;
    }
  });

  sleep(1);

  // No usable pizza: the rest of the visit depends on it.
  if (pizzaId === undefined) {
    return;
  }

  group('rate', () => {
    const res = http.post(`${BASE_URL}/api/ratings`,
      JSON.stringify({ pizza_id: pizzaId, stars: 5 }), authHeaders);

    const ok = res.status === 201;
    const id = ok ? safeJson(res, 'id') : undefined;
    const stars = ok ? safeJson(res, 'stars') : undefined;
    // Keep the rating id before any other check: cleanup needs it even if stars is wrong.
    if (Number.isInteger(id) && id > 0) {
      ratingId = id;
    }
    check(res, {
      'rating saved (201)': (r) => r.status === 201,
      'rating has 5 stars': () => stars === 5,
      'rating has an id': () => ratingId !== undefined,
    });
  });

  sleep(1);

  // Only with a rating to look for. Cleanup below still runs either way.
  if (ratingId !== undefined) {
    group('review my ratings', () => {
      const res = http.get(`${BASE_URL}/api/ratings`, authHeaders);
      const ratings = res.status === 200 ? safeJson(res, 'ratings') : undefined;
      check(res, {
        'ratings listed (200)': (r) => r.status === 200,
        // The list can hold other ratings too: look for this iteration's id.
        'new rating is in the list': () =>
          Array.isArray(ratings) && ratings.some((rating) => rating && rating.id === ratingId),
      });
    });

    sleep(1);

    // PUT changes the existing rating; a POST would create a second one.
    group('change my mind', () => {
      const res = http.put(`${BASE_URL}/api/ratings/${ratingId}`,
        JSON.stringify({ pizza_id: pizzaId, stars: 2 }), authHeaders);
      // Read stars only after a 200; ratingId is left as it is, for the delete.
      const stars = res.status === 200 ? safeJson(res, 'stars') : undefined;
      check(res, {
        'rating changed (200)': (r) => r.status === 200,
        'rating now has 2 stars': () => stars === 2,
      });
    });

    sleep(1);
  }

  // Delete the rating this iteration created, and only that one, so a finished run
  // leaves nothing behind on the shared site. Outside the block above, so it still
  // runs when review or change failed after the rating was created.
  if (ratingId !== undefined) {
    group('remove rating', () => {
      const res = http.del(`${BASE_URL}/api/ratings/${ratingId}`, null, authHeaders);
      // 204: empty body, nothing to parse
      const deleted = check(res, { 'rating deleted (204)': (r) => r.status === 204 });

      // List again: the deleted id must be gone. A missing or broken list fails the check,
      // it does not count as "gone". Neither does a failed DELETE: a rating that was never
      // in the list would otherwise pass as cleaned up.
      const listRes = http.get(`${BASE_URL}/api/ratings`, authHeaders);
      const ratings = listRes.status === 200 ? safeJson(listRes, 'ratings') : undefined;
      check(listRes, {
        'ratings listed after delete (200)': (r) => r.status === 200,
        'deleted rating is gone': () =>
          deleted && Array.isArray(ratings) && !ratings.some((rating) => rating && rating.id === ratingId),
      });
    });
    sleep(1);
  }
}
