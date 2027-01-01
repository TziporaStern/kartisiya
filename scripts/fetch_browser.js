// Download the lists that load inside the page (Kaspa, Gifta, Gold Card, Card-Shop) into raw/*.json.
// Runs a real browser (Playwright). If one source fails or comes back much smaller than before,
// the previous raw file is kept and the others still update.
// Connection failures are retried; a site that answers with a verification page is left alone (not retried or bypassed).
// Usage: node scripts/fetch_browser.js [--headed] [kaspa gifta goldcard cardshop]
//   --headed: visible browser window, for a run on a personal computer (see scripts/update_local.py)
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const HEADED = process.argv.includes("--headed");
const RETRY_WAITS = [30000, 90000];  // ms before the 2nd and 3rd attempts
const RAW = path.join(__dirname, "..", "raw");
const GOLDCARD_URL = "https://goldcard-gift.com/" + encodeURIComponent("רשתות-חדש") + "/";

// Kaspa: the page loads 24 businesses at a time from its API; click "עוד הטבות" until there are no more.
async function kaspa(page) {
  const pages = new Map();
  let total = null;
  page.on("response", async (r) => {
    if (!r.url().includes("/kaspa/businesses/active?") || !r.ok()) return;
    try { const d = await r.json(); pages.set(d.page, d.data); total = d.total; } catch {}
  });
  await page.goto("https://tomcheitora.org.il/kaspa", { waitUntil: "networkidle", timeout: 90000 });
  const more = page.getByRole("button", { name: "עוד הטבות" });
  for (let i = 0; i < 200; i++) {
    const have = [...pages.values()].reduce((n, a) => n + a.length, 0);
    if (total !== null && have >= total) break;
    if (!(await more.count())) break;
    const before = pages.size;
    await more.first().click();
    for (let t = 0; t < 40 && pages.size === before; t++) await page.waitForTimeout(250);
    if (pages.size === before) break;
  }
  return [...pages.keys()].sort((a, b) => a - b).flatMap((k) => pages.get(k));
}

// Gifta: the page reads the whole directory in one request.
async function gifta(page) {
  const resp = page.waitForResponse((r) => r.url().includes("/functions/v1/public-directory") && r.ok(), { timeout: 90000 });
  await page.goto("https://gifta.co.il/", { waitUntil: "domcontentloaded", timeout: 90000 });
  const d = await (await resp).json();
  return { stores: d.stores };  // pickupLocations (private homes) are not kept
}

// Text lines, first image and first link of each item.
const items = (page, sel) => page.$$eval(sel, (els) => els.map((e) => {
  const img = e.querySelector("img");
  const a = e.querySelector("a[href]");
  return {
    t: e.innerText.split("\n").map((s) => s.trim()).filter(Boolean),
    img: img ? img.currentSrc || img.src || "" : "",
    a: a ? a.getAttribute("href") : "",
  };
}));

// Gold Card: logo boxes with the chain name.
async function goldcard(page) {
  await page.goto(GOLDCARD_URL, { waitUntil: "networkidle", timeout: 90000 });
  await page.waitForSelector(".elementor-widget-image-box", { timeout: HEADED ? 180000 : 60000 });
  return (await items(page, ".elementor-widget-image-box")).filter((x) => x.t.length);
}

// Card-Shop: 60 stores per page; click "עוד חנויות" until the button disappears.
async function cardshop(page) {
  await page.goto("https://card-shop.co.il/stores/", { waitUntil: "networkidle", timeout: 90000 });
  const more = page.locator(".jet-filters-pagination__load-more");
  for (let i = 0; i < 100; i++) {
    if (!(await more.count()) || !(await more.first().isVisible())) break;
    const n = await page.locator(".e-loop-item").count();
    await more.first().click();
    await page.waitForFunction((n) => document.querySelectorAll(".e-loop-item").length > n, n, { timeout: 30000 }).catch(() => {});
    if ((await page.locator(".e-loop-item").count()) === n) break;
  }
  return items(page, ".e-loop-item");
}

const SOURCES = { kaspa, gifta, goldcard, cardshop };
const size = (d) => (Array.isArray(d) ? d.length : (d.stores || d.chains || []).length);

// The site shows a "verifying your request" page instead of its content.
// That page reloads itself, so a single read can land in the middle of a navigation: look a few times.
async function isVerification(page) {
  for (let i = 0; i < 12; i++) {
    const text = await page.evaluate(() => document.title + " " + (document.body ? document.body.innerText.slice(0, 500) : "")).catch(() => "");
    if (/מאמתים את הבקשה|just a moment|verifying (you|your)|captcha/i.test(text)) return true;
    await page.waitForTimeout(1000);
  }
  return false;
}

async function fetchSource(browser, name) {
  for (let i = 0; ; i++) {
    const page = await browser.newPage({ locale: "he-IL" });
    try {
      return await SOURCES[name](page);
    } catch (e) {
      const msg = String(e.message).split("\n")[0];
      if (await isVerification(page)) throw new Error("the site asks for verification; run scripts/update_local.py from a personal computer");
      if (i >= RETRY_WAITS.length || !/net::ERR_|NS_ERROR/.test(msg)) throw e;
      console.log(`${name}: ${msg}; trying again in ${RETRY_WAITS[i] / 1000}s`);
    } finally {
      await page.close();
    }
    await new Promise((r) => setTimeout(r, RETRY_WAITS[i]));
  }
}

(async () => {
  const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const names = args.length ? args : Object.keys(SOURCES);
  const browser = await chromium.launch({ headless: !HEADED });
  let failed = 0;
  const result = {};
  for (const name of names) {
    const file = path.join(RAW, `${name}.json`);
    let prev = 0;
    try { prev = size(JSON.parse(fs.readFileSync(file, "utf8"))); } catch {}
    try {
      const data = await fetchSource(browser, name);
      const n = size(data);
      if (!n || n < prev * 0.5) throw new Error(`only ${n} rows (previously ${prev})`);
      fs.writeFileSync(file, JSON.stringify(data), "utf8");
      result[name] = "ok";
      console.log(`${name}: ${n} (previously ${prev})`);
    } catch (e) {
      failed++;
      result[name] = "error";
      console.log(`::warning::${name}: not updated, keeping the previous list. ${String(e.message).split("\n")[0]}`);
    }
  }
  await browser.close();
  const rf = path.join(RAW, "result.json");
  let all = {};
  try { all = JSON.parse(fs.readFileSync(rf, "utf8")); } catch {}
  fs.writeFileSync(rf, JSON.stringify(Object.assign(all, result)), "utf8");
  if (failed === names.length) process.exit(1);
})();
