#!/usr/bin/env node
// End-to-end smoke test: drives a real (headless) Chrome through the main flows.
// Start the stack with RATE_LIMIT=false: the test plays many people from one IP, faster than the
// per-IP limits allow (they have their own integration test).
//
//   node e2e/smoke.mjs                       # docker compose stack on http://localhost:8080
//   WEB_URL=http://localhost:3000 API_URL=http://localhost:3001/api node e2e/smoke.mjs   # dev servers
//
// Fails on any Content-Security-Policy violation the browser reports along the way.
// Covers provider onboarding (with a photo upload and working hours), a service offered only on
// some days, the booking lifecycle
// (picking an offered start time), messages on a booking and a stay (emails, unread counts,
// read receipts), calendar files and the private calendar feed, room photos (several uploaded at once, a new cover, the gallery), saved pros and rooms, email settings (the unsubscribe link, its one-click post and the switches), reviews (edited, replied to and deleted), room rentals
// (with the agreement summary and the deposit guide), stay reviews,
// reporting a room and, when ADMIN_EMAIL and ADMIN_PASSWORD name an admin account
// (npm run admin:create), the admin area: taking the room down, restoring it, verifying the host,
// and adding, hiding and deleting a category.
// It creates its own provider, service and customer (unique emails); from the seed it only
// needs the categories (a fresh stack: docker compose --profile seed run --build --rm seed).
// Emailed links (confirm your email, forgot password) are read from the stack's Mailpit
// (MAIL_API_URL, default http://localhost:8025), so the API must not have a Resend key.
// Those accounts stay in the database: run it against local or test stacks only.
// Requires Google Chrome / Chromium (set CHROME_BIN if it isn't "google-chrome") and Node 22+.

import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const WEB = (process.env.WEB_URL ?? "http://localhost:8080").replace(/\/$/, "");
const API = (process.env.API_URL ?? `${WEB}/api`).replace(/\/$/, "");
const CHROME = process.env.CHROME_BIN ?? "google-chrome";
const MAIL_API = (process.env.MAIL_API_URL ?? "http://localhost:8025").replace(/\/$/, "");
const DEBUG_PORT = Number(process.env.CHROME_DEBUG_PORT ?? 9335);
const COOKIE_DOMAIN = new URL(WEB).hostname;

const stamp = Date.now();
const providerEmail = `smoke-provider-${stamp}@example.com`;
const customerEmail = `smoke-customer-${stamp}@example.com`;
const serviceName = `Smoke Window Washing ${stamp}`;
const hostEmail = `smoke-host-${stamp}@example.com`;
const roomTitle = `Smoke Garden Room ${stamp}`;
const roomAddress = `7 Smoke Street ${stamp}`;

// ---------- reporting ----------
const results = [];
function check(name, ok, detail = "") {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
}

// ---------- API helpers ----------
async function register(email, name, role) {
  const res = await fetch(`${API}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password: "password123", role }),
  });
  if (!res.ok) throw new Error(`register ${email}: ${res.status}`);
  return /servo_token=([^;]+)/.exec(res.headers.get("set-cookie") ?? "")?.[1];
}
const getJson = async (path) => (await fetch(API + path)).json();

/** The path of the newest emailed link to `to` (e.g. "/confirm-email?token=..."), read from Mailpit. */
async function emailedLink(to, path) {
  const query = encodeURIComponent(`to:"${to}"`);
  for (let i = 0; i < 60; i++) {
    const res = await fetch(`${MAIL_API}/api/v1/search?query=${query}`).catch(() => null);
    for (const { ID } of res?.ok ? (await res.json()).messages ?? [] : []) {
      const { Text } = await (await fetch(`${MAIL_API}/api/v1/message/${ID}`)).json();
      const match = new RegExp(`${path}\\?token=[\\w-]+`).exec(Text ?? "");
      if (match) return match[0]; // newest first
    }
    await sleep(250);
  }
  throw new Error(`no ${path} link emailed to ${to} (is Mailpit at ${MAIL_API}?)`);
}

/** Whether an email to `to` whose subject contains `subject` arrived in Mailpit. */
async function emailed(to, subject) {
  const query = encodeURIComponent(`to:"${to}" subject:"${subject}"`);
  for (let i = 0; i < 60; i++) {
    const res = await fetch(`${MAIL_API}/api/v1/search?query=${query}`).catch(() => null);
    if (res?.ok && ((await res.json()).messages ?? []).length) return true;
    await sleep(250);
  }
  return false;
}

/** The newest email to `to` whose subject contains `subject`, as Mailpit has it ({ ID, Text }). */
async function emailFound(to, subject) {
  const query = encodeURIComponent(`to:"${to}" subject:"${subject}"`);
  for (let i = 0; i < 60; i++) {
    const res = await fetch(`${MAIL_API}/api/v1/search?query=${query}`).catch(() => null);
    const [newest] = res?.ok ? (await res.json()).messages ?? [] : [];
    if (newest) return (await fetch(`${MAIL_API}/api/v1/message/${newest.ID}`)).json();
    await sleep(250);
  }
  throw new Error(`no email "${subject}" to ${to} (is Mailpit at ${MAIL_API}?)`);
}

/** Opens the "confirm your email" link sent at sign-up, as the person would. */
async function confirmEmail(email) {
  await goto(await emailedLink(email, "/confirm-email"));
  return waitFor("Email confirmed");
}
/** Calls the API as a signed-in user. */
async function apiAs(token, method, path, body) {
  const res = await fetch(API + path, {
    method,
    headers: { "Content-Type": "application/json", Cookie: `servo_token=${token}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${json.message}`);
  return json.data;
}

// ---------- minimal Chrome DevTools Protocol client ----------
let ws;
let nextId = 1;
const pending = new Map();

function send(method, params = {}) {
  const id = nextId++;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

/**
 * Starts headless Chrome and attaches to its page. On a busy CI machine Chrome sometimes
 * doesn't come up: after 20 seconds it's killed and started again, up to three times.
 */
async function connect() {
  for (let attempt = 1; attempt <= 3; attempt++) {
    startChrome(attempt);
    if (await attach()) return;
    console.log(`Chrome didn't start (attempt ${attempt}/3)${chromeErrors ? `: ${chromeErrors.trim().split("\n").at(-1)}` : ""}`);
    chrome.kill("SIGKILL");
    await sleep(1000);
  }
  throw new Error(`Chrome did not start (CHROME_BIN=${CHROME})`);
}

let chromeErrors = "";
function startChrome(attempt) {
  chromeErrors = "";
  // A fresh profile each time: a killed Chrome can leave its profile locked.
  const userDataDir = join(profileDir, `attempt-${attempt}`);
  chrome = spawn(
    CHROME,
    ["--headless=new", "--disable-gpu", "--no-sandbox", `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${userDataDir}`, "about:blank"],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
  // Kept short: only the last lines matter when it fails.
  chrome.stderr.on("data", (chunk) => (chromeErrors = (chromeErrors + chunk).slice(-2000)));
  chrome.on("error", (error) => (chromeErrors += `\n${error.message}`));
}

/** True once connected to Chrome's page; false after 20 seconds or if Chrome exits. */
async function attach() {
  for (let i = 0; i < 100 && chrome.exitCode === null; i++) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`)).json();
      const page = targets.find((t) => t.type === "page");
      if (page) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((resolve) => ws.addEventListener("open", resolve, { once: true }));
        ws.addEventListener("message", (event) => {
          const msg = JSON.parse(event.data);
          if (msg.method === "Fetch.requestPaused") return refuse(msg.params);
          if (msg.method) return recordCspViolation(msg);
          const entry = msg.id && pending.get(msg.id);
          if (!entry) return;
          pending.delete(msg.id);
          msg.error ? entry.reject(new Error(msg.error.message)) : entry.resolve(msg.result);
        });
        return true;
      }
    } catch {
      // Chrome not listening yet
    }
    await sleep(200);
  }
  return false;
}

/** Requests turned away while the API "sleeps" (apiWakesUp), as its host does in production. */
const refused = [];
function refuse({ requestId, request }) {
  refused.push(`${request.method} ${new URL(request.url).pathname}`);
  const body = Buffer.from("Too Many Requests").toString("base64");
  const responseHeaders = [{ name: "Content-Type", value: "text/plain" }];
  // The page may have moved on, which cancels the request.
  send("Fetch.fulfillRequest", { requestId, responseCode: 429, responseHeaders, body }).catch(() => {});
}

/** CSP violations, from the console ("Refused to ...") and from Chrome's Issues panel. */
const cspViolations = new Set();
function recordCspViolation({ method, params }) {
  if (method === "Log.entryAdded" && /Content Security Policy/i.test(params.entry.text)) {
    cspViolations.add(params.entry.text.slice(0, 200));
  }
  if (method === "Audits.issueAdded" && params.issue.code === "ContentSecurityPolicyIssue") {
    const details = params.issue.details.contentSecurityPolicyIssueDetails;
    const where = details?.sourceCodeLocation;
    const at = where ? ` at ${where.url}:${where.lineNumber + 1}:${where.columnNumber + 1}` : "";
    cspViolations.add(`${details?.violatedDirective}: ${details?.blockedURL ?? details?.contentSecurityPolicyViolationType}${at}`);
  }
}

async function evaluate(expression) {
  const { result, exceptionDetails } = await send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
}

async function goto(path) {
  await send("Page.navigate", { url: WEB + path });
  await sleep(400);
}

/** Waits until the page text contains `text`, or until a JS expression is truthy. */
async function waitFor(textOrExpression, { expression = false, timeout = 30_000 } = {}) {
  const js = expression
    ? textOrExpression
    : `!!document.body && document.body.innerText.includes(${JSON.stringify(textOrExpression)})`;
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    try {
      if (await evaluate(js)) return true;
    } catch {
      // page navigating
    }
    await sleep(250);
  }
  return false;
}

async function signInAs(token) {
  await send("Network.clearBrowserCookies");
  if (token) {
    await send("Network.setCookie", {
      name: "servo_token",
      value: token,
      domain: COOKIE_DOMAIN,
      path: "/",
      httpOnly: true,
    });
  }
}

/** Sets a react-hook-form field the way typing would. */
function fill(selector, value) {
  return evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) throw new Error("missing field " + ${JSON.stringify(selector)});
    const proto = el.tagName === "SELECT" ? HTMLSelectElement : el.tagName === "TEXTAREA" ? HTMLTextAreaElement : HTMLInputElement;
    Object.getOwnPropertyDescriptor(proto.prototype, "value").set.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  })()`);
}

