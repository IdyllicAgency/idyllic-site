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
