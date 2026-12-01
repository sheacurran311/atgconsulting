import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { marketingPage, marketingPaths } from "../../artifacts/api-server/src/lib/transformationMarketing.ts";
import { industryIntake, industryPath, industrySites } from "../../artifacts/api-server/src/lib/industrySites.ts";

const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../artifacts/atg-consulting");
const fromFrontend = createRequire(path.join(frontend, "package.json"));
const {preview} = await import(pathToFileURL(fromFrontend.resolve("vite")).href);
process.env.PORT ??= "4511";
process.env.BASE_PATH ??= "/";
const server = await preview({configFile: path.join(frontend, "vite.config.ts"), preview: {host: "127.0.0.1", port: 4511, strictPort: true}});
const origin = server.resolvedUrls.local[0].replace(/\/$/, "");
const browser = await chromium.launch({headless: true, ...(process.env.ATG_CHROMIUM_EXECUTABLE
  ? {executablePath: process.env.ATG_CHROMIUM_EXECUTABLE, args: ["--no-sandbox", "--disable-dev-shm-usage"]} : {})});
async function usePublicFixtures(page) {
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname.startsWith("/api/")) return route.fulfill({json: {}});
    return route.continue();
  });
}

async function swipeNext(page, track) {
  await track.scrollIntoViewIfNeeded();
  const bounds = await track.boundingBox();
  assert.ok(bounds);
  const y = Math.floor(bounds.y + Math.min(bounds.height / 2, 80));
  const client = await page.context().newCDPSession(page);
  try {
    await client.send("Input.dispatchTouchEvent", {type: "touchStart",
      touchPoints: [{x: Math.floor(bounds.x + .88 * bounds.width), y}]});
    for (const fraction of [.75, .59, .43, .27, .12]) {
      await client.send("Input.dispatchTouchEvent", {type: "touchMove",
        touchPoints: [{x: Math.floor(bounds.x + fraction * bounds.width), y}]});
    }
    await client.send("Input.dispatchTouchEvent", {type: "touchEnd", touchPoints: []});
  } finally {
    await client.detach();
  }
}

async function verifyMarketingInteractions() {
  const evidenceDir = process.env.ATG_MARKETING_EVIDENCE;
  if (evidenceDir) await mkdir(evidenceDir, {recursive: true});
  for (const viewport of [{width: 320, height: 700}, {width: 390, height: 844}, {width: 1440, height: 900}]) {
    const mobile = viewport.width < 500;
    const reducedMotion = viewport.width === 320;
    const page = await browser.newPage({viewport, hasTouch: mobile, isMobile: mobile,
      reducedMotion: reducedMotion ? "reduce" : "no-preference"});
    try {
      await usePublicFixtures(page);
      await page.goto(origin + "/", {waitUntil: "domcontentloaded"});
      const examples = page.getByRole("region", {name: "Project examples"});
      const exampleTrack = examples.locator(".marketing-slider-track");
      await examples.getByRole("heading", {name: "Website & brand"}).waitFor();
      if (evidenceDir && viewport.width !== 320) {
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({path: path.join(evidenceDir, "homepage-" + viewport.width + ".png")});
      }
      if (viewport.width === 390) {
        await swipeNext(page, exampleTrack);
      } else if (mobile) {
        await examples.getByRole("button", {name: "Next slide"}).tap();
      } else {
        await exampleTrack.press("ArrowRight");
      }
      await examples.getByRole("heading", {name: "Sales & marketing"}).waitFor();
      assert.equal(await examples.getByRole("heading", {name: "Website & brand"}).count(), 0);
      assert.equal(await exampleTrack.evaluate(element => getComputedStyle(element).scrollBehavior), reducedMotion ? "auto" : "smooth");
      const serviceSlider = page.getByRole("region", {name: "Service areas"});
      await serviceSlider.locator(".marketing-slider-track").press("End");
      const personal = serviceSlider.getByRole("link", {name: "Start a personal assessment"});
      await personal.waitFor();
      assert.equal(await personal.getAttribute("href"), "/intake?audience=personal");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);

      for (const pathname of ["/seo-aeo", "/seo-aeo/orthopedic-surgeons"]) {
        await page.goto(origin + pathname, {waitUntil: "domcontentloaded"});
        const approach = page.getByRole("region", {name: "Search visibility approach"});
        const stepTwo = marketingPage(pathname).sections[1].title;
        if (evidenceDir && viewport.width !== 320) {
          await approach.waitFor();
          if (pathname === "/seo-aeo") await page.locator("#search-scenario").waitFor();
          await page.evaluate(() => document.fonts.ready);
          await page.screenshot({path: path.join(evidenceDir, pathname.slice(1).replaceAll("/", "-") + "-" + viewport.width + ".png")});
        }
        await approach.getByRole("button", {name: "Next slide"}).click();
        await approach.getByRole("heading", {name: stepTwo}).waitFor();
        const intake = page.locator("main header a[href^='/intake']");
        assert.equal(await intake.getAttribute("href"), marketingPage(pathname).intake);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
        if (pathname === "/seo-aeo") {
          await page.getByRole("button", {name: "Updated service pages"}).click();
          await page.getByText("154 Google Search clicks", {exact: true}).waitFor();
          const evidence = page.locator(".marketing-content-change");
          if (reducedMotion) assert.equal(await evidence.evaluate(el => getComputedStyle(el).animationName), "none");
        }
      }
    } finally {
      await page.close();
    }
  }
  console.log("PASS: homepage and search sliders, native mobile swipe, tap, keyboard, reduced motion and intake links.");
}

