// Contour lines echoing the logo: nested L-shaped strokes that sweep off to the right.
function drawContours(svg, { n = 8, gap = 13 } = {}) {
  const NS = 'http://www.w3.org/2000/svg';
  for (let i = 0; i < n; i++) {
    const ox = i * gap; // inner lines sit further right…
    const oy = (n - 1 - i) * gap; // …and higher, so nothing crosses
    const w = Math.sin(i * 1.7) * 4; // a little hand-drawn wobble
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

// Fade/slide content in as it scrolls into view; contour SVGs draw themselves.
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
document.querySelectorAll('.reveal, [data-contours]').forEach((el) => io.observe(el));
requestAnimationFrame(() => document.querySelectorAll('[data-autodraw]').forEach((el) => el.classList.add('in')));

// Duplicate marquee content so the loop is seamless.
document.querySelectorAll('.marquee-track').forEach((t) => {
  t.innerHTML += t.innerHTML;
});

// Nav gets a background once you leave the hero.
const nav = document.querySelector('.nav');
const onScroll = () => nav.classList.toggle('scrolled', scrollY > 40);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

document.querySelectorAll('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()));
