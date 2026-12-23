import { markdownLibrary } from "./lib/markdown.js";
import { writeServiceWorker } from "./lib/precache.js";
import { readSites, siteList } from "./lib/sites.js";

export default function (eleventy) {
  eleventy.setLibrary("md", markdownLibrary());
  eleventy.addPassthroughCopy("assets");
  eleventy.addPassthroughCopy({ "manifest.webmanifest": "manifest.webmanifest" });
  eleventy.addWatchTarget("content/sites/sites.dcf");
  eleventy.addWatchTarget("lib/");

  // {% siteList country="USA", tag="BayArea" %}
  let sites;
  eleventy.on("eleventy.before", () => { sites = readSites(); });
  eleventy.addShortcode("siteList", (filter) => siteList(sites, filter));

  // Relative path from a page to the site root, e.g. "../../"
  eleventy.addGlobalData("eleventyComputed.root", () => (data) =>
    "../".repeat(Math.max(0, String(data.page.url).split("/").length - 2)));
  eleventy.addGlobalData("layout", "base.njk");

  eleventy.addFilter("pageTitle", (html) => {
    const heading = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
    return heading ? heading[1].replace(/<[^>]*>/g, "").trim() : "";
  });

  eleventy.on("eleventy.after", ({ directories }) => writeServiceWorker(directories.output));

  return {
    dir: { input: "content", includes: "../templates", data: "../data", output: "_site" },
    templateFormats: ["md"],
    markdownTemplateEngine: "njk",
  };
}
