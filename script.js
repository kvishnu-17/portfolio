"use strict";

const menuToggle = document.querySelector(".menu-toggle");
const navLinks = document.querySelector(".nav-links");
const navItems = [...document.querySelectorAll(".nav-link")];
const header = document.querySelector(".site-header");
const backToTop = document.querySelector(".back-to-top");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const nameLine = document.querySelector(".name-line");
const typingName = document.querySelector(".typing-name");
if (!reducedMotion && nameLine && typingName) {
  const fullName = typingName.textContent;
  typingName.textContent = "";
  nameLine.classList.add("is-typing");
  let character = 0;
  const typeNextCharacter = () => {
    typingName.textContent += fullName[character];
    character += 1;
    if (character < fullName.length) window.setTimeout(typeNextCharacter, 105);
    else nameLine.classList.remove("is-typing");
  };
  window.setTimeout(typeNextCharacter, 260);
}

function closeMenu() {
  if (!menuToggle || !navLinks) return;
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "Open navigation menu");
  navLinks.classList.remove("is-open");
}

menuToggle?.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isOpen));
  menuToggle.setAttribute("aria-label", isOpen ? "Open navigation menu" : "Close navigation menu");
  navLinks?.classList.toggle("is-open", !isOpen);
});

navItems.forEach((link) => link.addEventListener("click", closeMenu));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeMenu();
});

const sections = [...document.querySelectorAll("main section[id]")];
if ("IntersectionObserver" in window) {
  const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      navItems.forEach((link) => {
        const active = link.getAttribute("href") === `#${entry.target.id}`;
        link.classList.toggle("active", active);
        if (active) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    });
  }, { rootMargin: "-34% 0px -54% 0px" });
  sections.forEach((section) => sectionObserver.observe(section));

  const atmosphereObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      entry.target.classList.toggle("section-active", entry.isIntersecting);
    });
  }, { rootMargin: "160px 0px 160px 0px" });
  document.querySelectorAll(".section").forEach((section) => atmosphereObserver.observe(section));

  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.12 });
  document.querySelectorAll(".reveal").forEach((item) => revealObserver.observe(item));
} else {
  document.querySelectorAll(".reveal").forEach((item) => item.classList.add("is-visible"));
}

