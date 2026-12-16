// Contour lines echoing the logo: a bundle of parallel lines that drops in from the top left
// and sweeps off the right edge.
//   Wide screens:   short drop, early bend, a long gentle run across the upper middle, then a
//                   slope down through the end of the headline and out at the "For you." line.
//   Narrow screens: a step: drop, short shelf, second drop, then out the right edge above the
//                   headline (never through it).
// Each shape is a centre line of points: x as a fraction of the width, y as a fraction of the
// distance down to the headline (t: past the headline top, as a fraction of its height). It's
// smoothed into a curve, and the lines are offset evenly either side of it so they never cross.
// Drawn in real pixels so the draw-in animation always reaches the end; redrawn on resize.
const heroTitle = document.querySelector('.hero-title');

const CONTOUR_SHAPES = {
  wide: [
    [0.088, -0.06], [0.1, 0.12], [0.135, 0.28], [0.18, 0.39], [0.28, 0.46], [0.4, 0.51],
    [0.51, 0.56], [0.575, 0.66], [0.65, 0.84], { x: 0.7, t: 0.1 }, { x: 0.76, t: 0.42 },
    { x: 0.83, t: 0.72 }, { x: 0.92, t: 0.86 }, { x: 1.04, t: 0.92 },
  ],
  narrow: [
    [0.21, -0.02], [0.212, 0.07], [0.225, 0.16], [0.25, 0.28], [0.28, 0.36], [0.34, 0.43],
    [0.4, 0.46], [0.5, 0.48], [0.6, 0.495], [0.67, 0.52], [0.7, 0.57], [0.707, 0.63],
    [0.707, 0.7], [0.74, 0.75], [0.84, 0.81], [1.0, 0.86], [1.12, 0.9],
  ],
};

// Centripetal Catmull–Rom through the points, sampled densely (no overshoot or loops on uneven spacing).
function smooth(pts, per = 28) {
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  const out = [];
  const lerp = (a, b, ta, tb, t) => (ta === tb ? a : [(a[0] * (tb - t) + b[0] * (t - ta)) / (tb - ta), (a[1] * (tb - t) + b[1] * (t - ta)) / (tb - ta)]);
  for (let s = 1; s < P.length - 2; s++) {
    const [p0, p1, p2, p3] = [P[s - 1], P[s], P[s + 1], P[s + 2]];
    const knot = (a, b) => Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.5, 1e-4);
    const t0 = 0, t1 = t0 + knot(p0, p1), t2 = t1 + knot(p1, p2), t3 = t2 + knot(p2, p3);
    for (let k = 0; k < per; k++) {
      const t = t1 + ((t2 - t1) * k) / per;
      const a1 = lerp(p0, p1, t0, t1, t), a2 = lerp(p1, p2, t1, t2, t), a3 = lerp(p2, p3, t2, t3, t);
      const b1 = lerp(a1, a2, t0, t2, t), b2 = lerp(a2, a3, t1, t3, t);
      out.push(lerp(b1, b2, t1, t2, t));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function drawContours(svg, { n = 8 } = {}) {
  const NS = 'http://www.w3.org/2000/svg';
  const W = svg.clientWidth;
  const H = svg.clientHeight;
  if (!W || !H) return;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.replaceChildren();

  // Layout position, not getBoundingClientRect on the title itself: it's mid reveal-slide at first paint.
  const titleTop = heroTitle.parentElement.getBoundingClientRect().top - svg.getBoundingClientRect().top + heroTitle.offsetTop;
  const titleH = heroTitle.offsetHeight;
  const shape = W / H < 1 ? CONTOUR_SHAPES.narrow : CONTOUR_SHAPES.wide;
  const centre = smooth(shape.map((p) => (Array.isArray(p) ? [p[0] * W, p[1] * titleTop] : [p.x * W, titleTop + p.t * titleH])));

  const gap = Math.max(7, Math.min(13, W * 0.009));
  const r = (v) => Math.round(v * 10) / 10;

  for (let i = 0; i < n; i++) {
    const pts = centre.map(([x, y], k) => {
      const [ax, ay] = centre[Math.max(k - 1, 0)];
      const [bx, by] = centre[Math.min(k + 1, centre.length - 1)];
      const len = Math.hypot(bx - ax, by - ay) || 1;
      // Even spacing either side of the centre, plus a faint hand-drawn wobble.
      const off = (i - (n - 1) / 2) * gap + Math.sin(k * 0.045 + i * 1.7) * 1.2;
      return `${r(x - ((by - ay) / len) * off)},${r(y + ((bx - ax) / len) * off)}`;
    });
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', `M ${pts.join(' L ')}`);
    p.setAttribute('pathLength', '1');
    p.style.setProperty('--n', i);
    svg.appendChild(p);
  }
}
// First draw waits for the headline webfont (its size moves the lines), up to a second, so the
// line-by-line entrance plays once from the final positions instead of restarting midway.
document.querySelectorAll('[data-contours]').forEach((svg) => {
  let last = '';
  let ready = false;
  const redraw = (force) => {
    const size = `${svg.clientWidth}x${svg.clientHeight}`;
    if (!ready || (size === last && !force)) return;
    last = size;
    drawContours(svg);
  };
  new ResizeObserver(() => redraw()).observe(svg);
  Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1000))]).then(() => {
    ready = true;
    svg.classList.add('drawing');
    redraw(true);
    setTimeout(() => svg.classList.replace('drawing', 'settled'), 4500); // .15s + 7 × .17s + 2.6s, plus slack
    document.fonts.ready.then(() => redraw(true)); // in case the font landed after the timeout
  });
});

