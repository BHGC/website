// Reader for content/sites/sites.dcf.  Values are parsed as data, never evaluated.

const FIELDS = new Set([
  "Name", "Nickname", "State", "Country", "LaunchGPS", "LZGPS", "Requirements",
  "WindDirections", "WindTalker", "WeatherLive", "Webcams", "WindAlertSite",
  "WeatherUndergroundStationID", "TempestStationID", "Soundings", "SiteSticker",
  "OfficialURL", "ParaglidingEarthSite", "ParaglidingMap", "SeeAlso", "Notes",
  "Alert", "Tags",
]);

/** Split the file into records: blank-line separated blocks of "Field: value" */
export function parseDCF(text, file = "sites.dcf") {
  const records = [];
  let record = null;
  let field = null;
  text.split(/\r?\n/).forEach((line, index) => {
    const where = `${file}:${index + 1}`;
    if (line.startsWith("#")) return;
    if (line.trim() === "") { record = null; return; }
    if (/^\s/.test(line)) {
      if (!record) throw new Error(`${where}: indented line outside an entry`);
      record[field] += `\n${line.trim()}`;
      return;
    }
    const match = line.match(/^([A-Za-z]+):(.*)$/);
    if (!match) throw new Error(`${where}: expected "Field: value", got "${line}"`);
    if (!record) {
      record = {};
      records.push(record);
      Object.defineProperty(record, "line", { value: index + 1 });
    }
    field = match[1];
    if (!FIELDS.has(field)) throw new Error(`${where}: unknown field "${field}"`);
    // As before, the last one wins
    if (field in record) console.warn(`Warning: ${where}: "${field}" given twice; the first is ignored`);
    record[field] = match[2].trim();
  });
  return records;
}

/**
 * Parse a list such as
 *   'North'=(36.6, -118.1, 5200), south=(36.5, -118.0), (NA, NA, NA)
 * or
 *   'Cam'="https://...", "https://..."
 * into [{ name, value }], where value is an array of numbers (NA = null)
 * or a string.
 */
export function parseList(text) {
  let pos = 0;
  const fail = (what) => {
    throw new Error(`expected ${what} at "${text.slice(pos) || "<end>"}" in: ${text}`);
  };
  const space = () => { while (/\s/.test(text[pos] ?? "")) pos++; };
  const eat = (char) => {
    space();
    if (text[pos] !== char) return false;
    pos++;
    return true;
  };
  const quoted = () => {
    const quote = text[pos++];
    let out = "";
    while (pos < text.length && text[pos] !== quote) {
      if (text[pos] === "\\") pos++;
      out += text[pos++];
    }
    if (text[pos++] !== quote) fail(`closing ${quote}`);
    return out;
  };
  const number = () => {
    space();
    const match = text.slice(pos).match(/^(NA|-?\d+(\.\d+)?)/);
    if (!match) fail("a number or NA");
    pos += match[0].length;
    // Keep the digits as written; the weather links show them verbatim
    return match[0] === "NA" ? null : match[0];
  };
  const tuple = () => {
    const values = [number()];
    while (eat(",")) values.push(number());
    if (!eat(")")) fail('")"');
    if (values.length < 2 || values.length > 3) fail("(latitude, longitude[, altitude])");
    return values;
  };
  const value = () => {
    space();
    if (eat("(")) return tuple();
    if (text[pos] === '"' || text[pos] === "'") return quoted();
    return fail('"(" or a quoted string');
  };

  const items = [];
  space();
  while (pos < text.length) {
    let name = "";
    let item;
    const bare = text.slice(pos).match(/^([A-Za-z][\w.]*)\s*=/);
    if (bare) {
      name = bare[1];
      pos += bare[0].length;
      item = value();
    } else {
      item = value();
      if (typeof item === "string" && eat("=")) {
        name = item;
        item = value();
      }
    }
    items.push({ name, value: item });
    space();
    if (pos >= text.length) break;
    if (!eat(",")) fail('","');
    space();
  }
  return items;
}
