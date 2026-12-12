import { createStage } from './stage.js';

// ------------------------------------------------------------------
// Fill these in and the contact buttons go live.
const CONTACT = {
  email: 'nathwanikartik0411@gmail.com',
  instagram: 'https://instagram.com/kartiiknathwanii',
  whatsapp: '919104511350',
};
// ------------------------------------------------------------------

const { gsap, ScrollTrigger } = window;
gsap.registerPlugin(ScrollTrigger);

const qs = new URLSearchParams(location.search);
const reduce = false; // full motion for everyone (he asked for it always smooth)
document.documentElement.classList.add('force-motion');
const isMobile = () => innerWidth < 820;
// phones: the browser bar showing/hiding must not re-measure the page mid-scroll (that causes jumps)
ScrollTrigger.config({ ignoreMobileResize: true });
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

document.body.classList.add('loading');
history.scrollRestoration = 'manual';
scrollTo(0, 0);

// ---------------- smooth scroll ----------------
let lenis = null;
if (!reduce && window.Lenis) {
  lenis = new window.Lenis({ lerp: 0.06, wheelMultiplier: 0.55, touchMultiplier: 0.75 });
  lenis.stop();
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href'); if (!id.startsWith('#') || id.length < 2) return;
  const el = $(id); if (!el) return; e.preventDefault();
  lenis ? lenis.scrollTo(el, { duration: 1.6 }) : el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
}));

// ---------------- 3D me ----------------
// Drop the AI model in as assets/me.glb (and optional extra animations as assets/me-anims.glb).
const cursorEl = document.querySelector('.cursor');
let avatar = createStage($('#avatar'), {
  url: qs.get('model') || 'assets/me.glb',
  mobile: isMobile(),
  onHover: (h) => { if (!cursorEl) return; cursorEl.classList.toggle('big', h); cursorEl.querySelector('.cursor-label').textContent = h ? 'Boop' : ''; },
});
const hoverCursor = (h) => { if (!cursorEl) return; cursorEl.classList.toggle('big', h); cursorEl.querySelector('.cursor-label').textContent = h ? 'Boop' : ''; };
const avatarReady = avatar.ready
  .then((info) => { document.body.classList.add('has-model'); console.info('3D me loaded. Animations:', info.clips); })
  .catch(async (err) => {
    // no GLB yet: use the interactive render instead
    console.info('No 3D model file yet, using the render:', err?.message || err);
    $('#avatar').style.display = 'none';
    const { createFlat } = await import('./flat.js');
    avatar = createFlat({ onHover: hoverCursor });
    try { await avatar.ready; document.body.classList.add('has-render'); }
    catch (_) { document.body.classList.add('no-model'); avatar.el.remove(); avatar = null; }
  });

const num = (v, d = 0) => (v === undefined || v === '' ? d : parseFloat(v));
function placeAvatar(el) {
  if (!avatar || !el) return;
  const m = isMobile(), d = el.dataset;
  avatar.setPlace(num(m ? d.cxM : d.cx), num(m ? d.cyM : d.cy), num(d.yaw), d.ruler !== 'off');
  if (d.anim) avatar.setSection(d.anim.split(','));
}

// ---------------- loader ----------------
const loaderNum = $('#loaderNum'), loaderBar = $('#loaderBar');
const counter = { v: 0 };
const loadTween = gsap.to(counter, {
  v: 100, duration: reduce ? 0.3 : 2.2, ease: 'power2.inOut',
  onUpdate() { const v = Math.round(counter.v); loaderNum.textContent = String(v).padStart(2, '0'); loaderBar.style.width = v + '%'; },
});

Promise.all([avatarReady, loadTween.then(), document.fonts.ready]).then(intro);