/** Clicks the first button whose text is exactly `text` (optionally inside `scope`). */
function clickButton(text, scope = "") {
  return evaluate(`(() => {
    const el = [...document.querySelectorAll(${JSON.stringify(`${scope} button`.trim())})]
      .find((b) => b.innerText.trim() === ${JSON.stringify(text)});
    if (!el) throw new Error("no button " + ${JSON.stringify(text)});
    el.click();
    return true;
  })()`);
}

/** Puts a file (or several) from disk into a file input, as choosing them in the file picker would. */
async function setFile(selector, path) {
  const { root } = await send("DOM.getDocument", { depth: 0 });
  const { nodeId } = await send("DOM.querySelector", { nodeId: root.nodeId, selector });
  if (!nodeId) throw new Error("missing file input " + selector);
  await send("DOM.setFileInputFiles", { nodeId, files: [path].flat() });
}

/** Chooses the first start time offered on the booking form. */
async function pickFirstSlot() {
  if (!(await waitFor(`!!document.querySelector('input[name="slot"]')`, { expression: true }))) return false;
  await evaluate(`document.querySelector('input[name="slot"]').click()`);
  return true;
}

// The smallest valid PNG: one transparent pixel.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

const location = () => evaluate("location.pathname + location.search");
const buttonTexts = () => evaluate(`[...document.querySelectorAll("button")].map((b) => b.innerText.trim())`);

/** Local "YYYY-MM-DD", `days` from today. */
function localDate(days) {
  const d = new Date(Date.now() + days * 86_400_000);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

// ---------- the flows ----------
async function providerOnboarding() {
  await signInAs(null);
  await goto("/dashboard");
  check("signed-out visitor is sent to login", await waitFor(`location.pathname === "/login"`, { expression: true }));
  check("login keeps the return path", (await location()).includes("next=%2Fdashboard"));

  const providerToken = await register(providerEmail, "Smoke Provider", "PROVIDER");
  await signInAs(providerToken);
  await goto("/dashboard");
  check("new provider sees the dashboard", await waitFor("Welcome, Smoke"));
  check("unlisted warning is shown", await waitFor("You're not listed yet"));
  check("a new pro is asked to confirm their email", await waitFor("Confirm your email: open the link we sent to"));
  const early = await fetch(`${API}/services`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: `servo_token=${providerToken}` },
    body: JSON.stringify({ name: "Too early", categoryId: (await getJson("/categories")).data[0].id, price: 10 }),
  });
  check("services can't go public before the email is confirmed", early.status === 403, `status ${early.status}`);
  check("the sign-up email's link confirms it", await confirmEmail(providerEmail));
  await goto("/dashboard");
  await waitFor("Welcome, Smoke");
  check(
    "the confirm bar goes away",
    !(await evaluate(`document.body.innerText.includes("Confirm your email: open the link")`)),
  );

  await goto("/dashboard/profile");
  await waitFor(`!!document.querySelector("#profession")`, { expression: true });
  await fill("#profession", "Window Specialist");
  await fill("#location", "Harbor District");
  const photoPath = join(tmpdir(), `servo-smoke-${stamp}.png`);
  await writeFile(photoPath, PNG);
  await setFile("#avatarUrl", photoPath);
  check("profile photo uploads", await waitFor("Replace photo"));
  await rm(photoPath, { force: true });
  await fill("#bio", "Streak-free windows since 2015.");
  await clickButton("Save profile");
  check("profile saves", await waitFor("Profile saved."));
  const avatarUrl = (await apiAs(providerToken, "GET", "/providers/me")).avatarUrl;
  check("the photo is served", Boolean(avatarUrl) && (await fetch(avatarUrl)).ok, avatarUrl);

  await goto("/dashboard/availability");
  check("new providers start on the standard hours", await waitFor("You're on the standard hours"));
  await clickButton("+ Add a break"); // Monday, the first day listed
  check("a break splits the day in two", await waitFor("Break, then"));
  await clickButton("Save hours");
  check(
    "working hours save",
    (await waitFor("Working hours saved.")) && !(await evaluate(`document.body.innerText.includes("You're on the standard hours")`)),
  );
  const monday = (await apiAs(providerToken, "GET", "/providers/me/availability")).hours.filter((h) => h.weekday === 1);
  check(
    "the break is saved: 8:00–13:00 and 14:00–20:00",
    JSON.stringify(monday.map((h) => [h.startMinute, h.endMinute])) === "[[480,780],[840,1200]]",
    JSON.stringify(monday),
  );
  await fill("#timeoff-start", localDate(20));
  await fill("#timeoff-note", "Smoke holiday");
  await clickButton("Add time off");
  check("time off is added", await waitFor("Smoke holiday"));

  await goto("/dashboard/services/new");
  await waitFor(`document.querySelectorAll("#categoryId option").length > 1`, { expression: true });
  await clickButton("Publish service");
  check("empty service form shows errors", (await waitFor("Choose a category.")) && (await waitFor("Enter a price.")));
  const categoryId = await evaluate(
    `[...document.querySelectorAll("#categoryId option")].find((o) => o.value)?.value`,
  );
  await fill("#categoryId", categoryId);
  await fill("#name", serviceName);
  await fill("#description", "Inside and out, up to 3 floors.");
  await fill("#price", "49.5");
  await fill("#durationMinutes", "90");
  await clickButton("Publish service");
  check("service is published", (await waitFor(serviceName)) && (await waitFor("$49.50")) && (await waitFor("1 hr 30 min")));

  const listed = await getJson(`/providers?query=${encodeURIComponent("Smoke Provider")}`);
  check("provider appears in the public directory", listed.data.items.some((p) => p.name === "Smoke Provider"));

  await clickButton("Deactivate");
  check("service can be hidden", await waitFor("Hidden"));
  await clickButton("Activate");
  check("service can be shown again", await waitFor("Active"));

  const service = (await getJson(`/services?query=${encodeURIComponent(serviceName)}`)).data.items[0];
  return { providerToken, service };
}