// Fade/slide content in as it scrolls into view.
const io = new IntersectionObserver(
  (entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      io.unobserve(e.target);
    });
  },
  { threshold: 0.15, rootMargin: '0px 0px -8% 0px' }
);
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
// The hero is on screen at load, so play its entrance right away rather than waiting on the
// observer (the tagline sits in the bottom margin the observer ignores on phones).
setTimeout(() => document.querySelectorAll('.hero .reveal').forEach((el) => el.classList.add('in')), 60);

// Statements: any paragraph marked data-words is split into words that light up one by one as you
// scroll past it. Each one tracks its own position on the page.
const statements = [...document.querySelectorAll('[data-words]')].map((el) => {
  el.innerHTML = el.textContent
    .trim()
    .split(/\s+/)
    .map((w) => `<span>${w}</span> `)
    .join('');
  return { el, words: [...el.children] };
});

// Service cards stack: each card eases back slightly as the next one slides over it.
const cards = [...document.querySelectorAll('.stack .card')];

function onScroll() {
  const vh = innerHeight;

  statements.forEach(({ el, words }) => {
    const r = el.getBoundingClientRect();
    // 0 when the paragraph's top hits 85% of the viewport, 1 when its bottom reaches 45%.
    const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.4)));
    const lit = p * words.length;
    words.forEach((w, k) => w.classList.toggle('lit', k < lit));
  });

  cards.forEach((card, k) => {
    const next = cards[k + 1];
    if (!next) return;
    const cover = 1 - Math.min(1, Math.max(0, (next.getBoundingClientRect().top - card.getBoundingClientRect().top) / card.offsetHeight));
    card.style.setProperty('--cover', cover.toFixed(3));
  });
}
addEventListener('scroll', () => requestAnimationFrame(onScroll), { passive: true });
addEventListener('resize', onScroll);
onScroll();

// Service bullets expand to show detail; one open at a time per card.
document.querySelectorAll('.more-list').forEach((list) => {
  list.querySelectorAll('button').forEach((btn, k) => {
    const panel = btn.nextElementSibling;
    const id = `${list.closest('.card').querySelector('.card-num').textContent}-more-${k}`;
    panel.id = id;
    btn.setAttribute('aria-controls', id);
    btn.setAttribute('aria-expanded', 'false');
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') === 'true';
      list.querySelectorAll('button').forEach((b) => b.setAttribute('aria-expanded', 'false'));
      btn.setAttribute('aria-expanded', String(!open));
      list.closest('.card').classList.toggle('has-open', !open);
    });
  });
});

// A pinned card taller than the screen would hide its bottom. For those, pin lower (a negative
// top), so the card scrolls up until its bottom is on screen and only then holds. Measured live,
// so it adapts to phone size, rotation and bullets opening; cards that fit keep the CSS value.
function fitCards() {
  const room = innerHeight - 12;
  cards.forEach((card) => {
    card.style.top = '';
    const top = parseFloat(getComputedStyle(card).top);
    const h = card.offsetHeight; // layout height, ignores the scale-down transform
    if (top + h > room) card.style.top = `${Math.round(room - h)}px`;
  });
}
const cardSizes = new ResizeObserver(fitCards);
cards.forEach((card) => cardSizes.observe(card));
addEventListener('resize', fitCards);

// Cards pin just below the fixed nav (CSS reads --nav-h), whatever height the nav ends up.
const navBar = document.querySelector('.nav');
new ResizeObserver(() => {
  document.documentElement.style.setProperty('--nav-h', `${navBar.offsetHeight}px`);
  fitCards();
}).observe(navBar, { box: 'border-box' }); // padding shrinks when scrolled, so watch the full box

// Logo strip: 3 identical sets of logos. The strip's position wraps by exactly one set whenever it
// passes one (invisible, since the sets match), so it's endless in both directions at any moment,
// including mid-drag and mid-fling. Two sets would do; the third covers very wide screens.
const LOGO_SETS = 3;

// Duplicate marquee content so the loop is seamless. Copies are hidden from screen readers and
// skipped by Tab, so each client logo is announced and focused once; the copies still click through.
document.querySelectorAll('.marquee-track, .logo-track').forEach((t) => {
  const originals = [...t.children];
  const copies = t.classList.contains('logo-track') ? LOGO_SETS - 1 : 1;
  for (let k = 0; k < copies; k++) {
    originals.forEach((c) => {
      const copy = c.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      if (copy.tagName === 'A') copy.tabIndex = -1;
      copy.querySelectorAll('img').forEach((img) => (img.alt = ''));
      t.appendChild(copy);
    });
  }
});

