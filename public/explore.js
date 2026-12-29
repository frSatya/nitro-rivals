import * as THREE from 'three';

export function initExplore(scene) {
  const ramps = [], boosts = [], coins = [];

  const rampShape = new THREE.Shape();
  rampShape.moveTo(-6, 0); rampShape.lineTo(6, 0); rampShape.lineTo(6, 2.0); rampShape.closePath();
  const rGeo = new THREE.ExtrudeGeometry(rampShape, { depth: 5.5, bevelEnabled: false });
  rGeo.translate(0, 0, -2.75);
  const rMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.6 });
  const rStripe = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

  [
    [0, -110, 0], [0, -420, 0], [0, 210, Math.PI], [450, 0, -Math.PI/2],
    [-420, 0, Math.PI/2], [820, -200, 0], [1100, 200, 0], [0, 620, 0]
  ].forEach(([rx, rz, rot]) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(rGeo, rMat); m.rotation.y = Math.PI / 2; g.add(m);
    const st = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 0.9), rStripe); st.position.set(0, 1.92, -5.4); g.add(st);
    g.position.set(rx, 0, rz); g.rotation.y = rot;
    scene.add(g); ramps.push({ x: rx, z: rz, rot, cd: 0 });
  });

  const padGeo = new THREE.PlaneGeometry(5.5, 9), padMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.78 });
  [[-40,0],[120,0],[0,-200],[0,120],[320,-320],[-320,320],[640,160],[880,0],[-640,0],[0,-640]].forEach(([bx, bz]) => {
    const p = new THREE.Mesh(padGeo, padMat); p.rotation.x = -Math.PI/2; p.position.set(bx, 0.04, bz);
    scene.add(p); boosts.push({ x: bx, z: bz, cd: 0 });
  });

  const cGeo = new THREE.CylinderGeometry(1.1, 1.1, 0.25, 16); cGeo.rotateX(Math.PI / 2);
  const cMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.15, emissive: 0x854d0e });
  for (let i = 0; i < 24; i++) {
    const cx = ((i * 317) % 1600) - 800, cz = ((i * 491) % 1600) - 800;
    const coin = new THREE.Mesh(cGeo, cMat); coin.position.set(Math.round(cx/80)*80, 1.5, Math.round(cz/80)*80 + 25);
    scene.add(coin); coins.push(coin);
  }

  return function updateExplore(dt, car, state, onReward) {
    coins.forEach(c => { if (c.visible) { c.rotation.y += 2.5*dt; if (Math.hypot(car.position.x-c.position.x, car.position.z-c.position.z) < 3.6) { c.visible=false; onReward(200, '🪙 Coin Found! +$200'); } } });
    boosts.forEach(b => { if (b.cd>0) b.cd-=dt; else if (Math.hypot(car.position.x-b.x, car.position.z-b.z) < 4.5) { b.cd=3; state.nitro=100; state.speed=Math.max(state.speed,75); onReward(0, '⚡ NITRO BOOST!'); } });
    ramps.forEach(r => {
      if (r.cd > 0) r.cd -= dt;
      const dx = car.position.x - r.x, dz = car.position.z - r.z;
      const lx = dx*Math.cos(-r.rot) - dz*Math.sin(-r.rot), lz = dx*Math.sin(-r.rot) + dz*Math.cos(-r.rot);
      if (Math.abs(lx) < 3.2 && Math.abs(lz) < 6.2) {
        const slopeY = ((6.0 - lz) / 12.0) * 2.0;
        if (car.position.y < slopeY) car.position.y = slopeY;
        if (lz < -4.2 && Math.abs(state.speed) > 14 && r.cd <= 0) {
          r.cd = 1.5; state.vy = Math.min(16, Math.abs(state.speed) * 0.25);
          onReward(250, '🚀 STUNT JUMP! +$250');
        }
      }
    });
  };
}
