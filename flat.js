// Interactive Kartik built from his render (assets/me-render.webp). Used until a 3D GLB exists.
// Same API as stage.js (setPlace, setSection, react, say, setZoom, setVelocity, setVisible).
// - tilts toward the cursor, cursor spotlight on him
// - scroll zooms into his face, with an amber scan line, halo, orbit rings and particles
// - fast scrolling or a click = RGB glitch split
export const HEIGHT = 1.85;
const VIEW_H = 3.19, LOOK_Y = 0.95;
const LINES = ['Haan bhai? 👋', 'Arre, gudgudi hoti hai!', 'Scroll karo, zoom hota hai.', 'Footage bhejo, magic dekho.', 'Hook. Hold. Hit.', 'Click karte raho, main thakta nahi.', 'Drag me, I turn.', 'Great footage, great responsibility.'];
// a hand-drawn web for the halo: spokes + sagging rings
function webSVG() {
  const N = 12, rings = [18, 34, 50, 66, 82, 98]; let d = '';
  for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; d += `M0 0L${(Math.cos(a) * 100).toFixed(1)} ${(Math.sin(a) * 100).toFixed(1)}`; }
  rings.forEach((r) => {
    for (let i = 0; i < N; i++) {
      const a1 = (i / N) * Math.PI * 2, a2 = ((i + 1) / N) * Math.PI * 2, am = (a1 + a2) / 2, k = r * 0.86;
      d += `M${(Math.cos(a1) * r).toFixed(1)} ${(Math.sin(a1) * r).toFixed(1)}Q${(Math.cos(am) * k).toFixed(1)} ${(Math.sin(am) * k).toFixed(1)} ${(Math.cos(a2) * r).toFixed(1)} ${(Math.sin(a2) * r).toFixed(1)}`;
    }
  });
  return `<svg class="web" viewBox="-100 -100 200 200" aria-hidden="true"><path d="${d}"/></svg>`;
}