async function bookingLifecycle({ providerToken, service }) {
  await signInAs(null);
  await goto("/services");
  await waitFor("Book Now");
  const bookHref = await evaluate(
    `[...document.querySelectorAll("a")].find((a) => a.innerText.includes("Book Now"))?.getAttribute("href")`,
  );
  check("Book Now opens the booking page", /^\/services\/[^/]+\/book$/.test(bookHref ?? ""), bookHref);

  await signInAs(providerToken);
  await goto(`/services/${service.id}/book`);
  check("providers can't book", await waitFor("Bookings are made from customer accounts"));

  const customerToken = await register(customerEmail, "Smoke Customer", "CUSTOMER");
  await signInAs(customerToken);
  await goto(`/services/${service.id}/book`);
  check("booking form shows the service", (await waitFor("Request a booking")) && (await waitFor(serviceName)));
  await fill("#address", "12 Harbor Lane, Apt 3");
  await clickButton("Send booking request");
  check("a date and time are required", (await waitFor("Choose a date.")) && (await waitFor("Choose a start time.")));
  await fill("#date", localDate(20));
  check("days off offer no times", await waitFor("Smoke Provider is away that day."));
  await fill("#date", localDate(3));
  check("free start times are offered", await pickFirstSlot());
  await fill("#details", "Two floors. Dog is friendly.");
  await clickButton("Send booking request");
  check("customer sends the request", (await waitFor("Request sent.")) && (await waitFor("Awaiting response")));
  const bookingId = (await location()).split("/")[2].split("?")[0];
  check(
    "customer can only cancel",
    (await buttonTexts()).filter((t) => ["Accept", "Decline", "Cancel booking"].includes(t)).join() === "Cancel booking",
  );

  await signInAs(providerToken);
  await goto("/dashboard");
  check("provider sees the new-request notice", await waitFor("1 new booking request"));
  // The bell: the request is counted, listed, and opening it goes to the booking and marks it read.
  const bell = `[...document.querySelectorAll("[data-notification-bell]")].find((b) => b.offsetParent !== null)`;
  check(
    "the bell counts the new request",
    await waitFor(`${bell}?.querySelector("[data-unread-count]")?.innerText === "1"`, { expression: true }),
  );
  await evaluate(`${bell}.click()`);
  check("the bell lists it, unread", await waitFor(`!!document.querySelector("[data-notification][data-unread]")`, { expression: true }));
  check("it says what happened", await waitFor("New booking request"));
  await evaluate(`document.querySelector("[data-notification]").click()`);
  check(
    "opening it goes to the booking and marks it read",
    (await waitFor(`location.pathname === ${JSON.stringify(`/bookings/${bookingId}`)}`, { expression: true })) &&
      (await waitFor(`!document.querySelector("[data-unread-count]")`, { expression: true })),
  );
  await goto("/dashboard/bookings");
  check("request is listed for the provider", await waitFor("for Smoke Customer"));
  await clickButton("Accept");
  check("provider accepts", await waitFor("No new requests."));
  await goto(`/bookings/${bookingId}`);
  check("provider sees the details", await waitFor("Two floors. Dog is friendly."));
  const calendarHref = await evaluate(
    `[...document.querySelectorAll("a")].find((a) => a.innerText.includes("Add to calendar"))?.href ?? null`,
  );
  check("an accepted booking can be added to a calendar", /\/calendar\/bookings\/[^/]+\.ics$/.test(calendarHref ?? ""), calendarHref);
  const ics = calendarHref && (await fetch(calendarHref, { headers: { Cookie: `servo_token=${providerToken}` } }));
  const icsText = ics?.ok ? await ics.text() : "";
  check(
    "the calendar file has the job",
    icsText.startsWith("BEGIN:VCALENDAR") && icsText.includes(`SUMMARY:${serviceName} for Smoke Customer`),
    ics ? String(ics.status) : "no link",
  );
  const acceptedEmail = await emailFound(customerEmail, "accepted your booking");
  check(
    "the accepted email carries the calendar file",
    (acceptedEmail.Attachments ?? []).some((a) => a.FileName === "servo-booking.ics"),
    JSON.stringify((acceptedEmail.Attachments ?? []).map((a) => a.FileName)),
  );

  await rescheduling({ bookingId, providerToken, customerToken });

  await talk({
    label: "booking",
    path: `/bookings/${bookingId}`,
    list: "/dashboard/bookings",
    tab: "Upcoming", // accepted bookings leave the Requests tab
    navLink: "Dashboard",
    sender: { token: customerToken, name: "Smoke Customer" },
    recipient: { token: providerToken, email: providerEmail },
  });
  await signInAs(providerToken);
  await goto(`/bookings/${bookingId}`);
  await waitFor("Start job");
  await clickButton("Start job");
  check("provider starts the job", await waitFor("In progress"));
  await clickButton("Mark completed");
  check("provider completes the job", await waitFor("This job is done."));

  await signInAs(customerToken);
  await goto("/bookings");
  await waitFor("No upcoming bookings");
  await clickButton("Past");
  check("customer sees it under Past", await waitFor("Completed"));
  check("past booking offers a review", await waitFor("Leave a review"));
  await goto("/notifications");
  check(
    "the customer's notifications page has the job's updates, newest first",
    (await waitFor("Job done: how did it go?")) &&
      (await evaluate(`(() => {
        const titles = [...document.querySelectorAll("[data-notification]")].map((n) => n.innerText);
        const done = titles.findIndex((t) => t.includes("Job done"));
        const accepted = titles.findIndex((t) => t.includes("Booking accepted"));
        return done !== -1 && accepted > done;
      })()`)),
  );

  // Load the public profile first, so it is cached before the review is posted.
  await goto(`/providers/${service.provider.id}`);
  await waitFor("No reviews yet.");

  await goto(`/bookings/${bookingId}`);
  check("review form is shown", await waitFor("How did Smoke Provider do?"));
  await clickButton("Post review");
  check("a rating is required", await waitFor("Choose a rating from 1 to 5 stars."));
  await evaluate(`document.querySelector('input[name="rating"][value="4"]').click()`);
  await fill("#comment", `Spotless windows ${stamp}`);
  await clickButton("Post review");
  // The saved review replaces the form (whose hint text also mentions "your review").
  check(
    "customer posts a review",
    await waitFor(
      `!!document.querySelector("#review-heading") && !document.querySelector("form textarea#comment") && document.body.innerText.includes(${JSON.stringify(`Spotless windows ${stamp}`)})`,
      { expression: true },
    ),
  );

  await signInAs(null);
  await goto(`/providers/${service.provider.id}`);
  const reviewShown = (await waitFor(`Spotless windows ${stamp}`)) && (await waitFor("Reviews (1)"));
  check(
    "review shows on the public profile",
    reviewShown,
    reviewShown ? "" : await evaluate(`document.querySelector('[aria-labelledby="reviews-heading"]')?.innerText.slice(0, 160)`),
  );

  await signInAs(providerToken);
  await goto(`/bookings/${bookingId}`);
  check("provider sees the customer's review", await waitFor("Smoke Customer's review"));

  // The provider replies publicly, then the customer edits their review.
  await clickButton("Reply publicly", "#review");
  await waitFor(`!!document.querySelector("textarea#reply")`, { expression: true });
  await fill("#reply", `Thanks for having us ${stamp}`);
  await clickButton("Post reply", "#review");
  check(
    "provider replies to the review",
    (await waitFor("Reply from you")) && (await waitFor(`Thanks for having us ${stamp}`)),
  );

  await signInAs(customerToken);
  await goto(`/bookings/${bookingId}`);
  check("customer sees the reply", await waitFor("Reply from Smoke Provider"));
  await clickButton("Edit", "#review");
  check("customer can edit the review", await waitFor("Edit your review"));
  await evaluate(`document.querySelector('input[name="rating"][value="5"]').click()`);
  await fill("#comment", `Spotless windows, even after the rain ${stamp}`);
  await clickButton("Save changes", "#review");
  check(
    "the edit is saved and marked as edited",
    await waitFor(
      `!document.querySelector("form textarea#comment") && document.body.innerText.includes(${JSON.stringify(`even after the rain ${stamp}`)}) && document.body.innerText.includes("· edited")`,
      { expression: true },
    ),
  );

  await signInAs(null);
  await goto(`/providers/${service.provider.id}`);
  check(
    "the profile shows the edited review and the reply",
    (await waitFor(`even after the rain ${stamp}`)) &&
      (await waitFor("Reply from Smoke Provider")) &&
      (await waitFor(`Thanks for having us ${stamp}`)),
  );

  await signInAs(customerToken);
  await goto(`/bookings/${bookingId}`);
  await waitFor("Your review");
  await clickButton("Delete", "#review");
  check("deleting a review asks for confirmation", await waitFor("Delete your review?"));
  await clickButton("Delete review", '[data-slot="dialog-content"]');
  check("customer deletes the review and can write a new one", await waitFor("How did Smoke Provider do?"));
  await goto(`/providers/${service.provider.id}`);
  check("the deleted review leaves the profile", await waitFor("No reviews yet."));

  await signInAs(customerToken);

  await goto(`/services/${service.id}/book`);
  await waitFor(`!!document.querySelector("#date")`, { expression: true });
  await fill("#date", localDate(5));
  await pickFirstSlot();
  await fill("#address", "12 Harbor Lane, Apt 3");
  await clickButton("Send booking request");
  await waitFor("Request sent.");
  await clickButton("Cancel booking");
  check("cancelling asks for confirmation", await waitFor("Cancel this booking?"));
  await clickButton("Cancel booking", '[data-slot="dialog-content"]');
  check("booking is cancelled", await waitFor("This booking was cancelled."));

  await signInAs(await register(`smoke-other-${stamp}@example.com`, "Smoke Other", "CUSTOMER"));
  await goto(`/bookings/${bookingId}`);
  check("other customers get 'not found'", await waitFor("Booking not found"));

  return { customerToken };
}

/**
 * The provider switches to the Strict policy; the customer sees it before booking. A job
 * tomorrow is within 48 hours, so once it's accepted, cancelling it is late and needs a reason.
 */
async function cancellationRules({ providerToken, service }, customerToken) {
  await signInAs(providerToken);
  await goto("/dashboard/profile");
  await waitFor(`!!document.querySelector('input[name="cancellationPolicy"]')`, { expression: true });
  check(
    "new providers start on the Standard policy",
    await evaluate(`document.querySelector('input[name="cancellationPolicy"][value="STANDARD"]').checked`),
  );
  await evaluate(`document.querySelector('input[name="cancellationPolicy"][value="STRICT"]').click()`);
  await clickButton("Save profile");
  check(
    "the provider picks the Strict policy",
    (await waitFor("Profile saved.")) && (await apiAs(providerToken, "GET", "/providers/me")).cancellationPolicy === "STRICT",
  );

  await signInAs(null);
  await goto(`/providers/${service.provider.id}`);
  check("the provider page shows the policy", await waitFor("Strict cancellation:"));

  await signInAs(customerToken);
  await goto(`/services/${service.id}/book`);
  check("the booking form shows the policy", await waitFor("free until 48 hours"));
  await fill("#date", localDate(1));
  check("there's a free time tomorrow", await pickFirstSlot());
  await fill("#address", "12 Harbor Lane, Apt 3");
  await clickButton("Send booking request");
  await waitFor("Request sent.");
  const bookingId = (await location()).split("/")[2].split("?")[0];
  check("a pending booking says when free cancellation would end", await waitFor("Once accepted, free cancellation until"));
  await apiAs(providerToken, "PATCH", `/bookings/${bookingId}`, { action: "accept" });

  await goto(`/bookings/${bookingId}`);
  check("an accepted job inside the window warns that cancelling is late", await waitFor("Cancelling now counts as late"));
  check(
    "a no-show can't be reported before the job's time",
    !(await buttonTexts()).includes("Report a no-show") &&
      !(await apiAs(providerToken, "GET", `/bookings/${bookingId}`)).allowedActions.includes("no-show"),
  );
  await clickButton("Cancel booking");
  check("a late cancel says so", await waitFor("Cancel this late?"));
  check(
    "a late cancel can't go without a reason",
    await evaluate(`[...document.querySelectorAll('[data-slot="dialog-content"] button')]
      .find((b) => b.innerText.trim() === "Cancel booking").disabled`),
  );
  await fill("#cancel-reason", `Burst pipe at home ${stamp}`);
  await clickButton("Cancel booking", '[data-slot="dialog-content"]');
  check(
    "the late cancel and its reason show on the booking",
    (await waitFor("(a late cancellation)")) && (await waitFor(`Burst pipe at home ${stamp}`)),
  );
  // The provider already has a "cancelled" email from the lifecycle step: wait for this one.
  let cancelledEmail;
  for (let i = 0; i < 40 && !cancelledEmail?.Text?.includes(`Burst pipe at home ${stamp}`); i++) {
    if (i) await sleep(250);
    cancelledEmail = await emailFound(providerEmail, "Booking cancelled");
  }
  check(
    "the provider's email says it was late and why",
    /less than 48 hours before the job/.test(cancelledEmail?.Text ?? "") &&
      cancelledEmail.Text.includes(`Burst pipe at home ${stamp}`),
    cancelledEmail?.Subject,
  );
  const seen = await apiAs(providerToken, "GET", `/bookings/${bookingId}`);
  check("the provider sees the customer's late cancellation count", seen.customerLateCancellations === 1, String(seen.customerLateCancellations));
}

