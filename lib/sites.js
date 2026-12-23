// Flying sites: reading sites.dcf and turning entries into Markdown.
import { readFileSync } from "node:fs";
import { parseDCF, parseList } from "./dcf.js";

export function readSites(file = "content/sites/sites.dcf") {
  return parseSites(readFileSync(file, "utf8"), file);
}

export function parseSites(text, file = "sites.dcf") {
  const seen = new Set();
  const sites = parseDCF(text, file).map((record) => {
    const where = `${file}: site "${record.Name ?? "?"}" (line ${record.line})`;
    if (!record.Name) {
      throw new Error(`${file}:${record.line}: entry without "Name:" (stray blank line inside the entry above?)`);
    }
    if (seen.has(record.Name)) throw new Error(`${where}: duplicate name`);
    seen.add(record.Name);

    // "<%-- ... --%>" comments out part of a value
    const site = Object.fromEntries(Object.entries(record).map(
      ([key, value]) => [key, value.replace(/<%--[\s\S]*?--%>/g, "").trim()]));

    for (const [field, isValid] of [
      ["LaunchGPS", Array.isArray],
      ["LZGPS", Array.isArray],
      ["Webcams", (value) => typeof value === "string"],
    ]) {
      try {
        site[field] = parseList(site[field] ?? "");
        if (!site[field].every((item) => isValid(item.value))) throw new Error("wrong kind of value");
      } catch (error) {
        throw new Error(`${where}: ${field}: ${error.message}`);
      }
    }
    if (site.LaunchGPS.length === 0) throw new Error(`${where}: LaunchGPS is missing; use (NA, NA, NA) if unknown`);
    site.Tags = (site.Tags ?? "").split(/[, ]+/).filter(Boolean);
    return site;
  });
  const collator = new Intl.Collator("en");
  return sites.sort((a, b) => collator.compare(a.Name, b.Name));
}

const round = (x, digits) => String(Number(Number(x).toFixed(digits)));
const signif = (x) => String(Number(x.toPrecision(15)));
const hasPosition = (gps) => gps[0] !== null && gps[1] !== null;
const link = (label, url) => `[${label}](${url})`;

// --- Map links --------------------------------------------------------------
function gmap(gps) {
  if (!hasPosition(gps)) return "";
  const [lat, long] = [round(gps[0], 4), round(gps[1], 4)];
  const md = link(`(${lat},${long})`, `https://maps.google.com/maps/preview?t=h&q=${lat},${long}`);
  const feet = gps[2];
  if (feet == null) return md;
  return `${md} @ ${(0.3048 * feet).toFixed(0)}m = ${Number(feet)}ft MSL`;
}

function opentopo(gps) {
  if (!hasPosition(gps)) return "";
  return link("topo", `https://www.opentopomap.org/#marker=16/${round(gps[0], 5)}/${round(gps[1], 5)}`);
}

function googleEarth(gps) {
  if (!hasPosition(gps) || gps[2] == null) return "";
  const msl = 0.3048 * gps[2];
  return link("3D", `https://earth.google.com/web/@${round(gps[0], 4)},${round(gps[1], 4)},` +
    `${signif(msl)}a,${signif(msl + 1000)}d,30y,360h,60t,0r/data=KAI`);
}

// --- Weather links ----------------------------------------------------------
function noaa([lat, long]) {
  const point = [Number(lat).toFixed(6), Number(long).toFixed(6)];
  const current = link("current conditions + 5-day forecast, forecast area",
    `https://forecast.weather.gov/MapClick.php?lat=${point[0]}&lon=${point[1]}&site=rev&unit=0&lg=en&FcstType=text`);
  const ahead = [["now", 0], ["12h", 12], ["24h", 24], ["48h", 48], ["72h", 72]].map(([label, hours]) =>
    link(label, "https://forecast.weather.gov/MapClick.php?w0=t&w1=td&w2=wc&w3=sfcwind&w3u=1&w4=sky&w5=pop" +
      "&w6=rh&w7=thunder&w8=rain&w9=snow&w10=fzg&w11=sleet&Submit=Submit&FcstType=graphical&site=mtr" +
      `&unit=0&dd=0&bw=0&textField1=${point[0]}&textField2=${point[1]}&AheadHour=${hours}`));
  return [current, ...ahead];
}

function fcoo([lat, long]) {
  return link("FCOO wind", "https://app.fcoo.dk/ifm-maps/#domain=denmark&zoom=9.00" +
    `&lat=${Number(lat).toFixed(3)}&lon=${Number(long).toFixed(3)}&layer=fcoo%20standard` +
    "&overlays=Short%20range%20forecasts.wind%252CShort%20range%20forecasts.windspeed&level=0");
}

function windy([lat, long]) {
  const point = [Number(lat).toFixed(6), Number(long).toFixed(6)];
  return link("Windy", `https://www.windy.com/${point[0]}/${point[1]}?${point[0]},${point[1]},11`);
}

function weather(gps, country = "") {
  if (!hasPosition(gps)) return "";
  const links = [];
  if (country.toLowerCase() === "sweden") links.push(fcoo(gps));
  if (country.toLowerCase() === "usa") links.push(...noaa(gps));
  links.push(windy(gps));
  return links.join(",\n");
}

/** One line per launch or LZ; a nested list if there are several */
function perLocation(list, render) {
  const named = list.some((item) => item.name);
  const lines = list.map(({ name, value }) => {
    const md = render(value);
    return named ? `${name}: ${md}` : md;
  });
  if (lines.length <= 1) return lines.join("");
  return lines.map((line) => `\n  - ${line}`).join("");
}

