'use strict';
{
  const BASE = 'https://github.com/YAFAR-Playz/gucview-releases/releases/latest/download/';
  const STORE = ''; // the Microsoft Store address, once GUCView is listed there: Windows buttons then lead to it
  const LINK = { mac: BASE + 'GUCView-Mac.dmg', win: STORE || BASE + 'GUCView-Windows.exe' };
  const $ = (s) => document.querySelector(s);
  const SOON = document.documentElement.hasAttribute('data-soon'); // set by the release script until the first version is out
  document.querySelectorAll('[data-os]').forEach((a) => { a.href = LINK[a.dataset.os]; });
  if (STORE) {
    $('#win-steps').innerHTML = '<li>Open GUCView in the Microsoft Store.</li><li>Choose Install. The Store keeps it up to date.</li>';
    $('#win-why').textContent = 'Checked and signed by Microsoft, so Windows shows no warning.';
    document.querySelector('#for-win .btn').textContent = 'Get it from Microsoft Store';
  }

  // One main button, for the computer this page is open on
  const ua = navigator.userAgent, touchMac = /Mac/.test(ua) && navigator.maxTouchPoints > 1;
  const os = /iPhone|iPad|Android|Mobile/.test(ua) || touchMac ? 'phone' : /Mac/.test(ua) ? 'mac' : /Win/.test(ua) ? 'win' : '';
  const get = $('#get'), under = $('#under'), also = $('#also');
  if (os === 'mac' || os === 'win') {
    get.href = LINK[os]; get.textContent = os === 'mac' ? 'Download for Mac' : STORE ? 'Get it from Microsoft Store' : 'Download for Windows';
    under.textContent = os === 'mac' ? 'Free. macOS 12 or newer, any Mac.' : 'Free. Windows 10 or newer.';
    also.querySelector(`[data-os=${os}]`).remove(); also.prepend('Also for ');
    get.addEventListener('click', () => setTimeout(() => $(os === 'mac' ? '#for-mac' : '#for-win').scrollIntoView({ block: 'center', behavior: still.matches ? 'auto' : 'smooth' }), 600));
  } else {
    under.textContent = os === 'phone' ? 'GUCView runs on Mac and Windows. Open this page on your computer.' : 'Free, for Mac and Windows.';
    get.textContent = os === 'phone' ? 'See how to install' : 'Choose your computer';
  }

  // Nothing to download yet: say so instead of leading to a missing page
  if (SOON) {
    also.remove(); under.textContent = 'Free, for Mac and Windows.';
    [get, ...document.querySelectorAll('.btn[data-os]')].forEach((old) => { const b = document.createElement('span'); b.className = old.className + ' soon'; b.textContent = 'Coming soon'; old.replaceWith(b); });
  }

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const src = (v) => `img/dark-${v}.webp`;

  // Tour: the chosen tab glides, the picture cross-fades, and a quick second click simply wins.
  // From the keyboard both change at once: motion would only be in the way.
  const CAP = {
    schedule: 'Your week at a glance, with quizzes and exams placed on the right day.',
    cms: 'Each course has its own colour, and a mark when there is something new.',
    grades: 'Every course at a glance, with midterms one click away.',
    mail: 'Your GUC inbox, with folders in one row and room to read.',
  };
  const seg = $('.seg'), on = seg.querySelector('.on'), tabs = [...seg.querySelectorAll('button')], pic = $('#pic');
  const place = () => { const b = seg.querySelector('[aria-selected=true]'), left = b.offsetLeft - 4; on.style.setProperty('--l', left + 'px'); on.style.setProperty('--r', on.offsetWidth - left - b.offsetWidth + 'px'); };
  let turn = 0;
  async function show(tab, soft = true) {
    seg.classList.toggle('glide', soft);
    const v = tab.id.slice(4), mine = ++turn, dir = Math.sign(tabs.indexOf(tab) - tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true')) || 1;
    tabs.forEach((t) => { t.setAttribute('aria-selected', t === tab); t.tabIndex = t === tab ? 0 : -1; });
    place(); $('#view').setAttribute('aria-labelledby', tab.id); $('#cap').textContent = CAP[v];
    const next = new Image(); next.src = src(v); try { await next.decode(); } catch {}
    if (mine !== turn) return;
    document.querySelectorAll('.leaving').forEach((e) => e.remove());
    if (soft) {
      const old = pic.cloneNode(); old.removeAttribute('id'); old.removeAttribute('data-shot'); old.alt = ''; old.className = 'leaving'; pic.after(old);
      // The old screen drifts off one way while the new one follows it in. A little blur keeps the two from reading as doubled text.
      const move = still.matches ? 0 : 36, time = still.matches ? 200 : 620, easing = 'cubic-bezier(.16, 1, .3, 1)';
      old.animate({ opacity: [1, 0], filter: ['blur(0)', 'blur(6px)'], transform: ['none', `translateX(${-dir * move}px)`] }, { duration: time * .7, easing, fill: 'forwards' });
      if (move) pic.animate({ opacity: [.2, 1], transform: [`translateX(${dir * move}px)`, 'none'] }, { duration: time, easing });
      setTimeout(() => old.remove(), time * .7 + 20);
    }
    pic.dataset.shot = v; pic.src = next.src; pic.alt = `The ${tab.textContent} screen`;
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', (e) => { own(); show(t, e.detail > 0); }); // detail is 0 for Enter and Space
    t.addEventListener('pointerenter', () => { new Image().src = src(t.id.slice(4)); }); // ready before the click
    t.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { own(); const n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); show(n, false); } });
  });
  place(); addEventListener('resize', () => { seg.classList.remove('glide'); place(); });

  // The tour moves on by itself while you watch. Pointing at it or focusing it waits; choosing a tab ends it for good.
  let mineNow = still.matches;
  function own() { mineNow = true; seg.classList.remove('auto'); }
  const tour = $('.tour'), line = (go) => { seg.classList.remove('auto'); if (go && !mineNow) { void seg.offsetWidth; seg.classList.add('auto'); } };
  seg.addEventListener('animationend', (e) => { if (e.animationName !== 'wait' || mineNow) return; const i = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true'); show(tabs[(i + 1) % tabs.length]); line(true); });
  for (const [ev, h] of [['pointerenter', 1], ['pointerleave', 0], ['focusin', 1], ['focusout', 0]]) tour.addEventListener(ev, () => seg.classList.toggle('hold', !!h));
  new IntersectionObserver(([e]) => line(e.isIntersecting), { threshold: .35 }).observe($('#view'));

  // Blocks arrive as you reach them; blocks that arrive together follow each other
  const seen = new IntersectionObserver((list) => list.filter((e) => e.isIntersecting).forEach((e, i) => { e.target.style.setProperty('--d', i * .11 + 's'); e.target.classList.add('seen'); seen.unobserve(e.target); }), { rootMargin: '0px 0px -12% 0px' });
  document.querySelectorAll('[data-in]').forEach((e) => seen.observe(e));

  // Scenes run only while on screen; the grade numbers count up with their rings, once
  const live = new IntersectionObserver((list) => list.forEach((e) => {
    e.target.classList.toggle('live', e.isIntersecting);
    if (e.isIntersecting && !still.matches && !e.target.counted) { e.target.counted = true; e.target.querySelectorAll('[data-n]').forEach(count); }
  }), { threshold: .3 });
  document.querySelectorAll('.does article').forEach((e) => live.observe(e));
  function count(el) { const n = +el.dataset.n, t0 = performance.now() + 350; const step = (t) => { const p = Math.min(1, Math.max(0, (t - t0) / 1800)); el.textContent = Math.round(n * (1 - (1 - p) ** 4)) + '%'; if (p < 1) requestAnimationFrame(step); }; step(t0); }

  if (!still.matches) {
    // Notifications beside the app, one at a time
    const pings = [...document.querySelectorAll('.ping')]; let k = -1, inHero = true;
    new IntersectionObserver(([e]) => { inHero = e.isIntersecting; }).observe($('.pings'));
    const next = () => { if (!inHero || document.hidden) return; const old = pings[k]; if (old) { old.classList.add('gone'); old.classList.remove('on'); setTimeout(() => old.classList.remove('gone'), 800); } k = (k + 1) % pings.length; setTimeout(() => pings[k].classList.add('on'), old ? 350 : 0); };
    setTimeout(() => { next(); setInterval(next, 4200); }, 3000);

    // The app window leans back, and stands up as you scroll; it also leans slightly toward the pointer. A spring follows both, so nothing snaps.
    const lift = $('#lift'), frame = $('#frame'), hero = $('.hero'), clamp = (v) => Math.min(1, Math.max(0, v));
    const now = { up: 0, x: 0, y: 0, f: 0 }, vel = { up: 0, x: 0, y: 0, f: 0 }, to = { up: 0, x: 0, y: 0, f: 0 }; let raf = 0, last = 0;
    const draw = () => {
      lift.style.transform = `rotateX(${(1 - now.up) * 16 - now.y * 2.5}deg) rotateY(${now.x * 3.5}deg) scale(${.94 + now.up * .06})`;
      frame.style.transform = `perspective(1600px) rotateX(${(1 - now.f) * 9}deg) scale(${.93 + now.f * .07})`;
    };
    const tick = (t) => {
      const dt = Math.min(.032, (t - last) / 1000 || .016); last = t; let busy = false;
      for (const key in now) { vel[key] += ((to[key] - now[key]) * 70 - vel[key] * 16) * dt; now[key] += vel[key] * dt; if (Math.abs(vel[key]) > .0005 || Math.abs(to[key] - now[key]) > .0005) busy = true; }
      draw(); raf = busy ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    const scroll = () => { to.up = clamp(scrollY / (innerHeight * .55)); const r = $('#view').getBoundingClientRect(); to.f = clamp((innerHeight * 1.05 - r.top) / (innerHeight * .8)); wake(); };
    addEventListener('scroll', scroll, { passive: true }); addEventListener('resize', scroll);
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      hero.addEventListener('pointermove', (e) => { const r = hero.getBoundingClientRect(); to.x = (e.clientX - r.left) / r.width * 2 - 1; to.y = clamp((e.clientY - r.top) / r.height) * 2 - 1; wake(); });
      hero.addEventListener('pointerleave', () => { to.x = to.y = 0; wake(); });
    }
    scroll(); Object.assign(now, { up: to.up, f: to.f }); draw();
  }
}