/**
 * A no-show can't be reported until after a job's time, which a smoke test can't wait for: the
 * seed has one, a customer's report about Hannah that she disputed. Her profile shows it.
 */
async function seededNoShow() {
  const service = (await getJson(`/services?query=${encodeURIComponent("Interior Accent Wall")}`)).data.items[0];
  check("the seeded pro with a no-show is found", Boolean(service), service ? service.provider.name : "run the seed first");
  if (!service) return;
  await signInAs(null);
  await goto(`/providers/${service.provider.id}`);
  check(
    "a pro's profile shows their no-shows, marked disputed",
    await waitFor("Didn't turn up for 1 job in the last 12 months (disputed)."),
  );
}

/** A weekly job: finishing it requests the next; the customer stops it; "Book again" fills the form in. */
async function repeatingJobs({ providerToken, service }, customerToken) {
  const { slots } = (await getJson(`/services/${service.id}/availability?date=${localDate(8)}`)).data;
  check("there's a free time for a repeating job", slots.length > 0, localDate(8));
  if (slots.length === 0) return;
  const first = await apiAs(customerToken, "POST", "/bookings", {
    serviceId: service.id,
    scheduledAt: slots.at(-1),
    address: "7 Repeat Road",
    details: "Weekly tidy",
    repeatEveryWeeks: 1,
  });
  for (const action of ["accept", "start", "complete"]) await apiAs(providerToken, "PATCH", `/bookings/${first.id}`, { action });
  const { items } = await apiAs(customerToken, "GET", "/bookings?scope=upcoming&limit=50");
  const next = items.find((b) => b.repeat && b.address === "7 Repeat Road");
  const gap = next ? new Date(next.scheduledAt) - new Date(first.scheduledAt) : 0;
  check(
    "finishing a repeating job requests the next, a week later",
    Boolean(next) && Math.abs(gap - 7 * 86_400_000) <= 3_600_000,
    next?.scheduledAt ?? "none",
  );
  if (!next) return;

  await signInAs(customerToken);
  await goto(`/bookings/${next.id}`);
  check("the booking says it repeats", (await waitFor("Every week")) && (await waitFor("Stop repeating")));
  await clickButton("Stop repeating");
  await waitFor("Stop repeating?");
  await clickButton("Stop repeating", '[data-slot="dialog-content"]');
  check("the customer stops it", await waitFor("You stopped it."));

  await goto(`/services/${service.id}/book?again=${first.id}`);
  check(
    "book again fills in the earlier job, repeat included",
    await waitFor(
      `document.querySelector("#address")?.value === "7 Repeat Road" && document.querySelector("#repeat")?.value === "1" && !!document.querySelector("[data-book-again]")`,
      { expression: true },
    ),
  );
  // Leave the pro's diary as it was.
  await apiAs(customerToken, "PATCH", `/bookings/${next.id}`, { action: "cancel" });
}

/**
 * Search by when pros are free, their cancellation policy and their record, on the seeded pros.
 * Maya Patel cancelled a job late; Hannah Kim's no-show was disputed, so it doesn't count.
 */
async function searchFilters() {
  await signInAs(null);
  const shown = (name) => evaluate(`document.body.innerText.includes(${JSON.stringify(name)})`);

  await goto("/providers?reliable=1");
  check("the pros page reads its filters from the address", await waitFor(`document.querySelector("#desktop-reliable")?.checked === true`, { expression: true }));
  check(
    "reliable pros leave out a late canceller, not a disputed no-show",
    (await waitFor("Hannah Kim")) && !(await shown("Maya Patel")),
  );
  // The button reads "Filters" plus a badge while any are on.
  await evaluate(`[...document.querySelectorAll("button")].find((b) => b.innerText.trim().startsWith("Filters")).click()`);
  await waitFor(`!!document.querySelector("#mobile-reliable")`, { expression: true });
  await evaluate(`document.querySelector("#mobile-reliable").click()`);
  await clickButton("Apply");
  check(
    "clearing a filter updates the address and the results",
    (await waitFor(`!location.search.includes("reliable")`, { expression: true })) && (await waitFor("Maya Patel")),
  );

  await goto("/services?when=week&cancellation=flexible");
  const flexibleOnly = `(() => {
    const tags = [...document.querySelectorAll("article [data-policy]")].map((t) => t.dataset.policy);
    return tags.length > 0 && tags.every((p) => p === "FLEXIBLE");
  })()`;
  check("services can be filtered by cancellation policy", await waitFor(flexibleOnly, { expression: true }));
  check("free-this-week results say when they're next free", await waitFor("Next free:"));
  check(
    "the filters show as chips",
    (await waitFor("Free this week")) && (await waitFor("Cancellation: Flexible only")),
  );

  await evaluate(`(() => {
    const sort = [...document.querySelectorAll("select")].find((s) => [...s.options].some((o) => o.value === "soonest"));
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(sort, "soonest");
    sort.dispatchEvent(new Event("change", { bubbles: true }));
  })()`);
  check("the sort is kept in the address", await waitFor(`location.search.includes("sort=soonest")`, { expression: true }));

  const { data: soonest } = await getJson("/services?sort=soonest&limit=50");
  const times = soonest.items.map((s) => s.nextAvailableAt);
  const free = times.filter(Boolean);
  const firstNone = times.indexOf(null);
  check(
    "soonest available puts the earliest free times first, then those with none",
    free.length > 0 &&
      free.every((t, i) => i === 0 || free[i - 1] <= t) &&
      (firstNone === -1 || times.slice(firstNone).every((t) => t === null)),
    `${free.length} of ${times.length} free`,
  );
  const behind = await fetch(`${API}/services?availableFrom=${localDate(-1)}&availableTo=${localDate(1)}`);
  check("a search that starts yesterday (a time zone behind) still works", behind.ok, `status ${behind.status}`);
}

/** The customer asks to move the accepted job; the provider accepts, and both see the new time. */
async function rescheduling({ bookingId, providerToken, customerToken }) {
  await signInAs(customerToken);
  await goto(`/bookings/${bookingId}`);
  await waitFor("Ask for a new time");
  const before = (await apiAs(customerToken, "GET", `/bookings/${bookingId}`)).scheduledAt;
  await clickButton("Ask for a new time");
  check("asking for a new time opens a picker", await waitFor("will be asked to accept it"));
  await fill("#new-date", localDate(4));
  check("the picker offers the booking's free times", await pickFirstSlot());
  await clickButton("Send request", '[data-slot="dialog-content"]');
  check("customer asks for a new time", await waitFor("You asked to move this to"));
  const asked = await apiAs(customerToken, "GET", `/bookings/${bookingId}`);
  check("the booking keeps its time until then", asked.scheduledAt === before && asked.timeChange !== null, asked.scheduledAt);
  const askedEmail = await emailFound(providerEmail, "asked for a new time");
  check("the provider is emailed about it", Boolean(askedEmail), askedEmail?.Subject);

  await signInAs(providerToken);
  await goto("/dashboard/bookings");
  await waitFor("Upcoming");
  await clickButton("Upcoming"); // accepted bookings leave the Requests tab
  check("the provider's list flags it", await waitFor("New time to answer"));
  await goto(`/bookings/${bookingId}`);
  check("the provider sees the request", await waitFor("Accept new time"));
  await clickButton("Accept new time");
  check("provider accepts the new time", await waitFor("Moved from"));
  const moved = await apiAs(providerToken, "GET", `/bookings/${bookingId}`);
  check(
    "the booking has the new time",
    moved.scheduledAt === asked.timeChange.toAt && moved.status === "ACCEPTED" && moved.timeChange === null,
    `${moved.scheduledAt} ${moved.status}`,
  );
  const movedEmail = await emailFound(customerEmail, "accepted the new time");
  check(
    "the customer gets the new time for their calendar",
    (movedEmail?.Attachments ?? []).some((a) => a.FileName === "servo-booking.ics"),
    JSON.stringify((movedEmail?.Attachments ?? []).map((a) => a.FileName)),
  );
}

/**
 * Messages on an accepted booking or stay: the sender writes, the other side is emailed, sees the
 * unread count in the nav and on the list, reads (which clears it) and replies, and the sender sees
 * the reply and that their message was seen.
 */