function initBackgroundVideos() {
  const scenes = [...document.querySelectorAll("[data-video-scene]")];
  if (!scenes.length || reducedMotion || !("IntersectionObserver" in window)) return;

  const states = new Map(scenes.map((scene) => [scene, {
    videos: [...scene.querySelectorAll(".background-video")],
    current: null,
    active: false,
    request: 0,
    rotationTimer: 0,
    preloadTimer: 0,
    cleanupTimer: 0,
    failed: new Set()
  }]));
  const visibility = new Map(scenes.map((scene) => [scene, 0]));
  let activeScene = null;

  function attachSource(video, preload) {
    const source = video.querySelector("source[data-src]");
    if (!source) return false;
    video.preload = preload;
    if (source.hasAttribute("src")) return false;
    source.src = source.dataset.src;
    return true;
  }

  function waitUntilPlayable(video, shouldLoad) {
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) return Promise.resolve(true);
    if (video.error) return Promise.resolve(false);
    return new Promise((resolve) => {
      let timeout;
      const finish = (ready) => {
        window.clearTimeout(timeout);
        video.removeEventListener("loadeddata", onReady);
        video.removeEventListener("canplay", onReady);
        video.removeEventListener("error", onError);
        resolve(ready);
      };
      const onReady = () => finish(true);
      const onError = () => finish(false);
      video.addEventListener("loadeddata", onReady);
      video.addEventListener("canplay", onReady);
      video.addEventListener("error", onError);
      timeout = window.setTimeout(() => finish(false), 9000);
      if (shouldLoad) video.load();
    });
  }

  async function showVideo(scene, index) {
    const state = states.get(scene);
    const incoming = state.videos[index];
    if (!state.active || !incoming || state.failed.has(index)) return false;
    const request = ++state.request;
    const sourceAdded = attachSource(incoming, "metadata");
    const playable = await waitUntilPlayable(incoming, sourceAdded);
    if (!playable) {
      state.failed.add(index);
      return false;
    }

    incoming.muted = true;
    incoming.playsInline = true;
    try {
      await incoming.play();
    } catch {
      return false;
    }
    if (!state.active || request !== state.request) {
      incoming.pause();
      return false;
    }

    const previousIndex = state.current;
    const previous = previousIndex === null ? null : state.videos[previousIndex];
    incoming.classList.add("is-visible");
    state.current = index;
    if (previous && previous !== incoming) {
      window.setTimeout(() => {
        if (state.current === index) {
          previous.classList.remove("is-visible");
          previous.pause();
        }
      }, 1050);
    }
    return true;
  }

  function clearSceneTimers(state) {
    window.clearTimeout(state.rotationTimer);
    window.clearTimeout(state.preloadTimer);
    window.clearTimeout(state.cleanupTimer);
    state.rotationTimer = 0;
    state.preloadTimer = 0;
    state.cleanupTimer = 0;
  }

  function preloadNext(scene) {
    const state = states.get(scene);
    if (!state.active || state.videos.length < 2) return;
    const nextIndex = state.current === null ? 1 : 1 - state.current;
    const nextVideo = state.videos[nextIndex];
    if (attachSource(nextVideo, "metadata")) nextVideo.load();
  }

  function scheduleRotation(scene) {
    const state = states.get(scene);
    if (!state.active || document.hidden) return;
    window.clearTimeout(state.rotationTimer);
    window.clearTimeout(state.preloadTimer);
    state.preloadTimer = window.setTimeout(() => preloadNext(scene), 7500);
    state.rotationTimer = window.setTimeout(async () => {
      if (!state.active) return;
      const nextIndex = state.current === null ? 0 : 1 - state.current;
      if (!await showVideo(scene, nextIndex) && state.current === null) {
        await showVideo(scene, 1 - nextIndex);
      }
      scheduleRotation(scene);
    }, 10000);
  }

  async function activateScene(scene) {
    const state = states.get(scene);
    state.active = true;
    window.clearTimeout(state.cleanupTimer);
    state.cleanupTimer = 0;
    const index = state.current === null ? 0 : state.current;
    if (!await showVideo(scene, index) && state.active && state.current === null) {
      await showVideo(scene, 1 - index);
    }
    scheduleRotation(scene);
  }

  function deactivateScene(scene) {
    const state = states.get(scene);
    state.active = false;
    state.request += 1;
    clearSceneTimers(state);
    state.videos.forEach((video) => {
      video.classList.remove("is-visible");
      video.pause();
    });
    const request = state.request;
    state.cleanupTimer = window.setTimeout(() => {
      if (state.active || request !== state.request) return;
      state.videos.forEach((video) => {
        const source = video.querySelector("source[data-src]");
        source?.removeAttribute("src");
        video.preload = "none";
        video.load();
      });
    }, 1050);
  }

  function chooseVisibleScene() {
    let nextScene = null;
    let highestRatio = 0.05;
    visibility.forEach((ratio, scene) => {
      if (ratio > highestRatio) {
        nextScene = scene;
        highestRatio = ratio;
      }
    });
    if (nextScene === activeScene) return;
    if (activeScene) deactivateScene(activeScene);
    activeScene = nextScene;
    if (activeScene) activateScene(activeScene);
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      visibility.set(entry.target, entry.isIntersecting ? entry.intersectionRatio : 0);
    });
    chooseVisibleScene();
  }, { threshold: [0, 0.1, 0.25, 0.5, 0.75] });
  scenes.forEach((scene) => observer.observe(scene));

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      states.forEach((state) => {
        window.clearTimeout(state.rotationTimer);
        window.clearTimeout(state.preloadTimer);
        state.videos.forEach((video) => video.pause());
      });
      return;
    }
    if (activeScene) {
      const state = states.get(activeScene);
      showVideo(activeScene, state.current === null ? 0 : state.current).then(() => scheduleRotation(activeScene));
    }
  });
}
initBackgroundVideos();