const mapLinks = (gps) => [gmap(gps), opentopo(gps), googleEarth(gps)].join(" ");

// --- Other fields -----------------------------------------------------------
/** "'Label'=123, 456" -> [["PREFIX:Label", "123"], ["PREFIX:456", "456"]] */
function labelled(text = "", prefix) {
  return text.split(",").map((part) => part.trim()).filter(Boolean).map((part) => {
    const cut = part.indexOf("=");
    const unquote = (s) => s.trim().replace(/^(["'])(.*)\1$/, "$2");
    const value = unquote(part.slice(cut + 1));
    const label = cut < 0 ? value : unquote(part.slice(0, cut));
    return [prefix + label, value];
  });
}

function phones(text = "") {
  return text.split(",").filter((part) => part.trim()).map((part) => {
    const pieces = part.split("=").map((s) => s.trim());
    const number = pieces.at(-1);
    const anchor = `<a href="tel:${number}">${number.replace(/^\+1-?/, "")}</a>`;
    return pieces.length === 2 ? `${pieces[0]}: ${anchor}` : anchor;
  }).join(", ");
}

function liveWeather(site) {
  const links = [
    ...labelled(site.WindAlertSite, "WA:").map(([l, v]) => link(l, `https://www.windalert.com/spot/${v}`)),
    ...labelled(site.WeatherUndergroundStationID, "WU:").map(([l, v]) => link(l, `https://www.wunderground.com/dashboard/pws/${v}`)),
    ...labelled(site.TempestStationID, "T:").map(([l, v]) => link(l, `https://tempestwx.com/station/${v}/grid`)),
  ];
  return [site.WeatherLive, ...links].filter(Boolean).join("\n");
}

function seeAlso(site) {
  const links = labelled(site.ParaglidingEarthSite, "PGE:").map(([l, v]) =>
    link(l, `https://www.paraglidingearth.com/pgearth/index.php?site=${v}`));
  const gps = site.LaunchGPS[0].value;
  if (hasPosition(gps)) {
    const [lat, long] = [round(gps[0], 5), round(gps[1], 5)];
    links.push(link("SpotAir", `https://www.spotair.mobi/?lat=${lat}&lng=${long}&zoom=14`));
    // Paraglidable covers Europe and North Africa only
    if ((site.Country ?? "").toLowerCase() !== "usa") {
      links.push(link("Paraglidable", `https://paraglidable.com/?lat=${lat}&lon=${long}&zoom=14`));
    }
    links.push(link("Thermal Map", `https://thermal.kk7.ch/#${lat},${long},14z`));
  }
  return [site.SeeAlso, ...links].filter(Boolean).join("\n");
}

function aeroChart(site) {
  const gps = site.LaunchGPS[0].value;
  if (!hasPosition(gps)) return "";
  return link("SkyVector", `https://skyvector.com/?ll=${Number(gps[0]).toFixed(6)},${Number(gps[1]).toFixed(6)}&chart=301&zoom=3`);
}

export function siteMarkdown(site) {
  let label = site.Name;
  if (site.Nickname) label += ` (${site.Nickname})`;
  if (site.State) label += `, ${site.State}`;
  if (site.Country) label += `, ${site.Country}`;
  const id = `site_${label.toLowerCase()}`.replace(/[^\p{L}\p{N}_]+/gu, "-");

  const soundings = site.Soundings
    ? link(site.Soundings, `https://www.topaflyers.com/weather/soundings/${site.Soundings.toLowerCase()}.png`)
    : "";

  const rows = [
    ["Launch", perLocation(site.LaunchGPS, mapLinks)],
    ["LZ", perLocation(site.LZGPS, mapLinks)],
    ["Weather at launch", perLocation(site.LaunchGPS, (gps) => weather(gps, site.Country))],
    ["Live weather", liveWeather(site)],
    ["Webcams", site.Webcams.map(({ name, value }) => link(name || value, value)).join(", ")],
    ["Soundings", soundings],
    ["WindTalker", phones(site.WindTalker)],
    ["Aeronautical chart", aeroChart(site)],
    ["Official page", site.OfficialURL],
    ["Requirements", site.Requirements],
    ["Sticker", site.SiteSticker],
    ["See also", seeAlso(site)],
    ["Notes", site.Notes],
  ];

  const alert = site.Alert ? `_ALERT: ${site.Alert}_\n\n` : "";
  return `<h2 id="${id}">${label} <a href="#${id}">#</a></h2>\n\n${alert}` +
    rows.map(([title, value]) => `* ${title}: ${value ?? ""}`).join("\n") + "\n";
}

/** All sites matching a country and/or a tag, followed by the forecast note */
export function siteList(sites, { country, tag } = {}) {
  const selected = sites.filter((site) =>
    (!country || site.Country === country) && (!tag || site.Tags.includes(tag)));

  let note = 'The "Weather:" links for each site are based on latitudinal and\n' +
    "longitudinal coordinates of the launch.\n";
  if (country === "USA" || (!country && tag !== "Alps")) {
    note += "The National Weather Service generates forcasts for a large number of\n" +
      'retangular-shaped "forecast areas" place in a grid all over the US.\n' +
      "The size of these areas is 2.5-by-2.5 km.\n";
  }
  return selected.map(siteMarkdown).join("\n") +
    `\n<div class="alert alert-info" role="alert" style="margin-top: 5ex;">\n${note}</div>\n`;
}