async function verifyHomepageScroll() {
  const viewports = [
    {width: 390, height: 844}, {width: 768, height: 900},
    {width: 1280, height: 650}, {width: 1440, height: 900},
  ];
  for (const viewport of viewports) {
    const page = await browser.newPage({viewport, reducedMotion: "no-preference"});
    try {
      await usePublicFixtures(page);
      assert.equal((await page.goto(origin + "/", {waitUntil: "domcontentloaded"})).status(), 200);
      const section = page.locator("#growth-workflow");
      await section.waitFor();
      await page.evaluate(() => document.fonts.ready);
      const revealed = '[aria-label="Illustrative stage revealed"]';
      for (const [progress, count] of [[0, 0], [0.4, 2], [0.8, 4]]) {
        await section.evaluate((element, fraction) => {
          const bounds = element.getBoundingClientRect();
          window.scrollTo({top: bounds.top + scrollY + fraction * (bounds.height - innerHeight), behavior: "instant"});
        }, progress);
        await page.waitForFunction(({selector, count}) =>
          document.querySelectorAll(selector).length === count, {selector: revealed, count});
      }
      const cta = section.getByRole("link", {name: "Map my growth workflow"});
      assert.equal(await cta.getAttribute("href"), "/intake");
      const layout = await cta.evaluate(link => {
        const panel = link.closest("#growth-workflow").firstElementChild;
        return {
          containsLink: link.getBoundingClientRect().bottom <= panel.getBoundingClientRect().bottom + 1,
          hasPageOverflow: document.documentElement.scrollWidth > innerWidth + 1,
        };
      });
      assert.deepEqual(layout, {containsLink: true, hasPageOverflow: false}, `homepage at ${viewport.width}×${viewport.height}`);
      await cta.click({trial: true, timeout: 5000});
      const next = page.getByRole("heading", {name: "Try a better inquiry handoff"});
      await next.scrollIntoViewIfNeeded();
      const bounds = await next.boundingBox();
      assert.ok(bounds.y >= 0 && bounds.y < viewport.height, "next homepage section is reachable");
    } finally {
      await page.close();
    }
  }
  console.log("PASS: homepage scroll stages, intake link and next section with normal motion at 390×844, 768×900, 1280×650 and 1440×900.");
}

