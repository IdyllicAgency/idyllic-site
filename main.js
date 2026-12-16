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
    p.style.transitionDelay = `${i * 0.09}s`;
    svg.appendChild(p);
  }
}
document.querySelectorAll('[data-contours]').forEach((svg) => {
  let last = '';
  const redraw = (force) => {
    const size = `${svg.clientWidth}x${svg.clientHeight}`;
    if (size === last && !force) return;
    last = size;
    drawContours(svg);
  };
  new ResizeObserver(() => redraw()).observe(svg);
  document.fonts.ready.then(() => redraw(true)); // headline size shifts once the webfont lands
});
setTimeout(() => document.querySelectorAll('[data-contours]').forEach((el) => el.classList.add('in')), 100);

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

// Statement: split into words that light up one by one as you scroll past.
const statement = document.querySelector('[data-words]');
statement.innerHTML = statement.textContent
  .trim()
  .split(/\s+/)
  .map((w) => `<span>${w}</span> `)
  .join('');
const words = [...statement.children];

// Service cards stack: each card eases back slightly as the next one slides over it.
const cards = [...document.querySelectorAll('.stack .card')];

function onScroll() {
  const vh = innerHeight;

  const r = statement.getBoundingClientRect();
  // 0 when the paragraph's top hits 85% of the viewport, 1 when its bottom reaches 45%.
  const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.4)));
  const lit = p * words.length;
  words.forEach((w, k) => w.classList.toggle('lit', k < lit));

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

// Duplicate marquee content so the loop is seamless.
document.querySelectorAll('.marquee-track, .logo-track').forEach((t) => {
  t.innerHTML += t.innerHTML;
});

// Nav gets a background once you leave the top.
const nav = document.querySelector('.nav');
const navState = () => nav.classList.toggle('scrolled', scrollY > 40);
addEventListener('scroll', navState, { passive: true });
navState();

document.querySelectorAll('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()));
