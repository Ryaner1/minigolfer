const quoteForm = document.querySelector("#quoteForm");
const courseSelect = document.querySelector("#courseSelect");
const systems = [...document.querySelectorAll(".system")];
const cards = [...document.querySelectorAll(".course-card")];
const sizeSelector = document.querySelector(".compare-sizes");

const exploreLink = document.querySelector(".hero-actions .primary");
if (exploreLink) {
  const desktopScroll = window.matchMedia("(min-width: 721px) and (hover: hover) and (pointer: fine)");
  let lastWheelTime = -Infinity;
  function handleHeroWheel(event) {
    if (event.ctrlKey || event.deltaY <= 0 || Math.abs(event.deltaX) >= event.deltaY) {
      lastWheelTime = -Infinity;
      return;
    }
    const sameGesture = event.timeStamp - lastWheelTime < 180;
    if (!sameGesture && window.scrollY > 1) return;
    if (!event.cancelable || event.defaultPrevented) return;

    // A trackpad can keep sending momentum events after the section comes into view.
    event.preventDefault();
    lastWheelTime = event.timeStamp;
    if (!sameGesture) exploreLink.click();
  }

  function handleHeroKey(event) {
    if (window.scrollY > 1 || event.defaultPrevented || event.repeat ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!["ArrowDown", "PageDown", " "].includes(event.key) ||
        event.target.closest("a, button, input, select, textarea, [contenteditable]")) return;
    event.preventDefault();
    exploreLink.click();
  }

  function syncDesktopScroll() {
    lastWheelTime = -Infinity;
    if (desktopScroll.matches) {
      window.addEventListener("wheel", handleHeroWheel, { passive: false });
      window.addEventListener("keydown", handleHeroKey);
    } else {
      window.removeEventListener("wheel", handleHeroWheel);
      window.removeEventListener("keydown", handleHeroKey);
    }
  }
  desktopScroll.addEventListener("change", syncDesktopScroll);
  syncDesktopScroll();
}

function selectSize(size) {
  if (!sizeSelector) return;
  sizeSelector.querySelector('input[value="' + size + '"]').checked = true;
  for (const system of systems) {
    const choice = system.querySelector('.packages input[value="' + size + '"]');
    choice.checked = true;
    system.querySelector(".price").textContent = choice.dataset.price;
    system.querySelector(".area-value").textContent = choice.dataset.minArea;
  }
  for (const card of cards) {
    const system = document.getElementById(card.querySelector("[data-course]").dataset.course);
    const choice = system.querySelector(".packages input:checked");
    card.querySelector(".card-set").textContent = size + "-hole set";
    card.querySelector(".card-price").textContent = choice.dataset.price;
    card.querySelector(".area-value").textContent = choice.dataset.minArea;
  }
}

function revealSystem(id, focus = false) {
  for (const system of systems) {
    system.hidden = system.id !== id;
    if (!system.hidden && focus) system.focus({ preventScroll: true });
  }
}

if (sizeSelector) {
  selectSize(sizeSelector.querySelector(":checked").value);
  sizeSelector.addEventListener("change", event => selectSize(event.target.value));
  revealSystem(location.hash.slice(1));
  if (location.hash === "#installations") {
    requestAnimationFrame(() => document.getElementById("installations").scrollIntoView({ behavior: "instant" }));
  }
  for (const link of document.querySelectorAll("[data-course]")) {
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      revealSystem(link.dataset.course, true);
    });
  }
  window.addEventListener("hashchange", () => {
    const target = location.hash.slice(1);
    const hiddenTarget = systems.find(system => system.id === target && system.hidden);
    revealSystem(target);
    if (hiddenTarget) hiddenTarget.scrollIntoView({ block: "start" });
  });
}

for (const system of systems) {
  const packages = system.querySelector(".packages");
  packages.addEventListener("change", () => {
    selectSize(packages.querySelector(":checked").value);
  });
  const enquire = system.querySelector(".choose-set");
  enquire.addEventListener("click", () => {
    courseSelect.value = enquire.dataset.system + " — " + packages.querySelector(":checked").value + " holes";
  });
}

const drawing = document.querySelector("#mini-wood-drawing");
if (drawing) {
  const button = document.querySelector(".plan-toggle");
  const image = drawing.querySelector("img");
  const plan = drawing.getAttribute("href");
  const render = drawing.dataset.render;
  button.hidden = false;
  button.addEventListener("click", () => {
    const showRender = drawing.getAttribute("href") === plan;
    const file = showRender ? render : plan;
    const description = showRender
      ? "3D view of all 18 Mini Wood holes"
      : "Mini Wood course plan showing all 18 holes";
    image.src = file;
    image.alt = description;
    drawing.href = file;
    drawing.setAttribute("aria-label", "Enlarge: " + description);
    button.textContent = showRender ? "Plan view" : "3D view";
  });
}