async function talk({ label, path, list, tab, navLink, sender, recipient }) {
  const first = `Gate code is 4321, ${label} ${stamp}`;
  const reply = `Thanks, see you then (${label} ${stamp})`;
  const inThread = (text) =>
    waitFor(`document.querySelector("#messages")?.innerText.includes(${JSON.stringify(text)})`, { expression: true });

  await signInAs(sender.token);
  await goto(path);
  check(`${label}: an empty thread invites a first message`, await waitFor("No messages yet."));
  await fill("#message-body", first);
  await clickButton("Send", "#messages");
  check(`${label}: the message is sent`, await inThread(first));
  check(`${label}: the other side is emailed`, await emailed(recipient.email, `New message from ${sender.name}`));

  await signInAs(recipient.token);
  await goto(list);
  if (tab) {
    await waitFor(tab);
    await clickButton(tab);
  }
  check(`${label}: the list shows "1 new message"`, await waitFor("1 new message"));
  check(
    `${label}: the nav shows the unread count`,
    await waitFor(
      `[...document.querySelectorAll("a")].some((a) => a.textContent.includes(${JSON.stringify(navLink)}) && a.textContent.includes("unread messages: 1"))`,
      { expression: true },
    ),
  );
  await goto(path);
  check(`${label}: the other side reads it`, await inThread(first));
  await sleep(500);
  const unread = await apiAs(recipient.token, "GET", "/messages/unread");
  check(`${label}: reading clears the unread count`, unread.total === 0, JSON.stringify(unread.byArea));
  await fill("#message-body", reply);
  await clickButton("Send", "#messages");
  check(`${label}: the other side replies`, await inThread(reply));

  await signInAs(sender.token);
  await goto(path);
  check(`${label}: the sender sees the reply and "Seen"`, (await inThread(reply)) && (await inThread("Seen")));
}

async function roomRentals({ customerToken }) {
  // Any account can host: this one signed up as a customer.
  const hostToken = await register(hostEmail, "Smoke Host", "CUSTOMER");
  await signInAs(hostToken);
  check("the host confirms their email", await confirmEmail(hostEmail));
  await goto("/hosting");
  check("hosting starts with the host profile", await waitFor("Set up your host profile"));
  await fill("#about", "I live alone with a cat and work from home most days.");
  await fill("#phone", "+1 555 0199");
  await clickButton("Become a host");
  check("account becomes a host", await waitFor("You haven't listed a room yet."));

  await goto("/hosting/listings/new");
  await waitFor(`!!document.querySelector("#title")`, { expression: true });
  await clickButton("Publish room");
  check("empty room form shows errors", await waitFor("Give the room a title of at least 5 characters."));
  await fill("#title", roomTitle);
  await fill("#description", "A quiet room facing the garden, with a desk and a big wardrobe.");
  await fill("#stayType", "NIGHTLY");
  await fill("#price", "40");
  await fill("#deposit", "80");
  await fill("#minStay", "2");
  await fill("#area", "Harbor District");
  await fill("#address", roomAddress);
  const roomPhotos = [1, 2, 3].map((n) => join(tmpdir(), `servo-smoke-${stamp}-room-${n}.png`));
  for (const path of roomPhotos) await writeFile(path, PNG);
  await setFile("#photos", roomPhotos);
  const photoSources = `[...document.querySelectorAll('ul[aria-label="Photos"] li img')].map((img) => img.getAttribute("src"))`;
  check(
    "three room photos upload at once",
    await waitFor(`${photoSources}.length === 3 && !document.querySelector('[aria-label="Uploading"]')`, { expression: true }),
  );
  for (const path of roomPhotos) await rm(path, { force: true });
  const uploaded = await evaluate(photoSources);
  await evaluate(`document.querySelector('[aria-label="Make photo 3 the cover"]').click()`);
  await evaluate(`document.querySelector('[aria-label="Remove photo 2"]').click()`);
  await clickButton("Publish room");
  check("room is published", (await waitFor("This is your room.")) && (await waitFor(roomTitle)));
  const roomId = (await location()).split("/")[2];
  const saved = await apiAs(hostToken, "GET", `/hosting/listings/${roomId}`);
  check(
    "the photos keep their order: the chosen cover first, the removed one gone",
    JSON.stringify(saved.photos) === JSON.stringify([uploaded[2], uploaded[1]]) && saved.photoUrl === uploaded[2],
    JSON.stringify(saved.photos),
  );

  await signInAs(null);
  await goto(`/rooms?area=${encodeURIComponent("Harbor District")}`);
  check("room shows in the search", await waitFor(roomTitle));
  await goto(`/rooms/${roomId}`);
  await waitFor(roomTitle);
  check("the room page shows a gallery", await waitFor("1 / 2"));
  await evaluate(`document.querySelector('[aria-label="Next photo"]').click()`);
  check("the gallery moves to the next photo", await waitFor("2 / 2"));
  check(
    "the address stays private",
    !(await evaluate(`document.body.innerText.includes(${JSON.stringify(roomAddress)})`)) &&
      (await waitFor("Sign in to request")),
  );

  await signInAs(customerToken);
  await goto(`/rooms/${roomId}`);
  await waitFor(`!!document.querySelector("#endDate")`, { expression: true });
  await fill("#startDate", localDate(2));
  await fill("#endDate", localDate(3));
  await clickButton("Request to stay");
  check("the minimum stay is enforced", await waitFor("The minimum stay is 2 nights."));
  await fill("#endDate", localDate(5));
  await fill("#message", "Visiting for a job interview.");
  check("the price is worked out", await waitFor("$120"));
  await clickButton("Request to stay");
  check("renter sends a request", (await waitFor("Request sent.")) && (await waitFor("Full address shared once accepted")));
  const stayId = (await location()).split("/")[2].split("?")[0];

  await signInAs(hostToken);
  await goto("/hosting");
  check("host sees the request", (await waitFor("1 new request")) && (await waitFor("from Smoke Customer")));
  await clickButton("Accept");
  check("accepting asks first", await waitFor("Accept this request?"));
  await clickButton("Accept", '[data-slot="dialog-content"]');
  check(
    "host accepts",
    await waitFor(
      `!document.querySelector('[data-slot="dialog-content"]') && document.body.innerText.includes("Accepted")`,
      { expression: true },
    ),
  );
  await goto(`/stays/${stayId}`);
  check("host sees it accepted", await waitFor("Mark the stay started when they move in."));

  await talk({
    label: "stay",
    path: `/stays/${stayId}`,
    list: "/hosting",
    navLink: "Hosting",
    sender: { token: customerToken, name: "Smoke Customer" },
    recipient: { token: hostToken, email: hostEmail },
  });

  await signInAs(customerToken);
  await goto(`/stays/${stayId}`);
  check(
    "renter now sees the address and phone",
    (await waitFor(roomAddress)) && (await waitFor("+1 555 0199")),
  );
  check(
    "renter gets deposit and agreement steps",
    (await waitFor("Deposit and agreement")) && (await waitFor("Pay the deposit in a traceable way")),
  );

  await goto(`/stays/${stayId}/agreement`);
  check(
    "agreement summary has the agreed terms",
    (await waitFor("Room agreement summary")) &&
      (await waitFor(roomAddress)) &&
      (await waitFor("$80, returned at the end of the stay")) &&
      (await waitFor("Still to agree")),
  );

  await goto("/rooms/guide");
  check("deposit and agreement guide loads", await waitFor("Put the agreement in writing"));

  return { hostToken, customerToken, roomId };
}

async function stayReviews({ hostToken, customerToken, roomId }) {
  // A stay from today that has already ended (set up through the API).
  const stay = await apiAs(customerToken, "POST", "/rentals", {
    listingId: roomId,
    startDate: localDate(0),
    endDate: localDate(2),
  });
  for (const action of ["accept", "start", "end"]) {
    await apiAs(hostToken, "PATCH", `/rentals/${stay.id}`, { action });
  }

  await signInAs(customerToken);
  await goto(`/stays/${stay.id}`);
  check("renter is asked to review", await waitFor(`How was your stay at ${roomTitle}?`));
  await clickButton("Post review");
  check("a stay rating is required", await waitFor("Choose a rating from 1 to 5 stars."));
  await evaluate(`document.querySelector('input[name="rating"][value="5"]').click()`);
  await fill("#comment", `Peaceful garden room ${stamp}`);
  await clickButton("Post review");
  check(
    "renter's review stays hidden until the host reviews",
    (await waitFor("Your review")) && (await waitFor("Hidden from Smoke Host until they review too")),
  );

  await signInAs(hostToken);
  await goto(`/stays/${stay.id}`);
  check("host is asked to review the guest", await waitFor("How was Smoke Customer as a guest?"));
  check(
    "host can't see the renter's review yet",
    !(await evaluate(`document.body.innerText.includes(${JSON.stringify(`Peaceful garden room ${stamp}`)})`)),
  );
  await evaluate(`document.querySelector('input[name="rating"][value="4"]').click()`);
  await fill("#comment", "Friendly and tidy guest.");
  await clickButton("Post review");
  check(
    "both reviews are published once both are in",
    (await waitFor("Smoke Customer's review")) && (await waitFor(`Peaceful garden room ${stamp}`)),
  );

  await signInAs(customerToken);
  await goto(`/stays/${stay.id}`);
  check("renter sees the host's review", await waitFor("Friendly and tidy guest."));

  await signInAs(null);
  await goto(`/rooms/${roomId}`);
  check(
    "the room shows the renter's review",
    (await waitFor("Reviews (1)")) && (await waitFor(`Peaceful garden room ${stamp}`)) && (await waitFor("Smoke C.")),
  );
  check(
    "the host's review of the guest isn't on the room page",
    !(await evaluate(`document.body.innerText.includes("Friendly and tidy guest.")`)),
  );

  check("signed-out visitors are asked to sign in to report", await waitFor("Sign in to report this room"));

  await signInAs(hostToken);
  await goto(`/rooms/${roomId}`);
  await waitFor("This is your room.");
  check("hosts can't report their own room", !(await evaluate(`document.body.innerText.includes("Report this room")`)));

  await signInAs(customerToken);
  await goto(`/rooms/${roomId}`);
  await waitFor("Report this room");
  await clickButton("Report this room");
  check("report dialog opens", await waitFor("The host won't see who reported it."));
  await clickButton("Send report", '[data-slot="dialog-content"]');
  check("a reason is required", await waitFor("Choose a reason."));
  await evaluate(`document.querySelector('input[name="report-reason"][value="MISLEADING"]').click()`);
  await fill("#report-details", "The photos look like a different flat.");
  await clickButton("Send report", '[data-slot="dialog-content"]');
  check("room is reported", await waitFor("You reported this room."));
  await goto(`/rooms/${roomId}`);
  check("the report is remembered", await waitFor("You reported this room."));
  return { hostToken, customerToken, roomId };
}