function intro() {
  const tl = gsap.timeline();
  tl.to('#loader', { yPercent: -100, duration: reduce ? 0.2 : 1.1, ease: 'expo.inOut' })
    .set('#loader', { display: 'none' })
    .add(() => {
      document.body.classList.remove('loading');
      lenis && lenis.start();
      placeAvatar($('.hero'));
      if (avatar) gsap.delayedCall(0.6, () => avatar && avatar.say('Hi! Main Kartik 👋'));
    }, '-=0.5')
    .from('.hero-title .w', { yPercent: 115, rotate: 4, duration: 1.2, stagger: 0.09, ease: 'expo.out' }, '-=0.35')
    .from('.hero .reveal-up', { y: 30, opacity: 0, duration: 1, stagger: 0.12, ease: 'power3.out' }, '-=0.8')
    .from('.nav', { y: -40, opacity: 0, duration: 0.9, ease: 'power3.out' }, '<');
  tl.add(() => { buildScroll(); ScrollTrigger.refresh(); });
}

// ---------------- scroll scenes ----------------
function buildScroll() {
  // --- hero: title drifts away as you leave
  // pinned zoom: scroll pulls the camera into his face, holds, then lets go
  const ease = (x) => x * x * (3 - 2 * x);
  const zoomAt = (p) => (p < 0.45 ? ease(p / 0.45) : p < 0.72 ? 1 : 1 - ease((p - 0.72) / 0.28));
  gsap.timeline({ scrollTrigger: { trigger: '.hero', pin: true, start: 'top top', end: '+=280%', scrub: true,
      onUpdate: (s) => avatar && avatar.setZoom && avatar.setZoom(zoomAt(s.progress)) } })
    .to('.hero-inner, .hero-tag, .scroll-cue', { opacity: 0, y: -40, duration: 0.3, ease: 'none' }, 0)
    .to('.zoom-cap', { opacity: 1, duration: 0.1 }, 0.42)
    .to('.zoom-cap', { opacity: 0, duration: 0.1 }, 0.7)
    .to({}, { duration: 0.3 }, 0.7);
  ScrollTrigger.create({ onUpdate: (s) => avatar && avatar.setVelocity && avatar.setVelocity(s.getVelocity()) });
  shapeTrigger($('.hero'));

  // --- marquee loop that speeds up with scroll velocity
  const mq = $('#marquee'); mq.innerHTML += mq.innerHTML;
  const loop = gsap.to(mq, { xPercent: -50, duration: 28, ease: 'none', repeat: -1 });
  ScrollTrigger.create({ onUpdate(self) { const v = Math.min(5, 1 + Math.abs(self.getVelocity()) / 400); gsap.to(loop, { timeScale: v * (self.direction || 1), duration: 0.3, overwrite: true }); gsap.to(loop, { timeScale: 1, delay: 0.3, duration: 0.8 }); } });

  // --- manifesto: words light up one by one
  const mt = $('#manifesto');
  splitWords(mt);
  gsap.to($$('.mw', mt), { opacity: 1, stagger: 0.08, ease: 'none', scrollTrigger: { trigger: '.manifesto', start: 'top 55%', end: 'bottom 85%', scrub: true } });
  shapeTrigger($('.manifesto'));

  // --- a little spider drops on its thread over the contact section
  const dg = $('.dangle');
  if (dg) gsap.fromTo(dg, { '--len': '0px' }, { '--len': () => Math.round(innerHeight * 0.32) + 'px', ease: 'none',
    scrollTrigger: { trigger: '.contact', start: 'top 90%', end: 'top 20%', scrub: 0.8 } });

  // --- domain: zoom on his face, Sukuna's marks draw in, then he's himself again
  const dom = $('.domain');
  if (dom) {
    const env = (p) => (p < 0.3 ? ease(p / 0.3) : p < 0.75 ? 1 : 1 - ease((p - 0.75) / 0.25));
    ScrollTrigger.create({
      trigger: dom, pin: true, start: 'top top', end: '+=330%', scrub: true,
      onToggle: (s) => { if (s.isActive) placeAvatar(dom); else if (avatar) { avatar.setZoom && avatar.setZoom(0); avatar.setCurse && avatar.setCurse(0); } document.body.classList.toggle('in-domain', s.isActive); if (!s.isActive) document.body.style.setProperty('--d', 0); },
      onUpdate: (s) => {
        const p = s.progress, e = env(p);
        avatar && avatar.setZoom && avatar.setZoom(e * 0.85);
        avatar && avatar.setCurse && avatar.setCurse(p < 0.75 ? Math.max(0, Math.min(1, (p - 0.12) / 0.3)) : 1 - ease((p - 0.75) / 0.2));
        document.body.style.setProperty('--d', e.toFixed(3));
      },
    });
  }

  // --- method: horizontal scroll, each rule morphs the 3D me
  const track = $('#methodTrack'), rules = $$('.rule', track);
  const dist = () => track.scrollWidth - track.parentElement.clientWidth + 80;
  const hz = gsap.to(track, {
    x: () => -dist(), ease: 'none',
    scrollTrigger: {
      trigger: '.method', pin: true, scrub: 1, start: 'top top', end: () => '+=' + Math.round(dist() * 2.2), invalidateOnRefresh: true,
      onUpdate: (s) => { $('#methodBar').style.width = s.progress * 100 + '%'; },
      onEnter: () => methodShape(rules[0], 0), onEnterBack: () => methodShape(rules[rules.length - 1], rules.length - 1),
    },
  });
  rules.forEach((r, i) => {
    ScrollTrigger.create({ trigger: r, containerAnimation: hz, start: 'left 62%', end: 'right 62%',
      onToggle: (s) => s.isActive && hz.scrollTrigger.isActive && methodShape(r, i) });
    gsap.from(r.querySelectorAll('h3, p'), { y: 30, opacity: 0, stagger: 0.08, duration: 0.8, ease: 'power3.out',
      scrollTrigger: { trigger: r, containerAnimation: hz, start: 'left 85%' } });
  });
  function methodShape(r, i) {
    rules.forEach((x) => x.classList.toggle('active', x === r));
    $('#ruleNow').textContent = String(i + 1).padStart(2, '0');
    $('#avatar').classList.remove('dim');
    if (!avatar) return;
    avatar.setPlace(isMobile() ? 0 : -1.95, isMobile() ? 1.25 : 0, 0.35, false);
    avatar.setSection(r.dataset.anim.split(','));
  }

  // --- retention graph: scroll = playing the video
  buildRetention();
  // --- selected work
  buildWork();
  // --- me: spotlight on the 3D model
  shapeTrigger($('.me'));
  gsap.from('.fact', { y: 30, opacity: 0, stagger: 0.08, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: '.me', start: 'top 55%' } });

  // --- expect: rows + counters
  $$('.ex').forEach((row) => {
    gsap.from(row, { x: -80, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: row, start: 'top 85%' } });
    $$('[data-count]', row).forEach((b) => {
      const end = +b.dataset.count, start = +(b.dataset.from || 0), o = { v: start };
      ScrollTrigger.create({ trigger: row, start: 'top 80%', once: true,
        onEnter: () => gsap.to(o, { v: end, duration: 1.6, ease: 'power3.out', onUpdate: () => (b.textContent = Math.round(o.v)) }) });
    });
  });
  shapeTrigger($('.expect'));

  // --- contact
  gsap.from('.contact-title .w', { yPercent: 110, duration: 1.1, stagger: 0.1, ease: 'expo.out', scrollTrigger: { trigger: '.contact', start: 'top 55%' } });
  gsap.from('.contact-sub, .contact-btns .btn', { y: 24, opacity: 0, duration: 0.9, stagger: 0.08, ease: 'power3.out', scrollTrigger: { trigger: '.contact', start: 'top 45%' } });
  shapeTrigger($('.contact'));
}

