import markdownIt from "markdown-it";

/** Markdown with raw HTML, curly quotes and heading anchors */
export function markdownLibrary() {
  const md = markdownIt({ html: true, typographer: true, linkify: true });
  // Only complete URLs become links, not "example.com" or e-mail addresses
  md.linkify.set({ fuzzyLink: false, fuzzyEmail: false });
  md.core.ruler.push("heading_ids", (state) => {
    state.tokens.forEach((token, i) => {
      if (token.type !== "heading_open") return;
      const text = state.tokens[i + 1].children
        .filter((child) => child.type === "text" || child.type === "code_inline")
        .map((child) => child.content).join("");
      const id = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
      if (id) token.attrSet("id", id);
    });
  });
  return md;
}