async function login(email, password) {
  const res = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(`login ${email}: ${res.status}`);
  return /servo_token=([^;]+)/.exec(res.headers.get("set-cookie") ?? "")?.[1];
}

async function moderation({ hostToken, customerToken, roomId }) {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    console.log("SKIP  admin area (set ADMIN_EMAIL and ADMIN_PASSWORD to an admin account)");
    return;
  }
  await signInAs(customerToken);
  await goto("/admin");
  const refused = await waitFor("Admins only");
  check(
    "non-admins can't open the admin area",
    refused,
    refused ? "" : `${await location()}: ${await evaluate("document.body.innerText.slice(0, 200)")}`,
  );

  const adminToken = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  await signInAs(adminToken);
  await goto("/admin");
  check("admin sees the reported room in the queue", (await waitFor("Needs a decision")) && (await waitFor(roomTitle)));

  await goto(`/admin/rooms/${roomId}`);
  check(
    "admin sees who reported it and why",
    (await waitFor(customerEmail)) && (await waitFor("The photos look like a different flat.")),
  );
  await clickButton("Take room down");
  await waitFor("Take this room down?");
  await clickButton("Take room down", '[data-slot="dialog-content"]');
  check("taking down needs a reason", await waitFor("Tell the host why, in at least 10 characters."));
  const reason = `Photos don't match the address ${stamp}.`;
  await fill("#moderation-text", reason);
  await clickButton("Take room down", '[data-slot="dialog-content"]');
  check("room is taken down", (await waitFor("Restore room")) && (await waitFor("Took the room down")));

  const publicRoom = await fetch(`${API}/rooms/${roomId}`);
  check("taken-down room is gone for the public", publicRoom.status === 404, `status ${publicRoom.status}`);

  await signInAs(hostToken);
  await goto("/hosting");
  check("host sees why the room was taken down", await waitFor(`Taken down by Servo: ${reason}`));

  await signInAs(adminToken);
  await goto(`/admin/rooms/${roomId}`);
  await waitFor("Restore room");
  await clickButton("Restore room");
  await waitFor("Restore this room?");
  await clickButton("Restore room", '[data-slot="dialog-content"]');
  check("room is restored", (await waitFor("Restored the room")) && (await waitFor("Take room down")));
  const restored = await fetch(`${API}/rooms/${roomId}`);
  check("restored room is public again", restored.ok, `status ${restored.status}`);

  const { host } = await apiAs(adminToken, "GET", `/admin/rooms/${roomId}`);
  await goto(`/admin/hosts/${host.id}`);
  await waitFor("Verify host");
  await clickButton("Verify host");
  await waitFor("Verify this host?");
  await fill("#moderation-text", "Smoke test: checked ID.");
  await clickButton("Verify host", '[data-slot="dialog-content"]');
  check("host is verified", (await waitFor("Verified the host")) && (await waitFor("Remove verification")));
  const room = await getJson(`/rooms/${roomId}`);
  check("renters see the verified host", room.data?.host?.isVerified === true);

  const pros = await apiAs(adminToken, "GET", `/admin/providers?filter=all&query=${encodeURIComponent(providerEmail)}`);
  const proId = pros.items[0]?.id;
  check("admin finds the pro", Boolean(proId));
  await goto(`/admin/providers/${proId}`);
  await waitFor("Verify pro");
  await clickButton("Verify pro");
  await waitFor("Verify this pro?");
  await fill("#moderation-text", "Smoke test: checked ID and licence.");
  await clickButton("Verify pro", '[data-slot="dialog-content"]');
  check("pro is verified", (await waitFor("Verified the pro")) && (await waitFor("Remove verification")));
  const pro = await getJson(`/providers/${proId}`);
  check("customers see the verified pro", pro.data?.isVerified === true);

  await categories(adminToken);
}

/** Clicks the button labelled `text` in the list row that contains `rowText`. */
function clickInRow(rowText, text) {
  return evaluate(`(() => {
    const row = [...document.querySelectorAll("li")].find((li) => li.innerText.includes(${JSON.stringify(rowText)}));
    const button = row && [...row.querySelectorAll("button")].find((b) => b.innerText.trim() === ${JSON.stringify(text)});
    if (!button) throw new Error("no " + ${JSON.stringify(text)} + " button in the row for " + ${JSON.stringify(rowText)});
    button.click();
    return true;
  })()`);
}

async function categories(adminToken) {
  const name = `Smoke Gardening ${stamp}`;
  const publicNames = async () => ((await getJson("/categories")).data ?? []).map((c) => c.name);
  // The audit history may already hold "Hid a category" from an earlier run, so wait on this row instead.
  const rowHasButton = (text) =>
    `[...document.querySelectorAll("li")].some((li) => li.innerText.includes(${JSON.stringify(name)}) && [...li.querySelectorAll("button")].some((b) => b.innerText.trim() === ${JSON.stringify(text)}))`;

  await goto("/admin/categories");
  await waitFor("All categories");
  await clickButton("Add category");
  await waitFor(`!!document.querySelector("#new-category-name")`, { expression: true });
  await fill("#new-category-name", name);
  await evaluate(`document.querySelector('button[aria-label="Leaf"]').click()`);
  await clickButton("Add category", "form");
  check("admin adds a category", await waitFor(`/smoke-gardening-${stamp}`));

  // The home page caches its category list; adding one refreshes it straight away.
  await goto("/");
  check("the new category is on the home page at once", await waitFor(name));

  await goto("/admin/categories");
  await waitFor(name);
  await clickInRow(name, "Hide");
  check("admin hides the category", await waitFor(rowHasButton("Show"), { expression: true }));
  check("a hidden category leaves the public list", !(await publicNames()).includes(name));

  await clickInRow(name, "Delete");
  await waitFor(`Delete ${name}?`);
  await clickButton("Delete category", '[data-slot="dialog-content"]');
  check("admin deletes the empty category", await waitFor(`!(${rowHasButton("Delete")})`, { expression: true }));
  const { categories: left } = await apiAs(adminToken, "GET", "/admin/categories");
  check("the deleted category is gone", !left.some((c) => c.name === name));
}

// ---------- account settings ----------
async function accountSettings() {
  const email = `smoke-leaver-${stamp}@example.com`;
  const oldToken = await register(email, "Smoke Leaver", "CUSTOMER");

  // Forgot password, signed out, with the link from the email.
  await signInAs(null);
  await goto("/login");
  await waitFor(`!!document.querySelector('a[href="/forgot-password"]')`, { expression: true });
  await evaluate(`(() => { document.querySelector('a[href="/forgot-password"]').click(); return true; })()`);
  // The login page has an #email field too, so wait for the new page itself.
  check(
    "login links to the forgot-password page",
    await waitFor(
      `location.pathname === "/forgot-password" && [...document.querySelectorAll("button")].some((b) => b.innerText.trim() === "Send reset link")`,
      { expression: true },
    ),
  );
  await fill("#email", email);
  await clickButton("Send reset link");
  check("forgot password says to check your email", await waitFor("Check your email."));
  const resetLink = await emailedLink(email, "/reset-password");
  await goto(resetLink);
  await waitFor(`!!document.querySelector("#confirm")`, { expression: true });
  await fill("#password", "new-password-1");
  await fill("#confirm", "new-password-1");
  await clickButton("Save new password");
  check("the emailed link sets a new password and signs in", await waitFor(`location.pathname === "/"`, { expression: true }));
  const oldSession = await fetch(`${API}/auth/me`, { headers: { Cookie: `servo_token=${oldToken}` } });
  check("resetting signs out the other sessions", oldSession.status === 401, `status ${oldSession.status}`);
  await goto(resetLink);
  await waitFor(`!!document.querySelector("#confirm")`, { expression: true });
  await fill("#password", "new-password-2");
  await fill("#confirm", "new-password-2");
  await clickButton("Save new password");
  check("the link works only once", await waitFor("run out or was already used"));
  const token = await login(email, "new-password-1");

  await signInAs(token);
  await goto("/account");
  check("account page shows the details", await waitFor("Delete my account"));

  await fill("#name", "Smoke Leaver Renamed");
  await fill("#phone", "+1 555 0199");
  await clickButton("Save details");
  check("details save", await waitFor("Saved"));
  const me = await apiAs(token, "GET", "/auth/me");
  check("new name and phone are stored", me.user.name === "Smoke Leaver Renamed" && me.user.phone === "+1 555 0199");

  await fill("#delete-password", "new-password-1");
  await evaluate(`(() => { document.querySelector('input[type="checkbox"]:not([role="switch"])').click(); return true; })()`);
  await clickButton("Delete my account");
  check("deleting signs out and leaves the page", await waitFor(`location.pathname === "/"`, { expression: true }));
  const after = await fetch(`${API}/auth/me`, { headers: { Cookie: `servo_token=${token}` } });
  check("the old session no longer works", after.status === 401, `status ${after.status}`);
}

/**
 * Email settings: the host's message email carries an unsubscribe link (and the one-click header
 * mail apps use); the link's page unsubscribes and undoes, and the account page has the switches.
 */