function shapeTrigger(el, opts = {}) {
  ScrollTrigger.create({
    trigger: el, start: 'top 55%', end: 'bottom 45%',
    onToggle: (s) => { if (s.isActive) { placeAvatar(el); $('#avatar').classList.toggle('dim', !!opts.dim); } },
  });
}

function splitWords(el) {
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((w) => {
          if (!w.trim()) { frag.appendChild(document.createTextNode(w)); return; }
          const s = document.createElement('span'); s.className = 'mw'; s.textContent = w; frag.appendChild(s);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) {
        if (n.tagName === 'EM') { n.classList.add('mw'); } else walk(n);
      }
    });
  };
  walk(el);
}

// ---------------- retention graph ----------------
const avgCurve = (t) => 0.3 + 0.7 * Math.exp(-t * 7) - 0.12 * t;                 // the cliff after 3 seconds
const myCurve = (t) => 1 - 0.07 * (1 - Math.exp(-t * 14)) - 0.1 * t
  + 0.035 * Math.exp(-(((t - 0.45) / 0.05) ** 2)) + 0.06 * Math.exp(-(((t - 0.86) / 0.06) ** 2)); // bumps on hold + hit
const cy = (v) => 20 + (1 - v) * 360;
function curvePath(f, n = 120) { let d = ''; for (let i = 0; i <= n; i++) { const t = i / n; d += (i ? 'L' : 'M') + (t * 1000).toFixed(1) + ' ' + cy(f(t)).toFixed(1); } return d; }

