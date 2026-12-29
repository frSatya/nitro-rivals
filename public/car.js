import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const draco = new DRACOLoader();
draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
const gltfLoader = new GLTFLoader(); gltfLoader.setDRACOLoader(draco); gltfLoader.setMeshoptDecoder(MeshoptDecoder);

function makeShadowTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 128, 14, 64, 128, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.72)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 256); return new THREE.CanvasTexture(c);
}
function makeBeamTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const x = c.getContext('2d'), g = x.createLinearGradient(0, 256, 0, 0);
  g.addColorStop(0, 'rgba(254,249,195,0.42)'); g.addColorStop(1, 'rgba(254,249,195,0)');
  x.fillStyle = g; x.beginPath(); x.moveTo(46,256); x.lineTo(82,256); x.lineTo(126,0); x.lineTo(2,0); x.fill();
  return new THREE.CanvasTexture(c);
}
const shadowTex = makeShadowTex(), beamTex = makeBeamTex();

export let carCatalog = { ferrari: { name: 'Ferrari 458 Italia', url: '/models/ferrari.glb', paint: ['body'] } };
const catalogReady = fetch('/models/cars_meta.json').then(r => r.ok ? r.json() : null).then(d => { if (d) carCatalog = d; }).catch(() => {});

const templates = {}, queues = {}, loadingStarted = {}, matCache = {};
const collectStr = (v, out = []) => {
  if (typeof v === 'string' && v.trim()) out.push(v.trim().toLowerCase());
  else if (Array.isArray(v)) v.forEach(i => collectStr(i, out));
  else if (v && typeof v === 'object') Object.values(v).forEach(i => collectStr(i, out));
  return out;
};

