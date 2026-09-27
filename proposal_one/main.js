// Contour lines echoing the logo: nested L-shaped strokes that sweep off to the right.
function drawContours(svg, { n = 8, gap = 13 } = {}) {
  const NS = 'http://www.w3.org/2000/svg';
  for (let i = 0; i < n; i++) {
    const ox = i * gap;
    const oy = (n - 1 - i) * gap;
    const w = Math.sin(i * 1.7) * 4;
    const d = `M ${40 + ox},-10
      C ${58 + ox},70 ${28 + ox + w},120 ${62 + ox},180
      C ${92 + ox},235 ${150 + ox * 0.6},${250 + oy * 0.8} ${270 + ox * 0.3},${262 + oy}
      C ${390},${276 + oy + w} ${460},${228 + oy} ${570},${226 + oy * 0.9}
      C ${690},${224 + oy} ${770},${268 + oy + w} ${890},${266 + oy}
      C ${1010},${264 + oy} ${1120},${282 + oy} ${1230},${292 + oy}`;
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    p.setAttribute('pathLength', '1');
    p.style.transitionDelay = `${i * 0.09}s`;
    svg.appendChild(p);
  }
}
document.querySelectorAll('[data-contours]').forEach((svg) => drawContours(svg));

// One page at a time: the page that fills most of the viewport becomes "active",
// which plays its entrance, recolors the nav, and updates the dots + counter.
const pages = [...document.querySelectorAll('.page')];
const dots = document.querySelector('.dots');
const current = document.querySelector('[data-current]');
document.querySelector('[data-total]').textContent = String(pages.length).padStart(2, '0');

pages.forEach((p) => {
  const a = document.createElement('a');
  a.href = `#${p.id}`;
  a.setAttribute('aria-label', p.dataset.label);
  a.title = p.dataset.label;
  dots.appendChild(a);
});

function activate(page) {
  const idx = pages.indexOf(page);
  page.classList.add('active'); // entrance plays once, stays visible
  document.body.dataset.theme = page.dataset.theme;
  current.textContent = String(idx + 1).padStart(2, '0');
  [...dots.children].forEach((d, k) => d.classList.toggle('on', k === idx));
}

const io = new IntersectionObserver(
  (entries) => entries.forEach((e) => e.isIntersecting && activate(e.target)),
  { threshold: 0.55 }
);
pages.forEach((p) => io.observe(p));

// Duplicate marquee content so the loop is seamless.
document.querySelectorAll('.marquee-track').forEach((t) => {
  t.innerHTML += t.innerHTML;
});

document.querySelectorAll('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()));
