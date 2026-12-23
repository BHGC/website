// The collapsible menu on small screens
document.querySelectorAll(".navbar-toggle").forEach((button) => {
  const menu = document.querySelector(button.dataset.target);
  button.setAttribute("aria-expanded", "false");
  button.addEventListener("click", () => {
    button.setAttribute("aria-expanded", String(menu.classList.toggle("in")));
  });
});

// Favicons in front of external links
if (document.body.dataset.favicons !== "false") {
  document.querySelectorAll("a[href^='http']:not([href*='bhgc.org']):not([id*='edit'])").forEach((a) => {
    const icon = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(a.href)}`;
    a.style.background = `url("${icon}") left center / 16px no-repeat`;
    a.style.paddingLeft = "20px";
  });
}

// Not in the local preview, where saved copies would hide your edits
if ("offline" in document.body.dataset && "serviceWorker" in navigator) {
  navigator.serviceWorker.register(new URL("../../sw.js", document.currentScript.src));
}
