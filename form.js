/*
 * Conversational inquiry form — one question at a time.
 * Renders into any element with [data-inquiry]. Styling lives in style.css (.iq-*).
 */
(function () {
  // Submissions go to Formspree, which emails them to hello@idyllicagency.net (recipient is set in
  // her Formspree dashboard, not here). `Accept: application/json` makes it answer with JSON
  // instead of redirecting. On localhost we skip the network and log the payload instead;
  // add ?live to the URL to send a real test submission from your machine.
  const FORM_ENDPOINT = 'https://formspree.io/f/xbgykgrl';
  const DEMO_MODE = ['localhost', '127.0.0.1', '[::1]', ''].includes(location.hostname) && !new URLSearchParams(location.search).has('live');

  const SERVICES = [
    'PR', 'Influencer strategy', 'Social & digital', 'Web services', 'Business growth',
    'Secret shopper', 'Menu development', 'Events', 'Newsletters',
    'Cocktail classes', 'Not sure yet',
  ];
  const VENUES = ['Restaurant', 'Bar or lounge', 'Café', 'Nightlife & events', 'F&B brand', 'Something else'];

  const first = (s) => (s || '').trim().split(/\s+/)[0] || 'there';

  const STEPS = [
    { id: 'name', type: 'text', label: 'Hi! What’s your name?', placeholder: 'Your name', autocomplete: 'name', required: true },
    { id: 'business', type: 'text', label: (d) => `Nice to meet you, ${first(d.name)}. What’s your business called?`, placeholder: 'Business name', autocomplete: 'organization', required: true },
    { id: 'venue', type: 'choice', label: 'What kind of place is it?', options: VENUES, required: true },
    { id: 'services', type: 'multi', label: 'Where can we help?', hint: 'Pick as many as you like.', options: SERVICES, required: true },
    { id: 'goals', type: 'textarea', label: 'Anything we should know?', hint: 'Optional', placeholder: 'Goals, timing, big plans…' },
    { id: 'contact', type: 'contact', label: 'Where can we reach you?', required: true },
  ];

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function mount(root) {
    const data = { services: [] };
    let i = 0;

    root.innerHTML = `
      <form class="iq" novalidate>
        <div class="iq-progress" aria-hidden="true"><span></span></div>
        <input type="text" name="_gotcha" tabindex="-1" autocomplete="off" aria-hidden="true" style="display:none">

        <div class="iq-stage" aria-live="polite"></div>
        <p class="iq-error" role="alert"></p>
        <div class="iq-nav">
          <button type="button" class="iq-back" aria-label="Previous question">←</button>
          <button type="submit" class="iq-next">Next</button>
          <span class="iq-enter">or press Enter ↵</span>
        </div>
      </form>`;

    const form = root.querySelector('form');
    const stage = root.querySelector('.iq-stage');
    const bar = root.querySelector('.iq-progress span');
    const err = root.querySelector('.iq-error');
    const back = root.querySelector('.iq-back');
    const next = root.querySelector('.iq-next');
    const enter = root.querySelector('.iq-enter');

    function render() {
      const s = STEPS[i];
      const label = typeof s.label === 'function' ? s.label(data) : s.label;
      const num = `<span class="iq-num">${i + 1} / ${STEPS.length}</span>`;
      let body = '';

      if (s.type === 'text') {
        body = `<input class="iq-input" id="iq-${s.id}" name="${s.id}" type="text" placeholder="${s.placeholder}" autocomplete="${s.autocomplete}" value="${esc(data[s.id] || '')}">`;
      } else if (s.type === 'textarea') {
        body = `<textarea class="iq-input" id="iq-${s.id}" name="${s.id}" rows="3" placeholder="${s.placeholder}">${esc(data[s.id] || '')}</textarea>`;
      } else if (s.type === 'contact') {
        body = `
          <input class="iq-input" id="iq-email" name="email" type="email" placeholder="Email" autocomplete="email" value="${esc(data.email || '')}">
          <input class="iq-input" id="iq-phone" name="phone" type="tel" placeholder="Phone (optional)" autocomplete="tel" value="${esc(data.phone || '')}">`;
      } else {
        const selected = s.type === 'multi' ? data.services : [data[s.id]];
        body = `
          <div class="iq-select">
            <button type="button" class="iq-select-trigger" id="iq-${s.id}" aria-haspopup="listbox" aria-expanded="false">
              <span class="iq-select-value"></span>
              <svg viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>
            </button>
            <ul class="iq-select-list" role="listbox" tabindex="-1" aria-labelledby="iq-${s.id}"${s.type === 'multi' ? ' aria-multiselectable="true"' : ''} hidden>
              ${s.options.map((o, k) => `<li role="option" id="iq-${s.id}-${k}" data-value="${esc(o)}" aria-selected="${selected.includes(o)}">${esc(o)}<svg viewBox="0 0 12 10" aria-hidden="true"><path d="M1 5l3.5 3.5L11 1.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></li>`).join('')}
            </ul>
          </div>`;
      }

      stage.innerHTML = `
        <div class="iq-step">
          ${num}
          <label class="iq-label" for="iq-${s.type === 'contact' ? 'email' : s.id}">${esc(label)}</label>
          ${s.hint ? `<p class="iq-hint">${s.hint}</p>` : ''}
          ${body}
        </div>`;

      err.textContent = '';
      bar.style.width = `${(i / STEPS.length) * 100}%`;
      back.hidden = i === 0;
      next.textContent = i === STEPS.length - 1 ? 'Send' : 'Next';
      // Enter means "new line" in the textarea, so only show the hint where it actually advances.
      enter.hidden = ['choice', 'multi', 'textarea'].includes(s.type);

      const select = stage.querySelector('.iq-select');
      if (select) wireSelect(select, s);
      const focusable = stage.querySelector('.iq-input, .iq-select-trigger');
      // Don't yank the page to the form on first paint — only focus once someone is interacting.
      if (focusable && root.dataset.touched) focusable.focus({ preventScroll: true });
    }

    // Custom dropdown (single or multi) — listbox pattern with keyboard support.
    function wireSelect(el, s) {
      const multi = s.type === 'multi';
      const trigger = el.querySelector('.iq-select-trigger');
      const valueEl = el.querySelector('.iq-select-value');
      const list = el.querySelector('.iq-select-list');
      const opts = [...list.children];
      let active = 0;

      const chosen = () => (multi ? data.services : data[s.id] ? [data[s.id]] : []);
      const paint = () => {
        const c = chosen();
        valueEl.textContent = !c.length ? (multi ? 'Choose any' : 'Choose one') : c.length > 2 ? `${c[0]}, ${c[1]} +${c.length - 2}` : c.join(', ');
        valueEl.classList.toggle('is-placeholder', !c.length);
        opts.forEach((o, k) => {
          o.setAttribute('aria-selected', c.includes(o.dataset.value));
          o.classList.toggle('is-active', k === active);
        });
        list.setAttribute('aria-activedescendant', opts[active].id);
      };
      const setActive = (k) => {
        active = (k + opts.length) % opts.length;
        paint();
        opts[active].scrollIntoView({ block: 'nearest' });
      };
      const open = () => {
        root.dataset.touched = '1';
        const first = opts.findIndex((o) => chosen().includes(o.dataset.value));
        active = first === -1 ? 0 : first;
        list.hidden = false;
        el.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');
        paint();
        list.focus({ preventScroll: true });
      };
      const close = (refocus = true) => {
        list.hidden = true;
        el.classList.remove('is-open');
        trigger.setAttribute('aria-expanded', 'false');
        if (refocus) trigger.focus({ preventScroll: true });
      };
      const choose = (k) => {
        const v = opts[k].dataset.value;
        active = k;
        err.textContent = '';
        if (multi) {
          const at = data.services.indexOf(v);
          at === -1 ? data.services.push(v) : data.services.splice(at, 1);
          paint();
        } else {
          data[s.id] = v;
          paint();
          close();
        }
      };

      trigger.addEventListener('click', () => (list.hidden ? open() : close()));
      trigger.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          open();
        }
      });
      opts.forEach((o, k) => {
        o.addEventListener('mousedown', (e) => e.preventDefault()); // keep focus on the list
        o.addEventListener('click', () => choose(k));
        o.addEventListener('mousemove', () => active !== k && setActive(k));
      });
      list.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown') setActive(active + 1);
        else if (e.key === 'ArrowUp') setActive(active - 1);
        else if (e.key === 'Home') setActive(0);
        else if (e.key === 'End') setActive(opts.length - 1);
        else if (e.key === 'Enter' || e.key === ' ') choose(active);
        else if (e.key === 'Escape' || (e.key === 'Tab' && multi)) return close(e.key === 'Escape');
        else if (e.key === 'Tab') return close(false);
        else if (e.key.length === 1) {
          // type-ahead: jump to the next option starting with that letter
          const ch = e.key.toLowerCase();
          const hit = opts.findIndex((o, k) => k > active && o.textContent.trim().toLowerCase().startsWith(ch));
          const wrap = opts.findIndex((o) => o.textContent.trim().toLowerCase().startsWith(ch));
          if (hit !== -1 || wrap !== -1) setActive(hit !== -1 ? hit : wrap);
        } else return;
        e.preventDefault();
        e.stopPropagation();
      });
      list.addEventListener('blur', () => setTimeout(() => !el.contains(document.activeElement) && close(false), 0));

      paint();
    }

    function collect() {
      stage.querySelectorAll('.iq-input').forEach((el) => (data[el.name] = el.value.trim()));
    }

    function validate() {
      const s = STEPS[i];
      if (!s.required) return '';
      if (s.type === 'contact') {
        if (!/^\S+@\S+\.\S+$/.test(data.email || '')) return 'We’ll need a valid email to reply.';
        return '';
      }
      if (s.type === 'multi') return data.services.length ? '' : 'Pick at least one.';
      return data[s.id] ? '' : 'Just this one, please.';
    }

    function go(to) {
      const step = stage.querySelector('.iq-step');
      step.classList.add(to > i ? 'is-leaving' : 'is-leaving-back');
      setTimeout(() => {
        i = to;
        render();
      }, 220);
    }

    async function advance() {
      root.dataset.touched = '1';
      collect();
      const problem = validate();
      if (problem) {
        err.textContent = problem;
        return;
      }
      if (i < STEPS.length - 1) return go(i + 1);
      await submit();
    }

    async function submit() {
      // Formspree special fields: `email` becomes the Reply-To (so she can just hit Reply),
      // `subject` the email subject, and a filled-in `_gotcha` (hidden honeypot) marks it as spam.
      const payload = {
        subject: `New inquiry: ${data.business}`,
        name: data.name,
        business: data.business,
        venue: data.venue,
        services: data.services.join(', '),
        goals: data.goals || '',
        email: data.email,
        phone: data.phone || '',
        _gotcha: form.querySelector('[name="_gotcha"]').value,
      };
      next.disabled = true;
      next.textContent = 'Sending…';
      try {
        if (DEMO_MODE) {
          console.info('[inquiry] demo mode — would POST to', FORM_ENDPOINT, payload);
          await new Promise((r) => setTimeout(r, 700));
        } else {
          const res = await fetch(FORM_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify(payload),
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
        }
        bar.style.width = '100%';
        form.classList.add('is-done');
        stage.innerHTML = `
          <div class="iq-step iq-done">
            <p class="iq-label">Thank you, ${esc(first(data.name))}.</p>
            <p class="iq-hint">We’ll be in touch soon.</p>
          </div>`;
      } catch (e) {
        console.error('[inquiry] submit failed', e);
        err.innerHTML = 'That didn’t go through. Try again, or email <a href="mailto:hello@idyllicagency.net">hello@idyllicagency.net</a>.';
        next.disabled = false;
        next.textContent = 'Send';
      }
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      advance();
    });
    back.addEventListener('click', () => {
      collect();
      go(i - 1);
    });

    // Cmd/Ctrl+Enter advances from anywhere, including the textarea.
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        advance();
      }
    });

    render();
  }

  document.querySelectorAll('[data-inquiry]').forEach(mount);
})();
