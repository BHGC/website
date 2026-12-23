import assert from "node:assert/strict";
import { test } from "node:test";
import { parseList } from "../lib/dcf.js";
import { parseSites, readSites, siteList, siteMarkdown } from "../lib/sites.js";

const entry = (extra = "") => `Name: Test Hill
Country: USA
LaunchGPS: 'top'=(37.5, -122.0, 1000)
${extra}`;

test("GPS lists with names, quotes, escapes and NA", () => {
  assert.deepEqual(parseList(`'Hunter\\'s springs'=(42.2, -120.3), main=(NA, NA, 50), (1, 2)`), [
    { name: "Hunter's springs", value: ["42.2", "-120.3"] },
    { name: "main", value: [null, null, "50"] },
    { name: "", value: ["1", "2"] },
  ]);
  assert.deepEqual(parseList(""), []);
});

test("values are never run as code", () => {
  assert.throws(() => parseList("system('ls')"));
});

test("mistakes are reported with the site and field", () => {
  assert.throws(() => parseSites(entry("LZGPS: (37.5, -122.0")), /Test Hill.*LZGPS/);
  assert.throws(() => parseSites(entry("Requirments: H3")), /sites\.dcf:4: unknown field/);
  assert.throws(() => parseSites(`${entry()}\n\nNotes: split off`), /without "Name:"/);
});

test("a site is rendered with its anchor and links", () => {
  const md = siteMarkdown(parseSites(entry("Nickname: TH"))[0]);
  assert.match(md, /<h2 id="site_test-hill-th-usa">/);
  assert.match(md, /@ 305m = 1000ft MSL/);
  assert.match(md, /forecast\.weather\.gov/);
});

test("sites are filtered by country and tag", () => {
  const sites = parseSites(entry("Tags: BayArea"));
  assert.match(siteList(sites, { country: "USA", tag: "BayArea" }), /Test Hill/);
  assert.doesNotMatch(siteList(sites, { country: "Sweden" }), /Test Hill/);
});

test("the real database is valid", () => {
  assert.ok(readSites().length > 100);
});