function extractAllWheels(key, root, wrap, invWrap, isSUV) {
  const v = new THREE.Vector3(), toWrap = new THREE.Matrix4();
  let fzSum = 0, fCnt = 0, rzSum = 0, rCnt = 0;
  root.traverse(ch => {
    if (!ch.isMesh || !ch.visible || !ch.geometry.attributes.position) return;
    const pos = ch.geometry.attributes.position, idx = ch.geometry.index, count = idx ? idx.count : pos.count;
    toWrap.multiplyMatrices(invWrap, ch.matrixWorld);
    const step = Math.max(1, Math.floor(count / 800));
    for (let i = 0; i < count; i += step) {
      v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(toWrap);
      if (v.y >= -0.02 && v.y <= 0.14 && Math.abs(v.x) > 0.58) {
        if (v.z < -0.6) { fzSum += v.z; fCnt++; } else if (v.z > 0.6) { rzSum += v.z; rCnt++; }
      }
    }
  });
  const frontZ = fCnt ? fzSum / fCnt : -1.36, rearZ = rCnt ? rzSum / rCnt : 1.36;
  const wheelY = isSUV ? 0.36 : 0.32;
  const radSq = Math.pow(isSUV ? 0.35 : 0.305, 2);
  const singleMatCar = key.includes('porsche') || key.includes('mercedes');

  const candidates = [];
  root.traverse(ch => { if (ch.isMesh && ch.visible) candidates.push(ch); });
  const buckets = [{},{},{},{}], nv = new THREE.Vector3();

  candidates.forEach(ch => {
    const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
    const mNames = mats.map(m => (m?.name || '')).join(' ');
    const fullName = ch.name + ' ' + mNames;
    if (/glass|vidro|kaca/i.test(mNames)) return;

    const mBox = new THREE.Box3().setFromObject(ch);
    const isWheelNamed = /tire|tyre|pneu|wheel|roda|rim|velg|ban|circle|rotor|wheel1a|rubber_rough/i.test(fullName);
    const isSmallWheelPart = mBox.max.y < 0.84 && !/bumper|frame|matte|door|hood|paint|pintura|body|primary|light|mirror|onix_90|frontbump|group_/i.test(fullName);
    if (!singleMatCar && !isWheelNamed && !isSmallWheelPart) return;
    if (!singleMatCar && /bumper|frame|matte|splitter|lip|door|hood|mirror|light|onix_90|frontbump|group_/i.test(fullName)) return;

    const geo = ch.geometry, pos = geo.attributes.position; if (!pos) return;
    const idx = geo.index, count = idx ? idx.count : pos.count;
    toWrap.multiplyMatrices(invWrap, ch.matrixWorld);
    const norm = geo.attributes.normal, uv = geo.attributes.uv;
    const nm = new THREE.Matrix3().getNormalMatrix(toWrap);
    const order = toWrap.determinant() < 0 ? [0, 2, 1] : [0, 1, 2];
    const isArr = Array.isArray(ch.material);
    const groups = geo.groups && geo.groups.length ? geo.groups : [{ start: 0, count, materialIndex: 0 }];

    let hits = 0; const localBuckets = [{},{},{},{}], centerBucket = {};
    for (const grp of groups) {
      const mIdx = grp.materialIndex || 0, end = Math.min(count, grp.start + grp.count);
      for (let i = grp.start; i + 2 < end; i += 3) {
        let cx = 0, cy = 0, cz = 0;
        for (let k = 0; k < 3; k++) { v.fromBufferAttribute(pos, idx ? idx.getX(i+k) : (i+k)).applyMatrix4(toWrap); cx+=v.x; cy+=v.y; cz+=v.z; }
        cx /= 3; cy /= 3; cz /= 3;
        const dFront = (cz - frontZ)*(cz - frontZ) + (cy - wheelY)*(cy - wheelY);
        const dRear = (cz - rearZ)*(cz - rearZ) + (cy - wheelY)*(cy - wheelY);
        const inTire = Math.abs(cx) > 0.62 && cy < 0.68 && (dFront < radSq || dRear < radSq);
        if (inTire) hits++;
        const bkMap = inTire ? localBuckets[(cx > 0 ? 1 : 0) + (cz > 0 ? 2 : 0)] : centerBucket;
        if (!bkMap[mIdx]) bkMap[mIdx] = [];
        for (const k of order) {
          const vi = idx ? idx.getX(i+k) : (i+k);
          v.fromBufferAttribute(pos, vi).applyMatrix4(toWrap);
          const n = norm ? nv.fromBufferAttribute(norm, vi).applyMatrix3(nm).normalize().toArray() : null;
          const u = uv ? [uv.getX(vi), uv.getY(vi)] : null;
          bkMap[mIdx].push([v.x, v.y, v.z, n, u]);
        }
      }
    }
    if (hits < 36) return;

    ch.visible = false;
    Object.entries(centerBucket).forEach(([mIdx, arr]) => {
      if (arr.length < 9) return;
      const ng = new THREE.BufferGeometry(), p = [], n = [], u = [];
      arr.forEach(t => { p.push(t[0],t[1],t[2]); if(t[3])n.push(...t[3]); if(t[4])u.push(...t[4]); });
      ng.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      if (n.length) ng.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      if (u.length) ng.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
      const mat = (isArr ? (ch.material[Number(mIdx)] || ch.material[0]) : ch.material).clone(); mat.side = THREE.DoubleSide;
      wrap.add(new THREE.Mesh(ng, mat));
    });

    localBuckets.forEach((mp, qIdx) => {
      Object.entries(mp).forEach(([mIdx, arr]) => {
        if (arr.length < 9) return;
        const mat = (isArr ? (ch.material[Number(mIdx)] || ch.material[0]) : ch.material).clone(); mat.side = THREE.DoubleSide;
        if (!buckets[qIdx].list) buckets[qIdx].list = [];
        buckets[qIdx].list.push({ arr, mat });
      });
    });
  });

  buckets.forEach((b) => {
    if (!b.list || !b.list.length) return;
    const qb = new THREE.Box3();
    b.list.forEach(it => it.arr.forEach(t => qb.expandByPoint(v.set(t[0], t[1], t[2]))));
    const ctr = qb.getCenter(new THREE.Vector3());
    const wg = new THREE.Group(); wg.position.copy(ctr); wg.rotation.order = 'YXZ';
    wg.userData = { isRealWheel: true, isFront: ctr.z < -0.5, dir: -1 };
    b.list.forEach(({ arr, mat }) => {
      const ng = new THREE.BufferGeometry(), p = [], n = [], u = [];
      arr.forEach(t => { p.push(t[0]-ctr.x, t[1]-ctr.y, t[2]-ctr.z); if(t[3])n.push(...t[3]); if(t[4])u.push(...t[4]); });
      ng.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      if (n.length) ng.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      if (u.length) ng.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
      wg.add(new THREE.Mesh(ng, mat));
    });
    wrap.add(wg);
  });
}

