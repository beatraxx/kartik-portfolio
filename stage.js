// Shows the AI-made 3D Kartik (assets/me.glb) on the page and makes him interactive.
// - scaled to 1.85 m, his real height
// - head turns toward the cursor, click = reaction, drag = spin him round
// - each section plays its own animation (if the GLB has them), with fallbacks
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const HEIGHT = 1.85;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LINES = [
  'Haan bhai? 👋', 'Arre, gudgudi hoti hai!', 'Scroll karo, zoom hota hai.', 'Footage bhejo, magic dekho.',
  'Hook. Hold. Hit.', 'Click karte raho, main thakta nahi.', 'Drag me, I turn.',
];
// animation name keywords, so it works with Tripo / Meshy / Mixamo naming
const KEYS = {
  idle: /idle|stand|breath|default/i, wave: /wave|greet|hello|hi\b/i, think: /think|ponder|chin/i,
  talk: /talk|speak|explain|chat/i, point: /point/i, dance: /dance|groove|bounce/i, clap: /clap|cheer/i,
  jump: /jump|hop/i, walk: /walk/i, run: /run|jog/i, nod: /nod|agree|yes/i, bow: /bow/i, spin: /spin|turn/i,
};

export function createStage(canvas, { url = 'assets/me.glb', extraAnims = 'assets/me-anims.glb', mobile = false, onHover, onReady } = {}) {
  const gsap = window.gsap;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 60);

  // light: soft warm key, amber rim (site accent), cool fill
  scene.add(new THREE.HemisphereLight('#fff4f2', '#2a1d16', 1.1));
  const key = new THREE.DirectionalLight('#fff4f2', 2.4); key.position.set(1.8, 3, 4); scene.add(key);
  const rim = new THREE.DirectionalLight('#ff3b30', 2.6); rim.position.set(-3, 2.5, -3); scene.add(rim);
  const rim2 = new THREE.DirectionalLight('#ffb0aa', 1.2); rim2.position.set(3, 1.6, -2.5); scene.add(rim2);
  const fill = new THREE.DirectionalLight('#b8c4ff', 0.5); fill.position.set(-3, 1, 2); scene.add(fill);

  const root = new THREE.Group(); scene.add(root);      // placement on the page
  const turn = new THREE.Group(); root.add(turn);       // drag rotation + reactions
  const holder = new THREE.Group(); turn.add(holder);   // the model itself

  // floor: shadow blob + amber ring
  const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.7)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.002; blob.scale.set(1, 0.6, 1); root.add(blob);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.435, 64), new THREE.MeshBasicMaterial({ color: '#ff3b30', transparent: true, opacity: 0.45, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.003; root.add(ring);

  // 6'1" ruler
  const ruler = new THREE.Group(); // ruler removed from the scene on request
  const rulerMat = new THREE.LineBasicMaterial({ color: '#f3efe8', transparent: true, opacity: 0.55 });
  { const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, HEIGHT, 0)];
    for (let i = 0; i <= 18; i++) { const y = i * 0.1, w = i % 5 === 0 ? 0.05 : 0.025; pts.push(new THREE.Vector3(0, y, 0), new THREE.Vector3(w, y, 0)); }
    pts.push(new THREE.Vector3(-0.06, HEIGHT, 0), new THREE.Vector3(0.12, HEIGHT, 0));
    ruler.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), rulerMat)); }
  const labelMat = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
    x.fillStyle = '#ff3b30'; x.font = '600 64px Anton, Impact, sans-serif'; x.fillText("6'1\"", 4, 70); x.fillStyle = 'rgba(243,239,232,.85)'; x.font = '500 34px Inter, sans-serif'; x.fillText('185 cm', 160, 66);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }); })();
  const label = new THREE.Sprite(labelMat); label.scale.set(0.6, 0.15, 1); label.position.set(0.27, HEIGHT + 0.09, 0); ruler.add(label);
  const dash = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, HEIGHT, 0), new THREE.Vector3(0.48, HEIGHT, 0)]), new THREE.LineDashedMaterial({ color: '#ff3b30', dashSize: 0.025, gapSize: 0.02, transparent: true, opacity: 0.7 }));
  dash.computeLineDistances(); ruler.add(dash);
  const rulerState = { v: 1 };

  // ---------- model ----------
  let model = null, mixer = null, headBone = null, neckBone = null, hitMeshes = [];
  const clips = {}; let current = null, currentName = '';
  const loader = new GLTFLoader();
  const load = (u) => new Promise((res, rej) => loader.load(u, res, undefined, rej));

  const ready = load(url).then(async (gltf) => {
    model = gltf.scene;
    model.traverse((o) => {
      if (o.isMesh || o.isSkinnedMesh) {
        o.frustumCulled = false; hitMeshes.push(o);
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach((m) => { if (m.map) m.map.colorSpace = THREE.SRGBColorSpace; m.envMapIntensity = 1; });
      }
      if (o.isBone) {
        if (!headBone && /head(?!top|_end|end)/i.test(o.name)) headBone = o;
        if (!neckBone && /neck/i.test(o.name)) neckBone = o;
      }
    });
    // stand him up at exactly 1.85 m, feet on the floor, centred
    holder.add(model);
    model.updateMatrixWorld(true);
    let box = new THREE.Box3().setFromObject(model, true);
    const h = box.max.y - box.min.y;
    model.scale.multiplyScalar(HEIGHT / h);
    model.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(model, true);
    const c = box.getCenter(new THREE.Vector3());
    model.position.x -= c.x; model.position.z -= c.z; model.position.y -= box.min.y;

    mixer = new THREE.AnimationMixer(model);
    const addClips = (list) => list.forEach((cl) => { clips[cl.name] = cl; });
    addClips(gltf.animations || []);
    try { const extra = await load(extraAnims); addClips(extra.animations || []); } catch (_) { /* optional file */ }
    play('idle', 0);
    onReady && onReady({ clips: Object.keys(clips), rigged: !!headBone });
    return { clips: Object.keys(clips) };
  });

  function findClip(want) {
    const names = Object.keys(clips);
    if (!names.length) return null;
    if (clips[want]) return clips[want];
    const re = KEYS[want];
    const hit = re && names.find((n) => re.test(n));
    return hit ? clips[hit] : null;
  }
  // play a looping clip by intent ('idle', 'wave', ...); falls back through the list
  function play(want, fade = 0.5, once = false) {
    if (!mixer) return false;
    const list = Array.isArray(want) ? want : [want];
    let clip = null; for (const w of list) { clip = findClip(w); if (clip) break; }
    if (!clip) clip = findClip('idle') || clips[Object.keys(clips)[0]];
    if (!clip) return false;
    if (current && current.getClip() === clip && !once) return true;
    const a = mixer.clipAction(clip);
    a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = once;
    a.enabled = true; a.setEffectiveWeight(1); a.play();
    if (current && current !== a) current.crossFadeTo(a, fade, false);
    current = a; currentName = clip.name;
    return true;
  }

  // ---------- section behaviour ----------
  let sectionAnim = ['idle'], busy = false;
  function setSection(anims) { sectionAnim = anims; if (!busy) play(anims); }

  // ---------- reactions on click ----------
  let reactI = 0;
  const REACT = [['wave'], ['jump', 'dance'], ['clap', 'nod'], ['dance'], ['point', 'talk'], ['bow', 'nod']];
  function react() {
    say(LINES[reactI % LINES.length]);
    const want = REACT[reactI++ % REACT.length];
    busy = true;
    const hasClip = want.some((w) => findClip(w));
    if (hasClip) {
      play(want, 0.25, true);
      const dur = Math.min(3, Math.max(1.2, (current?.getClip().duration || 2) * 0.95));
      gsap.delayedCall(dur, () => { busy = false; play(sectionAnim, 0.4); });
    } else {
      // no animation clips: hop + spin him instead
      gsap.timeline({ onComplete: () => (busy = false) })
        .to(turn.position, { y: 0.18, duration: 0.22, ease: 'power2.out' })
        .to(turn.rotation, { y: '+=' + Math.PI * 2, duration: 0.7, ease: 'power3.inOut' }, 0)
        .to(turn.position, { y: 0, duration: 0.35, ease: 'bounce.out' }, 0.25);
    }
  }

  // ---------- speech bubble ----------
  const bubble = document.getElementById('bubble'); let bubbleT;
  function say(text, ms = 2200) { if (!bubble) return; bubble.textContent = text; bubble.classList.add('show'); clearTimeout(bubbleT); bubbleT = setTimeout(() => bubble.classList.remove('show'), ms); }

  // ---------- placement ----------
  const place = { x: 0, y: 0, yaw: 0 };
  function setPlace(x, y = 0, yaw = 0, showRuler = true) {
    gsap.to(place, { x, y, yaw, duration: 1.4, ease: 'power3.inOut', overwrite: true });
    gsap.to(rulerState, { v: showRuler ? 1 : 0, duration: 0.6, overwrite: true });
  }

  // ---------- pointer: look, hover, click, drag ----------
  const mouse = { x: innerWidth / 2, y: innerHeight / 3 }, ndc = new THREE.Vector2(), ray = new THREE.Raycaster();
  let hover = false, drag = null, dragYaw = 0, lastHit = 0, visible = true;
  const look = { yaw: 0, pitch: 0 };
  const isUI = (el) => el && el.closest && el.closest('a, button, input, .rule, .phone, .timeline, .fit-chips');
  function hitTest(e) {
    if (!hitMeshes.length) return false;
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    // skinned meshes: test against the (posed) bounding box first, then the mesh
    return ray.intersectObjects(hitMeshes, false).length > 0;
  }
  addEventListener('pointermove', (e) => {
    mouse.x = e.clientX; mouse.y = e.clientY;
    if (drag) { dragYaw = drag.yaw + (e.clientX - drag.x) * 0.012; drag.moved = drag.moved || Math.abs(e.clientX - drag.x) > 5; return; }
    const now = performance.now(); if (now - lastHit < 60) return; lastHit = now;
    const h = !isUI(e.target) && visible && hitTest(e);
    if (h !== hover) { hover = h; onHover && onHover(h); }
  }, { passive: true });
  addEventListener('pointerdown', (e) => { if (isUI(e.target) || !visible || !hitTest(e)) return; drag = { x: e.clientX, yaw: dragYaw, moved: false }; });
  addEventListener('pointerup', () => {
    if (!drag) return; const moved = drag.moved; drag = null;
    if (moved) { const o = { v: dragYaw }; gsap.to(o, { v: 0, duration: 1.4, ease: 'elastic.out(1, 0.35)', onUpdate: () => (dragYaw = o.v) }); }
    else react();
  });

  // ---------- resize ----------
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    const narrow = w / h < 0.8;
    camera.position.set(0, 1.0, narrow ? 8.6 : 6.4);
    camera.lookAt(0, narrow ? 0.9 : 0.95, 0);
    camera.updateProjectionMatrix();
  }
  resize(); addEventListener('resize', resize);
  let zoom = 0, vel = 0;

  // ---------- loop ----------
  let running = true;
  const clock = new THREE.Clock(), v = new THREE.Vector3(), q = new THREE.Quaternion(), e3 = new THREE.Euler();
  const headRest = new THREE.Quaternion(), neckRest = new THREE.Quaternion();
  ready.then(() => { if (headBone) headRest.copy(headBone.quaternion); if (neckBone) neckRest.copy(neckBone.quaternion); }).catch(() => {});
  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!visible) return;
    const t = clock.elapsedTime;
    // restore the un-offset pose first, so the look-offset never piles up on bones the clip doesn't drive
    if (headBone) { headBone.quaternion.copy(headRest); if (neckBone) neckBone.quaternion.copy(neckRest); }
    mixer && mixer.update(dt);
    if (headBone) { headRest.copy(headBone.quaternion); if (neckBone) neckRest.copy(neckBone.quaternion); }
    // head follows the cursor (added on top of the animation)
    if (headBone) {
      headBone.getWorldPosition(v); v.project(camera);
      const hx = (v.x * 0.5 + 0.5) * innerWidth, hy = (-v.y * 0.5 + 0.5) * innerHeight;
      const ty = clamp((mouse.x - hx) / innerWidth * 2.2, -1, 1), tp = clamp((mouse.y - hy) / innerHeight * 2.2, -1, 1);
      look.yaw += (ty - look.yaw) * 0.08; look.pitch += (tp - look.pitch) * 0.08;
      const yaw = (look.yaw * 0.7 - (place.yaw + dragYaw) * 0.5);
      q.setFromEuler(e3.set(look.pitch * 0.35, yaw * 0.6, 0)); headBone.quaternion.multiply(q);
      if (neckBone) { q.setFromEuler(e3.set(look.pitch * 0.12, yaw * 0.3, 0)); neckBone.quaternion.multiply(q); }
    } else if (model) {
      // unrigged model: turn the whole body a little toward the cursor and breathe
      const ty = clamp((mouse.x / innerWidth) * 2 - 1, -1, 1);
      look.yaw += (ty - look.yaw) * 0.05;
      holder.rotation.y = look.yaw * 0.35;
      holder.scale.y = 1 + Math.sin(t * 1.8) * 0.004;
    }
    root.position.set(place.x, place.y, 0);
    turn.rotation.y = (turn.rotation.y % (Math.PI * 2));
    root.rotation.y = place.yaw + dragYaw;
    ruler.position.set(place.x - 0.5, place.y, 0);
    ruler.visible = rulerState.v > 0.02; rulerMat.opacity = 0.55 * rulerState.v; labelMat.opacity = rulerState.v; dash.material.opacity = 0.7 * rulerState.v;
    ring.material.opacity = 0.3 + 0.15 * Math.sin(t * 2);
    if (bubble && model) { v.set(place.x, place.y + HEIGHT + 0.12, 0).project(camera); bubble.style.transform = `translate(${(v.x * 0.5 + 0.5) * innerWidth}px, ${(-v.y * 0.5 + 0.5) * innerHeight}px)`; }
    // scroll zoom: dolly the camera up to his face
    { const narrow = innerWidth / innerHeight < 0.8, bz = narrow ? 8.6 : 6.4, by = narrow ? 0.9 : 0.95, fx = place.x * zoom * 0.9;
      camera.position.set(fx, 1.0 + zoom * 0.66, bz - zoom * (bz - 1.4)); camera.lookAt(fx, by + zoom * 0.74, 0); }
    renderer.render(scene, camera);
  }
  loop();
  document.addEventListener('visibilitychange', () => { running = !document.hidden; if (running) { clock.getDelta(); loop(); } });

  return {
    ready, play, setSection, setPlace, react, say,
    setZoom(z) { zoom = clamp(z, 0, 1); }, setVelocity(v) { vel = v; },
    setVisible(x) { visible = x; },
    get clips() { return Object.keys(clips); },
    _debug: { camera, root, scene },
  };
}
