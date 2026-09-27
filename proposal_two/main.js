// Contour lines echoing the logo (same shape as the After Hours proposal, hand-drawn wobble included):
// they drop down the left edge, turn, and ripple across the full width behind the headline,
// trending down on the right. Drawn in real pixels so the draw-in animation always reaches
// the end; redrawn whenever the hero changes size.
const heroTitle = document.querySelector('.hero-title');

function drawContours(svg, { n = 8 } = {}) {
  const NS = 'http://www.w3.org/2000/svg';
  const W = svg.clientWidth;
  const H = svg.clientHeight;
  if (!W || !H) return;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.replaceChildren();

  // Base design is 1200 wide. The left bend never shrinks below ~55% so it stays smooth on
  // phones; everything right of the bend stretches to fill the remaining width.
  const sL = Math.max(W / 1200, 0.55);
  const bend = 270 * sL;
  const sR = (W + 30 - bend) / (1230 - 270);
  const x = (v) => (v <= 270 ? v * sL : bend + (v - 270) * sR);
  // The ripple (base y ≈ 262) sits across the top of the headline. Its height scales with its
  // width so it never gets steep and crinkly on narrow screens. The bend above it gets taller on
  // tall screens so it stays a smooth swoop, and the drop stretches to fill whatever is left.
  const titleTop = heroTitle.parentElement.getBoundingClientRect().top - svg.getBoundingClientRect().top + heroTitle.offsetTop;
  const anchor = titleTop + parseFloat(getComputedStyle(heroTitle).fontSize) * 0.2;
  const sa = Math.min(1.3, Math.max(0.55, sR * 1.4));
  const sb = Math.max(sa, Math.min(2.2, (anchor / 180) * 0.4));
  const top = anchor - (262 - 180) * sb; // where the drop hands off to the bend
  const Y = {
    drop: (v) => (v / 180) * top,
    bend: (v) => anchor - (262 - v) * sb,
    ripple: (v) => anchor + (v - 262) * sa,
  };
  const gap = Math.max(7, Math.min(13, W * 0.009));
  const r = (v) => Math.round(v * 10) / 10;

  for (let i = 0; i < n; i++) {
    const ox = i * gap; // inner lines sit further right…
    const oy = (n - 1 - i) * gap; // …and higher, so nothing crosses
    const w = Math.sin(i * 1.7) * 4; // the little hand-drawn wobble
    const P = (zone, bx, by, dx = 0, dy = 0) => `${r(x(bx) + dx)},${r(Y[zone](by) + dy)}`;
    const d = `M ${P('drop', 40, -10, ox)}
      C ${P('drop', 58, 70, ox)} ${P('drop', 28 + w, 120, ox)} ${P('drop', 62, 180, ox)}
      C ${P('bend', 92, 235, ox)} ${P('bend', 150, 250, ox * 0.6, oy * 0.8)} ${P('bend', 270, 262, ox * 0.3, oy)}
      C ${P('ripple', 390, 276 + w, 0, oy)} ${P('ripple', 460, 228, 0, oy)} ${P('ripple', 570, 226, 0, oy * 0.9)}
      C ${P('ripple', 690, 224, 0, oy)} ${P('ripple', 770, 268 + w, 0, oy)} ${P('ripple', 890, 266, 0, oy)}
      C ${P('ripple', 1010, 264, 0, oy)} ${P('ripple', 1120, 290, 0, oy)} ${P('ripple', 1230, 322, 0, oy)}`;
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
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
