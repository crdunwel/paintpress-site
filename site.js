// The hero: a camera roll scrolls by, one photo is picked, traced and painted.
// One run owns every timer. Leaving the screen ends the run and resets the stage,
// so a late timer never paints into the next run.
(() => {
  const screen = document.getElementById("screen");
  if (!screen) return;
  const NS = "http://www.w3.org/2000/svg";
  const grid = document.getElementById("grid");
  const roll = document.getElementById("roll");
  const paint = document.getElementById("paint");
  const art = document.getElementById("art");
  const lift = document.getElementById("lift");
  const touch = document.getElementById("touch");
  const dabs = document.getElementById("dabs");
  const count = document.getElementById("painted");
  const bar = document.getElementById("bar");
  const pots = [...document.querySelectorAll(".mini")];
  const pick = grid.querySelector(".pick");
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  // Where the brush lands, in the painting's own 900-point square, and which pot it uses.
  const strokes = [
    [0, 110, 110, 180], [0, 150, 440, 185], [0, 790, 190, 190], [0, 120, 790, 175], [0, 810, 810, 160], [0, 660, 60, 150], [0, 830, 470, 130],
    [3, 450, 560, 230], [3, 460, 760, 240], [3, 800, 610, 170], [3, 440, 250, 180],
    [5, 300, 420, 150], [5, 600, 430, 150],
    [1, 440, 370, 75], [2, 450, 460, 62], [4, 520, 880, 130],
  ];

  let run = 0;
  const stale = (token) => token !== run;
  const wait = (ms, token) => new Promise((resolve, reject) =>
    setTimeout(() => (stale(token) ? reject(new Error("stale")) : resolve()), ms));
  const box = (el) => {
    const a = el.getBoundingClientRect(), s = screen.getBoundingClientRect();
    return { x: a.left - s.left, y: a.top - s.top, w: a.width, h: a.height };
  };
  const at = (el, x, y) => { el.style.transform = `translate(${x}px, ${y}px)`; };

  function dab(x, y, r, ms, token) {
    const c = document.createElementNS(NS, "circle");
    c.setAttribute("cx", x); c.setAttribute("cy", y); c.setAttribute("r", 0); c.setAttribute("fill", "#fff");
    dabs.appendChild(c);
    if (ms <= 0) { c.setAttribute("r", r); return; }
    const start = performance.now();
    const step = (now) => {
      if (stale(token)) return;
      const t = Math.min(1, (now - start) / ms);
      c.setAttribute("r", (r * (1 - (1 - t) ** 3)).toFixed(1));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function reset() {
    grid.style.transition = "none";
    grid.style.transform = "none";
    roll.style.opacity = 1;
    paint.classList.remove("on");
    lift.style.transition = "none";
    lift.style.opacity = 0;
    pick.style.opacity = 1;
    touch.className = "touch";
    dabs.replaceChildren();
    count.textContent = 0;
    bar.style.width = "0";
    pots.forEach((p) => p.classList.remove("on"));
  }

  function show(n) {
    count.textContent = n;
    bar.style.width = `${(100 * n) / 96}%`;
  }

  async function tap(x, y, token) {
    at(touch, x, y);
    touch.classList.add("on");
    await wait(220, token);
    touch.classList.add("press");
    await wait(140, token);
    touch.classList.remove("press");
  }

  async function once(token) {
    reset();
    await wait(800, token);
    // Scroll the camera roll until the photo sits near the middle.
    const p = box(pick);
    const travel = p.y + p.h / 2 - screen.clientHeight * 0.46;
    grid.style.transition = "transform 2.6s cubic-bezier(0.18, 0.7, 0.12, 1)";
    grid.style.transform = `translateY(${-travel}px)`;
    await wait(2800, token);

    // Tap it, and it lifts out to become the canvas.
    const from = box(pick);
    await tap(from.x + from.w / 2, from.y + from.h / 2, token);
    paint.classList.add("on");
    const to = box(art);
    lift.style.transition = "none";
    lift.style.width = `${from.w}px`;
    lift.style.height = `${from.h}px`;
    lift.style.transform = `translate(${from.x}px, ${from.y}px)`;
    lift.style.opacity = 1;
    pick.style.opacity = 0;
    void lift.offsetWidth;
    lift.style.transition = "transform 0.85s cubic-bezier(0.2, 0.8, 0.2, 1), width 0.85s cubic-bezier(0.2, 0.8, 0.2, 1), height 0.85s cubic-bezier(0.2, 0.8, 0.2, 1)";
    lift.style.width = `${to.w}px`;
    lift.style.height = `${to.h}px`;
    lift.style.transform = `translate(${to.x}px, ${to.y}px)`;
    touch.classList.remove("on");
    roll.style.opacity = 0;
    await wait(1000, token);

    // The photo gives way to its numbered outlines.
    lift.style.transition = "opacity 1s ease";
    lift.style.opacity = 0;
    await wait(1200, token);

    // Paint, one color at a time.
    const scale = box(art).w / 900;
    let filled = 0;
    for (const [pot, x, y, r] of strokes) {
      pots.forEach((el, i) => el.classList.toggle("on", i === pot));
      const a = box(art);
      tap(a.x + x * scale, a.y + y * scale, token).catch(() => {});
      await wait(240, token);
      dab(x, y, r, 700, token);
      filled = Math.min(90, filled + 6);
      show(filled);
      await wait(260, token);
    }
    touch.classList.remove("on");
    pots.forEach((el) => el.classList.remove("on"));
    dab(450, 450, 1300, 1100, token);
    show(96);
    await wait(3200, token);

    // Back to the top of the camera roll.
    grid.style.transition = "none";
    grid.style.transform = "none";
    pick.style.opacity = 1;
    roll.style.opacity = 1;
    paint.classList.remove("on");
    await wait(900, token);
  }

  async function loop() {
    const token = ++run;
    try { for (;;) await once(token); } catch { /* a newer run took over */ }
  }

  function rest() {
    // A still picture for Reduce Motion: the photo traced, and half of it painted.
    run++;
    reset();
    roll.style.opacity = 0;
    paint.classList.add("on");
    for (const [, x, y, r] of strokes.slice(0, 9)) dab(x, y, r, 0, run);
    show(54);
  }

  let visible = false;
  const decide = () => {
    if (still.matches) { rest(); return; }
    if (visible && !document.hidden) { if (!screen.dataset.playing) { screen.dataset.playing = "1"; loop(); } }
    else { run++; delete screen.dataset.playing; reset(); }
  };
  new IntersectionObserver((entries) => { visible = entries[0].isIntersecting; decide(); }, { threshold: 0.3 }).observe(screen);
  document.addEventListener("visibilitychange", decide);
  still.addEventListener("change", decide);
})();

// On phones the hero's button floats at the bottom. It steps aside once the
// closing button is on screen, so there are never two at once.
(() => {
  const floating = document.querySelector(".hero .cta");
  const closing = document.querySelector(".closing .get");
  if (!floating || !closing || !("IntersectionObserver" in window)) return;
  new IntersectionObserver((entries) => {
    floating.classList.toggle("away", entries[0].isIntersecting);
  }, { threshold: 0.2 }).observe(closing);
})();

// Until the app has its App Store address, the button says so instead of leading nowhere.
(() => {
  for (const button of document.querySelectorAll(".get")) {
    if (button.dataset.store) { button.href = button.dataset.store; continue; }
    const label = button.querySelector("span");
    const text = label.textContent;
    button.addEventListener("click", (e) => {
      e.preventDefault();
      label.textContent = "Coming soon to the App Store";
      setTimeout(() => { label.textContent = text; }, 2600);
    });
  }
})();

// Films play only while they are on screen, and never with reduced motion.
(() => {
  const films = document.querySelectorAll("main video");
  if (!films.length || !("IntersectionObserver" in window)) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting && !still.matches) target.play().catch(() => {});
      else target.pause();
    }
  }, { threshold: 0.4 });
  films.forEach((v) => {
    seen.observe(v);
    v.addEventListener("error", () => v.closest(".film")?.classList.add("missing"), true);
  });
})();

// Eleven finishes: one print, chosen from the list.
(() => {
  const print = document.getElementById("print");
  const buttons = document.querySelectorAll(".finish");
  if (!print || !buttons.length) return;
  for (const b of buttons) {
    b.addEventListener("click", () => {
      for (const o of buttons) o.setAttribute("aria-pressed", String(o === b));
      const src = `assets/styles/${b.dataset.style}.jpg`;
      const next = new Image();
      next.src = src;
      print.classList.add("fading");
      next.decode().catch(() => {}).then(() => {
        print.src = src;
        print.alt = `The harbour photo in the ${b.textContent} finish.`;
        print.classList.remove("fading");
      });
    });
  }
})();