function updateScrollChrome() {
  const scrolled = window.scrollY > 24;
  header?.classList.toggle("scrolled", scrolled);
  backToTop?.classList.toggle("visible", window.scrollY > 420);
}
window.addEventListener("scroll", updateScrollChrome, { passive: true });
updateScrollChrome();

document.querySelector("#current-year").textContent = String(new Date().getFullYear());

function initParticles() {
  const canvas = document.querySelector(".particle-canvas");
  const context = canvas?.getContext("2d");
  if (!canvas || !context || reducedMotion) return;

  let particles = [];
  let frame = 0;
  let width = 0;
  let height = 0;
  const count = window.innerWidth < 700 ? 24 : 42;
  const resize = () => {
    const bounds = canvas.getBoundingClientRect();
    const scale = Math.min(window.devicePixelRatio || 1, 1.5);
    width = bounds.width;
    height = bounds.height;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: Math.random() * 1.35 + 0.35,
      speed: Math.random() * 0.22 + 0.04,
      alpha: Math.random() * 0.38 + 0.13
    }));
  };
  const draw = () => {
    context.clearRect(0, 0, width, height);
    particles.forEach((particle) => {
      particle.y -= particle.speed;
      if (particle.y < -3) {
        particle.y = height + 3;
        particle.x = Math.random() * width;
      }
      context.beginPath();
      context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
      context.fillStyle = `rgba(148, 205, 255, ${particle.alpha})`;
      context.fill();
    });
    frame = window.requestAnimationFrame(draw);
  };
  const visibility = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !frame) frame = window.requestAnimationFrame(draw);
    if (!entry.isIntersecting && frame) {
      window.cancelAnimationFrame(frame);
      frame = 0;
    }
  });
  resize();
  visibility.observe(canvas);
  window.addEventListener("resize", resize, { passive: true });
}
initParticles();

function escapePdfText(value) {
  return value
    .normalize("NFKD")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/([\\()])/g, "\\$1");
}

