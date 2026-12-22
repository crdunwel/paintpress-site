// The hero: the ad plays muted while it is on screen. With reduced motion it waits
// for a press of play. The sound button is the only way to hear it.
(() => {
  const ad = document.getElementById("ad");
  const sound = document.getElementById("sound");
  if (!ad) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false;
  const decide = () => {
    if (still.matches) { ad.controls = true; if (ad.muted) ad.pause(); return; }
    if (visible && !document.hidden) ad.play().catch(() => {});
    else ad.pause();
  };
  sound.addEventListener("click", () => {
    const on = ad.muted;
    ad.muted = !on;
    sound.setAttribute("aria-pressed", String(on));
    sound.setAttribute("aria-label", on ? "Turn sound off" : "Turn sound on");
    if (on) { if (ad.ended || ad.currentTime > ad.duration - 0.5) ad.currentTime = 0; ad.play().catch(() => {}); }
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => { visible = entries[0].isIntersecting; decide(); }, { threshold: 0.3 }).observe(ad);
  } else { visible = true; decide(); }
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

// The App Store address, in one place. The buttons also carry it in their
// href, so they work without this script. With no address they say so.
const STORE = "https://apps.apple.com/us/app/paintpress-paint-by-numbers/id6849609210";
(() => {
  for (const button of document.querySelectorAll(".get")) {
    const address = button.dataset.store || STORE;
    if (address) { button.href = address; continue; }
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


// The safety picture: the photos settle into the phone and the lock closes, once,
// when it comes into view. With reduced motion it is simply shown finished.
(() => {
  const safe = document.getElementById("safe");
  if (!safe || !("IntersectionObserver" in window)) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = safe.getBoundingClientRect();
  if (box.top < innerHeight && box.bottom > 0) return; // already on screen: leave it be
  safe.setAttribute("data-wait", "");
  const seen = new IntersectionObserver((entries) => {
    if (!entries[0].isIntersecting) return;
    seen.disconnect();
    requestAnimationFrame(() => safe.removeAttribute("data-wait"));
  }, { threshold: 0.5 });
  seen.observe(safe);
})();
