// 05-citations.js
// A server-rendered app (Spring MVC + Thymeleaf): HTML pages and HTML forms, no JSON API.
// One iteration = the money flow: an officer issues a citation, then the driver pays it.
//
// Run (campus parking app running on port 8080):
//   k6 run 05-citations.js
//   k6 run --summary-mode=full 05-citations.js   (adds one block per group)

import http from 'k6/http';
import { check, group, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';
const PLATE = 'CPK1001';   // license plate of user 1
const USER_PAGE = `${BASE_URL}/users/1`;

export const options = {
  vus: 5,
  duration: '30s',
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
  },
};

// Runs once: no point loading an app that is not up.
export function setup() {
  const res = http.get(BASE_URL);
  if (res.status !== 200) {
    throw new Error(`app not reachable at ${BASE_URL} (status ${res.status})`);
  }
}

export default function () {
  group('officer issues citation', () => {
    // Load the page first, like a browser does...
    const page = http.get(`${BASE_URL}/officer`);
    check(page, { 'officer page loads (200)': (r) => r.status === 200 });

    // ...then submit the form found ON that page. submitForm reads the form's
    // action and method from the HTML and posts its fields form-encoded.
    const res = page.submitForm({
      formSelector: '#officer-form',
      fields: { licensePlate: PLATE },
    });
    // k6 follows the redirect after the POST, so the final status is the page after it.
    check(res, { 'citation issued (200)': (r) => r.status === 200 });
  });

  sleep(1);

  group('driver pays citation', () => {
    const page = http.get(USER_PAGE);
    check(page, { 'user page loads (200)': (r) => r.status === 200 });

    // Read the HTML: every status cell has the id citation-status-<id>.
    // Pick one that still says Unpaid. Random, so 5 VUs rarely pick the same one.
    const unpaid = [];
    page.html().find('#citations-table td[id^="citation-status-"]').each((i, td) => {
      if (td.textContent().trim() === 'Unpaid') {
        unpaid.push(td.id().replace('citation-status-', ''));
      }
    });
    if (unpaid.length === 0) {
      return; // nothing to pay right now
    }
    const id = unpaid[Math.floor(Math.random() * unpaid.length)];

    // The Pay button sits in its own small form: pay-form-<id>.
    const res = page.submitForm({ formSelector: `#pay-form-${id}` });
    check(res, { 'payment accepted (200)': (r) => r.status === 200 });

    // Verify on a fresh page load that this citation now shows as Paid.
    const after = http.get(USER_PAGE);
    check(after, {
      'citation shows Paid': (r) => r.html().find(`#citation-status-${id}`).text().trim() === 'Paid',
    });
  });

  sleep(1);
}
