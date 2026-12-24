// Download the lists that load inside the page (Kaspa, Gifta, Gold Card, Card-Shop) into raw/*.json.
// Runs a real browser (Playwright). If one source fails or comes back much smaller than before,
// the previous raw file is kept and the others still update.
// Usage: node scripts/fetch_browser.js [kaspa gifta goldcard cardshop]
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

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
  await page.waitForSelector(".elementor-widget-image-box", { timeout: 60000 });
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

(async () => {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SOURCES);
  const browser = await chromium.launch();
  let failed = 0;
  for (const name of names) {
    const file = path.join(RAW, `${name}.json`);
    let prev = 0;
    try { prev = size(JSON.parse(fs.readFileSync(file, "utf8"))); } catch {}
    const page = await browser.newPage({ locale: "he-IL" });
    try {
      const data = await SOURCES[name](page);
      const n = size(data);
      if (!n || n < prev * 0.5) throw new Error(`only ${n} rows (previously ${prev})`);
      fs.writeFileSync(file, JSON.stringify(data), "utf8");
      console.log(`${name}: ${n} (previously ${prev})`);
    } catch (e) {
      failed++;
      console.log(`::warning::${name}: not updated, keeping the previous list. ${String(e.message).split("\n")[0]}`);
    } finally {
      await page.close();
    }
  }
  await browser.close();
  if (failed === names.length) process.exit(1);
})();
