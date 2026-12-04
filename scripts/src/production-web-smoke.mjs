import assert from "node:assert/strict";
import { once } from "node:events";
import { createProductionServer } from "../../artifacts/atg-consulting/serve-production.mjs";
import { industryPath, industrySites } from "../../artifacts/api-server/src/lib/industrySites.ts";
import { marketingPaths } from "../../artifacts/api-server/src/lib/transformationMarketing.ts";

const server = createProductionServer().listen(0, "127.0.0.1");
await once(server, "listening");
const origin = "http://127.0.0.1:" + server.address().port;
try {
  const paths = [...marketingPaths, ...industrySites.map(industryPath)];
  for (const path of paths) {
    for (const url of [path, path + "/?audit=1"]) {
      const response = await fetch(origin + url);
      assert.equal(response.status, 200, url);
      const html = await response.text();
      assert.match(html, /<h1(?:\s|>)/, url);
      const canonical = html.match(/rel="canonical" href="([^"]+)"/)?.[1];
      assert.ok(canonical, url);
      assert.equal(new URL(canonical).pathname, path, url);
    }
  }

  for (const path of ["/services/missing", "/seo-aeo/missing/", "/guides/missing",
    "/website-design/missing", "/api/healthz", "/assets/missing.js"]) {
    assert.equal((await fetch(origin + path)).status, 404, path);
  }
  for (const path of ["/intake?audience=business", "/app", "/blog/future-published-post"]) {
    const response = await fetch(origin + path);
    assert.equal(response.status, 200, path);
    assert.match(await response.text(), /<div id="root">/);
  }
  const head = await fetch(origin + "/seo-aeo/", { method: "HEAD" });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");
  const homepage = await (await fetch(origin)).text();
  const asset = homepage.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
  assert.ok(asset);
  const js = await fetch(origin + asset);
  assert.equal(js.status, 200);
  assert.match(js.headers.get("content-type"), /javascript/);
  assert.match(js.headers.get("cache-control"), /immutable/);
  const sitemap = await fetch(origin + "/sitemap.xml");
  assert.equal(sitemap.status, 200);
  assert.match(sitemap.headers.get("content-type"), /xml/);
  assert.match(await sitemap.text(), /<loc>[^<]+\/seo-aeo<\/loc>/);
  console.log(`PASS: production entry point serves ${paths.length} prerendered routes, real marketing 404s, SPA deep links and assets.`);
} finally {
  server.close();
}