function setChartH() { const c = $('#retChart'); if (c) c.style.setProperty('--chart-h', c.clientHeight + 'px'); }
function buildRetention() {
  const sec = $('.ret'); if (!sec) return;
  const mine = curvePath(myCurve);
  $('#retMine').setAttribute('d', mine);
  $('#retArea').setAttribute('d', mine + ' L1000 400 L0 400 Z');
  $('#retAvgPath').setAttribute('d', curvePath(avgCurve));
  const clip = $('#retClipRect'), dot = $('#retDot'), cur = $('#retCursor'), num = $('#retNum'), tEl = $('#retT'), avgEl = $('#retAvg');
  const ghost = $('#retGhost'), beats = $$('.beat');
  let word = 'HOOK';
  const render = (p) => {
    clip.setAttribute('width', p * 1000);
    const v = myCurve(p);
    dot.style.left = cur.style.left = p * 100 + '%';
    dot.style.top = (cy(v) / 400) * 100 + '%';
    num.textContent = Math.round(Math.min(1, v) * 100);
    avgEl.textContent = Math.round(avgCurve(p) * 100) + '%';
    const secs = Math.floor(p * 30); tEl.textContent = `0:${String(secs).padStart(2, '0')}`;
    let w = 'HOOK';
    beats.forEach((b) => { const on = p >= +b.dataset.at; b.classList.toggle('on', on); if (on) w = b.dataset.word; });
    if (w !== word) { word = w; ghost.textContent = w; gsap.fromTo(ghost, { scale: 1.12, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: 'power3.out' }); }
  };
  render(0); setChartH();
  ScrollTrigger.create({
    trigger: sec, pin: true, scrub: true, start: 'top top', end: '+=440%',
    onToggle: (s) => { if (s.isActive) { placeAvatar(sec); $('#avatar').classList.add('dim'); } },
    onUpdate: (s) => render(Math.min(1, s.progress / 0.92)),
  });
  gsap.from('.ret-head > *, .ret-live', { y: 40, opacity: 0, stagger: 0.1, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: sec, start: 'top 70%' } });
}

// ---------------- un-dim canvas outside dim sections ----------------
// (sections without dim set their own state in shapeTrigger)