async function verifyPrerenderedRoutes() {
  assert.equal(marketingPaths.length, 30);
  const evidenceDir = process.env.ATG_MARKETING_EVIDENCE;
  if (evidenceDir) await mkdir(evidenceDir, {recursive: true});
  const publishedPacket = await readFile(path.join(frontend, "dist/public/collateral/atg-sales-packet.html"), "utf8");
  const targets = [...marketingPaths.map(url => ({url, cta: marketingPage(url).intake})),
    ...industrySites.map(site => ({url: industryPath(site), cta: industryIntake(site)}))];
  const knownLinks = new Set([...targets.map(({url}) => url), "/collateral/atg-sales-packet.html"]);
  for (const width of [390, 768, 1440]) {
    const page = await browser.newPage({viewport: {width, height: 900}, javaScriptEnabled: false, reducedMotion: "reduce"});
    const sitemapResponse = await page.request.get(origin + "/sitemap.xml");
    assert.equal(sitemapResponse.status(), 200);
    const sitemap = await sitemapResponse.text();
    const robots = await (await page.request.get(origin + "/robots.txt")).text();
    assert.match(robots, /Sitemap: .+\/sitemap\.xml/);
    const titles = new Set();
    const descriptions = new Set();
    for (const {url, cta} of targets) {
      const response = await page.goto(origin + url, {waitUntil: "domcontentloaded"});
      assert.equal(response.status(), 200, url);
      assert.equal(await page.locator("main h1").count(), 1, url);
      const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
      assert.equal(new URL(canonical).pathname, url);
      assert.ok(sitemap.includes("<loc>" + canonical + "</loc>"), url);
      assert.equal(await page.locator('meta[property="og:url"]').getAttribute("content"), canonical);
      const title = await page.title();
      const description = await page.locator('meta[name="description"]').getAttribute("content");
      assert.ok(title && description && !titles.has(title) && !descriptions.has(description), url);
      titles.add(title);
      descriptions.add(description);
      const data = JSON.parse(await page.locator('script[type="application/ld+json"]').last().textContent());
      assert.equal(data.url, canonical);
      if (url === "/seo-aeo" || url.startsWith("/seo-aeo/")) {
        for (const {title} of marketingPage(url).sections) {
          assert.equal(await page.getByRole("heading", {name: title, exact: true}).count(), 1, url + " static search evidence");
        }
      }
      const href = await page.locator("main a[href^='/intake']").first().getAttribute("href");
      assert.equal(href, cta);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, url + " overflow at " + width);
      for (const link of marketingPage(url)?.links ?? []) {
        assert.ok(knownLinks.has(link.href), link.href);
      }
      if (evidenceDir && ["/guides", "/portfolio"].includes(url)) {
        await page.screenshot({path: path.join(evidenceDir, url.slice(1) + "-" + width + ".png"), fullPage: true});
      }
      if (width === 390) {
        await page.keyboard.press("Tab");
        assert.equal(await page.evaluate(() => document.activeElement instanceof HTMLAnchorElement), true, url + " first focus");
      }
    }
    for (const prefix of ["/services", "/seo-aeo", "/website-design", "/guides"]) {
      assert.equal((await page.goto(origin + prefix + "/atg-qa-missing")).status(), 404);
    }
    const guide = await page.goto(origin + "/guides");
    assert.equal(guide.status(), 200);
    await page.getByRole("link", {name: "Print the illustrative ATG sales packet"}).click();
    assert.ok(page.url().endsWith("/collateral/atg-sales-packet.html"));
    const packet = await page.request.get(page.url());
    assert.equal(await packet.text(), publishedPacket);
    assert.equal(await page.locator("article").count(), 8);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
    if (width === 1440 && evidenceDir) await page.pdf({
      path: path.join(evidenceDir, "ATG_Consulting_Sales_Packet.pdf"), preferCSSPageSize: true, printBackground: true,
    });
    await page.close();
  }
  console.log("PASS: 30 transformation, guide and portfolio routes plus " + industrySites.length +
    " website-design routes at 390px, 768px, and 1440px with JavaScript disabled. Checked metadata, structured data, sitemap, intake hrefs, keyboard focus, overflow and route-family 404s.");
}

try {
  await verifyHomepageScroll();
  if (!process.argv.includes("--homepage-scroll")) {
    await verifyMarketingInteractions();
    if (!process.argv.includes("--marketing-interactions")) await verifyPrerenderedRoutes();
  }
} finally {
  await browser.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
