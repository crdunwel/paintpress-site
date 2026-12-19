// The hero painting. It paints itself, slowly, until someone joins in.
// Every fill has one cause: a tap, a key or the demo brush. Timers belong to
// one run and are cancelled together, so a late timer never paints.
(() => {
  const board = document.querySelector(".board");
  if (!board) return;

  const NS = "http://www.w3.org/2000/svg";
  const canvas = document.getElementById("canvas");
  const caption = document.getElementById("caption");
  const status = document.getElementById("status");
  const finale = document.getElementById("finale");
  const help = document.getElementById("help");
  const doneLabel = document.getElementById("done");
  const meter = document.getElementById("meter");
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  const spaces = [...board.querySelectorAll(".space")];
  const byId = new Map(spaces.map((s) => [s.id, s]));
  const numbers = new Map([...board.querySelectorAll(".num")].map((t) => [t.dataset.for, t]));
  const wells = [...document.querySelectorAll(".well")];
  const paint = {};
  for (const w of wells) paint[w.dataset.n] = w.style.getPropertyValue("--paint").trim();
  for (const s of spaces) s.style.setProperty("--paint", paint[s.dataset.n]);

  // Each pot shows its number in ink or white, whichever reads, and how many spaces are left.
  const counts = new Map();
  for (const w of wells) {
    const [r, g, b] = paint[w.dataset.n].match(/[0-9a-f]{2}/gi).map((h) => parseInt(h, 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    w.style.setProperty("--num", 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.22 ? "#113232" : "#ffffff");
    const left = document.createElement("small");
    left.className = "left";
    left.setAttribute("aria-hidden", "true");
    w.after(left);
    counts.set(w.dataset.n, left);
  }
  const point = (s) => {
    const t = numbers.get(s.id);
    return { x: +t.getAttribute("x"), y: +t.getAttribute("y") };
  };
  document.getElementById("total").textContent = spaces.length;

  // On a small screen, numbers grow to stay readable, as far as their space allows.
  const scale = () => board.clientWidth / 640;
  function fitNumbers() {
    const k = scale();
    for (const t of numbers.values()) {
      t.dataset.base ??= t.getAttribute("font-size");
      const base = +t.dataset.base;
      const room = +t.dataset.room;
      t.setAttribute("font-size", Math.max(base, Math.min(11 / k, room * 1.75)).toFixed(1));
    }
  }
  fitNumbers();

  // Stripes for the question mark, as in the app.
  const defs = board.querySelector("defs");
  defs.insertAdjacentHTML("beforeend",
    '<pattern id="stripes" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
    '<rect width="9" height="9" fill="#fffefa"/><rect width="3.2" height="9" fill="rgba(17,50,50,0.16)"/></pattern>');

  const brush = document.createElement("div");
  brush.className = "brush";
  brush.setAttribute("aria-hidden", "true");
  canvas.appendChild(brush);

  let painted = new Set();
  let order = [];
  let selected = "1";
  let mode = "demo"; // demo, player, replay, finished
  let stripes = false;
  let timers = new Set();
  let visible = false;
  let brushAt = { x: 560, y: 60 };

  const later = (fn, ms) => {
    const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
  };
  const cancel = () => { for (const id of timers) clearTimeout(id); timers.clear(); };
  const say = (text) => { status.textContent = text; };

  const remaining = (n) => spaces.filter((s) => s.dataset.n === n && !painted.has(s.id));
  const nextColor = () => {
    const all = wells.map((w) => w.dataset.n);
    const start = all.indexOf(selected);
    for (let k = 1; k <= all.length; k++) {
      const n = all[(start + k) % all.length];
      if (remaining(n).length) return n;
    }
    return null;
  };

  function select(n) {
    selected = n;
    for (const w of wells) w.setAttribute("aria-pressed", String(w.dataset.n === n));
    for (const s of spaces) {
      const match = s.dataset.n === n && !painted.has(s.id);
      s.classList.toggle("match", match);
      s.classList.toggle("striped", match && stripes);
      numbers.get(s.id).classList.toggle("selected", s.dataset.n === n);
      if (match) {
        s.setAttribute("tabindex", "0");
        s.setAttribute("role", "button");
        s.setAttribute("aria-label", `Space ${s.id.slice(1)}, paint ${n}`);
      } else {
        s.removeAttribute("tabindex");
        s.removeAttribute("role");
        s.removeAttribute("aria-label");
      }
    }
    brush.style.setProperty("--brush", paint[n]);
  }

  function progress() {
    doneLabel.textContent = painted.size;
    meter.style.width = `${(100 * painted.size) / spaces.length}%`;
    for (const w of wells) {
      const left = remaining(w.dataset.n).length;
      w.classList.toggle("done", left === 0);
      counts.get(w.dataset.n).textContent = left;
    }
  }

  // A wash spreads from the point of contact and is clipped to its space.
  function wash(s, x, y, seconds) {
    if (still.matches) { s.classList.add("painted"); return; }
    const box = s.getBBox();
    const r = Math.max(
      Math.hypot(x - box.x, y - box.y), Math.hypot(x - box.x - box.width, y - box.y),
      Math.hypot(x - box.x, y - box.y - box.height), Math.hypot(x - box.x - box.width, y - box.y - box.height)) + 14;
    const clip = document.createElementNS(NS, "clipPath");
    clip.id = `clip-${s.id}-${Date.now()}`;
    const shape = document.createElementNS(NS, "path");
    shape.setAttribute("d", s.getAttribute("d"));
    clip.appendChild(shape);
    defs.appendChild(clip);
    const g = document.createElementNS(NS, "g");
    g.setAttribute("class", "wash");
    g.setAttribute("clip-path", `url(#${clip.id})`);
    const c = document.createElementNS(NS, "circle");
    c.setAttribute("cx", x); c.setAttribute("cy", y); c.setAttribute("r", r);
    c.setAttribute("fill", paint[s.dataset.n]);
    c.setAttribute("filter", "url(#bloom)");
    c.style.setProperty("--spread", `${seconds}s`);
    g.appendChild(c);
    s.after(g);
    const settle = () => {
      if (!g.isConnected) return;
      s.style.transition = "stroke 0.6s ease";
      s.classList.add("painted");
      // The space now holds the same paint, so the wash can go at once.
      g.remove();
      clip.remove();
      setTimeout(() => { s.style.transition = ""; }, 60);
    };
    c.addEventListener("animationend", settle, { once: true });
    setTimeout(settle, seconds * 1000 + 120); // in case the animation never runs
  }

  function fill(s, x, y, by) {
    if (painted.has(s.id) || mode === "replay" || mode === "finished") return;
    painted.add(s.id);
    order.push(s.id);
    s.classList.remove("match", "striped");
    s.removeAttribute("tabindex"); s.removeAttribute("role"); s.removeAttribute("aria-label");
    numbers.get(s.id).classList.add("gone");
    wash(s, x, y, by === "demo" ? 0.85 : 0.7);
    progress();
    if (painted.size === spaces.length) { finish(by); return; }
    if (remaining(selected).length === 0) {
      const finished = selected;
      const n = nextColor();
      if (by === "player") say(`Paint ${finished} is finished. Paint ${n} is next.`);
      // Move on only if the painter has not already chosen another paint.
      later(() => { if (selected === finished) select(nextColor() || finished); }, by === "demo" ? 500 : 350);
    } else if (by === "player") {
      say(`${painted.size} of ${spaces.length} painted.`);
    }
  }

  function finish(by) {
    mode = "finished";
    board.classList.add("finished");
    if (by === "demo") {
      later(replay, 1600);
    } else {
      say("Finished. The picture is complete.");
      caption.textContent = "Finished. Watch it replay in the order you painted it.";
      later(() => { finale.hidden = false; }, still.matches ? 0 : 900);
    }
  }

  function clear() {
    cancel();
    for (const g of board.querySelectorAll(".wash")) g.remove();
    for (const c of defs.querySelectorAll("clipPath")) c.remove();
    for (const s of spaces) {
      s.style.transition = "none";
      s.classList.remove("painted", "match", "striped");
      numbers.get(s.id).classList.remove("gone");
    }
    void board.getBoundingClientRect();
    for (const s of spaces) s.style.transition = "";
    painted = new Set();
    board.classList.remove("finished", "replaying");
    finale.hidden = true;
  }

  // The finished picture repaints itself in the order it was painted.
  function replay() {
    const sequence = order.slice();
    const wasDemo = mode === "finished" && brush.classList.contains("on");
    clear();
    order = sequence;
    mode = "replay";
    board.classList.add("replaying");
    brush.classList.remove("on");
    finale.hidden = true;
    const step = Math.max(70, Math.min(160, 5200 / sequence.length));
    sequence.forEach((id, i) => later(() => {
      const s = byId.get(id);
      const p = point(s);
      painted.add(id);
      numbers.get(id).classList.add("gone");
      wash(s, p.x, p.y, 0.45);
      progress();
    }, 400 + i * step));
    later(() => {
      mode = "finished";
      board.classList.remove("replaying");
      board.classList.add("finished");
      if (wasDemo) later(restartDemo, 4200);
      else finale.hidden = false;
    }, 400 + sequence.length * step + 600);
  }

  function reset(next) {
    clear();
    order = [];
    mode = next;
    progress();
    select("1");
  }

  // The demo brush.
  function place(p) {
    const k = scale();
    const b = board.getBoundingClientRect();
    const c = canvas.getBoundingClientRect();
    brush.style.transform = `translate(${b.left - c.left + p.x * k - 11}px, ${b.top - c.top + p.y * k - 28}px)`;
  }

  function demoStep() {
    if (mode !== "demo" || !visible || document.hidden) return;
    const options = remaining(selected);
    if (!options.length) return;
    const target = options.reduce((best, s) => {
      const p = point(s);
      const d = Math.hypot(p.x - brushAt.x, p.y - brushAt.y);
      return d < best.d ? { s, d } : best;
    }, { s: null, d: Infinity }).s;
    const p = point(target);
    brushAt = p;
    brush.classList.add("on");
    place(p);
    later(() => {
      if (mode !== "demo") return;
      brush.classList.add("dab");
      fill(target, p.x, p.y, "demo");
      later(() => brush.classList.remove("dab"), 180);
      later(demoStep, 700);
    }, 620);
  }

  function restartDemo() {
    if (mode === "player") return;
    reset("demo");
    later(demoStep, 900);
  }

  function takeOver() {
    if (mode === "player" || (mode === "finished" && !brush.classList.contains("on"))) return;
    const wasPainting = mode === "demo";
    cancel();
    brush.classList.remove("on");
    if (wasPainting) {
      mode = "player";
      select(remaining(selected).length ? selected : nextColor() || "1");
    } else {
      reset("player");
    }
    caption.textContent = "Your turn. Choose a number, then tap the spaces that match. Hold a space to pick up its color.";
  }

  // Taps, holds and keys.
  const toBoard = (e) => {
    const m = board.getScreenCTM().inverse();
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    return { x: p.x, y: p.y };
  };
  let press = null;

  board.addEventListener("pointerdown", (e) => {
    takeOver();
    if (mode !== "player") return;
    const s = e.target.closest(".space");
    press = { s, x: e.clientX, y: e.clientY, held: false };
    if (s && !painted.has(s.id)) {
      press.timer = setTimeout(() => {
        if (!press) return;
        press.held = true;
        select(s.dataset.n);
        say(`Picked paint ${s.dataset.n}.`);
      }, 450);
    }
  });
  board.addEventListener("pointermove", (e) => {
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) { clearTimeout(press.timer); press = null; }
  });
  board.addEventListener("pointerup", (e) => {
    if (!press) return;
    clearTimeout(press.timer);
    const { s, held } = press;
    press = null;
    if (held || mode !== "player") return;
    const p = toBoard(e);
    if (s && s.dataset.n === selected && !painted.has(s.id)) { fill(s, p.x, p.y, "player"); return; }
    // A tap just beside a small matching space still fills it.
    const near = remaining(selected).find((m) => { const q = point(m); return Math.hypot(q.x - p.x, q.y - p.y) < Math.max(16, 22 / scale()); });
    if (near) { fill(near, p.x, p.y, "player"); return; }
    if (s && !painted.has(s.id)) {
      const t = numbers.get(s.id);
      t.classList.remove("nudge"); void t.getBBox(); t.classList.add("nudge");
      say(`That space takes paint ${s.dataset.n}. Hold it to pick that paint.`);
    }
  });
  board.addEventListener("pointercancel", () => { if (press) clearTimeout(press.timer); press = null; });
  board.addEventListener("contextmenu", (e) => e.preventDefault());

  board.addEventListener("keydown", (e) => {
    const s = e.target.closest(".space");
    if (!s || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    takeOver();
    const p = point(s);
    fill(s, p.x, p.y, "player");
    const next = remaining(selected)[0];
    if (next) next.focus();
  });
  board.addEventListener("focusin", takeOver);

  for (const w of wells) {
    w.addEventListener("click", () => {
      takeOver();
      if (mode !== "player") return;
      select(w.dataset.n);
      const left = remaining(w.dataset.n).length;
      say(left ? `Paint ${w.dataset.n}. ${left} ${left === 1 ? "space" : "spaces"} to go.` : `Paint ${w.dataset.n} is finished.`);
    });
  }

  help.addEventListener("click", () => {
    takeOver();
    stripes = !stripes;
    help.setAttribute("aria-pressed", String(stripes));
    select(selected);
    if (stripes) {
      const left = remaining(selected).length;
      say(`${left} ${left === 1 ? "space matches" : "spaces match"} paint ${selected}.`);
    }
  });

  document.getElementById("replay").addEventListener("click", () => { mode = "finished"; replay(); });
  document.getElementById("again").addEventListener("click", () => {
    reset("player");
    caption.textContent = "A clean sheet. Choose a number, then tap the spaces that match.";
  });

  window.addEventListener("resize", () => { place(brushAt); fitNumbers(); });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && mode === "demo" && !timers.size) later(demoStep, 600);
  });

  // Begin. With reduced motion there is no moving brush: half the picture is
  // painted and the rest waits for the visitor.
  select("1");
  progress();
  if (still.matches) {
    mode = "player";
    const half = spaces.slice().sort((a, b) => a.dataset.n - b.dataset.n).slice(0, Math.floor(spaces.length * 0.55));
    for (const s of half) { const p = point(s); fill(s, p.x, p.y, "quiet"); }
    cancel();
    select(nextColor() || "1");
    caption.textContent = "Choose a number, then tap a space that matches. Hold a space to pick up its color.";
    return;
  }
  place(brushAt);
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible && mode === "demo" && !timers.size) later(demoStep, 700);
  }, { threshold: 0.35 }).observe(board);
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
      const src = `/assets/styles/${b.dataset.style}.jpg`;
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

