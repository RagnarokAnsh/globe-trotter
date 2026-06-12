// End-to-end smoke test: drives the running dev server with headless Chrome,
// clicks through every mode, and saves screenshots to .verify/.
import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3002";
const OUT = ".verify";
mkdirSync(OUT, { recursive: true });

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const results = [];
const errors = [];

function ok(name, detail = "") {
  results.push(`PASS  ${name}${detail ? " — " + detail : ""}`);
  console.log(`PASS  ${name} ${detail}`);
}
function fail(name, detail = "") {
  results.push(`FAIL  ${name}${detail ? " — " + detail : ""}`);
  console.log(`FAIL  ${name} ${detail}`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function shot(page, name) {
  await page.screenshot({ path: `${OUT}/${name}.png` });
}

// case-insensitive: CSS text-transform alters innerText casing
async function waitText(page, text, timeout = 30000) {
  await page.waitForFunction(
    (t) => document.body && document.body.innerText.toLowerCase().includes(t),
    { timeout },
    text.toLowerCase(),
  );
}

async function hasText(page, text) {
  return page.evaluate(
    (t) => document.body.innerText.toLowerCase().includes(t),
    text.toLowerCase(),
  );
}

/** Click the visible button whose innerText contains `label`. */
async function clickButton(page, label) {
  const clicked = await page.evaluate((l) => {
    const els = [...document.querySelectorAll("button, a")];
    const el = els.find(
      (e) => e.innerText.replace(/\s+/g, " ").toLowerCase().includes(l.toLowerCase()) && e.offsetParent !== null,
    );
    if (el) {
      el.click();
      return true;
    }
    return false;
  }, label);
  if (!clicked) throw new Error(`button not found: ${label}`);
}

/** Answer the current question by clicking the first enabled option. */
async function answerQuestion(page) {
  await page.waitForFunction(
    () => {
      const grid = [...document.querySelectorAll("button")].filter((b) =>
        b.querySelector("span") && /^[1-4✓✗]$/.test(b.querySelector("span").innerText.trim()) && !b.disabled && b.offsetParent !== null,
      );
      return grid.length >= 2;
    },
    { timeout: 25000 },
  );
  await page.evaluate(() => {
    const grid = [...document.querySelectorAll("button")].filter((b) =>
      b.querySelector("span") && /^[1-4]$/.test(b.querySelector("span").innerText.trim()) && !b.disabled && b.offsetParent !== null,
    );
    grid[0].click();
  });
  await sleep(2100); // reveal pause + transition
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: ["--enable-unsafe-swiftshader", "--hide-scrollbars", "--window-size=1280,860"],
  defaultViewport: { width: 1280, height: 800 },
});

const page = await browser.newPage();
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 220)}`);
});

try {
  // ── 1. Home ──────────────────────────────────────────────
  await page.goto(BASE, { waitUntil: "networkidle2", timeout: 90000 });
  await waitText(page, "Globe Trotter");
  await shot(page, "01-home");
  ok("home renders", "title + mode cards visible");

  // ── 2. Time Attack: answer 3 questions ───────────────────
  await page.goto(`${BASE}/play?mode=time`, { waitUntil: "networkidle2", timeout: 90000 });
  await waitText(page, "Question 1", 60000);
  await sleep(2500); // let globe settle
  await shot(page, "02-timeattack-q1");
  for (let i = 0; i < 3; i++) await answerQuestion(page);
  const counted = await hasText(page, "3 answered");
  counted ? ok("time attack", "3 questions answered, counter updates") : fail("time attack", "counter mismatch");
  await shot(page, "03-timeattack-after3");

  // ── 3. Daily Challenge: play all 10, then re-visit ────────
  await page.goto(`${BASE}/daily`, { waitUntil: "networkidle2", timeout: 90000 });
  await waitText(page, "Question 1", 60000);
  await shot(page, "04-daily-q1");
  for (let i = 0; i < 10; i++) await answerQuestion(page);
  await waitText(page, "Daily complete", 15000);
  await shot(page, "05-daily-results");
  ok("daily challenge", "10 questions → results screen");
  await page.goto(`${BASE}/daily`, { waitUntil: "networkidle2", timeout: 60000 });
  await waitText(page, "You played today", 20000);
  ok("daily persistence", "revisit shows already-played card");
  await shot(page, "06-daily-replay");

  // ── 4. World Tour: choose home on the globe, fly somewhere ─
  await page.goto(`${BASE}/play?mode=tour`, { waitUntil: "networkidle2", timeout: 90000 });
  await waitText(page, "Choose your home country", 60000);
  await sleep(4000); // globe + geojson load
  await shot(page, "07-tour-choosehome");

  // click around the visible hemisphere until a country is selected
  const tryPoints = [
    [640, 330], [600, 360], [690, 300], [560, 300], [640, 260],
    [700, 380], [580, 420], [640, 420], [540, 350], [720, 330],
  ];
  let homeSet = false;
  for (const [x, y] of tryPoints) {
    await page.mouse.click(x, y);
    await sleep(700);
    if (await hasText(page, "Start here")) {
      homeSet = true;
      break;
    }
  }
  if (!homeSet) {
    fail("tour: pick home", "no country hit after 10 canvas clicks");
  } else {
    await shot(page, "08-tour-homepicked");
    await clickButton(page, "Start here");
    await waitText(page, "Tap a country", 15000);
    ok("tour: home set", "stamp granted, pick phase reached");

    // pick a destination
    let destSet = false;
    for (const [x, y] of tryPoints) {
      await page.mouse.click(x, y + 20);
      await sleep(700);
      if (await hasText(page, "Board flight")) {
        destSet = true;
        break;
      }
    }
    if (!destSet) {
      fail("tour: pick destination", "no destination hit");
    } else {
      await shot(page, "09-tour-destination");
      await clickButton(page, "Board flight");
      await waitText(page, "Question 1", 20000);
      ok("tour: boarding", "3-question round started");
      await shot(page, "10-tour-quiz");
      for (let i = 0; i < 3; i++) await answerQuestion(page);
      await sleep(800);
      const landed = await hasText(page, "ARRIVED");
      const turbulence = await hasText(page, "Tap a country");
      if (landed) {
        ok("tour: landed", "stamp card shown");
        await shot(page, "11-tour-stamped");
        await clickButton(page, "Continue journey");
      } else if (turbulence) {
        ok("tour: round resolved", "flight failed (turbulence) — heart lost as designed");
      } else {
        fail("tour: round resolution", "neither stamp nor pick phase");
      }
      await shot(page, "12-tour-after");
    }
  }

  // ── 5. Party Race: 2 players, one handoff + question ──────
  await page.goto(`${BASE}/party`, { waitUntil: "networkidle2", timeout: 90000 });
  await waitText(page, "Who's racing today", 60000);
  await shot(page, "13-party-setup");
  await clickButton(page, "Start the race");
  await waitText(page, "Pass the device to", 15000);
  await shot(page, "14-party-handoff");
  await clickButton(page, "show the question");
  await waitText(page, "Question", 15000);
  await shot(page, "15-party-question");
  await answerQuestion(page);
  const partyAdvanced = (await hasText(page, "Pass the device to")) || (await hasText(page, "wins!"));
  partyAdvanced ? ok("party race", "turn played, hand-off to next player") : fail("party race", "no handoff after answer");
  await shot(page, "16-party-after");

  // ── 6. Atlas: stamps + achievements + shop ────────────────
  await page.goto(`${BASE}/atlas`, { waitUntil: "networkidle2", timeout: 90000 });
  await waitText(page, "Passport", 30000);
  await sleep(1200);
  await shot(page, "17-atlas-passport");
  await clickButton(page, "Achievements");
  await sleep(600);
  const achUnlocked = await page.evaluate(() => document.body.innerText.match(/(\d+) of 20 unlocked/)?.[1] ?? "0");
  ok("atlas: achievements", `${achUnlocked} unlocked`);
  await shot(page, "18-atlas-achievements");
  await clickButton(page, "Duty-Free");
  await sleep(600);
  await clickButton(page, "30 mi"); // buy a 50/50
  await sleep(800);
  await shot(page, "19-atlas-shop");
  ok("atlas: shop", "purchase clicked");

  // ── 7. Persistence ────────────────────────────────────────
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem("globe-trotter-v1") ?? "null"));
  if (save && save.state) {
    const s = save.state;
    ok(
      "localStorage save",
      `miles=${s.miles} xp=${s.xp} stamps=${Object.keys(s.stamps ?? {}).length} answered=${s.stats?.answered} achievements=${Object.keys(s.achievements ?? {}).length}`,
    );
  } else {
    fail("localStorage save", "no save blob found");
  }

  // ── 8. Mobile viewport sanity ─────────────────────────────
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(BASE, { waitUntil: "networkidle2", timeout: 60000 });
  await waitText(page, "Globe Trotter");
  await shot(page, "20-home-mobile");
  ok("mobile viewport", "home renders at 390px");
} catch (e) {
  fail("script", e.message);
  await shot(page, "99-failure");
}

console.log("\n──── SUMMARY ────");
for (const r of results) console.log(r);
console.log(`\nPage errors (${errors.length}):`);
for (const e of errors.slice(0, 12)) console.log("  " + e);

await browser.close();
process.exit(results.some((r) => r.startsWith("FAIL")) ? 1 : 0);
