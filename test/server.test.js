import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, stat, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { buildContentSecurityPolicy, createServer, formatUpdatedTime, summarizeClicks } from "../server.js";

const execFileAsync = promisify(execFile);

async function closeTestServer(testServer) {
  await new Promise((resolve, reject) => {
    testServer.close((error) => (error ? reject(error) : resolve()));
  });
  await testServer.flushAccessLogs();
}

describe("static website server", () => {
  let dataDir;
  let server;
  let baseUrl;

  before(async () => {
    dataDir = await mkdtemp(path.join(tmpdir(), "kost-clicks-"));
    server = createServer({ dataDir });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    await closeTestServer(server);
    await rm(dataDir, { recursive: true, force: true });
  });

  const postClick = (body, headers = {}) =>
    fetch(`${baseUrl}/api/click`, { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers });

  it("serves the homepage and existing page variants", async () => {
    for (const route of ["/", "/2.html", "/6.html"]) {
      const response = await fetch(`${baseUrl}${route}`);
      assert.equal(response.status, 200);
      assert.match(response.headers.get("content-type"), /text\/html/);
      assert.match(await response.text(), /Kost Tiga A/);
    }
  });

  it("shows both Athaya videos in every page variant", async () => {
    for (const variant of ["index.html", "2.html", "3.html", "4.html", "5.html", "6.html"]) {
      for (const route of [`/${variant}`, "/"]) {
        const response = await fetch(`${baseUrl}${route}`, { headers: { Cookie: `kost-variant=${variant}` } });
        const html = await response.text();
        const section = /<section class="property-video property-video--multiple" aria-labelledby="athaya-video-title">([\s\S]*?)<\/section>/.exec(html);
        assert.ok(section, `${route} (${variant})`);
        assert.match(section[1], /img\/athaya%201\.mp4/);
        assert.match(section[1], /https:\/\/www\.youtube-nocookie\.com\/embed\/cNSkzfIBBEY/);
        assert.match(response.headers.get("content-security-policy"), /frame-src[^;]*https:\/\/www\.youtube-nocookie\.com/);
      }
    }
  });

  it("serves scripts and supports byte ranges for the room video", async () => {
    const scriptResponse = await fetch(`${baseUrl}/counter.js`);
    assert.equal(scriptResponse.status, 200);
    assert.match(scriptResponse.headers.get("content-type"), /javascript/);

    const videoResponse = await fetch(`${baseUrl}/img/athaya%201.mp4`, {
      headers: { Range: "bytes=0-2" },
    });
    assert.equal(videoResponse.status, 206);
    assert.equal(videoResponse.headers.get("content-range"), "bytes 0-2/2596335");
    assert.equal((await videoResponse.arrayBuffer()).byteLength, 3);
  });

  it("serves the QRIS image linked in payment reminders", async () => {
    const response = await fetch(`${baseUrl}/img/QrisStatisAthaya%20Alya%20Andayani.png`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /image\/png/);
    const expected = await readFile(new URL("../img/QrisStatisAthaya%20Alya%20Andayani.png", import.meta.url));
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), expected);
  });

  it("does not expose server files or paths outside the site", async () => {
    for (const route of [
      "/server.js",
      "/SERVER.js",
      "/package.json",
      "/test/server.test.js",
      "/..%2fserver.js",
      "/.git/config",
    ]) {
      const response = await fetch(`${baseUrl}${route}`);
      assert.equal(response.status, 404, route);
    }
  });

  it("supports conditional requests with ETag", async () => {
    const first = await fetch(`${baseUrl}/2.html`);
    const etag = first.headers.get("etag");
    assert.ok(etag);
    assert.equal(first.headers.get("cache-control"), "no-cache");
    await first.arrayBuffer();

    const second = await fetch(`${baseUrl}/2.html`, { headers: { "If-None-Match": etag } });
    assert.equal(second.status, 304);
    assert.equal(second.headers.get("etag"), etag);
  });

  it("compresses text files and caches media for a week", async () => {
    for (const encoding of ["br", "gzip"]) {
      const response = await fetch(`${baseUrl}/2.html`, {
        headers: { "Accept-Encoding": encoding },
      });
      assert.equal(response.headers.get("content-encoding"), encoding);
      assert.equal(response.headers.get("vary"), "Accept-Encoding");
      assert.match(await response.text(), /Kost Tiga A/);
    }

    const plain = await fetch(`${baseUrl}/2.html`, { headers: { "Accept-Encoding": "identity" } });
    assert.equal(plain.headers.get("content-encoding"), null);
    await plain.arrayBuffer();

    const video = await fetch(`${baseUrl}/img/athaya%201.mp4`, { headers: { Range: "bytes=0-9" } });
    assert.equal(video.headers.get("cache-control"), "public, max-age=604800");
    assert.equal(video.headers.get("content-encoding"), null);
    await video.arrayBuffer();
  });

  it("sends security headers and a CSP without inline scripts on the homepage", async () => {
    const response = await fetch(`${baseUrl}/`, {
      headers: { "X-Forwarded-Proto": "https" },
    });
    await response.arrayBuffer();
    assert.equal(response.headers.get("x-frame-options"), "SAMEORIGIN");
    assert.equal(response.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
    assert.equal(response.headers.get("strict-transport-security"), "max-age=31536000");

    const csp = response.headers.get("content-security-policy");
    assert.match(csp, /default-src 'self'/);
    assert.match(csp, /frame-ancestors 'self'/);
    assert.match(csp, /script-src 'self'(;|$)/);

    const plain = await fetch(`${baseUrl}/2.html`);
    assert.equal(plain.headers.get("strict-transport-security"), null);
    await plain.arrayBuffer();
  });

  it("hashes only real inline scripts in the CSP", () => {
    const html = [
      "<script>alert(1)</script>",
      '<script type="application/ld+json">{"a":1}</script>',
      '<script src="x.js" defer></script>',
    ].join("\n");
    const hash = createHash("sha256").update("alert(1)").digest("base64");
    const csp = buildContentSecurityPolicy(html);
    assert.ok(csp.includes(`script-src 'self' 'sha256-${hash}'`));
    assert.equal(csp.match(/sha256-/g).length, 1);
  });

  it("serves the theme chosen for the visitor without client-side swapping", async () => {
    const indexHtml = await readFile(new URL("../index.html", import.meta.url), "utf8");
    const indexBody = indexHtml.slice(indexHtml.indexOf("<body"));

    const fresh = await fetch(`${baseUrl}/`);
    const setCookie = fresh.headers.get("set-cookie");
    assert.match(setCookie, /^kost-variant=(index|[2-6])\.html; Max-Age=31536000; Path=\/; HttpOnly; SameSite=Lax$/);
    assert.equal(fresh.headers.get("vary"), "Accept-Encoding, Cookie");
    assert.equal(fresh.headers.get("cache-control"), "private, no-cache");
    await fresh.arrayBuffer();

    const secure = await fetch(`${baseUrl}/`, { headers: { "X-Forwarded-Proto": "https" } });
    assert.match(secure.headers.get("set-cookie"), /; Secure$/);
    await secure.arrayBuffer();

    for (const variant of ["index.html", "2.html", "3.html", "4.html", "5.html", "6.html"]) {
      const response = await fetch(`${baseUrl}/`, { headers: { Cookie: `kost-variant=${variant}` } });
      const html = await response.text();
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("set-cookie"), null, variant);
      assert.ok(html.includes(`<html lang="id" data-variant="${variant}">`), variant);
      assert.ok(!html.includes("kost-tiga-a-page-variant"), variant);
      const stamp = /Terakhir diperbarui: <time datetime="[^"]*">[^<]*<\/time>/;
      assert.equal(html.slice(html.indexOf("<body")).replace(stamp, "T"), indexBody.replace(stamp, "T"), variant);
      assert.ok(html.includes("application/ld+json"), variant);

      const source = await readFile(new URL(`../${variant}`, import.meta.url), "utf8");
      const style = /<style[^>]*>([\s\S]*?)<\/style>/.exec(source)[1];
      assert.ok(html.includes(style), variant);
      assert.ok(html.includes(/<meta name="theme-color" content="[^"]*">/.exec(source)[0]), variant);
      for (const font of source.match(/<link\b[^>]*fonts\.googleapis\.com\/css2[^>]*>/g)) {
        assert.ok(html.includes(font), variant);
      }
      assert.equal(html.match(/fonts\.googleapis\.com\/css2/g).length, source.match(/fonts\.googleapis\.com\/css2/g).length);
    }

    const invalid = await fetch(`${baseUrl}/`, { headers: { Cookie: "kost-variant=../server.js" } });
    assert.match(invalid.headers.get("set-cookie"), /^kost-variant=(index|[2-6])\.html;/);
    await invalid.arrayBuffer();
  });

  it("revalidates and compresses the themed homepage per visitor", async () => {
    const cookie = { Cookie: "kost-variant=4.html" };
    const first = await fetch(`${baseUrl}/index.html`, { headers: { ...cookie, "Accept-Encoding": "br" } });
    assert.equal(first.headers.get("content-encoding"), "br");
    const etag = first.headers.get("etag");
    assert.match(await first.text(), /data-variant="4\.html"/);

    const cached = await fetch(`${baseUrl}/`, { headers: { ...cookie, "If-None-Match": etag } });
    assert.equal(cached.status, 304);

    const other = await fetch(`${baseUrl}/`, { headers: { Cookie: "kost-variant=5.html", "If-None-Match": etag } });
    assert.equal(other.status, 200);
    await other.arrayBuffer();

    const head = await fetch(`${baseUrl}/`, { method: "HEAD", headers: cookie });
    assert.equal(head.status, 200);
    assert.equal((await head.arrayBuffer()).byteLength, 0);

    assert.equal((await fetch(`${baseUrl}/`, { method: "POST" })).status, 405);
  });

  it("keeps print pages working without CSP and covers error responses", async () => {
    const poster = await fetch(`${baseUrl}/poster.html`);
    assert.equal(poster.headers.get("content-security-policy"), null);
    assert.equal(poster.headers.get("x-frame-options"), "SAMEORIGIN");
    await poster.arrayBuffer();

    const missing = await fetch(`${baseUrl}/missing.html`);
    assert.equal(missing.status, 404);
    assert.equal(missing.headers.get("x-frame-options"), "SAMEORIGIN");
  });

  it("includes SEO metadata, structured data, FAQ parity, and optimized images across variants", async () => {
    for (const route of ["/", "/2.html", "/3.html", "/4.html", "/5.html", "/6.html"]) {
      const response = await fetch(`${baseUrl}${route}`);
      assert.equal(response.status, 200, route);
      const html = await response.text();

      const h1Matches = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
      assert.equal(h1Matches.length, 1, `${route} h1 count`);
      const h1Text = h1Matches[0][1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      assert.match(h1Text, /Jatimakmur/, route);
      assert.match(h1Text, /Pondok Gede Bekasi/, route);

      const titleMatch = /<title>([^<]+)<\/title>/i.exec(html);
      assert.ok(titleMatch, `${route} title`);
      assert.ok(titleMatch[1].length >= 50 && titleMatch[1].length <= 60, `${route} title length ${titleMatch[1].length}`);

      const descMatch = /<meta name="description" content="([^"]+)"/i.exec(html);
      assert.ok(descMatch, `${route} description`);
      assert.ok(descMatch[1].length >= 145 && descMatch[1].length <= 160, `${route} description length ${descMatch[1].length}`);

      const jsonLdMatch = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/i.exec(html);
      assert.ok(jsonLdMatch, `${route} json-ld`);
      const schema = JSON.parse(jsonLdMatch[1]);
      const graph = schema["@graph"];
      assert.ok(Array.isArray(graph), `${route} @graph`);
      assert.ok(graph.some((node) => node["@type"] === "WebSite"), `${route} WebSite`);

      const businesses = graph.filter((node) => node["@type"] === "LodgingBusiness");
      assert.equal(businesses.length, 2, `${route} LodgingBusiness count`);
      for (const biz of businesses) {
        assert.match(biz.address?.streetAddress ?? "", /Pondok Gede/, route);
        assert.ok(biz.aggregateRating?.ratingValue, route);
      }

      const faqNode = graph.find((node) => node["@type"] === "FAQPage");
      assert.ok(faqNode && Array.isArray(faqNode.mainEntity) && faqNode.mainEntity.length === 5, `${route} FAQPage`);
      const summaries = [...html.matchAll(/<details class="faq-item">\s*<summary>([^<]+)<\/summary>/gi)].map((m) => m[1].trim());
      assert.deepEqual(summaries, faqNode.mainEntity.map((q) => q.name), `${route} FAQ summary parity`);

      assert.match(html, /<img src="img\/athaya\/1\.jpg"[^>]*loading="eager"[^>]*fetchpriority="high"/, `${route} 1.jpg priority`);
      for (let i = 2; i <= 9; i += 1) {
        const slideImg = new RegExp(`<img src="img/athaya/${i}\\.jpg"[^>]*loading="lazy"[^>]*fetchpriority="low"`);
        assert.match(html, slideImg, `${route} ${i}.jpg priority`);
      }
    }

    for (let i = 1; i <= 9; i += 1) {
      const info = await stat(new URL(`../img/athaya/${i}.jpg`, import.meta.url));
      assert.ok(info.size < 102400, `img/athaya/${i}.jpg size ${info.size} must be < 102400 bytes`);
    }
  });

  it("records valid WhatsApp clicks and rejects invalid ones", async () => {
    const ok = await postClick({ target: "alya", page: "3.html", slot: "mobile-bar" });
    assert.equal(ok.status, 204);

    const sameOrigin = await postClick(
      { target: "athaya", page: "index.html", slot: "kontak" },
      { Origin: baseUrl },
    );
    assert.equal(sameOrigin.status, 204);

    const lines = (await readFile(path.join(dataDir, "clicks.jsonl"), "utf8")).trim().split("\n");
    assert.equal(lines.length, 2);
    const entry = JSON.parse(lines[0]);
    assert.deepEqual(Object.keys(entry).sort(), ["page", "slot", "target", "ts"]);
    assert.equal(entry.target, "alya");

    const invalid = [
      { target: "other", page: "index.html", slot: "kontak" },
      { target: "alya", page: "../etc/passwd", slot: "kontak" },
      { target: "alya", page: "index.html", slot: "<script>" },
      { target: "alya", page: "index.html" },
    ];
    for (const body of invalid) {
      assert.equal((await postClick(body)).status, 400, JSON.stringify(body));
    }
    assert.equal((await postClick("not json")).status, 400);

    const foreign = await postClick(
      { target: "alya", page: "index.html", slot: "kontak" },
      { Origin: "https://evil.example" },
    );
    assert.equal(foreign.status, 403);

    const tooLarge = await postClick({ target: "alya", page: "index.html", slot: "kontak", pad: "x".repeat(2000) }).catch(
      () => ({ status: 413 }),
    );
    assert.equal(tooLarge.status, 413);

    const wrongMethod = await fetch(`${baseUrl}/api/click`);
    assert.equal(wrongMethod.status, 405);
    assert.equal(wrongMethod.headers.get("allow"), "POST");

    const finalLines = (await readFile(path.join(dataDir, "clicks.jsonl"), "utf8")).trim().split("\n");
    assert.equal(finalLines.length, 2);
  });

  it("limits click submissions per minute", async () => {
    let limited = 0;
    for (let i = 0; i < 130; i += 1) {
      const response = await postClick({ target: "athaya", page: "2.html", slot: "pilihan" });
      if (response.status === 429) limited += 1;
    }
    assert.ok(limited > 0);
  });

  it("reports room availability from the CLI and ignores bad data", async () => {
    const empty = await fetch(`${baseUrl}/api/rooms`);
    assert.equal(empty.status, 200);
    assert.deepEqual(await empty.json(), {});

    const env = { ...process.env, DATA_DIR: dataDir };
    const script = fileURLToPath(new URL("../scripts/rooms.js", import.meta.url));
    await execFileAsync(process.execPath, [script, "alya", "ac", "2"], { env });
    await execFileAsync(process.execPath, [script, "alya", "nonac", "0"], { env });
    await execFileAsync(process.execPath, [script, "athaya", "ac", "1"], { env });
    await assert.rejects(execFileAsync(process.execPath, [script, "alya", "ac", "-1"], { env }));
    await assert.rejects(execFileAsync(process.execPath, [script, "alya", "2"], { env }));
    await assert.rejects(execFileAsync(process.execPath, [script, "other", "ac", "1"], { env }));

    const response = await fetch(`${baseUrl}/api/rooms`);
    const rooms = await response.json();
    assert.equal(response.headers.get("cache-control"), "no-cache");
    assert.deepEqual({ alya: rooms.alya, athaya: rooms.athaya }, { alya: { ac: 2, nonac: 0 }, athaya: { ac: 1 } });
    assert.ok(!Number.isNaN(Date.parse(rooms.updatedAt)));

    await writeFile(
      path.join(dataDir, "rooms.json"),
      JSON.stringify({ alya: { ac: "x", nonac: -3 }, athaya: { ac: 500, available: 4 } }),
    );
    assert.deepEqual(await (await fetch(`${baseUrl}/api/rooms`)).json(), {});

    assert.equal((await fetch(`${baseUrl}/api/rooms`, { method: "POST" })).status, 405);
    await rm(path.join(dataDir, "rooms.json"));
  });

  it("summarizes clicks per day in WIB and ignores malformed lines", () => {
    const now = new Date("2026-10-25T10:00:00Z");
    const text = [
      JSON.stringify({ ts: "2026-10-25T09:00:00Z", target: "alya", page: "2.html", slot: "hero" }),
      JSON.stringify({ ts: "2026-10-24T05:00:00Z", target: "alya", page: "2.html", slot: "hero" }),
      JSON.stringify({ ts: "2026-10-10T01:00:00Z", target: "athaya", page: "index.html", slot: "footer" }),
      "not json",
      JSON.stringify({ ts: "bad", target: "alya", page: "2.html", slot: "hero" }),
      "",
    ].join("\n");
    const summary = summarizeClicks(text, now);
    assert.equal(summary.total, 3);
    assert.equal(summary.today, 1);
    assert.equal(summary.last7, 2);
    assert.deepEqual(summary.days, { "2026-10-25": 1, "2026-10-24": 1, "2026-10-10": 1 });
    assert.deepEqual(summary.target, { alya: 2, athaya: 1 });
  });

  it("serves a single dashboard with the admin secret", async () => {
    const secret = "s3cret-value";
    const statsDir = await mkdtemp(path.join(tmpdir(), "kost-stats-"));
    const statsServer = createServer({ dataDir: statsDir, adminSecret: secret });
    await new Promise((resolve) => statsServer.listen(0, "127.0.0.1", resolve));
    const url = `http://127.0.0.1:${statsServer.address().port}/admin`;
    const dashUrl = `http://127.0.0.1:${statsServer.address().port}/dashboard`;
    try {
      await writeFile(
        path.join(statsDir, "clicks.jsonl"),
        `${JSON.stringify({ ts: new Date().toISOString(), target: "alya", page: "2.html", slot: "<b>x</b>" })}\n`,
      );
      await writeFile(path.join(statsDir, "visitors.json"), JSON.stringify({ count: 77 }));

      assert.equal((await fetch(url)).status, 404);
      assert.equal((await fetch(url, { headers: { "X-Admin-Secret": "wrong" } })).status, 404);

      const ok = await fetch(url, { headers: { "X-Admin-Secret": secret } });
      const okDash = await fetch(dashUrl, { headers: { "X-Admin-Secret": secret } });
      assert.equal(ok.status, 200);
      assert.equal(okDash.status, 200);
      const html = await ok.text();
      assert.equal(ok.status, 200);
      assert.equal(ok.headers.get("cache-control"), "no-store");
      assert.match(html, /<strong>77<\/strong><span>Pengunjung unik<\/span>/);
      assert.match(html, /<strong>1<\/strong><span>Total klik WhatsApp<\/span>/);
      assert.match(html, /href="\/admin#logs"/);
      assert.match(html, /href="\/admin#stats"/);
      assert.match(html, /href="\/admin#rooms"/);
      assert.match(html, /id="logs"/);
      assert.match(html, /id="stats"[^>]* hidden/);
      assert.match(html, /id="rooms"[^>]* hidden/);
      assert.match(html, /viewport-fit=cover/);
      assert.match(html, /@media \(max-width:880px\)/);
      assert.match(html, /cell\.dataset\.label=label/);
      assert.match(ok.headers.get("content-security-policy"), /font-src https:\/\/fonts\.gstatic\.com/);
      assert.ok(!html.includes("<b>x</b>"));
      assert.equal((await fetch(url, { method: "POST", headers: { "X-Admin-Secret": secret } })).status, 403);
      for (const [route, location] of [
        ["/admin/logs", "/admin#logs"],
        ["/admin/stats", "/admin#stats"],
        ["/admin/kamar", "/admin#rooms"],
      ]) {
        const legacy = await fetch(`${url.replace("/admin", "")}${route}`, {
          redirect: "manual",
          headers: { "X-Admin-Secret": secret },
        });
        assert.equal(legacy.status, 308, route);
        assert.equal(legacy.headers.get("location"), location);
      }
      assert.equal((await fetch(`${url.replace("/admin", "")}/admin-logs.html`)).status, 404);
    } finally {
      await closeTestServer(statsServer);
      await rm(statsDir, { recursive: true, force: true });
    }

    assert.equal((await fetch(`${baseUrl}/admin`, { headers: { "X-Admin-Secret": "" } })).status, 503);
  });

  it("supports dashboard login and logout with revocable sessions", async () => {
    const password = "a-strong-test-password";
    const logsDir = await mkdtemp(path.join(tmpdir(), "kost-admin-logs-"));
    const logsServer = createServer({ dataDir: logsDir, adminUser: "admin", adminPassword: password });
    await new Promise((resolve) => logsServer.listen(0, "127.0.0.1", resolve));
    const origin = `http://127.0.0.1:${logsServer.address().port}`;
    try {
      const unauthenticated = await fetch(`${origin}/admin`);
      assert.equal(unauthenticated.status, 200);
      assert.match(await unauthenticated.text(), /name="username"/);

      const unauthenticatedDash = await fetch(`${origin}/dashboard`);
      assert.equal(unauthenticatedDash.status, 200);
      assert.match(await unauthenticatedDash.text(), /name="username"/);

      const login = await fetch(`${origin}/admin`, {
        method: "POST",
        redirect: "manual",
        headers: { Origin: origin, "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ username: "admin", password }),
      });
      assert.equal(login.status, 303);
      const cookie = login.headers.get("set-cookie").split(";")[0];

      const page = await fetch(`${origin}/admin`, { headers: { Cookie: cookie } });
      assert.equal(page.status, 200);
      assert.equal(page.headers.get("cache-control"), "no-store");
      const html = await page.text();
      assert.match(html, /Log akses/);
      assert.match(html, /<button type="submit">Keluar<\/button>/);

      const roomUpdate = await fetch(`${origin}/admin`, {
        method: "POST",
        redirect: "manual",
        headers: { Cookie: cookie, Origin: origin, "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ "alya-ac": "2", "alya-nonac": "0" }),
      });
      assert.equal(roomUpdate.status, 303);
      assert.equal(roomUpdate.headers.get("location"), "/admin?saved=1#rooms");
      const rooms = JSON.parse(await readFile(path.join(logsDir, "rooms.json"), "utf8"));
      assert.deepEqual(rooms.alya, { ac: 2, nonac: 0 });

      const home = await fetch(origin, { headers: { "User-Agent": "TestBrowser/1.0" } });
      assert.equal(home.status, 200);
      await home.arrayBuffer();

      for (const route of ["/admin/logs", "/admin/stats", "/admin/kamar"]) {
        const legacy = await fetch(`${origin}${route}`, { headers: { Cookie: cookie }, redirect: "manual" });
        assert.equal(legacy.status, 308);
        assert.match(legacy.headers.get("location"), /^\/admin#/);
      }

      const logResponse = await fetch(`${origin}/admin?data=logs`, { headers: { Cookie: cookie } });
      assert.equal(logResponse.status, 200);
      const entries = await logResponse.json();
      assert.ok(entries.some((entry) => entry.path === "/" && entry.status === 200 && entry.userAgent === "TestBrowser/1.0"));
      assert.ok(entries.some((entry) => entry.path === "/admin" && entry.status === 200));
      assert.ok((await readFile(path.join(logsDir, "access.jsonl"), "utf8")).includes("/admin"));

      const logout = await fetch(`${origin}/admin`, {
        method: "POST",
        redirect: "manual",
        headers: { Cookie: cookie, Origin: origin, "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ action: "logout" }),
      });
      assert.equal(logout.status, 303);
      assert.match(logout.headers.get("set-cookie"), /Max-Age=0/);
      assert.equal((await fetch(`${origin}/admin`, { headers: { Cookie: cookie } })).status, 200);
      assert.equal((await fetch(`${origin}/admin?data=logs`, { headers: { Cookie: cookie } })).status, 401);
    } finally {
      await closeTestServer(logsServer);
      await rm(logsDir, { recursive: true, force: true });
    }
  });

  it("lets the admin update room availability through a protected form", async () => {
    const secret = "form-secret";
    const formDir = await mkdtemp(path.join(tmpdir(), "kost-form-"));
    const formServer = createServer({ dataDir: formDir, adminSecret: secret });
    await new Promise((resolve) => formServer.listen(0, "127.0.0.1", resolve));
    const host = `127.0.0.1:${formServer.address().port}`;
    const url = `http://${host}/admin`;
    const auth = { "X-Admin-Secret": secret };
    const post = (body, headers = {}) =>
      fetch(url, {
        method: "POST",
        redirect: "manual",
        headers: { ...auth, "Content-Type": "application/x-www-form-urlencoded", ...headers },
        body,
      });
    try {
      assert.equal((await fetch(url)).status, 404);
      assert.equal((await fetch(url, { method: "POST", body: "alya-ac=1" })).status, 404);

      const form = await fetch(url, { headers: auth });
      assert.equal(form.status, 200);
      assert.match(await form.text(), /name="alya-ac"/);

      assert.equal((await post("alya-ac=2", { Origin: "https://evil.example" })).status, 403);
      assert.equal((await post("alya-ac=2", { Origin: "null" })).status, 403);
      assert.equal((await post("alya-ac=2", { Origin: "null", "Sec-Fetch-Site": "cross-site" })).status, 403);
      assert.equal((await post("alya-ac=2", { Origin: "null", "Sec-Fetch-Site": "same-origin" })).status, 303);
      assert.equal((await post("alya-ac=abc", { Origin: `http://${host}` })).status, 400);
      assert.equal((await post("alya-ac=100", { Origin: `http://${host}` })).status, 400);
      const tooLarge = await post("a=" + "x".repeat(3000), { Origin: `http://${host}` }).catch(() => null);
      assert.ok(tooLarge === null || tooLarge.status === 413);

      const saved = await post("alya-ac=2&alya-nonac=0&athaya-ac=&athaya-nonac=5", { Origin: `http://${host}` });
      assert.equal(saved.status, 303);
      assert.equal(saved.headers.get("location"), "/admin?saved=1#rooms");

      const rooms = JSON.parse(await readFile(path.join(formDir, "rooms.json"), "utf8"));
      assert.deepEqual({ alya: rooms.alya, athaya: rooms.athaya }, { alya: { ac: 2, nonac: 0 }, athaya: { nonac: 5 } });

      const again = await fetch(`${url}?saved=1`, { headers: auth });
      const html = await again.text();
      assert.match(html, /Tersimpan/);
      assert.match(html, /name="alya-ac" value="2"/);
      assert.match(html, /name="athaya-ac" value=""/);

      await post("alya-ac=1", { Origin: `http://${host}` });
      const updated = JSON.parse(await readFile(path.join(formDir, "rooms.json"), "utf8"));
      assert.deepEqual(updated.alya, { ac: 1, nonac: 0 });
    } finally {
      await closeTestServer(formServer);
      await rm(formDir, { recursive: true, force: true });
    }
  });

  it("formats the update time in WIB", () => {
    assert.deepEqual(formatUpdatedTime(new Date("2026-10-25T09:08:05Z")), {
      iso: "2026-10-25T16:08:05+07:00",
      label: "25 Oktober 2026, 16:08:05 WIB",
    });
    assert.equal(formatUpdatedTime(new Date("2026-12-31T17:30:00Z")).label, "1 Januari 2027, 00:30:00 WIB");
  });

  it("stamps the homepage with the newest of page and room data times", async () => {
    const stampDir = await mkdtemp(path.join(tmpdir(), "kost-stamp-"));
    const stampServer = createServer({ dataDir: stampDir });
    await new Promise((resolve) => stampServer.listen(0, "127.0.0.1", resolve));
    const url = `http://127.0.0.1:${stampServer.address().port}/`;
    const cookie = { Cookie: "kost-variant=2.html" };
    try {
      const pageTime = Math.max(
        (await stat(new URL("../index.html", import.meta.url))).mtimeMs,
        (await stat(new URL("../2.html", import.meta.url))).mtimeMs,
      );
      const before = await (await fetch(url, { headers: cookie })).text();
      assert.ok(before.includes(`datetime="${formatUpdatedTime(new Date(pageTime)).iso}"`));

      const future = new Date(Math.max(Date.now(), pageTime) + 3_600_000);
      await writeFile(path.join(stampDir, "rooms.json"), JSON.stringify({ alya: { ac: 1 } }));
      await utimes(path.join(stampDir, "rooms.json"), future, future);
      const response = await fetch(url, { headers: cookie });
      const after = await response.text();
      assert.ok(after.includes(`datetime="${formatUpdatedTime(future).iso}"`));
      assert.ok(after.includes(formatUpdatedTime(future).label));
      assert.equal(new Date(response.headers.get("last-modified")).getTime(), Math.floor(future.getTime() / 1000) * 1000);
    } finally {
      await closeTestServer(stampServer);
      await rm(stampDir, { recursive: true, force: true });
    }
  });

  it("does not expose the data and scripts directories", async () => {
    for (const route of ["/data/clicks.jsonl", "/scripts/clicks.js"]) {
      assert.equal((await fetch(`${baseUrl}${route}`)).status, 404, route);
    }
    const tracker = await fetch(`${baseUrl}/wa-track.js`);
    assert.equal(tracker.status, 200);
    await tracker.arrayBuffer();
  });

  it("counts unique visitors, persists the count, and rejects bad requests", async () => {
    const initial = await (await fetch(`${baseUrl}/api/visitors`)).json();
    assert.equal(initial.value, 0);

    const hits = await Promise.all(
      Array.from({ length: 10 }, () => fetch(`${baseUrl}/api/visitors`, { method: "POST" }).then((r) => r.json())),
    );
    assert.deepEqual(hits.map((h) => h.value).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

    const read = await fetch(`${baseUrl}/api/visitors`);
    assert.equal(read.headers.get("cache-control"), "no-store");
    assert.equal((await read.json()).value, 10);

    const foreign = await fetch(`${baseUrl}/api/visitors`, { method: "POST", headers: { Origin: "https://evil.example" } });
    assert.equal(foreign.status, 403);
    assert.equal((await fetch(`${baseUrl}/api/visitors`, { method: "DELETE" })).status, 405);

    const restarted = createServer({ dataDir });
    await new Promise((resolve) => restarted.listen(0, "127.0.0.1", resolve));
    try {
      const url = `http://127.0.0.1:${restarted.address().port}/api/visitors`;
      assert.equal((await (await fetch(url)).json()).value, 10);
      assert.equal((await (await fetch(url, { method: "POST" })).json()).value, 11);
    } finally {
      await closeTestServer(restarted);
    }

    let limited = 0;
    for (let i = 0; i < 70; i += 1) {
      if ((await fetch(`${baseUrl}/api/visitors`, { method: "POST" })).status === 429) limited += 1;
    }
    assert.ok(limited > 0);
  });

  it("returns explicit errors for missing files and unsupported methods", async () => {
    const missingResponse = await fetch(`${baseUrl}/missing.html`);
    assert.equal(missingResponse.status, 404);
    assert.match(missingResponse.headers.get("content-type"), /text\/html/);
    const missingHtml = await missingResponse.text();
    assert.match(missingHtml, /Halaman Tidak Ditemukan/);
    assert.match(missingHtml, /url=\//);

    const methodResponse = await fetch(baseUrl, { method: "POST" });
    assert.equal(methodResponse.status, 405);
    assert.equal(methodResponse.headers.get("allow"), "GET, HEAD");
  });

  it("serves registration page, handles submissions, protects uploads, and exports CSV", async () => {
    // 1. GET /daftar
    const getDaftar = await fetch(`${baseUrl}/daftar`);
    assert.equal(getDaftar.status, 200);
    assert.match(getDaftar.headers.get("content-type"), /text\/html/);
    assert.ok(getDaftar.headers.get("content-security-policy"));
    const html = await getDaftar.text();
    assert.match(html, /Registrasi/);
    assert.match(html, /Kost Putri: Athaya/);
    assert.match(html, /Kost Putri: Alya/);

    // 2. GET /formulir redirects to /daftar
    const redirectRes = await fetch(`${baseUrl}/formulir`, { redirect: "manual" });
    assert.equal(redirectRes.status, 301);
    assert.equal(redirectRes.headers.get("location"), "/daftar");

    // 3. Validation rejection for invalid data
    const invalidRes = await fetch(`${baseUrl}/daftar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName: "Syifa" }),
    });
    assert.equal(invalidRes.status, 400);
    const invalidJson = await invalidRes.json();
    assert.equal(invalidJson.ok, false);

    // 4. Valid submission matching the user's sample database row
    // Sample fake 1x1 pixel base64 jpeg
    const fakeKtpBase64 = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";
    const postRes = await fetch(`${baseUrl}/daftar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kost: "Kost Putri: Alya",
        fullName: "Syifa Kamila",
        nik: "3502104110000001",
        address: "Ponorogo, jawa timur",
        phone: "085843583117",
        guardianName: "Sukarman",
        guardianPhone: "085843583117",
        vehicle: "Kendaraan Roda Dua / Motor",
        ktpImage: fakeKtpBase64,
        agreement: true,
      }),
    });
    assert.equal(postRes.status, 200);
    const postJson = await postRes.json();
    assert.equal(postJson.ok, true);
    assert.equal(postJson.managerPhone, "628990004926");
    assert.match(postJson.whatsappUrl, /wa\.me\/628990004926/);
    const alyaWaText = new URL(postJson.whatsappUrl).searchParams.get("text");
    assert.ok(alyaWaText.startsWith("Halo Pengelola Kost Putri: Alya,\nSaya sudah mengisi formulir pendaftaran penghuni baru:"));
    assert.doesNotMatch(alyaWaText, /Kost Tiga A|Bu Athaya|Mbak Alya/);

    const athayaRes = await fetch(`${baseUrl}/daftar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kost: "Kost Putri: Athaya",
        fullName: "Fakhrina Test",
        nik: "3502104110000002",
        address: "Jl. Monitor No. 9, Bekasi",
        phone: "0816904926",
        guardianName: "Wali Test",
        guardianPhone: "0816904927",
        vehicle: "Tidak Membawa Kendaraan",
        ktpImage: fakeKtpBase64,
        agreement: true,
      }),
    });
    assert.equal(athayaRes.status, 200);
    const athayaJson = await athayaRes.json();
    const athayaWaText = new URL(athayaJson.whatsappUrl).searchParams.get("text");
    assert.ok(athayaWaText.startsWith("Halo Pengelola Kost Putri: Athaya,\nSaya sudah mengisi formulir pendaftaran penghuni baru:"));
    assert.doesNotMatch(athayaWaText, /Kost Tiga A|Bu Athaya|Mbak Alya/);

    // 4b. PDF pendaftaran berisi PII dan harus dilindungi
    const publicPdfRes = await fetch(`${baseUrl}/daftar/pdf/${postJson.id}-bukti.pdf`);
    assert.ok(publicPdfRes.status === 401 || publicPdfRes.status === 503);

    // 5. Upload protection
    const ktpFilename = `${postJson.id}-ktp.jpg`;
    const pdfFilename = `${postJson.id}-bukti.pdf`;
    const unauthKtp = await fetch(`${baseUrl}/admin/uploads/${ktpFilename}`);
    assert.ok(unauthKtp.status === 401 || unauthKtp.status === 503);

    // 6. Access upload with admin secret
    const adminServer = createServer({ dataDir, adminSecret: "secret-key" });
    await new Promise((resolve) => adminServer.listen(0, "127.0.0.1", resolve));
    try {
      const adminBaseUrl = `http://127.0.0.1:${adminServer.address().port}`;
      const authKtp = await fetch(`${adminBaseUrl}/admin/uploads/${ktpFilename}`, {
        headers: { "X-Admin-Secret": "secret-key" },
      });
      assert.equal(authKtp.status, 200);
      assert.equal(authKtp.headers.get("content-type"), "image/jpeg");

      const authPdf = await fetch(`${adminBaseUrl}/admin/uploads/${pdfFilename}`, {
        headers: { "X-Admin-Secret": "secret-key" },
      });
      assert.equal(authPdf.status, 200);
      assert.match(authPdf.headers.get("content-type"), /application\/pdf/);

      const protectedPdf = await fetch(`${adminBaseUrl}/daftar/pdf/${pdfFilename}`, {
        headers: { "X-Admin-Secret": "secret-key" },
      });
      assert.equal(protectedPdf.status, 200);
      assert.match(protectedPdf.headers.get("content-type"), /application\/pdf/);

      // 7. Verify registrations CSV export
      const csvRes = await fetch(`${adminBaseUrl}/admin?data=registrations_csv`, {
        headers: { "X-Admin-Secret": "secret-key" },
      });
      assert.equal(csvRes.status, 200);
      assert.match(csvRes.headers.get("content-type"), /text\/csv/);
      const csvText = await csvRes.text();
      assert.match(csvText, /Syifa Kamila/);
      assert.match(csvText, /'3502104110000001/);
      assert.match(csvText, /Kost Putri: Alya/);
      assert.match(csvText, /bukti\.pdf/);

      // 8. Verify /admin does not include duplicate #registrations (handled by /dashboard)
      const dashRes = await fetch(`${adminBaseUrl}/admin`, {
        headers: { "X-Admin-Secret": "secret-key" },
      });
      assert.equal(dashRes.status, 200);
      const dashHtml = await dashRes.text();
      assert.match(dashHtml, /id="logs"/);
      assert.match(dashHtml, /id="stats"/);
      assert.match(dashHtml, /id="rooms"/);
      assert.doesNotMatch(dashHtml, /id="registrations"/);
    } finally {
      await closeTestServer(adminServer);
    }
  });

  it("serves React dashboard SPA when serveDashboardSpa is enabled", async () => {
    const spaServer = createServer({ serveDashboardSpa: true });
    await new Promise((resolve) => spaServer.listen(0, "127.0.0.1", resolve));
    try {
      const origin = `http://127.0.0.1:${spaServer.address().port}`;
      const redirectRes = await fetch(`${origin}/dashboard`, { redirect: "manual" });
      assert.equal(redirectRes.status, 301);
      assert.equal(redirectRes.headers.get("location"), "/dashboard/");

      const pageRes = await fetch(`${origin}/dashboard/`);
      assert.equal(pageRes.status, 200);
      const html = await pageRes.text();
      assert.match(html, /<div id="root"><\/div>/);
    } finally {
      await closeTestServer(spaServer);
    }
  });
});
