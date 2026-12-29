import * as THREE from 'three';

const skins = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524];
const shirts = [0xef4444, 0x2563eb, 0xfacc15, 0xec4899, 0x10b981, 0xf97316, 0xf8fafc, 0x7c3aed];
const pants = [0x1e3a8a, 0x1f2937, 0x334155, 0x451a03];
const hairs = [0x111827, 0x451a03, 0x78350f];
const bags = [0xef4444, 0xfacc15, 0x38bdf8, 0xec4899, 0x22c55e];

function createHuman(idx, hasBag) {
  const g = new THREE.Group();
  const skMat = new THREE.MeshStandardMaterial({ color: skins[idx % 4], roughness: 0.7 });
  const shMat = new THREE.MeshStandardMaterial({ color: shirts[idx % 8], roughness: 0.8 });
  const pnMat = new THREE.MeshStandardMaterial({ color: pants[idx % 4], roughness: 0.85 });
  const hrMat = new THREE.MeshStandardMaterial({ color: hairs[idx % 3], roughness: 0.9 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111111 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.58, 0.22), shMat); torso.position.y = 1.12; g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), skMat); head.position.y = 1.56; g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8, 0, 6.28, 0, 1.85), hrMat); hair.position.y = 1.59; g.add(hair);

  const mkLimb = (w, h, mat, x, y, bagCol) => {
    const pv = new THREE.Group(); pv.position.set(x, y, 0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mat); m.position.y = -h/2; pv.add(m);
    if (bagCol) {
      const bg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.30, 0.14), new THREE.MeshStandardMaterial({ color: bagCol }));
      bg.position.set(0.08, -h - 0.12, 0); pv.add(bg);
    }
    g.add(pv); return pv;
  };
  g.armL = mkLimb(0.12, 0.50, shMat, -0.28, 1.38, null);
  g.armR = mkLimb(0.12, 0.50, shMat, 0.28, 1.38, hasBag ? bags[idx % 5] : null);
  g.legL = mkLimb(0.16, 0.78, pnMat, -0.11, 0.82, null);
  g.legR = mkLimb(0.16, 0.78, pnMat, 0.11, 0.82, null);
  const sL = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.10, 0.24), shoeMat); sL.position.set(0, -0.76, -0.04); g.legL.add(sL);
  const sR = sL.clone(); g.legR.add(sR);
  return g;
}

export function initPedestrians(scene) {
  // Shopping Stalls in ALL 4 Cities (Metro, Suburbs, Harbor, Tech Park)
  const stallCenters = [
    [18.2, -200], [-18.2, -120], [18.2, 120], [-18.2, 200],     // Metro
    [658, 120], [738, 120], [658, -40], [818, 40],               // Suburbs
    [498, -280], [578, -280], [498, -360], [658, -360],          // Harbor
    [-462, 280], [-382, 280], [-462, 360], [-302, 360]           // Tech Park
  ];
  const roofCols = [0xdc2626, 0x0284c7, 0xd97706, 0x16a34a];
  stallCenters.forEach(([sx, sz], i) => {
    const st = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 4.2), new THREE.MeshStandardMaterial({ color: 0x78350f }));
    base.position.y = 0.55; st.add(base);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.25, 4.8), new THREE.MeshStandardMaterial({ color: roofCols[i % 4] }));
    roof.position.y = 2.6; st.add(roof);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.45, 3.0), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    sign.position.set(sx > 0 ? -1.3 : 1.3, 2.35, 0); st.add(sign);
    st.position.set(sx, 0.28, sz); scene.add(st);
  });

  // 48 Real Humans: Zebra-Crossing Walkers + Shoppers at Every City!
  const peds = [];
  const crossRoads = [-240, -160, -80, 80, 160, 240];
  for (let i = 0; i < 48; i++) {
    const isShopper = i >= 32;
    const h = createHuman(i, i % 2 === 0);
    let axis = i % 2 === 0 ? 'x' : 'z', dir = i % 3 === 0 ? -1 : 1;

    if (isShopper) {
      const [sx, sz] = stallCenters[i - 32];
      h.position.set(sx + (sx > 0 ? -2.2 : 2.2), 0.28, sz + (Math.random()-0.5)*2);
      h.rotation.y = sx > 0 ? -Math.PI/2 : Math.PI/2;
    } else {
      // Align straight onto Zebra Crossings at intersection corners (road ± 9.3m)!
      const rCoord = crossRoads[i % crossRoads.length] + (i % 4 < 2 ? 9.3 : -9.3);
      if (axis === 'x') {
        h.position.set((Math.random()-0.5)*480, 0.28, rCoord);
        h.rotation.y = dir > 0 ? -Math.PI/2 : Math.PI/2;
      } else {
        h.position.set(rCoord, 0.28, (Math.random()-0.5)*480);
        h.rotation.y = dir > 0 ? Math.PI : 0;
      }
    }
    h.userData = { axis, dir, spd: isShopper ? 0 : (1.7 + Math.random()*0.6), isShopper, phase: Math.random()*6.28 };
    scene.add(h); peds.push(h);
  }

  return function updatePedestrians(dt, carPos, isNSGreen) {
    for (let p of peds) {
      const u = p.userData;
      if (carPos) {
        const dx = p.position.x - carPos.x, dz = p.position.z - carPos.z, dSq = dx*dx + dz*dz;
        p.visible = dSq < 25000;
        if (!p.visible) continue;
        if (dSq < 5.5 && dSq > 0.01) { const d = Math.sqrt(dSq); p.position.x += (dx/d)*4*dt; p.position.z += (dz/d)*4*dt; }
      }
      if (u.isShopper) continue;

      // Zebra Crossing Traffic Light Wait Check!
      const coord = u.axis === 'x' ? p.position.x : p.position.z;
      const mod80 = ((coord % 80) + 80) % 80;
      const distToRoad = Math.min(mod80, 80 - mod80);
      const crossingAxisIsNS = u.axis === 'x'; // Walking East-West crosses N-S road
      const carsHaveGreen = (crossingAxisIsNS && isNSGreen) || (!crossingAxisIsNS && !isNSGreen);
      const onAsphalt = distToRoad < 7.4;
      const waitingAtCurb = carsHaveGreen && distToRoad >= 7.4 && distToRoad <= 9.2;

      p.position.y = THREE.MathUtils.lerp(p.position.y, onAsphalt ? 0.02 : 0.28, 0.25);

      if (!waitingAtCurb) {
        if (u.axis === 'x') { p.position.x += u.dir * u.spd * dt; if(p.position.x>340)p.position.x=-340; if(p.position.x<-340)p.position.x=340; }
        else { p.position.z += u.dir * u.spd * dt; if(p.position.z>340)p.position.z=-340; if(p.position.z<-340)p.position.z=340; }
        u.phase += dt * 7.5;
        p.legL.rotation.x = Math.sin(u.phase) * 0.55; p.legR.rotation.x = -Math.sin(u.phase) * 0.55;
        p.armL.rotation.x = -Math.sin(u.phase) * 0.45; p.armR.rotation.x = Math.sin(u.phase) * 0.45;
      } else {
        p.legL.rotation.x = p.legR.rotation.x = p.armL.rotation.x = p.armR.rotation.x = 0;
      }
    }
  };
}