function createResumePdf() {
  const lines = [
    { text: "VISHNU K", size: 25, color: "0.12 0.20 0.39" },
    { text: "Aspiring SAP ABAP Developer | SAP Technical Consultant | Software Developer", size: 10, color: "0.20 0.31 0.51" },
    { text: "Dindigul, Tamil Nadu  |  +91 7708091726  |  mekvishnuofficial@gmail.com", size: 9, color: "0.32 0.37 0.46" },
    { text: "LinkedIn: linkedin.com/in/vishnu-k-17122005kv  |  GitHub: github.com/kvishnu-17", size: 9, color: "0.32 0.37 0.46" },
    { text: "PROFILE", size: 12, color: "0.26 0.38 0.68", section: true },
    { text: "Computer Science graduate and aspiring SAP ABAP Developer with knowledge of SAP ERP,", size: 9, color: "0.20 0.23 0.30" },
    { text: "SAP S/4HANA, ABAP programming, data dictionary, internal tables, reports and OOP concepts.", size: 9, color: "0.20 0.23 0.30" },
    { text: "Interested in application development and continuously learning new technologies.", size: 9, color: "0.20 0.23 0.30" },
    { text: "TECHNICAL SKILLS", size: 12, color: "0.26 0.38 0.68", section: true },
    { text: "SAP: SAP ERP, SAP S/4HANA, ABAP, DDIC, internal tables, ALV, classical and interactive reports,", size: 9, color: "0.20 0.23 0.30" },
    { text: "dialog programming, ABAP OOP, LSMW, BDC, SAP GUI, Open SQL", size: 9, color: "0.20 0.23 0.30" },
    { text: "Programming: Python, Java (basics), SQL  |  Web: HTML5, CSS3, JavaScript", size: 9, color: "0.20 0.23 0.30" },
    { text: "PROJECTS", size: 12, color: "0.26 0.38 0.68", section: true },
    { text: "Student Management System  |  SAP ABAP, HTML, CSS, JavaScript", size: 10, color: "0.15 0.18 0.25", bold: true },
    { text: "Student record management, CRUD operations, custom database tables and student search.", size: 9, color: "0.20 0.23 0.30" },
    { text: "Live: kvishnu-17.github.io/sms/", size: 9, color: "0.20 0.34 0.62" },
    { text: "Employee Management System  |  SAP ABAP, SAP GUI, Open SQL, HTML, CSS, JavaScript", size: 10, color: "0.15 0.18 0.25", bold: true },
    { text: "Admin login, employee and department management, dashboard and CRUD operations.", size: 9, color: "0.20 0.23 0.30" },
    { text: "Live: kvishnu-17.github.io/ems/", size: 9, color: "0.20 0.34 0.62" },
    { text: "EDUCATION & TRAINING", size: 12, color: "0.26 0.38 0.68", section: true },
    { text: "B.Sc. Computer Science  |  GTN Arts College  |  2023 - 2026", size: 9, color: "0.20 0.23 0.30" },
    { text: "SAP ABAP Training  |  CADD CAE Computers  |  September 2026 - January 2027 (In progress)", size: 9, color: "0.20 0.23 0.30" },
    { text: "Tech Trio Program  |  Cybernaut Edtech  |  January 2026 - June 2026", size: 9, color: "0.20 0.23 0.30" },
    { text: "Program topics: Python, C++ and Java.", size: 9, color: "0.20 0.23 0.30" }
  ];

  let y = 754;
  const commands = ["0.78 w", "0.28 0.62 0.88 RG", "44 778 m 568 778 l S"];
  lines.forEach((line, index) => {
    if (index === 0) y = 746;
    else if (line.section) {
      y -= 18;
      commands.push("0.84 0.88 0.95 RG", `${y - 4} 44 m 568 ${y - 4} l S`);
      y -= 11;
    } else y -= index === 1 ? 21 : index <= 3 ? 15 : 15;
    commands.push(`BT /${line.bold ? "F2" : "F1"} ${line.size} Tf ${line.color} rg 44 ${y} Td (${escapePdfText(line.text)}) Tj ET`);
  });
  const stream = commands.join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
    `<< /Length ${new TextEncoder().encode(stream).length} >>\nstream\n${stream}\nendstream`
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(new TextEncoder().encode(pdf).length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = new TextEncoder().encode(pdf).length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new Blob([pdf], { type: "application/pdf" });
}

document.querySelector("[data-download-resume]")?.addEventListener("click", () => {
  const url = URL.createObjectURL(createResumePdf());
  const download = document.createElement("a");
  download.href = url;
  download.download = "Vishnu-K-Resume.pdf";
  document.body.append(download);
  download.click();
  download.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
});

const contactForm = document.querySelector("#contact-form");
const formStatus = document.querySelector("#form-status");
contactForm?.querySelectorAll("input, textarea").forEach((field) => {
  field.addEventListener("input", () => {
    field.removeAttribute("aria-invalid");
    formStatus.textContent = "";
    formStatus.classList.remove("is-error");
  });
});
contactForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  const fields = [...contactForm.querySelectorAll("input, textarea")];
  let firstInvalid = null;
  fields.forEach((field) => {
    const invalid = !field.checkValidity();
    field.setAttribute("aria-invalid", String(invalid));
    if (invalid && !firstInvalid) firstInvalid = field;
  });
  if (firstInvalid) {
    formStatus.textContent = firstInvalid.validationMessage || "Please check this field and try again.";
    formStatus.classList.add("is-error");
    firstInvalid.focus();
    return;
  }
  const formData = new FormData(contactForm);
  const subject = `Portfolio enquiry from ${formData.get("name")}`;
  const body = [
    `Name: ${formData.get("name")}`,
    `Email: ${formData.get("email")}`,
    "",
    String(formData.get("message"))
  ].join("\n");
  formStatus.textContent = "Your email app is opening with your message. Send it there to reach Vishnu.";
  formStatus.classList.remove("is-error");
  window.location.href = `mailto:mekvishnuofficial@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});