function prepTemplate(key, sceneRoot) {
  const root = key === 'ferrari' ? (sceneRoot.children[0] || sceneRoot) : sceneRoot;
  let isSUV = false;
  if (key !== 'ferrari') {
    root.updateMatrixWorld(true);
    const toRemove = [];
    root.traverse(ch => {
      if (ch.isMesh) {
        const ws = new THREE.Box3().setFromObject(ch), sz = ws.getSize(new THREE.Vector3());
        if (/floor|ground|shadow|stage|backdrop|chao|turntable|pedestal|podium/i.test(ch.name) || (sz.y < 0.15 && Math.max(sz.x, sz.z) > 8)) toRemove.push(ch);
      }
    });
    toRemove.forEach(m => m.parent && m.parent.remove(m));
    root.updateMatrixWorld(true);
    const s1 = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
    if (s1.x > s1.z) { root.rotation.y += Math.PI / 2; root.updateMatrixWorld(true); }
    const s2 = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
    root.scale.multiplyScalar(4.4 / Math.max(0.001, Math.max(s2.x, s2.z))); root.updateMatrixWorld(true);
    const b3 = new THREE.Box3().setFromObject(root), ctr = b3.getCenter(new THREE.Vector3());
    isSUV = (b3.max.y - b3.min.y) > 1.48;
    root.position.set(-ctr.x, -b3.min.y, -ctr.z);
  }

  const wrap = new THREE.Group(); wrap.add(root); wrap.updateMatrixWorld(true);
  const wfl = root.getObjectByName('wheel_fl'), wrl = root.getObjectByName('wheel_rl');
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3();

  if (key === 'ferrari' && wfl && wrl) {
    if (wfl.getWorldPosition(v1).z > wrl.getWorldPosition(v2).z) { wrap.rotation.y = Math.PI; wrap.userData.spinDir = 1; }
    else wrap.userData.spinDir = -1;
  } else if (key.includes('onix')) { wrap.rotation.y = 0; wrap.userData.spinDir = -1; }
  else {
    let yNeg = 0, cNeg = 0, yPos = 0, cPos = 0; const tv = new THREE.Vector3();
    root.traverse(ch => {
      if (ch.isMesh && ch.geometry.attributes.position) {
        const p = ch.geometry.attributes.position;
        for (let i = 0; i < p.count; i += 12) {
          tv.fromBufferAttribute(p, i).applyMatrix4(ch.matrixWorld);
          if (tv.z < -0.9) { yNeg += tv.y; cNeg++; } else if (tv.z > 0.9) { yPos += tv.y; cPos++; }
        }
      }
    });
    if (cPos && cNeg && (yPos / cPos) < (yNeg / cNeg)) { wrap.rotation.y = Math.PI; wrap.userData.spinDir = 1; }
    else wrap.userData.spinDir = -1;
  }

  if (key !== 'ferrari') {
    wrap.updateMatrixWorld(true);
    const badPlates = [];
    root.traverse(ch => {
      if (ch.isMesh) {
        const ws = new THREE.Box3().setFromObject(ch), sz = ws.getSize(new THREE.Vector3());
        const mNames = (Array.isArray(ch.material) ? ch.material : [ch.material]).map(m => m?.name || '').join(' ');
        if ((/plate|placa|license|matricula/i.test(ch.name + ' ' + mNames) || (sz.x < 0.85 && sz.y < 0.30 && ws.max.z < -1.65)) && ws.min.y < 0.42) badPlates.push(ch);
      }
    });
    badPlates.forEach(m => m.visible = false);
    const invWrap = new THREE.Matrix4().copy(wrap.matrixWorld).invert();
    extractAllWheels(key, root, wrap, invWrap, isSUV);
  }
  templates[key] = wrap;
}

function getCachedPaintMat(key, colorHex, baseMat) {
  const ck = key + '_' + colorHex; if (matCache[ck]) return matCache[ck];
  const m = baseMat ? baseMat.clone() : new THREE.MeshStandardMaterial();
  m.color.set(colorHex).multiplyScalar(0.80); m.metalness = 0.65; m.roughness = 0.14; m.envMapIntensity = 2.2;
  matCache[ck] = m; return m;
}