// ---------------- selected work: real reels ----------------
function buildWork() {
  const reels = $$('.reel');
  if (!reels.length) return;
  // load + play muted only while on screen (saves data on phones)
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    const r = e.target, v = $('video', r);
    if (e.isIntersecting) { if (!v.getAttribute('src')) v.src = r.dataset.src; v.play().catch(() => {}); r.classList.add('on'); }
    else { v.pause(); r.classList.remove('on'); }
  }), { threshold: 0.3 });
  reels.forEach((r) => io.observe(r));
  // tilt toward the cursor
  if (!matchMedia('(hover: none)').matches) reels.forEach((r) => {
    const el = $('.phone, .screen', r);
    r.addEventListener('pointermove', (e) => {
      const b = r.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5;
      gsap.to(el, { rotateY: x * (r.classList.contains('wide') ? 8 : 18), rotateX: -y * 10, duration: 0.5, ease: 'power3.out', transformPerspective: 900 });
    });
    r.addEventListener('pointerleave', () => gsap.to(el, { rotateY: 0, rotateX: 0, duration: 1, ease: 'elastic.out(1,0.55)' }));
  });
  // click = full player with sound
  const lb = $('#lightbox'), lv = $('#lbVideo');
  const open = (r) => {
    $$('.reel video').forEach((v) => v.pause());
    lv.src = r.dataset.src; lv.poster = $('video', r).poster; lv.muted = false; lv.currentTime = 0;
    $('#lbTag').textContent = $('.tag', r).textContent; $('#lbIg').href = r.dataset.ig;
    lb.classList.add('open'); lb.setAttribute('aria-hidden', 'false'); lenis && lenis.stop();
    lv.play().catch(() => {});
  };
  const close = () => {
    lb.classList.remove('open'); lb.setAttribute('aria-hidden', 'true'); lv.pause(); lv.removeAttribute('src'); lv.load(); lenis && lenis.start();
    $$('.reel.on video').forEach((v) => v.play().catch(() => {}));
  };
  reels.forEach((r) => { r.addEventListener('click', () => open(r)); r.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(r); } }); });
  $('#lbClose').addEventListener('click', close);
  lb.addEventListener('click', (e) => { if (e.target === lb) close(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && lb.classList.contains('open')) close(); });
  // entrance + counters
  gsap.from('.work-head > *', { y: 40, opacity: 0, stagger: 0.1, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '.work', start: 'top 70%' } });
  gsap.from('.work-stage .reel', { y: 140, rotateX: 28, opacity: 0, stagger: 0.14, duration: 1.3, ease: 'power3.out', scrollTrigger: { trigger: '.work-stage', start: 'top 85%' } });
  gsap.from('.reel.wide', { y: 100, opacity: 0, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: '.reel.wide', start: 'top 85%' } });
  $$('.stats b[data-n]').forEach((b) => {
    const end = +b.dataset.n, dec = +(b.dataset.dec || 0), suf = b.dataset.suf || '', o = { v: 0 };
    const fmt = (v) => (dec ? v.toFixed(dec) : Math.round(v).toLocaleString('en-IN')) + suf;
    b.textContent = fmt(0);
    ScrollTrigger.create({ trigger: b, start: 'top 90%', once: true, onEnter: () => gsap.to(o, { v: end, duration: 1.8, ease: 'power3.out', onUpdate: () => (b.textContent = fmt(o.v)) }) });
  });
  shapeTrigger($('.work'), { dim: true });
}