for (const media of document.querySelectorAll(".system .media-stage")) {
  const system = media.closest(".system");
  const image = system.querySelector(".media-image");
  const open = system.querySelector(".media-open");
  const compactInstallation = open.querySelector("source");
  const installationPreview = compactInstallation.getAttribute("srcset");
  const caption = system.querySelector(".media-caption");
  const picker = system.querySelector(".hole-picker");
  const select = system.querySelector(".hole-select");
  const views = system.querySelectorAll("[data-view]");
  const name = system.querySelector("h3").textContent;

  function displayImage(source, description) {
    if (source === system.querySelector('[data-view="installation"]').dataset.image) {
      compactInstallation.srcset = installationPreview;
    } else {
      compactInstallation.removeAttribute("srcset");
    }
    image.src = source;
    image.alt = description;
    open.href = source;
    open.setAttribute("aria-label", "Enlarge: " + description);
    caption.textContent = description;
  }

  function showHole() {
    const option = select.selectedOptions[0];
    displayImage(option.dataset.image, name + " · Hole " + option.textContent);
  }

  select.addEventListener("change", showHole);
  for (const [selector, step] of [[".hole-prev", -1], [".hole-next", 1]]) {
    system.querySelector(selector).addEventListener("click", () => {
      select.selectedIndex = (select.selectedIndex + step + select.length) % select.length;
      showHole();
    });
  }

  for (const button of views) {
    button.addEventListener("click", () => {
      const view = button.dataset.view;
      for (const item of views) item.setAttribute("aria-pressed", String(button === item));
      media.classList.toggle("is-drawing", view === "3d" || view === "plans");
      media.classList.toggle("is-hole", view === "holes");
      picker.hidden = view !== "holes";
      if (view === "holes") showHole();
      else displayImage(button.dataset.image, view === "installation" ? caption.dataset.installation :
        name + " · " + (view === "3d" ? "3D" : "Plan") + " view of all 18 holes");
    });
  }
}

const archive = document.querySelector(".gallery-page");

// HTML Preview rewrites cross-page fragments as anchors on the current page.
if (location.hostname === "htmlpreview.github.io") {
  const destination = document.querySelector(archive ? ".mast .brand" : 'nav a[href$="Completed-work.html"]');
  const links = archive ? 'a[href$="#courses"], a[href$="#contact"]' : ".installation";
  for (const link of document.querySelectorAll(links)) {
    link.href = destination.href + link.hash;
  }
}

if (archive) {
  const course = new URL(document.baseURI).searchParams.get("course");
  if (course === "mini-wood" || course === "wood-park") {
    const heading = course === "mini-wood" ? "Mini Wood projects" : "Wood Park projects";
    archive.querySelector("h1").textContent = heading;
    document.title = heading + " | MiniGolf";
    archive.querySelector(".archive-return").hidden = false;
    for (const project of archive.querySelectorAll(".project-detail")) {
      project.hidden = project.dataset.system !== course;
      archive.querySelector('.project-index a[href="#' + project.id + '"]').hidden = project.hidden;
    }
  }
}

for (const gallery of document.querySelectorAll(".project-gallery")) {
  const main = gallery.querySelector(".gallery-main");
  const large = main.querySelector("img");
  const preview = main.querySelector("source");
  const buttons = gallery.querySelectorAll(".thumbs button");
  const name = gallery.closest("article").querySelector("h2").textContent.replace(/\.$/, "");
  buttons.forEach((button, index) => {
    button.addEventListener("click", () => {
      const source = button.dataset.full;
      preview.srcset = button.querySelector("img").getAttribute("src");
      large.src = source;
      large.alt = name + ", installation photo " + (index + 1);
      main.href = source;
      for (const item of buttons) item.setAttribute("aria-pressed", String(item === button));
    });
  });
}

const dialog = document.querySelector(".zoom-dialog");
if (dialog && typeof dialog.showModal === "function") {
  const enlarged = dialog.querySelector(".enlarged");
  const caption = dialog.querySelector(".zoom-caption");
  const viewport = window.visualViewport;

  // Native pinch zoom moves the visual viewport within the page. Keep the
  // mobile toolbar in that visible area while the image itself can still zoom.
  function positionZoomTools() {
    dialog.style.setProperty("--viewer-x", viewport.offsetLeft + "px");
    dialog.style.setProperty("--viewer-y", viewport.offsetTop + "px");
    dialog.style.setProperty("--viewer-width", viewport.width + "px");
    dialog.style.setProperty("--viewer-ui-scale", 1 / Math.max(1, viewport.scale));
  }

  for (const link of document.querySelectorAll(".zoom")) {
    link.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
      event.preventDefault();
      enlarged.src = link.href;
      enlarged.alt = link.querySelector("img").alt;
      caption.textContent = enlarged.alt;
      dialog.showModal();
      if (viewport) {
        positionZoomTools();
        viewport.addEventListener("resize", positionZoomTools);
        viewport.addEventListener("scroll", positionZoomTools);
      }
    });
  }
  dialog.addEventListener("close", () => {
    viewport?.removeEventListener("resize", positionZoomTools);
    viewport?.removeEventListener("scroll", positionZoomTools);
  });
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
}

if (quoteForm) {
  quoteForm.addEventListener("submit", async event => {
    event.preventDefault();
    const button = quoteForm.querySelector("[type=submit]");
    if (button.disabled) return;
    const status = quoteForm.querySelector(".form-status");
    button.disabled = true;
    status.textContent = "Sending your enquiry…";
    try {
      const response = await fetch(quoteForm.action, {
        method: "POST",
        body: new FormData(quoteForm),
        headers: { Accept: "application/json" }
      });
      if (!response.ok) throw new Error("Enquiry was not accepted");
      quoteForm.reset();
      status.textContent = "Thank you. Your enquiry has been sent.";
    } catch {
      status.textContent = "Your enquiry could not be sent. Please try again.";
    } finally {
      button.disabled = false;
    }
  });
}