// Client logos: drift slowly left; drag with a finger or mouse, or swipe sideways on a trackpad.
// It's one velocity that always eases toward a target: the drift speed normally, zero while a
// mouse hovers or a logo has keyboard focus. Let go mid-fling and it coasts, then settles back
// into the drift. The script moves the row itself (a transform), not the browser's scrolling,
// which is what lets it wrap around mid-gesture.
const logoStrip = document.querySelector('.logo-marquee');
if (logoStrip) {
  const track = logoStrip.querySelector('.logo-track');
  const SECONDS_PER_SET = 40; // drift speed: time to pass one full set of logos
  const EASE = 2.2; // how quickly speed settles back to the target after a fling (higher = sooner)
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  let set = 0; // width of one set of logos
  let pos = 0; // how far the row has moved left, px (only its remainder within a set matters)
  let v = 0; // current speed, px/s (positive = leftward)
  let hover = false;
  let focused = false;
  let wheelUntil = 0; // trackpad swipe in progress: hold still and let it drive
  let drag = null; // { id, lastX, samples: [[time, x]], moved }
  let suppressClick = false;
  let last = 0;
  let frame = 0;
  let visible = false;

  const drift = () => (reduceMotion.matches ? 0 : set / SECONDS_PER_SET);
  const paint = () => {
    const off = set ? ((pos % set) + set) % set : 0;
    track.style.transform = `translate3d(${-off}px, 0, 0)`;
  };
  const measure = () => {
    set = track.scrollWidth / LOGO_SETS;
    paint();
  };

  function tick(now) {
    const dt = Math.min(now - last, 64) / 1000;
    last = now;
    if (!drag) {
      const target = hover || focused || now < wheelUntil ? 0 : drift();
      v = target + (v - target) * Math.exp(-EASE * dt);
      pos += v * dt;
    }
    paint();
    frame = visible ? requestAnimationFrame(tick) : 0;
  }
  const start = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  // Dragging (finger or mouse). Vertical swipes still scroll the page (touch-action: pan-y in CSS);
  // if the browser takes the gesture for that, we get pointercancel and just carry on drifting.
  logoStrip.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || drag) return;
    drag = { id: e.pointerId, lastX: e.clientX, startX: e.clientX, samples: [[e.timeStamp, e.clientX]], moved: false };
    v = 0;
  });
  logoStrip.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    pos -= e.clientX - drag.lastX;
    drag.lastX = e.clientX;
    drag.samples.push([e.timeStamp, e.clientX]);
    if (drag.samples.length > 8) drag.samples.shift();
    if (!drag.moved && Math.abs(e.clientX - drag.startX) > 6) {
      drag.moved = true; // it's a drag, not a tap: keep the pointer even if it leaves the strip
      logoStrip.setPointerCapture(e.pointerId);
      logoStrip.classList.add('is-dragging');
    }
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    // Fling speed from the last ~100ms of movement.
    const recent = drag.samples.filter(([t]) => e.timeStamp - t < 100);
    if (e.type === 'pointerup' && recent.length > 1) {
      const [t0, x0] = recent[0];
      const [t1, x1] = recent[recent.length - 1];
      v = t1 > t0 ? (-(x1 - x0) / (t1 - t0)) * 1000 : 0;
    }
    suppressClick = drag.moved; // a drag that ends on a logo shouldn't open it
    drag = null;
    logoStrip.classList.remove('is-dragging');
  };
  // On the window, so a press that slips off the strip before it became a drag still ends.
  addEventListener('pointerup', endDrag);
  addEventListener('pointercancel', endDrag);
  logoStrip.addEventListener('click', (e) => {
    if (!suppressClick) return;
    suppressClick = false;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  logoStrip.addEventListener('dragstart', (e) => e.preventDefault()); // no ghost-image drag of logos

  // Sideways trackpad swipes move it (vertical ones still scroll the page).
  logoStrip.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault(); // also stops the browser's swipe-to-go-back
    pos += e.deltaX * (e.deltaMode === 1 ? 16 : 1);
    v = 0;
    wheelUntil = performance.now() + 120;
  }, { passive: false });

  // Mouse hover eases it to a stop (mouse only: phones fire hover on tap and never "leave").
  logoStrip.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && (hover = true));
  logoStrip.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && (hover = false));

  // Tab onto a logo: stop and bring it to the middle. (The browser also tries to scroll it into view
  // inside the strip, which we undo since we move the row ourselves.)
  logoStrip.addEventListener('focusin', (e) => {
    if (!e.target.matches(':focus-visible')) return;
    focused = true;
    logoStrip.scrollLeft = 0;
    pos = e.target.offsetLeft + e.target.offsetWidth / 2 - logoStrip.clientWidth / 2;
    v = 0;
  });
  logoStrip.addEventListener('focusout', () => (focused = false));

  new ResizeObserver(measure).observe(track); // logos load in after layout and change the width
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) start();
  }).observe(logoStrip);
}

// Nav gets a background once you leave the top.
const nav = document.querySelector('.nav');
const navState = () => nav.classList.toggle('scrolled', scrollY > 40);
addEventListener('scroll', navState, { passive: true });
navState();

document.querySelectorAll('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()));