// ---------------- cursor: a web splat on a strand ----------------
const splatPath = (R) => {
  let d = '';
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; d += `M0 0L${(Math.cos(a) * R).toFixed(2)} ${(Math.sin(a) * R).toFixed(2)}`; }
  [R * 0.38, R * 0.72].forEach((r) => { for (let i = 0; i < 8; i++) {
    const a1 = (i / 8) * Math.PI * 2 + 0.2, a2 = ((i + 1) / 8) * Math.PI * 2 + 0.2, am = (a1 + a2) / 2, k = r * 0.82;
    d += `M${(Math.cos(a1) * r).toFixed(2)} ${(Math.sin(a1) * r).toFixed(2)}Q${(Math.cos(am) * k).toFixed(2)} ${(Math.sin(am) * k).toFixed(2)} ${(Math.cos(a2) * r).toFixed(2)} ${(Math.sin(a2) * r).toFixed(2)}`; } });
  return d;
};
(() => {
  if (matchMedia('(hover: none)').matches) return;
  const cur = $('.cursor'), dot = $('.cursor-dot'), ring = $('.cursor-ring'), label = $('.cursor-label');
  const strand = $('.cursor-strand path');
  $('.sp', dot).setAttribute('d', splatPath(11));
  let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, spin = 0;
  addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; });
  gsap.ticker.add(() => {
    rx += (mx - rx) * 0.12; ry += (my - ry) * 0.12;
    const dist = Math.hypot(mx - rx, my - ry);
    spin += 0.4 + dist * 0.05;
    dot.style.transform = `translate(${mx}px,${my}px) translate(-50%,-50%) rotate(${spin}deg)`;
    ring.style.transform = `translate(${mx}px,${my}px) translate(-50%,-50%)`;
    // the strand sags between where you were and where you are
    const sag = Math.min(60, dist * 0.35);
    strand.setAttribute('d', `M${rx.toFixed(1)} ${ry.toFixed(1)}Q${((rx + mx) / 2).toFixed(1)} ${((ry + my) / 2 + sag).toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`);
    strand.style.opacity = Math.min(0.9, dist / 40);
  });
  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest('[data-cursor], a, button, .card');
    cur.classList.toggle('big', !!(t && t.dataset.cursor));
    cur.classList.toggle('hover', !!(t && !t.dataset.cursor));
    label.textContent = t && t.dataset.cursor ? t.dataset.cursor : '';
  });
  // every click leaves a little web stuck to the page
  addEventListener('pointerdown', (e) => {
    gsap.fromTo(dot, { scale: 1.9 }, { scale: 1, duration: 0.4, ease: 'back.out(3)' });
    const ns = 'http://www.w3.org/2000/svg', st = document.createElementNS(ns, 'svg');
    st.setAttribute('viewBox', '-12 -12 24 24'); st.setAttribute('class', 'web-stamp');
    st.innerHTML = `<path d="${splatPath(11)}"/>`;
    st.style.left = e.clientX + 'px'; st.style.top = e.clientY + 'px'; st.style.rotate = Math.random() * 90 + 'deg';
    cur.appendChild(st);
    gsap.timeline({ onComplete: () => st.remove() }).fromTo(st, { scale: 0.2, opacity: 1 }, { scale: 1, duration: 0.25, ease: 'back.out(2.5)' }).to(st, { opacity: 0, duration: 0.8, delay: 0.6 });
  });
})();

// ---------------- magnetic ----------------
$$('.magnetic').forEach((el) => {
  el.addEventListener('pointermove', (e) => { const b = el.getBoundingClientRect(); gsap.to(el, { x: (e.clientX - b.left - b.width / 2) * 0.35, y: (e.clientY - b.top - b.height / 2) * 0.35, duration: 0.5, ease: 'power3.out' }); });
  el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1, 0.4)' }));
});

// ---------------- IST clock ----------------
(() => {
  const el = $('#clock');
  const tick = () => {
    const now = new Date();
    const t = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }).format(now);
    const h = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23' }).format(now);
    el.textContent = `IST ${t} · ${h >= 9 && h < 24 ? 'editing' : 'rendering'}`;
  };
  tick(); setInterval(tick, 15000);
})();