function attachModel(item) {
  const { car, key, colorHex, isPlayer, isTaxi } = item;
  const tpl = templates[key] || templates.ferrari; if (!tpl) return;
  const m = tpl.clone(); car.spinDir = m.userData.spinDir || -1;
  const info = carCatalog[key] || {}, pNames = collectStr(info.paint);

  if (key === 'ferrari') {
    const bMat = isPlayer ? new THREE.MeshPhysicalMaterial({ color: new THREE.Color(colorHex).multiplyScalar(0.75), metalness: 0.65, roughness: 0.14, clearcoat: 1.0, envMapIntensity: 2.3 }) : getCachedPaintMat('ferrari', colorHex, null);
    const gMat = matCache.fGlass || (matCache.fGlass = new THREE.MeshPhysicalMaterial({ color: 0x090d16, metalness: 0.9, roughness: 0.05, clearcoat: 1.0, transparent: true, opacity: 0.68, envMapIntensity: 2.4 }));
    const rMat = matCache.fRim || (matCache.fRim = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2, envMapIntensity: 1.8 }));
    const tMat = matCache.fTrim || (matCache.fTrim = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.5, roughness: 0.35 }));
    const body = m.getObjectByName('body'); if (body) body.traverse(c => { if (c.isMesh) c.material = bMat; });
    const glass = m.getObjectByName('glass'); if (glass) glass.traverse(c => { if (c.isMesh) c.material = gMat; });
    const trim = m.getObjectByName('trim'); if (trim) trim.traverse(c => { if (c.isMesh) c.material = tMat; });
    ['rim_fl','rim_fr','rim_rl','rim_rr'].forEach(n => { const o = m.getObjectByName(n); if (o) o.material = rMat; });
    const wfl = m.getObjectByName('wheel_fl'), wfr = m.getObjectByName('wheel_fr'), wrl = m.getObjectByName('wheel_rl'), wrr = m.getObjectByName('wheel_rr');
    [wfl, wfr, wrl, wrr].forEach(w => { if (w) { w.rotation.order = 'YXZ'; w.userData.dir = car.spinDir; car.wheels.push(w); } });
    if (wfl) car.frontWheels.push(wfl); if (wfr) car.frontWheels.push(wfr);
  } else {
    m.traverse(ch => {
      if (ch.userData && ch.userData.isRealWheel) {
        ch.userData.dir = -1; car.wheels.push(ch); if (ch.userData.isFront) car.frontWheels.push(ch);
      } else if (ch.isMesh && ch.material) {
        const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
        const newMats = mats.map(mat => {
          const mn = (mat.name || '').toLowerCase();
          const prot = /tire|pneu|wheel|roda|rim|velg|ban|glass|vidro|window|kaca|light|farol|lamp|seat|interior|chrome|exhaust|knalpot|brake|plate|rubber|black|preto|plastic/i.test(mn);
          if (!prot && (pNames.includes(mn) || /^body$|^primary$|car_paint|carpaint|pintura|carroceria|lataria|kuzov|bodypaint/i.test(mn))) return getCachedPaintMat(key, colorHex, mat);
          return mat;
        });
        ch.material = Array.isArray(ch.material) ? newMats : newMats[0];
      }
    });
  }
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5.1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  sm.rotation.x = -Math.PI/2; sm.position.y = 0.03; car.add(sm);
  if (isTaxi) { const tx = new THREE.Mesh(new THREE.BoxGeometry(0.62,0.2,0.26), new THREE.MeshBasicMaterial({color:0xfef08a})); tx.position.set(0,1.52,0); car.add(tx); }
  car.add(m);
}

async function loadBrand(key) {
  if (loadingStarted[key]) return; loadingStarted[key] = true;
  queues[key] = queues[key] || []; await catalogReady;
  const url = (carCatalog[key] && carCatalog[key].url) || '/models/ferrari.glb';
  gltfLoader.load(url, (gltf) => {
    prepTemplate(key, gltf.scene);
    while (queues[key].length) attachModel(queues[key].shift());
  }, undefined, () => {
    if (key !== 'ferrari') {
      while (queues[key].length) {
        const it = queues[key].shift(); it.key = 'ferrari';
        if (templates.ferrari) attachModel(it);
        else { queues.ferrari = queues.ferrari || []; queues.ferrari.push(it); loadBrand('ferrari'); }
      }
    }
  });
}

export function addNameTag(car, text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const x = c.getContext('2d'); x.fillStyle = 'rgba(15,23,42,0.8)'; x.fillRect(16, 10, 224, 44);
  x.font = 'bold 26px sans-serif'; x.fillStyle = '#facc15'; x.textAlign = 'center'; x.fillText(text, 128, 41);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
  sp.position.set(0, 2.2, 0); sp.scale.set(2.8, 0.7, 1); car.add(sp);
}

