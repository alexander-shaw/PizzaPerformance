# Homework 4: Performance Testing

## Overview

In this homework, you write k6 performance tests for **QuickPizza** ([QuickPizza, Grafana's k6 demo shop](https://quickpizza.grafana.com/)), Grafana's public demo app for k6, the same shop we load tested in class. You pick up where the in-class `04-lifecycle.js` stopped: every virtual user (VU) is now its own logged-in customer who goes through the full story of a visit, and you put the shop under a second load shape, a spike. Performance tests answer "how fast, for how many, for how long?", so your scripts must state the requirements as thresholds and your summaries must show whether they were met.

QuickPizza is shared with everyone else learning k6. Keep to the virtual user counts given below and **never run stress, soak or breakpoint tests against the public site!**

> **DO NOT ONE-SHOT THIS HOMEWORK.** You may use AI throughout, but never generate a script, or a whole flow, from a single prompt. Build the scripts group by group with AI as a partner. Along with your scripts, you submit your AI logs and a short video explaining one of your scripts (see Submission).

## Setup

Use k6 as installed for the in-class demo (`brew install k6` on a Mac, `winget install k6 --source winget` on Windows; check with `k6 version`). Write two scripts, `hw4-customer.js` and `hw4-spike.js`, in one folder of your choice. Start from the in-class scripts if you like: `04-lifecycle.js` for the customer and `02-recommend.js` for the spike.

Start each script with the same target line as the in-class scripts, so it runs against the public site by default:

```javascript
const BASE_URL = __ENV.BASE_URL || 'https://quickpizza.grafana.com';
```

Every API call needs an `Authorization: token <token>` header. The endpoints you need:

### QuickPizza API endpoints used in this homework

| What | Method and path | Success status |
| --- | --- | ---: |
| Register | POST `/api/users` with `{username, password}` | 201 |
| Log in | POST `/api/users/token/login` with `{username, password}`; the body has `token` | 200 |
| List toppings | GET `/api/ingredients/topping` | 200 |
| List tools | GET `/api/tools` | 200 |
| Recommend a pizza | POST `/api/pizza` with your restrictions | 200 |
| Rate a pizza | POST `/api/ratings` with `{pizza_id, stars}` | 201 |
| List my ratings | GET `/api/ratings` | 200 |
| Change a rating | PUT `/api/ratings/{id}` with `{pizza_id, stars}` | 200 |
| Delete a rating | DELETE `/api/ratings/{id}` | 204 |

## Scripts to Write

Write the two scripts below. Build them one group at a time and run the script after each group before you add the next. **Do not one-shot the scripts with AI**, not even one group at a time from a single prompt you did not follow up on.

### Script 1: `hw4-customer.js`, a logged-in customer under average load

#### Load profile

Ramp up to 5 VUs over 20 s, hold 5 VUs for 1 min, ramp down to 0 over 20 s.

#### Thresholds

The same requirements as Milestone 3:

- P95 of `http_req_duration` under 500 ms,
- `http_req_failed` under 1%, and
- `checks` over 99%.

#### One account per VU

In class, `04-lifecycle.js` logged in once in `setup()` and every VU shared that one token. Here, as the login slide recommends, every VU is its own customer: the first time a VU runs the default function, it registers a fresh user, logs in, and keeps the token for all its later iterations (the `loggedIn` pattern from class, keeping the token in init code). Usernames must be unique across VUs and runs, and at most 32 characters.

#### The flow

One iteration is one visit, split into these six groups, in this order, with `sleep(1)` between groups:

1. **browse menu:** list the toppings and the tools. Check the status of both, and that each list is not empty. Keep one tool name from the list for the next group.
2. **recommend:** ask for a vegetarian pizza that excludes the tool you kept. Check the status, that the response says the pizza is vegetarian, and that the pizza's tool is not the excluded one.
3. **rate:** give the recommended pizza 5 stars. Check the status and that the saved rating has 5 stars. Keep the rating's `id`.
4. **review my ratings:** list your ratings. Check the status and that the new rating's `id` is in the list.
5. **change my mind:** change the rating to 2 stars. Check the status and that the rating now has 2 stars.
6. **remove rating:** delete the rating, then list your ratings again. Check both statuses and that the deleted rating's `id` is no longer in the list.

Every iteration deletes the rating it created, so a finished run leaves nothing behind on the shared site.

> **Hint:** the recommendation endpoint also accepts `maxCaloriesPerSlice`, but QuickPizza does not guarantee it: after a few tries it returns a pizza anyway. A check on calories can therefore fail even when your script is right. The vegetarian and excluded tool restrictions are always honored.

### Script 2: `hw4-spike.js`, a spike on recommendations

#### Load profile

A quiet shop with 2 VUs for 30 s, a rush to 20 VUs within 10 s, the rush held for 30 s, back down to 2 VUs within 10 s, quiet again at 2 VUs for 20 s, then down to 0. **Do not go above 20 VUs.**

#### Thresholds

- P95 of `http_req_duration` under 1000 ms,
- `http_req_failed` under 1%, and
- `checks` over 99%.

#### The flow

Each iteration asks for a vegetarian pizza with the anonymous token from class (`token abcdef0123456789`), checks the status and that the pizza is vegetarian, then sleeps for 1 s. No login is needed.

### Results

Run each script once against the public site with `k6 run --summary-mode=full` and copy each end-of-test summary, as printed, into `hw4-results.txt`. Under the summaries, add a short table with one row per script: P50, P95, P99, error rate, requests per second, and whether every threshold passed. Then answer in 2 or 3 sentences: which group of the customer flow was slowest, and how did the spike change P95 compared with the customer run?

QuickPizza is shared and you test it over your own network, so a threshold may fail through no fault of your script. **That costs no points:** report the result as it came out and say in your answer what you think caused it.

## Requirements

- **The load is stated in `options`.** Both profiles use `stages`, and both scripts add `summaryTrendStats` so the summary shows `p(99)`.
- **Checks on the body, not just the status.** Every request has a status check, and the checks listed for each group are all there. Check bodies only after the status check passed, so a failed request fails its checks instead of crashing the iteration.
- **Thresholds decide pass or fail.** Every threshold listed above is in `options`, including the one on `checks`, so a run with failed checks cannot come out green.
- **Named steps.** In the customer script, every request sits in one of the six groups, named as above.
- **Think time.** `sleep(1)` between groups and at the end of each iteration; no loops that fire requests without pausing.
- **Nothing hard-coded that the site hands you.** Tokens, pizza IDs, rating IDs and the tool name come from earlier responses, not from constants typed into the script (the anonymous token in the spike script is the one exception).
- **Gentle on a shared site.** No more VUs or longer stages than given above, and no stress, soak or breakpoint runs against the public site.
- **Readable scripts.** Short comments where a reader would ask why, as in the in-class scripts, and repeated steps such as registering and logging in go in a helper function.
- **Built step by step, not one-shot.** Your AI logs must show the scripts being built over several exchanges, group by group, with you reading, running and correcting what the AI produced.

## Using AI

You may use AI for the whole homework, from understanding k6 to writing and debugging the scripts. **DO NOT ONE-SHOT IT:** never ask an AI to produce a script, or a whole flow, from a single prompt. Work with it group by group: ask, read what it gives you, run it against the site, fix what is wrong, and only then move on to the next group. Keep your **AI logs**, the full conversations with every AI tool you use for this homework; they are part of your submission.

AI tools often suggest k6 features we did not cover in class; you may use them, but you have to learn them yourself and be able to explain them in your video.

## Submission

Submit these files separately (do not zip them):

1. `hw4-customer.js` and `hw4-spike.js`.
2. `hw4-results.txt`: both end-of-test summaries, the results table and your answer (see Results).
3. **Your AI logs:** the full conversations with every AI tool you used for this homework, as a PDF, Word or Markdown file.
4. **A video (MP4), 5 minutes at most. The video is mandatory.** Pick one of your two scripts and walk through it line by line in your editor: what the load profile looks like over time and why each threshold is there, what each request does, and what each check proves. End by running the script and pointing out in the summary whether each threshold passed, its P95 and, for the customer script, the slowest group.

> **One more time: DO NOT ONE-SHOT THIS HOMEWORK.** The AI logs show how you built your scripts, and the video shows that you understand them.

Before submitting, run both scripts once more and make sure every check passes. You are graded on scripts that are correct and on how well you explain them and their results, not on the numbers the site happens to give you.

## Points

### Homework 4 points breakdown (50 points)

| Part | Points |
| --- | ---: |
| Script 1: load profile, thresholds and `p(99)` | 4 |
| Script 1: one account per VU | 5 |
| Script 1: the six groups and their checks (2 each) | 12 |
| Script 2: spike profile, thresholds and flow | 6 |
| Results file (summaries, table, answer) | 3 |
| Requirements across both scripts | 5 |
| AI logs | 5 |
| Video | 10 |
| **Total** | **50** |