export function createFlat({ src = 'assets/me-render.webp', onHover } = {}) {
  const gsap = window.gsap;
  const wrap = document.createElement('div'); wrap.className = 'me2d';
  const dots = Array.from({ length: 16 }, (_, i) => `<i style="--i:${i};--x:${(Math.random() * 2 - 1).toFixed(2)};--d:${(4 + Math.random() * 5).toFixed(1)}s;--s:${(2 + Math.random() * 4).toFixed(1)}px"></i>`).join('');
  wrap.innerHTML = `
    <div class="me2d-halo">${webSVG()}<i class="ring r1"></i><i class="ring r2"></i><i class="glow"></i><div class="dots">${dots}</div></div>
    <div class="me2d-body"><div class="me2d-zoom"><div class="me2d-tilt">
      <img class="ghost g1" src="${src}" alt="" draggable="false"><img class="ghost g2" src="${src}" alt="" draggable="false">
      <img class="main" src="${src}" alt="Kartik" draggable="false">
      <i class="me2d-shine"></i><i class="me2d-scan"></i>
      <svg class="me2d-curse" viewBox="0 0 389 997" preserveAspectRatio="none" aria-hidden="true">
        <defs><radialGradient id="cEye"><stop offset="0" stop-color="#fff"/><stop offset=".25" stop-color="#ff3b30"/><stop offset="1" stop-color="#ff3b30" stop-opacity="0"/></radialGradient></defs>
        <g class="marks">
          <path d="M164 72v12M159 76q5 5 10 0M158 86q6-3 12 0"/>
          <path d="M127 117q10 6 22 1M129 124q9 4 18 0"/>
          <path d="M166 108q12 5 26-2M168 115q11 4 22-1"/>
          <path class="thick" d="M208 110q-6 18-9 34t-12 28"/>
          <path class="thick" d="M131 128q4 12 10 22"/>
          <path class="thick" d="M12 236l50 8M10 256l50 8"/>
          <path class="thick" d="M302 352l44 4M300 372l44 4"/>
        </g>
        <g class="eyes"><circle cx="137" cy="109" r="9"/><circle cx="176" cy="99" r="9"/><circle class="e2" cx="138" cy="121" r="5"/><circle class="e2" cx="179" cy="111" r="5"/></g>
      </svg>
      <svg class="me2d-sense" viewBox="0 0 200 60" aria-hidden="true"><path d="M58 40q-8-10 0-20M46 46q-14-16 0-32M34 52q-20-22 0-44M142 40q8-10 0-20M154 46q14-16 0-32M166 52q20-22 0-44"/></svg>
    </div></div></div>
    <i class="me2d-shadow"></i>`;
  document.body.appendChild(wrap);
  const body = wrap.querySelector('.me2d-body'), zoomEl = wrap.querySelector('.me2d-zoom'), tilt = wrap.querySelector('.me2d-tilt');
  const img = wrap.querySelector('img.main'), g1 = wrap.querySelector('.g1'), g2 = wrap.querySelector('.g2');
  const halo = wrap.querySelector('.me2d-halo'), scan = wrap.querySelector('.me2d-scan'), shadow = wrap.querySelector('.me2d-shadow');
  const bubble = document.getElementById('bubble');

  const ready = new Promise((res, rej) => { if (img.complete && img.naturalWidth) res(); img.onload = res; img.onerror = rej; })
    .then(() => { layout(); return { clips: [] }; });

  const place = { x: 0, y: 0, yaw: 0 };
  const fx = { zoom: 0, vel: 0, glitch: 0 };
  let anim = 'idle', visible = true, hover = false, drag = null, dragYaw = 0;
  const look = { x: 0, y: 0 }, mouse = { x: innerWidth * 0.7, y: innerHeight * 0.3 };
  const ppm = () => innerHeight / (innerWidth / innerHeight < 0.8 ? VIEW_H * 1.34 : VIEW_H);

  function layout() {
    const k = ppm(), h = HEIGHT * k, z = fx.zoom;
    // as he zooms in, slide toward the centre and bring his face to the middle of the screen
    const x = place.x * (1 - z * 0.75);
    const cx = innerWidth / 2 + x * k;
    const groundY = innerHeight / 2 + (LOOK_Y - place.y) * k;
    wrap.style.setProperty('--h', h + 'px');
    wrap.style.transform = `translate(${cx}px, ${groundY}px)`;
    const scale = 1 + z * 2.1;
    const faceY = groundY - h * 0.885;                    // face height in the render
    const lift = (innerHeight * 0.42 - faceY) * z;         // move the face toward the centre
    zoomEl.style.transform = `translateY(${lift}px) scale(${scale})`;
    halo.style.transform = `translate(-50%, ${lift * 0.6}px) scale(${1 + z * 1.4})`;
    halo.style.opacity = 0.55 + z * 0.45;
    shadow.style.opacity = 1 - z;
    scan.style.opacity = z > 0.02 && z < 0.98 ? 1 : 0;
    scan.style.top = (8 + z * 86) + '%';
  }

  function setPlace(x, y = 0, yaw = 0) { gsap.to(place, { x, y, yaw, duration: 1.4, ease: 'power3.inOut', overwrite: true, onUpdate: layout }); }
  function setZoom(z) { fx.zoom = Math.max(0, Math.min(1, z)); layout(); }
  function setVelocity(v) { fx.vel = v; }
  // Sukuna takeover: 0 = you, 1 = fully marked
  const marks = [...wrap.querySelectorAll('.me2d-curse .marks path')], eyes = wrap.querySelector('.me2d-curse .eyes');
  marks.forEach((m) => { const l = m.getTotalLength(); m.style.strokeDasharray = l; m.style.strokeDashoffset = l; });
  function setCurse(p) {
    marks.forEach((m, i) => { const l = +m.style.strokeDasharray, t = Math.max(0, Math.min(1, p * 1.6 - i * 0.08)); m.style.strokeDashoffset = l * (1 - t); });
    eyes.style.opacity = Math.max(0, p * 2 - 1);
    wrap.classList.toggle('cursed', p > 0.5);
  }
  function setSection(anims) { anim = anims[0] || 'idle'; if (anims[0] === 'wave') hop(0.6); }
  function hop(power = 1) {
    gsap.timeline()
      .to(body, { scaleY: 0.94, scaleX: 1.04, duration: 0.12, ease: 'power2.in' })
      .to(body, { y: -40 * power, scaleY: 1.04, scaleX: 0.97, duration: 0.25, ease: 'power2.out' })
      .to(body, { y: 0, scaleY: 1, scaleX: 1, duration: 0.45, ease: 'bounce.out' });
  }
  function glitch() { gsap.fromTo(fx, { glitch: 1 }, { glitch: 0, duration: 0.6, ease: 'steps(6)' }); }
  let reactI = 0;
  function react() {
    say(reactI % 5 === 0 ? '11.03 ♥' : LINES[(reactI - Math.ceil(reactI / 5)) % LINES.length]);  // first click, then every 5th
    glitch();
    const r = reactI++ % 3;
    if (r === 0) hop(1);
    else if (r === 1) gsap.fromTo(tilt, { rotateY: 0 }, { rotateY: 360, duration: 0.9, ease: 'power3.inOut', clearProps: 'rotateY' });
    else gsap.timeline().to(body, { rotate: -4, duration: 0.12 }).to(body, { rotate: 4, duration: 0.12, repeat: 3, yoyo: true }).to(body, { rotate: 0, duration: 0.3, ease: 'elastic.out(1,0.4)' });
  }
  let bubbleT;
  function say(text, ms = 2200) { if (!bubble) return; bubble.textContent = text; bubble.classList.add('show'); clearTimeout(bubbleT); bubbleT = setTimeout(() => bubble.classList.remove('show'), ms); }

  // pointer
  const isUI = (el) => el && el.closest && el.closest('a, button, input, .rule, .phone, .timeline');
  const over = (e) => { const r = img.getBoundingClientRect(); return e.clientX > r.left + r.width * 0.15 && e.clientX < r.right - r.width * 0.15 && e.clientY > r.top && e.clientY < r.bottom; };
  addEventListener('pointermove', (e) => {
    mouse.x = e.clientX; mouse.y = e.clientY;
    if (drag) { dragYaw = drag.yaw + (e.clientX - drag.x) * 0.6; drag.moved = drag.moved || Math.abs(e.clientX - drag.x) > 5 || Math.abs(e.clientY - drag.y) > 8; return; }
    const h = visible && !isUI(e.target) && over(e);
    if (h !== hover) { hover = h; wrap.classList.toggle('hover', h); onHover && onHover(h); }
  }, { passive: true });
  addEventListener('pointerdown', (e) => { if (!visible || isUI(e.target) || !over(e)) return; drag = { x: e.clientX, y: e.clientY, yaw: dragYaw, moved: false }; });
  addEventListener('pointerup', (e) => {
    if (!drag) return; const moved = drag.moved; drag = null;
    if (moved) { const o = { v: dragYaw }; gsap.to(o, { v: 0, duration: 1.2, ease: 'elastic.out(1, 0.4)', onUpdate: () => (dragYaw = o.v) }); }
    else { react(); dispatchEvent(new CustomEvent('avatar:tap', { detail: { touch: e.pointerType === 'touch' } })); }
  });
  // a phone scroll that started on him is not a tap
  addEventListener('pointercancel', () => { if (!drag) return; drag = null; gsap.to({ v: dragYaw }, { v: 0, duration: 0.6, onUpdate() { dragYaw = this.targets()[0].v; } }); });
  addEventListener('resize', layout);

  // double-click anywhere: thwip, a web line from his raised hand
  const webLayer = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); webLayer.setAttribute('class', 'web-layer'); document.body.appendChild(webLayer);
  addEventListener('dblclick', (e) => {
    if (!visible || isUI(e.target) || over(e)) return;
    const r = img.getBoundingClientRect(), hx = r.left + r.width * (45 / 389), hy = r.top + r.height * (190 / 997);
    const ns = 'http://www.w3.org/2000/svg', g = document.createElementNS(ns, 'g');
    const line = document.createElementNS(ns, 'path');
    const mx = (hx + e.clientX) / 2, my = (hy + e.clientY) / 2 + 30;
    line.setAttribute('d', `M${hx} ${hy}Q${mx} ${my} ${e.clientX} ${e.clientY}`);
    let splat = '';
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; splat += `M${e.clientX} ${e.clientY}l${(Math.cos(a) * 18).toFixed(1)} ${(Math.sin(a) * 18).toFixed(1)}`; }
    [8, 14].forEach((rr) => { for (let i = 0; i < 8; i++) { const a1 = (i / 8) * Math.PI * 2, a2 = ((i + 1) / 8) * Math.PI * 2; splat += `M${(e.clientX + Math.cos(a1) * rr).toFixed(1)} ${(e.clientY + Math.sin(a1) * rr).toFixed(1)}L${(e.clientX + Math.cos(a2) * rr).toFixed(1)} ${(e.clientY + Math.sin(a2) * rr).toFixed(1)}`; } });
    const sp = document.createElementNS(ns, 'path'); sp.setAttribute('d', splat); sp.setAttribute('class', 'splat');
    g.append(line, sp); webLayer.appendChild(g);
    const L = line.getTotalLength(); line.style.strokeDasharray = L; line.style.strokeDashoffset = L;
    gsap.timeline({ onComplete: () => g.remove() })
      .to(line, { strokeDashoffset: 0, duration: 0.16, ease: 'power2.out' })
      .fromTo(sp, { scale: 0, transformOrigin: `${e.clientX}px ${e.clientY}px` }, { scale: 1, duration: 0.25, ease: 'back.out(3)' })
      .to(g, { opacity: 0, duration: 0.6, delay: 0.7 });
    hop(0.4); say('Thwip!', 900);
  });


  gsap.ticker.add(() => {
    if (!visible) return;
    const r = img.getBoundingClientRect();
    const tx = Math.max(-1, Math.min(1, (mouse.x - (r.left + r.width / 2)) / (innerWidth / 2)));
    const ty = Math.max(-1, Math.min(1, (mouse.y - (r.top + r.height * 0.3)) / (innerHeight / 2)));
    look.x += (tx - look.x) * 0.08; look.y += (ty - look.y) * 0.08;
    const t = performance.now() / 1000, z = fx.zoom;
    const bob = anim === 'dance' ? Math.abs(Math.sin(t * 4.2)) * -10 : 0;
    const amp = 1 + z * 0.6; // more tilt when you're up close
    tilt.style.transform = `rotateY(${look.x * 16 * amp + dragYaw + place.yaw * 20}deg) rotateX(${-look.y * 7 * amp}deg) translateY(${bob}px) scaleY(${1 + Math.sin(t * 1.8) * 0.006})`;
    tilt.style.setProperty('--sx', (50 + look.x * 40) + '%');
    tilt.style.setProperty('--sy', (30 + look.y * 30) + '%');
    // RGB split from scroll speed + clicks
    fx.vel *= 0.9;
    const off = Math.max(-26, Math.min(26, fx.vel / 90)) + (fx.glitch ? (Math.random() * 2 - 1) * 22 * fx.glitch : 0);
    const a = Math.min(0.75, Math.abs(off) / 18);
    g1.style.transform = `translate(${off}px, ${fx.glitch ? (Math.random() - 0.5) * 8 : 0}px)`; g2.style.transform = `translate(${-off}px, 0)`;
    g1.style.opacity = g2.style.opacity = a;
    if (bubble) { bubble.style.transform = `translate(${r.left + r.width / 2}px, ${Math.max(70, r.top + 4)}px)`; }
  });

  return {
    ready, setPlace, setSection, setZoom, setVelocity, setCurse, react, say, play: () => {},
    setVisible(v) { visible = v; wrap.style.visibility = v ? '' : 'hidden'; },
    el: wrap,
  };
}