export function createSculptedCar(scene, carKey, colorHex, playerName, isPlayer = true, isTaxi = false) {
  const key = carKey || 'ferrari';
  const car = new THREE.Group(); car.wheels = []; car.frontWheels = []; car.flames = []; car.spinDir = -1;
  if (playerName) addNameTag(car, playerName);
  if (isPlayer) {
    const flMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 });
    [-0.45, 0.45].forEach(x => { const fl = new THREE.Mesh(new THREE.ConeGeometry(0.11,0.85,8), flMat); fl.rotation.x=Math.PI/2; fl.position.set(x,0.3,2.55); fl.visible=false; car.add(fl); car.flames.push(fl); });
    const bm = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 16), new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    bm.rotation.x = -Math.PI/2; bm.position.set(0, 0.05, -10.2); bm.visible = false; car.add(bm); car.headBeam = bm;
  }
  const item = { car, key, colorHex, isPlayer, isTaxi };
  if (templates[key]) attachModel(item); else { queues[key] = queues[key] || []; queues[key].push(item); loadBrand(key); }
  scene.add(car); return car;
}
export function createTrafficCar(scene, colorHex, isTaxi, brand = 'ferrari') { return createSculptedCar(scene, brand, colorHex, null, false, isTaxi); }

const tireGeo = new THREE.TorusGeometry(0.27, 0.09, 10, 20); tireGeo.rotateY(Math.PI / 2);
const rimBGeo = new THREE.CylinderGeometry(0.20, 0.20, 0.08, 12); rimBGeo.rotateZ(Math.PI / 2);
const forkGeo = new THREE.CylinderGeometry(0.025, 0.03, 0.72, 6);
const exGeo = new THREE.CylinderGeometry(0.035, 0.05, 0.55, 8); exGeo.rotateX(Math.PI / 2 - 0.25);
const bShape = new THREE.Shape();
bShape.moveTo(-0.72,0.52); bShape.quadraticCurveTo(-0.25,0.62,0.1,0.92); bShape.quadraticCurveTo(0.45,0.96,0.82,0.78); bShape.quadraticCurveTo(0.95,0.52,0.55,0.40); bShape.lineTo(-0.4,0.40); bShape.closePath();
const bBodyGeo = new THREE.ExtrudeGeometry(bShape, { depth: 0.26, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.04, bevelSegments: 3 }); bBodyGeo.translate(0, 0, -0.13);
const blkMat = new THREE.MeshStandardMaterial({ color: 0x111111 }), chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 }), suitMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

export function createTrafficBike(scene, colorHex) {
  const bike = new THREE.Group(); bike.wheels = []; bike.spinDir = -1;
  const fMat = new THREE.MeshPhysicalMaterial({ color: colorHex, metalness: 0.55, roughness: 0.18, clearcoat: 1.0, envMapIntensity: 2.0 });
  const fairing = new THREE.Mesh(bBodyGeo, fMat); fairing.rotation.y = Math.PI / 2; bike.add(fairing);
  [-0.1, 0.1].forEach(x => { const fk = new THREE.Mesh(forkGeo, chromeMat); fk.position.set(x,0.65,-0.6); fk.rotation.x=0.45; bike.add(fk); const ex = new THREE.Mesh(exGeo, chromeMat); ex.position.set(x*1.4,0.42,0.52); bike.add(ex); });
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02,0.02,0.65,6), chromeMat); bar.rotation.z=Math.PI/2; bar.position.set(0,0.96,-0.42); bike.add(bar);
  const hl = new THREE.Mesh(new THREE.SphereGeometry(0.09,8,8), new THREE.MeshBasicMaterial({color:0xfef9c3})); hl.position.set(0,0.78,-0.88); bike.add(hl);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16,0.42,4,8), suitMat); torso.position.set(0,1.18,0.12); torso.rotation.x=-0.55; bike.add(torso);
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.18,10,10), new THREE.MeshStandardMaterial({color:colorHex,metalness:0.4,roughness:0.2,envMapIntensity:2.0})); helm.position.set(0,1.48,-0.10); bike.add(helm);
  [-0.74, 0.68].forEach(z => { const w = new THREE.Group(); w.add(new THREE.Mesh(tireGeo, blkMat)); w.add(new THREE.Mesh(rimBGeo, chromeMat)); w.position.set(0,0.35,z); bike.add(w); bike.wheels.push(w); });
  scene.add(bike); return bike;
}