async function emailChoices() {
  const hostToken = await login(hostEmail, "password123");
  const preferences = async () => apiAs(hostToken, "GET", "/email-preferences");
  const mail = await emailFound(hostEmail, "New message from Smoke Customer");
  const link = /\/unsubscribe\?token=[\w.%-]+/.exec(mail.Text ?? "")?.[0];
  check(
    "a message email has an unsubscribe link and the email settings link",
    Boolean(link) && (mail.Text ?? "").includes("/account#emails"),
  );
  const headers = await (await fetch(`${MAIL_API}/api/v1/message/${mail.ID}/headers`)).json();
  check(
    "it carries the one-click List-Unsubscribe headers",
    /\/unsubscribe\/one-click\?token=/.test(headers["List-Unsubscribe"]?.[0] ?? "") &&
      headers["List-Unsubscribe-Post"]?.[0] === "List-Unsubscribe=One-Click",
    JSON.stringify(headers["List-Unsubscribe"]),
  );

  // Signed out, as from a mail app: opening the link only asks.
  await signInAs(null);
  await goto(link);
  check("the link's page asks first", await waitFor("Stop emails about new messages?"));
  check("opening it changes nothing", (await preferences()).messages === true);
  await clickButton("Unsubscribe");
  check("unsubscribing is confirmed", await waitFor("You won't get emails about new messages"));
  const off = await preferences();
  check("message emails are off, the rest stay on", !off.messages && off.reminders && off.reviews, JSON.stringify(off));
  await clickButton("Undo: keep getting them");
  check("undo turns them back on", (await waitFor("Stop emails about new messages?")) && (await preferences()).messages === true);
  await goto("/unsubscribe?token=not-a-real-token");
  check("a broken link says so", await waitFor("That link didn't work"));

  // The mail app's own Unsubscribe button: a form post to the one-click address.
  const oneClick = await fetch(WEB + link.replace("/unsubscribe?", "/unsubscribe/one-click?"), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "List-Unsubscribe=One-Click",
  });
  check("the one-click post unsubscribes", oneClick.ok && (await preferences()).messages === false, `status ${oneClick.status}`);

  await signInAs(hostToken);
  await goto("/account#emails");
  await waitFor(`!!document.querySelector("#email-messages")`, { expression: true });
  check(
    "the account page shows message emails off",
    await evaluate(`document.querySelector("#email-messages").checked === false && document.querySelector("#email-reviews").checked === true`),
  );
  await evaluate(`(() => { document.querySelector("#email-messages").click(); return true; })()`);
  check(
    "a switch turns them back on",
    (await waitFor(`document.querySelector("#email-messages").checked && !document.querySelector("#email-messages").disabled`, { expression: true })) &&
      (await preferences()).messages === true,
  );
}

/** Saved pros and rooms: the hearts, signed out and in, and the Saved page. */
async function savedItems() {
  const customerToken = await login(customerEmail, "password123");
  const providerId = (await apiAs(await login(providerEmail, "password123"), "GET", "/providers/me")).id;
  const { data: rooms } = await getJson(`/rooms?area=${encodeURIComponent("Harbor District")}&limit=50`);
  const roomId = rooms.items.find((room) => room.title === roomTitle)?.id;

  await signInAs(null);
  await goto(`/rooms/${roomId}`);
  check(
    "signed out, the heart asks to sign in",
    await waitFor(`!!document.querySelector('a[aria-label=${JSON.stringify(`Sign in to save ${roomTitle}`)}][href^="/login?next="]')`, {
      expression: true,
    }),
  );

  await signInAs(customerToken);
  await goto(`/rooms/${roomId}`);
  await waitFor(roomTitle);
  await waitFor(`[...document.querySelectorAll("button")].some((b) => b.innerText.trim() === "Save" && !b.disabled)`, { expression: true });
  await clickButton("Save");
  check("a room can be saved", await waitFor(`[...document.querySelectorAll("button")].some((b) => b.innerText.trim() === "Saved")`, { expression: true }));
  await goto(`/providers/${providerId}`);
  await waitFor(`[...document.querySelectorAll("button")].some((b) => b.innerText.trim() === "Save" && !b.disabled)`, { expression: true });
  await clickButton("Save");
  check("a pro can be saved", await waitFor(`[...document.querySelectorAll("button")].some((b) => b.innerText.trim() === "Saved")`, { expression: true }));
  // The heart changes before the request finishes: give it a moment.
  let ids;
  for (let i = 0; i < 20; i++) {
    ids = await apiAs(customerToken, "GET", "/saved/ids");
    if (ids.rooms.includes(roomId) && ids.providers.includes(providerId)) break;
    await sleep(250);
  }
  check("both are stored", ids.rooms.includes(roomId) && ids.providers.includes(providerId), JSON.stringify(ids));

  await goto("/saved");
  check("the Saved page lists the pro and the room", (await waitFor("Smoke Provider")) && (await waitFor(roomTitle)));
  await evaluate(`document.querySelector(${JSON.stringify(`button[aria-label="Save ${roomTitle}"][aria-pressed="true"]`)}).click()`);
  check("unsaving takes the room off the page", await waitFor("No saved rooms yet."));
  await sleep(300);
  check("and out of the saved list", !(await apiAs(customerToken, "GET", "/saved/ids")).rooms.includes(roomId));
}

/** A service offered only on some days: set on its edit page, shown to customers, then reset. */
async function serviceHours() {
  const providerToken = await login(providerEmail, "password123");
  const customerToken = await login(customerEmail, "password123");
  const serviceId = (await getJson(`/services?query=${encodeURIComponent(serviceName)}`)).data.items[0].id;
  const edit = async () => {
    await signInAs(providerToken);
    await goto(`/dashboard/services/${serviceId}/edit`);
    await waitFor(`!!document.querySelector("#service-hours-limited")`, { expression: true });
  };

  await edit();
  await evaluate(`document.querySelector("#service-hours-limited").click()`);
  await waitFor(`!!document.querySelector("#service-hours-2-open")`, { expression: true });
  // Tuesdays only, 10:00 to 14:00.
  await evaluate(`(() => {
    for (let day = 0; day < 7; day++) {
      const box = document.querySelector("#service-hours-" + day + "-open");
      if (box.checked !== (day === 2)) box.click();
    }
    return true;
  })()`);
  await waitFor(`!!document.querySelector("#service-hours-2-0-start")`, { expression: true });
  while (await evaluate(`!!document.querySelector('[aria-label="Remove Tuesday, stretch 2"]')`)) {
    await evaluate(`document.querySelector('[aria-label="Remove Tuesday, stretch 2"]').click()`);
  }
  await fill("#service-hours-2-0-start", "10:00");
  await fill("#service-hours-2-0-end", "14:00");
  await clickButton("Save changes");
  check("a service can be offered only on some days", await waitFor("only Tue: 10:00–14:00"));
  const stored = (await getJson(`/services/${serviceId}`)).data.hours;
  check("its own hours are stored", JSON.stringify(stored) === JSON.stringify([{ weekday: 2, startMinute: 600, endMinute: 840 }]), JSON.stringify(stored));

  let other = 1;
  while (new Date(`${localDate(other)}T12:00:00Z`).getUTCDay() === 2) other++;
  const closed = (await getJson(`/services/${serviceId}/availability?date=${localDate(other)}`)).data;
  check("other days offer no times", closed.status === "closed" && closed.slots.length === 0, closed.status);
  await signInAs(customerToken);
  await goto(`/services/${serviceId}/book`);
  check("customers see when it's offered", (await waitFor("Offered only")) && (await waitFor("Tue: 10:00–14:00")));

  await edit();
  await evaluate(`document.querySelector("#service-hours-any").click()`);
  await clickButton("Save changes");
  await waitFor(`location.pathname === "/dashboard/services"`, { expression: true });
  check("and back to whenever the pro works", (await getJson(`/services/${serviceId}`)).data.hours === null);
}