// ---------------- (for M) ----------------
// Built once on load and only played on demand: transforms + opacity only, nothing created mid-animation.
(() => {
  const FLOWERS = ['🌹', '🌹', '🌹', '🌸', '🌺', '🌷', '🌹', '💐', '🌸', '🌹'];
  const small = innerWidth < 820, NB = small ? 22 : 36, NR = small ? 18 : 30;
  const bloom = document.createElement('div'); bloom.className = 'bloom';
  bloom.innerHTML = '<div class="bloom-msg"><span>I love you</span><b>my Mahii princess</b></div>';
  const msg = bloom.querySelector('.bloom-msg');
  const mk = (cls) => { const f = document.createElement('i'); f.className = 'flower ' + cls; bloom.appendChild(f); return f; };
  const blooms = Array.from({ length: NB }, () => mk('b')), rains = Array.from({ length: NR }, () => mk('r'));
  [...blooms, ...rains].forEach((f, i) => { f.textContent = FLOWERS[i % FLOWERS.length]; });
  document.body.appendChild(bloom);   // stays in the page (hidden) so the emoji are already drawn once
  gsap.set(bloom, { autoAlpha: 0 }); gsap.set(msg, { xPercent: -50, yPercent: -50 });
  // build 20 hearts once too
  const hearts = Array.from({ length: 20 }, () => { const h = document.createElement('i'); h.className = 'heart'; h.textContent = '♥'; document.body.appendChild(h); return h; });
  gsap.set(hearts, { autoAlpha: 0 });

  let tl = null, typed = '';
  function forMahii() {
    if (tl && tl.isActive()) return;
    const W = innerWidth, H = innerHeight;
    tl = gsap.timeline({ defaults: { force3D: true } });
    tl.set(bloom, { autoAlpha: 1 }, 0)
      .fromTo(bloom, { '--bg': 0 }, { '--bg': 1, duration: 0.35, ease: 'power2.out' }, 0)
      .fromTo(msg, { scale: 0.7, autoAlpha: 0, y: 20 }, { scale: 1, autoAlpha: 1, y: 0, duration: 0.7, ease: 'back.out(1.8)' }, 0.05);
    blooms.forEach((f) => {
      gsap.set(f, { x: Math.random() * W, y: Math.random() * H, fontSize: (small ? 22 : 28) + Math.random() * (small ? 24 : 38) });
      tl.fromTo(f, { scale: 0, rotation: -60, autoAlpha: 0 }, { scale: 1, rotation: (Math.random() - 0.5) * 30, autoAlpha: 1, duration: 0.6, ease: 'back.out(2)' }, Math.random() * 0.5)
        .to(f, { y: '+=12', duration: 1.6, ease: 'sine.inOut', yoyo: true, repeat: 2 }, 0.7);
    });
    rains.forEach((f) => {
      const x0 = Math.random() * W, size = 18 + Math.random() * 28;
      tl.fromTo(f, { x: x0, y: -60, rotation: 0, autoAlpha: 1, fontSize: size },
        { x: x0 + (Math.random() - 0.5) * 180, y: H + 80, rotation: (Math.random() - 0.5) * 420, duration: 2.4 + Math.random() * 1.8, ease: 'none' }, Math.random() * 2.6);
    });
    const r = avatar && avatar.el ? avatar.el.querySelector('img.main').getBoundingClientRect() : { left: W / 2 - 60, top: H / 3, width: 120, height: 300 };
    hearts.forEach((h, i) => {
      tl.fromTo(h, { x: r.left + r.width * (0.2 + Math.random() * 0.6), y: r.top + r.height * (0.15 + Math.random() * 0.3), scale: 0.6 + Math.random(), autoAlpha: 1 },
        { x: '+=' + (Math.random() - 0.5) * 220, y: '-=' + (160 + Math.random() * 240), rotation: (Math.random() - 0.5) * 60, autoAlpha: 0, duration: 1.8, ease: 'power2.out' }, i * 0.03);
    });
    tl.to(bloom, { autoAlpha: 0, duration: 0.7, ease: 'power2.inOut' }, 5);
    avatar && avatar.say && avatar.say('Meri Mahii ♥', 5000);
  }
  // type "mahii" anywhere on the page
  addEventListener('keydown', (e) => {
    if (!e.key || e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target && e.target.closest && e.target.closest('input, textarea, [contenteditable]')) return;
    typed = (typed + e.key.toLowerCase()).slice(-5);
    if (typed === 'mahii') { typed = ''; forMahii(); }
  }, true);
})();

// ---------------- contact links ----------------
const toast = $('#toast'); let toastT;
const showToast = (msg) => { toast.textContent = msg; toast.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('show'), 2400); };
$$('[data-link]').forEach((a) => {
  const k = a.dataset.link, v = CONTACT[k];
  if (v) {
    a.href = k === 'email' ? `mailto:${v}?subject=${encodeURIComponent('Retention check for my video')}` : k === 'whatsapp' ? `https://wa.me/${v}` : v;
    if (k !== 'email') { a.target = '_blank'; a.rel = 'noopener'; }
  } else a.addEventListener('click', (e) => { e.preventDefault(); showToast('Link coming soon ✦'); });
});

// resize → rebuild layout-dependent bits
let rT, lastW = innerWidth; addEventListener('resize', () => { if (matchMedia('(hover: none)').matches && innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rT); rT = setTimeout(() => { setChartH(); ScrollTrigger.refresh(); }, 250); });
