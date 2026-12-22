/**
 * Ezra John Gubatanga Portfolio - Main Script
 */

document.addEventListener("DOMContentLoaded", () => {
  loadComponent("header-placeholder", "/components/header.html", initHeader);
  loadComponent("footer-placeholder", "/components/footer.html", initFooter);
  initHeroClaims();
  initRsvpSample();
  initGalleries();
});

/** Loads a shared HTML file into a container, then fires a callback. */
function loadComponent(containerId, filePath, callback) {
  const container = document.getElementById(containerId);
  if (!container) return;

  fetch(filePath)
    .then(response => {
      if (!response.ok) throw new Error(`Could not load ${filePath}: ${response.status}`);
      return response.text();
    })
    .then(html => {
      container.innerHTML = html;
      callback();
    })
    .catch(error => console.error("Error loading component:", error));
}

/** Marks the current page in the navigation and runs the mobile menu. */
function initHeader() {
  const toggle = document.querySelector(".nav-toggle");
  const menu = document.querySelector(".nav-links");
  const path = window.location.pathname;

  menu.querySelectorAll("a:not([download])").forEach(link => {
    // data-also: a second section that belongs to the same menu item
    const sections = [link.getAttribute("href"), link.dataset.also].filter(Boolean);
    if (sections.some(section => path.startsWith(section))) {
      link.classList.add("active");
      if (path === sections[0]) link.setAttribute("aria-current", "page");
    }
  });

  const setOpen = open => {
    menu.classList.toggle("active", open);
    toggle.setAttribute("aria-expanded", String(open));
  };

  toggle.addEventListener("click", () => setOpen(!menu.classList.contains("active")));
  menu.addEventListener("click", event => {
    if (event.target.closest("a")) setOpen(false);
  });
  document.addEventListener("click", event => {
    if (!event.target.closest(".site-header")) setOpen(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menu.classList.contains("active")) {
      setOpen(false);
      toggle.focus();
    }
  });
}

function initFooter() {
  document.getElementById("copyright-year").textContent = new Date().getFullYear();
}

/** Home hero: pointing at a headline line shows the project behind it. */
function initHeroClaims() {
  const claims = document.querySelectorAll(".claim");
  const proof = document.querySelector(".proof");
  if (!claims.length || !proof) return;

  const image = proof.querySelector("img");
  const name = proof.querySelector("strong");
  const text = proof.querySelector(".proof-text");

  claims.forEach(claim => {
    const show = () => {
      claims.forEach(other => other.classList.toggle("active", other === claim));
      proof.href = claim.dataset.href;
      image.src = claim.dataset.image;
      name.textContent = claim.dataset.name;
      text.textContent = claim.dataset.proof;
    };
    claim.addEventListener("mouseenter", show);
    claim.addEventListener("focus", show);
  });
}

/** Home: the sample wedding RSVP. Nothing is sent or stored. */
function initRsvpSample() {
  const root = document.querySelector(".rsvp");
  if (!root) return;

  const base = { attending: 80, declined: 20, plus: 40 };
  const maxPlus = 5;
  let going = null;
  let plus = 0;

  const field = key => root.querySelector(`[data-rsvp="${key}"]`);
  const render = () => {
    const attending = base.attending + (going === true ? 1 : 0);
    const plusTotal = base.plus + plus;
    field("yes").setAttribute("aria-pressed", String(going === true));
    field("no").setAttribute("aria-pressed", String(going === false));
    field("mine").textContent = plus;
    field("attending").textContent = attending;
    field("declined").textContent = base.declined + (going === false ? 1 : 0);
    field("plus").textContent = plusTotal;
    field("headcount").textContent = attending + plusTotal;
  };

  field("yes").addEventListener("click", () => { going = true; render(); });
  field("no").addEventListener("click", () => { going = false; plus = 0; render(); });
  field("more").addEventListener("click", () => { going = true; plus = Math.min(maxPlus, plus + 1); render(); });
  field("less").addEventListener("click", () => { plus = Math.max(0, plus - 1); render(); });
}

/** Buttons with data-open-gallery open the matching <dialog>. */
function initGalleries() {
  document.querySelectorAll("[data-open-gallery]").forEach(button => {
    const dialog = document.getElementById(button.dataset.openGallery);
    if (!dialog || typeof dialog.showModal !== "function") return;

    button.addEventListener("click", () => dialog.showModal());
    dialog.querySelectorAll("[data-close-gallery]").forEach(close => {
      close.addEventListener("click", () => dialog.close());
    });
    // Close when the backdrop (outside the dialog box) is clicked
    dialog.addEventListener("click", event => {
      if (event.target === dialog) dialog.close();
    });
  });
}