/** What a search engine or a link preview sees: plain HTML, no browser. */
async function searchEngines() {
  const robots = await (await fetch(`${WEB}/robots.txt`)).text();
  check(
    "robots.txt points to the sitemap and keeps private pages out",
    robots.includes(`Sitemap: ${WEB}/sitemap.xml`) && robots.includes("Disallow: /dashboard") && robots.includes("Disallow: /api/"),
    robots.split("\n").slice(0, 3).join(" "),
  );

  // By this run's service: every run's pro is called "Smoke Provider".
  const { data: listed } = await getJson(`/services?query=${encodeURIComponent(serviceName)}`);
  const providerId = listed.items[0]?.provider.id;
  const { data: pages } = await getJson("/sitemap");
  let roomId = null;
  for (const { id } of pages.rooms) if ((await getJson(`/rooms/${id}`)).data?.title === roomTitle) roomId = id;
  check(
    "the sitemap data has the new pro and the room",
    Boolean(roomId) && pages.providers.some(({ id }) => id === providerId),
  );
  // sitemap.xml caches that data for an hour, so on a rerun it can predate this run's pro and room.
  const sitemap = await (await fetch(`${WEB}/sitemap.xml`)).text();
  check(
    "sitemap.xml lists pros, rooms and the category pages",
    new RegExp(`${WEB}/providers/[\\w-]{36}<`).test(sitemap) &&
      new RegExp(`${WEB}/rooms/[\\w-]{36}<`).test(sitemap) &&
      sitemap.includes(`${WEB}/services?category=`),
  );

  const head = async (path) => {
    const html = await (await fetch(WEB + path)).text();
    return html.slice(0, html.indexOf("</head>"));
  };
  const meta = (html, attr, name) =>
    new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`).exec(html)?.[1]?.replace(/&amp;/g, "&") ?? null;
  const pro = await head(`/providers/${providerId}`);
  check(
    "a pro's page has a title, description, canonical link and preview",
    /<title>Smoke Provider · Window Specialist · in Harbor District \| Servo<\/title>/.test(pro) &&
      meta(pro, "name", "description") === "Streak-free windows since 2015." &&
      pro.includes(`<link rel="canonical" href="${WEB}/providers/${providerId}"`) &&
      meta(pro, "property", "og:type") === "profile" &&
      Boolean(meta(pro, "property", "og:image")),
    meta(pro, "property", "og:title") ?? "no og:title",
  );
  const room = await head(`/rooms/${roomId}`);
  check(
    "a room's page has its own title and preview",
    room.includes(`<title>${roomTitle}`) && (meta(room, "property", "og:title") ?? "").startsWith(roomTitle),
  );
  const services = await head("/services?category=cleaning&sort=newest");
  check(
    "a category page has its own title and canonical link",
    /<title>[^<]+ near you \| Servo<\/title>/.test(services) &&
      services.includes(`<link rel="canonical" href="${WEB}/services?category=cleaning"`),
  );
  check("private pages ask not to be indexed", (await head("/dashboard")).includes('<meta name="robots" content="noindex, nofollow"'));
  check("public pages don't", !(await head("/providers")).includes('name="robots"'));
  const image = await fetch(`${WEB}/opengraph-image`);
  check("the site's preview picture is served", image.ok && image.headers.get("content-type") === "image/png");
}

/** The private calendar feed on the account page: turned on, read like a calendar app would, a new link, off. */
async function calendarFeed() {
  const providerToken = await login(providerEmail, "password123");
  await signInAs(providerToken);
  await goto("/account");
  await waitFor("Get a calendar link");
  await evaluate(`document.querySelector("#calendar-feed-on").click()`);
  const linkValue = () => evaluate(`document.querySelector("#calendar-feed-url")?.value ?? null`);
  check("the calendar link can be turned on", await waitFor(`!!document.querySelector("#calendar-feed-url")?.value`, { expression: true }));
  const first = await linkValue();
  check("it's a full https or http address", /^https?:\/\/[^/]+\/.*calendar\/feed\/[\w.-]+\.ics$/.test(first ?? ""), first);
  const feed = await fetch(first);
  const text = await feed.text();
  check(
    "the feed lists the pro's jobs, signed out",
    feed.ok && text.includes("X-WR-CALNAME:Servo") && text.includes(`SUMMARY:${serviceName} for Smoke Customer`),
    String(feed.status),
  );

  await evaluate(`document.querySelector("#calendar-feed-reset").click()`);
  await waitFor(`document.querySelector("#calendar-feed-url")?.value !== ${JSON.stringify(first)}`, { expression: true });
  const second = await linkValue();
  check(
    "a new link stops the old one",
    second !== first && (await fetch(first)).status === 404 && (await fetch(second)).ok,
  );
  await evaluate(`document.querySelector("#calendar-feed-off").click()`);
  check("it can be turned off", await waitFor("Get a calendar link"));
  check("and the link stops working", (await fetch(second)).status === 404);
}

/** The API's host puts it to sleep when it's quiet: pages say so, wait, and fill in by themselves. */
async function apiWakesUp() {
  const sleepNow = () => send("Fetch.enable", { patterns: [{ urlPattern: `${API}/*` }] });
  const showsServices = `document.querySelectorAll('a[href$="/book"]').length > 0`;
  await signInAs(null);

  await sleepNow();
  await goto("/services");
  check("a page opened while the API sleeps says it's waking up", await waitFor("Waking things up"));
  check("and shows no error meanwhile", !(await evaluate(`document.body.innerText.includes("Couldn't load results")`)));
  await send("Fetch.disable");
  check("once it's up, the page fills in by itself", await waitFor(showsServices, { expression: true }));
  check(
    "and the message goes away",
    await waitFor(`!/Waking things up|We're back/.test(document.body.innerText)`, { expression: true }),
  );

  await goto("/login");
  await waitFor(`!!document.querySelector("#password")`, { expression: true });
  await sleepNow();
  refused.length = 0;
  await fill("#email", customerEmail);
  await fill("#password", "password123");
  await clickButton("Sign In");
  check("signing in while it sleeps says to try again", await waitFor("Servo is waking up. Please try again in a minute."));
  await send("Fetch.disable");
  await waitFor("We're back");
  await sleep(1000);
  const sent = refused.filter((r) => r.startsWith("POST ")).length;
  check("the sign-in isn't sent again by itself", sent === 1 && (await evaluate(`location.pathname === "/login"`)), `sent ${sent}`);
  await clickButton("Sign In");
  check("signing in works once it's up", await waitFor(`location.pathname !== "/login"`, { expression: true }));
}

/** The landing page's sections come in with 3D movement. Nothing may stay hidden or widen the page. */
async function landingScenes() {
  const hidden = `[...document.querySelectorAll("[data-scene] > *")].filter((el) => getComputedStyle(el).opacity !== "1").length`;
  const scenesReady = `document.querySelectorAll("[data-scene][data-ready]").length >= 6`;
  await signInAs(null);

  await goto("/");
  check("the landing page's 3D scenes start", await waitFor(scenesReady, { expression: true }));
  check("cards further down wait to come in", (await evaluate(hidden)) > 0);
  const sideways = await evaluate(`(async () => {
    let most = 0;
    for (let y = 0; y < document.documentElement.scrollHeight; y += 400) {
      scrollTo({ top: y, left: 200, behavior: "instant" });
      await new Promise((done) => setTimeout(done, 120));
      most = Math.max(most, scrollX);
    }
    return most;
  })()`);
  check("every card has come in by the foot of the page", await waitFor(`${hidden} === 0`, { expression: true, timeout: 10_000 }));
  check("the page never scrolls sideways", sideways === 0, `${sideways}px`);
  check("scenes off screen stop moving", await waitFor(
    `getComputedStyle(document.querySelector(".arriving-van")).animationPlayState === "paused"`,
    { expression: true, timeout: 5_000 },
  ));

  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  await goto("/");
  await waitFor(scenesReady, { expression: true });
  check("with less motion, every card is there from the start", (await evaluate(hidden)) === 0);
  await send("Emulation.setEmulatedMedia", { features: [] });
}

/** 3D scenes on the other pages: everything comes in, and nothing is wider than the screen. */
async function otherPagesScenes({ service }, customerToken) {
  // Phones leave out the scenes in the banners (display: none): those never come in.
  const settled = `[...document.querySelectorAll("[data-scene] > *")]
    .filter((el) => el.getClientRects().length > 0)
    .every((el) => getComputedStyle(el).opacity === "1")`;
  const pages = [
    ["/services", null],
    ["/providers", null],
    ["/rooms", null],
    [`/services/${service.id}/book`, customerToken],
    ["/bookings", customerToken],
    ["/stays", customerToken],
    ["/saved", customerToken],
    ["/notifications", customerToken],
  ];
  const problems = [];
  for (const [width, height] of [[375, 780], [1024, 768]]) {
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 700 });
    for (const [path, token] of pages) {
      await signInAs(token);
      await goto(path);
      if (!(await waitFor(`document.querySelectorAll("[data-scene][data-ready]").length > 0`, { expression: true }))) {
        problems.push(`${path} at ${width}px has no scene`);
        continue;
      }
      const sideways = await evaluate(`(async () => {
        let most = 0;
        for (let y = 0; y < document.documentElement.scrollHeight; y += 400) {
          scrollTo({ top: y, left: 200, behavior: "instant" });
          await new Promise((done) => setTimeout(done, 80));
          most = Math.max(most, scrollX);
        }
        return most;
      })()`);
      if (sideways) problems.push(`${path} at ${width}px scrolls ${sideways}px sideways`);
      if (!(await waitFor(settled, { expression: true, timeout: 8_000 }))) problems.push(`${path} at ${width}px leaves something hidden`);
    }
  }
  await send("Emulation.clearDeviceMetricsOverride");
  check("scenes on the other pages all come in, and fit phones and small laptops", problems.length === 0, problems.join(" | "));
}

// ---------- run ----------
const profileDir = await mkdtemp(join(tmpdir(), "servo-smoke-"));
let chrome;

console.log(`Smoke test against ${WEB} (API ${API})\n`);
try {
  const health = await fetch(`${API}/health/db`).catch(() => null);
  check("API and database are reachable", Boolean(health?.ok));
  await connect();
  await send("Page.enable");
  await send("Network.enable");
  await send("Log.enable");
  await send("Audits.enable");
  const home = await fetch(`${WEB}/`);
  check("pages send a Content-Security-Policy", /frame-ancestors 'none'/.test(home.headers.get("content-security-policy") ?? ""));
  const fixture = await providerOnboarding();
  const renter = await bookingLifecycle(fixture);
  await cancellationRules(fixture, renter.customerToken);
  await repeatingJobs(fixture, renter.customerToken);
  await seededNoShow();
  await searchFilters();
  await moderation(await stayReviews(await roomRentals(renter)));
  await accountSettings();
  await emailChoices();
  await savedItems();
  await serviceHours();
  await calendarFeed();
  await searchEngines();
  await apiWakesUp();
  await landingScenes();
  await otherPagesScenes(fixture, renter.customerToken);
  await sleep(500);
  check("no Content Security Policy violations", cspViolations.size === 0, [...cspViolations].slice(0, 3).join(" | "));
} catch (error) {
  check("smoke test ran to the end", false, error.message);
} finally {
  ws?.close();
  chrome?.kill();
  await sleep(300);
  await rm(profileDir, { recursive: true, force: true });
  const passed = results.filter(Boolean).length;
  console.log(`\n${passed}/${results.length} checks passed`);
  console.log(`Accounts created: ${providerEmail}, ${customerEmail}, ${hostEmail}, smoke-other-${stamp}@example.com, smoke-leaver-${stamp}@example.com (deleted)`);
  process.exitCode = passed === results.length ? 0 : 1;
}
