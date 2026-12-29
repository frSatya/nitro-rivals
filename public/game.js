import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { initWorld } from './world.js';
import { createSculptedCar, createTrafficCar, createTrafficBike } from './car.js';
import { SoundEngine } from './sound.js';
import { initPedestrians } from './pedestrians.js';
import { initExplore } from './explore.js';

window.onerror = (msg, src, line) => {
  const b = document.createElement('div');
  b.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:999;background:#dc2626;color:#fff;padding:8px;font-size:12px;';
  b.innerText = 'Error: ' + msg + ' (Line ' + line + ')';
  document.body.appendChild(b);
};

let chosenColor = '#dc2626', gameMode = 'public', cash = 0;
const roomInp = document.getElementById('inp-room'), fBox = document.getElementById('friends-box');
const setMode = (m) => { gameMode = m; document.querySelectorAll('.m-tab').forEach(b => b.classList.toggle('active', b.dataset.mode === m)); fBox.style.display = m === 'friends' ? 'block' : 'none'; };
document.querySelectorAll('.m-tab').forEach(b => b.onclick = () => setMode(b.dataset.mode));
document.getElementById('btn-gen-room').onclick = () => roomInp.value = Math.floor(1000 + Math.random() * 9000);
const urlRoom = new URLSearchParams(window.location.search).get('room');
if (urlRoom) { setMode('friends'); roomInp.value = urlRoom; }
document.querySelectorAll('.swatch').forEach(s => { s.onclick = () => { document.querySelectorAll('.swatch').forEach(x => x.classList.remove('active')); s.classList.add('active'); chosenColor = s.dataset.col; }; });

const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x7dd3fc, 0.00028);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.2, 15000);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
// Keep mobile rendering smooth while allowing a modest clarity boost on capable devices.
const deviceCores = navigator.hardwareConcurrency || 4;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, deviceCores <= 4 ? 1 : 1.25));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
// Dynamic world shadows are intentionally disabled to protect mobile frame rate.
document.body.appendChild(renderer.domElement);

new RGBELoader().load('/models/venice_sunset_1k.hdr', (hdr) => {
  hdr.mapping = THREE.EquirectangularReflectionMapping; scene.environment = hdr;
});

const { worldShader, skyGroup, skyMat, sunDisc, moonMesh, stars, clouds, cloudMat, sunLight, hemiLight, buildings, footpaths, rainParticles, tlRedMat, tlGreenMat } = initWorld(scene);
const rainHud = document.createElement('canvas'); rainHud.width = 180; rainHud.height = 320;
rainHud.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:5;display:none;';
document.body.appendChild(rainHud);
const rCtx = rainHud.getContext('2d'), drops = Array.from({length:26}, () => ({ x:Math.random()*180, y:Math.random()*320, r:1.5+Math.random()*2.5, s:45+Math.random()*55 }));
const updatePedestrians = initPedestrians(scene);
const updateExplore = initExplore(scene);
const sound = new SoundEngine();

const smCanvas = document.createElement('canvas'); smCanvas.width = 64; smCanvas.height = 64;
const sx = smCanvas.getContext('2d'), sg = sx.createRadialGradient(32,32,2,32,32,30);
sg.addColorStop(0,'rgba(226,232,240,0.65)'); sg.addColorStop(1,'rgba(226,232,240,0)'); sx.fillStyle = sg; sx.fillRect(0,0,64,64);
const smokeTex = new THREE.CanvasTexture(smCanvas), smokeGroup = [];
const skidGeo = new THREE.PlaneGeometry(1, 1);
const skidMat = new THREE.MeshBasicMaterial({
  color: 0x08090b, transparent: true, opacity: 0.42,
  depthWrite: false, side: THREE.DoubleSide,
  polygonOffset: true, polygonOffsetFactor: -1
});
const skids = Array.from({length: 500}, () => {
  const m = new THREE.Mesh(skidGeo, skidMat);
  m.visible = false;
  scene.add(m);
  return m;
});
let skidIdx = 0;
const skidLast = [null, null];

const spawnSkid = (x, y, z, wheelIndex) => {
  const current = new THREE.Vector3(x, y + 0.018, z);
  const previous = skidLast[wheelIndex];

  if (previous) {
    const delta = current.clone().sub(previous);
    const length = delta.length();

    if (length > 0.025 && length < 1.2) {
      const forward = delta.normalize();
      const up = new THREE.Vector3(0, 1, 0);
      const side = forward.clone().cross(up).normalize();

      const basis = new THREE.Matrix4().makeBasis(side, forward, up);
      const mark = skids[skidIdx++ % skids.length];

      mark.position.copy(previous).add(current).multiplyScalar(0.5);
      mark.scale.set(0.19, length + 0.035, 1);
      mark.quaternion.setFromRotationMatrix(basis);
      mark.visible = true;
    }
  }

  skidLast[wheelIndex] = current;
};
const spawnSmoke = (x, y, z) => {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0.42, depthWrite: false }));
  sp.position.set(x+(Math.random()-0.5)*0.8, y+0.45, z+(Math.random()-0.5)*0.8); sp.scale.set(1.2,1.2,1); sp.life = 0.85;
  scene.add(sp); smokeGroup.push(sp);
};

const beacon = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 65, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.42, side: THREE.DoubleSide }));
scene.add(beacon);
let mType = 0, mTarget = { x: 0, z: -240 };
function nextMission(reward = 0) {
  if (reward > 0) { cash += reward; document.getElementById('cash').innerText = cash; }
  mType = (mType + 1) % 3;
  const spots = [{ x: 0, z: -320, n: 'Metro Plaza' }, { x: 640, z: 80, n: 'Suburbs' }, { x: 480, z: -320, n: 'Harbor' }, { x: -480, z: 320, n: 'Tech Park' }];
  const s = spots[Math.floor(Math.random() * spots.length)]; mTarget = { x: s.x, z: s.z };
  beacon.position.set(s.x, 32, s.z); beacon.visible = mType !== 1;
  document.getElementById('mission-box').innerText = mType === 1 ? '🎯 Speed Trap: Hit 200 KM/H! (+$400)' : `🎯 Drive to ${s.n} (+$500)`;
}
nextMission(0);

const weathers = ['sunny', 'afterglow', 'rain', 'night']; let wIdx = 0;
function applyWeather(m) {
  const lbl = document.getElementById('weather-label'), sun = new THREE.Vector3();
  rainParticles.visible = false; rainHud.style.display = 'none'; worldShader.uniforms.uRain.value = 0;
  sunDisc.visible = false; moonMesh.visible = false; stars.visible = false;

  if (m === 'sunny') {
    sun.set(0.16, 0.22, -0.96).normalize();
    skyMat.uniforms.uTop.value.setHex(0x0284c7); skyMat.uniforms.uHor.value.setHex(0x7dd3fc); skyMat.uniforms.uSunCol.value.setHex(0xfff3b0);
    sunDisc.visible = true; sunDisc.material.color.setHex(0xfff9c4); cloudMat.color.setHex(0xffffff); cloudMat.opacity = 0.85;
    scene.fog.color.setHex(0xbae6fd); scene.fog.density = 0.00022;
    sunLight.color.setHex(0xfff7ed); sunLight.intensity = 1.75; hemiLight.intensity = 0.72; renderer.toneMappingExposure = 1.05; lbl.innerText = '☀️ Sunny Day';
  } else if (m === 'afterglow') {
    sun.set(0.16, 0.14, -0.97).normalize();
    skyMat.uniforms.uTop.value.setHex(0x2e1065); skyMat.uniforms.uHor.value.setHex(0xf97316); skyMat.uniforms.uSunCol.value.setHex(0xfdba74);
    sunDisc.visible = true; sunDisc.material.color.setHex(0xfb923c); cloudMat.color.setHex(0xfdba74); cloudMat.opacity = 0.88;
    scene.fog.color.setHex(0xf97316); scene.fog.density = 0.00055;
    sunLight.color.setHex(0xff7b29); sunLight.intensity = 1.85; hemiLight.intensity = 0.55; renderer.toneMappingExposure = 0.98; lbl.innerText = '🌅 Afterglow';
  } else if (m === 'rain') {
    sun.set(0.20, 0.25, -0.94).normalize();
    skyMat.uniforms.uTop.value.setHex(0x1e293b); skyMat.uniforms.uHor.value.setHex(0x475569); skyMat.uniforms.uSunCol.value.setHex(0x94a3b8);
    cloudMat.color.setHex(0x334155); cloudMat.opacity = 0.95;
    rainParticles.visible = true; rainHud.style.display = 'block'; worldShader.uniforms.uRain.value = 1.0;
    scene.fog.color.setHex(0x475569); scene.fog.density = 0.0014;
    sunLight.color.setHex(0x94a3b8); sunLight.intensity = 0.85; hemiLight.intensity = 0.5; renderer.toneMappingExposure = 0.92; lbl.innerText = '🌧️ Rainstorm';
  } else {
    sun.set(-0.22, 0.26, -0.94).normalize();
    skyMat.uniforms.uTop.value.setHex(0x020617); skyMat.uniforms.uHor.value.setHex(0x0f172a); skyMat.uniforms.uSunCol.value.setHex(0xcbd5e1);
    moonMesh.visible = true; stars.visible = true; cloudMat.color.setHex(0x1e293b); cloudMat.opacity = 0.5;
    scene.fog.color.setHex(0x0f172a); scene.fog.density = 0.00095;
    sunLight.color.setHex(0x93c5fd); sunLight.intensity = 0.75; hemiLight.intensity = 0.4; renderer.toneMappingExposure = 0.90; lbl.innerText = '🌙 Night & Moon';
  }
  skyMat.uniforms.uSunDir.value.copy(sun);
  sunDisc.position.copy(sun).multiplyScalar(3600);
  // Keep the actual directional light aligned with the visible sun in every weather mode.
  sunLight.position.copy(sun).multiplyScalar(900);
  sunLight.target.position.set(0, 0, 0);
  worldShader.uniforms.uSunDir.value.copy(sun);
  worldShader.uniforms.uSunCol.value.copy(sunLight.color);
  worldShader.uniforms.uSkyCol.value.copy(skyMat.uniforms.uHor.value);
}
applyWeather('sunny');

const camModes = ['Chase', 'Close', 'Hood', 'Bumper', 'Orbit']; let camIdx = 0;
const switchCam = () => { camIdx = (camIdx+1)%camModes.length; document.getElementById('btn-cam').innerText = '🎥 ' + camModes[camIdx]; };
document.getElementById('btn-cam').onclick = switchCam;
let brands = ['ferrari', 'porsche-911-gt3', 'chevrolet-onix', 'honda-city'];
const traffic = [], roads = [-320, -240, -160, -80, 0, 80, 160, 240, 320];
const tCols = ['#ffffff', '#334155', '#1d4ed8', '#eab308', '#059669', '#94a3b8', '#b91c1c', '#f97316'];

for (let i = 0; i < 34; i++) {
  const isBike = i >= 22, isTaxi = !isBike && i % 5 === 0;
  const brand = isTaxi ? 'honda-city' : brands[i % brands.length], col = isTaxi ? '#facc15' : tCols[i % tCols.length];
  const tc = isBike ? createTrafficBike(scene, col) : createTrafficCar(scene, col, isTaxi, brand);
  tc.axis = i % 2 === 0 ? 'x' : 'z'; tc.dir = i % 3 === 0 ? -1 : 1;
  tc.lane = roads[i % roads.length] + (tc.dir > 0 ? 3.6 : -3.6);
  tc.maxSpd = (isBike ? 15 : 10.5) + (i % 4) * 1.4; tc.curSpd = tc.maxSpd;
  const offset = (i * 47) % 1050 - 525;
  if (tc.axis === 'x') { tc.position.set(offset, 0, tc.lane); tc.rotation.y = tc.dir>0 ? -Math.PI/2 : Math.PI/2; }
  else { tc.position.set(tc.lane, 0, offset); tc.rotation.y = tc.dir>0 ? Math.PI : 0; }
  tc.isBike = isBike; traffic.push(tc);
}

fetch('/models/cars_meta.json').then(r => r.ok ? r.json() : null).then(meta => {
  if (!meta) return;
  brands = Object.keys(meta);
  const sel = document.getElementById('inp-car');
  if (sel) sel.innerHTML = brands.map(k => `<option value="${k}">${meta[k].name}</option>`).join('');
  traffic.forEach((tc, i) => {
    if (i < 22 && i % 5 !== 0) {
      const nk = brands[i % brands.length], oldP = tc.position.clone(), oldR = tc.rotation.y, ax = tc.axis, dr = tc.dir, ln = tc.lane, ms = tc.maxSpd;
      scene.remove(tc);
      const ntc = createTrafficCar(scene, tCols[i % tCols.length], false, nk);
      ntc.position.copy(oldP); ntc.rotation.y = oldR; ntc.axis = ax; ntc.dir = dr; ntc.lane = ln; ntc.maxSpd = ms; ntc.curSpd = ms;
      traffic[i] = ntc;
    }
  });
}).catch(()=>{});

const parkedCars = [];
for (let ix = 8; ix <= 9; ix++) {
  for (let iz = 0; iz <= 1; iz++) {
    const cx = ix * 80 + 40, cz = iz * 80 + 40;
    const pc = createTrafficCar(scene, tCols[(ix+iz+10)%tCols.length], false, brands[(ix+iz+10)%brands.length]);
    pc.position.set(cx + 17, 0.30, cz + 21); pc.rotation.y = Math.PI; parkedCars.push(pc);
  }
}

function playHorn() {
  if (!sound.ready || sound.muted) return;
  const t = sound.ctx.currentTime;
  const flt = sound.ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 1150; flt.Q.value = 2.0; flt.connect(sound.ctx.destination);
  [392, 494].forEach(f => {
    const o = sound.ctx.createOscillator(), gn = sound.ctx.createGain();
    o.type = 'triangle'; o.frequency.value = f;
    gn.gain.setValueAtTime(0.001, t); gn.gain.linearRampToValueAtTime(0.18, t + 0.02);
    gn.gain.setValueAtTime(0.16, t + 0.22); gn.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
    o.connect(gn); gn.connect(flt); o.start(t); o.stop(t + 0.31);
  });
}

document.getElementById('btn-weather').onclick = () => { wIdx = (wIdx+1)%4; applyWeather(weathers[wIdx]); };
document.getElementById('btn-sound').onclick = (e) => { e.target.innerText = sound.toggleMute() ? '🔇' : '🔊'; };
document.getElementById('btn-fs').onclick = () => !document.fullscreenElement ? document.documentElement.requestFullscreen().catch(()=>{}) : document.exitFullscreen();
document.getElementById('btn-horn').ontouchstart = (e) => { e.preventDefault(); playHorn(); };
document.getElementById('btn-horn').onmousedown = playHorn;

const socket = io(); let myCar = null, camInit = false, myCarIdx = 0; const otherCars = {};
const updCount = () => document.getElementById('player-count').innerText = Object.keys(otherCars).length + (myCar?1:0);

document.getElementById('btn-swap').onclick = () => {
  if (!myCar) return;
  myCarIdx = (myCarIdx + 1) % brands.length;
  const oldP = myCar.position.clone(), oldR = myCar.rotation.y; scene.remove(myCar);
  myCar = createSculptedCar(scene, brands[myCarIdx], chosenColor, null, true);
  myCar.position.copy(oldP); myCar.rotation.y = oldR;
};

document.getElementById('start-btn').onclick = () => {
  sound.init();
  let code = roomInp.value.trim().toUpperCase();
  if (gameMode === 'friends' && !code) { code = String(Math.floor(1000 + Math.random()*9000)); roomInp.value = code; }
  document.getElementById('lobby').style.display = 'none';
  document.getElementById('hud').style.display = 'flex';
  document.getElementById('mobile-controls').style.display = 'flex';
  if (gameMode === 'friends') {
    document.getElementById('room-badge').innerText = `| ${code}`;
    const inv = document.getElementById('btn-invite'); inv.style.display = 'inline-block';
    inv.onclick = async () => {
      const link = `${location.origin}/?room=${code}`;
      try { await navigator.clipboard.writeText(link); inv.innerText = '✅ Copied!'; setTimeout(()=>inv.innerText='📋 Invite Friend', 2000); }
      catch { prompt('Send link:', link); }
    };
  }
  const chosenCar = document.getElementById('inp-car').value;
  myCarIdx = Math.max(0, brands.indexOf(chosenCar));
  socket.emit('joinGame', { name: document.getElementById('inp-name').value || 'Racer', carType: chosenCar, city: document.getElementById('inp-city').value, color: chosenColor, mode: gameMode, roomCode: code });
};

socket.on('currentPlayers', ps => {
  Object.values(ps).forEach(p => {
    if (p.id===socket.id) { if(!myCar) myCar=createSculptedCar(scene,p.carType,p.color,null,true); myCar.position.set(p.x,p.y,p.z); }
    else if (!otherCars[p.id]) { const c=createSculptedCar(scene,p.carType,p.color,p.name,true); c.position.set(p.x,p.y,p.z); c.tPos=new THREE.Vector3(p.x,p.y,p.z); c.tRot=p.rotY; otherCars[p.id]=c; }
  }); updCount();
});
socket.on('newPlayer', p => { if(p.id!==socket.id && !otherCars[p.id]){ const c=createSculptedCar(scene,p.carType,p.color,p.name,true); c.position.set(p.x,p.y,p.z); c.tPos=new THREE.Vector3(p.x,p.y,p.z); c.tRot=p.rotY; otherCars[p.id]=c; updCount(); } });
socket.on('playerMoved', p => { if(otherCars[p.id]){ otherCars[p.id].tPos.set(p.x,p.y,p.z); otherCars[p.id].tRot=p.rotY; } });
socket.on('playerDisconnected', id => { if(otherCars[id]){ scene.remove(otherCars[id]); delete otherCars[id]; updCount(); } });

const keys = { gas:false, brake:false, left:false, right:false, nitro:false };
window.onkeydown = e => { if(e.code==='KeyW'||e.code==='ArrowUp')keys.gas=true; if(e.code==='KeyS'||e.code==='ArrowDown')keys.brake=true; if(e.code==='KeyA'||e.code==='ArrowLeft')keys.left=true; if(e.code==='KeyD'||e.code==='ArrowRight')keys.right=true; if(e.code==='ShiftLeft'||e.code==='Space')keys.nitro=true; if(e.code==='KeyC')switchCam(); if(e.code==='KeyH')playHorn(); };
window.onkeyup = e => { if(e.code==='KeyW'||e.code==='ArrowUp')keys.gas=false; if(e.code==='KeyS'||e.code==='ArrowDown')keys.brake=false; if(e.code==='KeyA'||e.code==='ArrowLeft')keys.left=false; if(e.code==='KeyD'||e.code==='ArrowRight')keys.right=false; if(e.code==='ShiftLeft'||e.code==='Space')keys.nitro=false; };

const steerPad = document.getElementById('steer-pad'), bL = document.getElementById('btn-left'), bR = document.getElementById('btn-right');
const handleSteerTouch = (e) => {
  e.preventDefault(); const r = steerPad.getBoundingClientRect(); let L = false, R = false;
  for (let t of e.touches) { if (t.clientX >= r.left && t.clientX <= r.right && t.clientY >= r.top-20 && t.clientY <= r.bottom+20) { if (t.clientX < r.left + r.width / 2) L = true; else R = true; } }
  keys.left = L; keys.right = R; bL.classList.toggle('active', L); bR.classList.toggle('active', R);
};
steerPad.addEventListener('touchstart', handleSteerTouch, { passive: false }); steerPad.addEventListener('touchmove', handleSteerTouch, { passive: false });
steerPad.addEventListener('touchend', handleSteerTouch, { passive: false }); steerPad.addEventListener('touchcancel', handleSteerTouch, { passive: false });
bL.onmousedown = () => keys.left = true; bL.onmouseup = () => keys.left = false; bR.onmousedown = () => keys.right = true; bR.onmouseup = () => keys.right = false;
const bind = (id,k) => { const el=document.getElementById(id), on=e=>{e.preventDefault();keys[k]=true;el.classList.add('active');}, off=e=>{e.preventDefault();keys[k]=false;el.classList.remove('active');}; el.ontouchstart=on; el.ontouchend=off; el.ontouchcancel=off; el.onmousedown=on; el.onmouseup=off; };
bind('btn-gas','gas'); bind('btn-brake','brake'); bind('btn-nitro','nitro');

const mapCtx = document.getElementById('minimap').getContext('2d');
const state = { speed: 0, nitro: 100, vy: 0, vx: 0, vz: 0, driftCash: 0 };
let steerInput = 0, stopWait = 0; const clock = new THREE.Clock(), yAxis = new THREE.Vector3(0,1,0), camLook = new THREE.Vector3();

function drawRadarGPS(px, pz, rotY) {
  mapCtx.clearRect(0, 0, 110, 110); mapCtx.save(); mapCtx.beginPath(); mapCtx.arc(55, 55, 54, 0, 6.28); mapCtx.clip();
  mapCtx.fillStyle = '#0f172a'; mapCtx.fillRect(0, 0, 110, 110);
  mapCtx.save(); mapCtx.translate(55, 55); mapCtx.rotate(rotY);
  const sc = 0.14;
  mapCtx.fillStyle = '#14532d'; mapCtx.fillRect((-1400-px)*sc, (-1400-pz)*sc, 2800*sc, 2800*sc);
  mapCtx.fillStyle = '#1e293b'; mapCtx.fillRect((-1000-px)*sc, (-1000-pz)*sc, 2000*sc, 2000*sc);
  mapCtx.fillStyle = '#0284c7'; mapCtx.fillRect((1360-px)*sc, (-1500-pz)*sc, 800*sc, 3000*sc);
  mapCtx.strokeStyle = '#64748b'; mapCtx.lineWidth = 2;
  for (let r = -960; r <= 960; r += 80) {
    const rx = (r - px)*sc, rz = (r - pz)*sc;
    mapCtx.beginPath(); mapCtx.moveTo(rx, (-1000-pz)*sc); mapCtx.lineTo(rx, (1000-pz)*sc); mapCtx.stroke();
    mapCtx.beginPath(); mapCtx.moveTo((-1000-px)*sc, rz); mapCtx.lineTo((1000-px)*sc, rz); mapCtx.stroke();
  }
  mapCtx.fillStyle = '#cbd5e1'; traffic.forEach(tc => { if (tc.visible) mapCtx.fillRect((tc.position.x-px)*sc-1.5, (tc.position.z-pz)*sc-1.5, 3, 3); });
  mapCtx.fillStyle = '#38bdf8'; Object.values(otherCars).forEach(c => { mapCtx.beginPath(); mapCtx.arc((c.position.x-px)*sc, (c.position.z-pz)*sc, 3, 0, 6.28); mapCtx.fill(); });
  mapCtx.restore();
  if (mType !== 1) {
    const dx = (mTarget.x-px)*sc, dz = (mTarget.z-pz)*sc, rx = dx*Math.cos(rotY)-dz*Math.sin(rotY), ry = dx*Math.sin(rotY)+dz*Math.cos(rotY);
    const d = Math.hypot(rx, ry), cl = Math.min(d, 46);
    mapCtx.fillStyle = '#ef4444'; mapCtx.beginPath(); mapCtx.arc(55+(d>0?(rx/d)*cl:0), 55+(d>0?(ry/d)*cl:0), 4.5, 0, 6.28); mapCtx.fill();
  }
  mapCtx.fillStyle = '#facc15'; mapCtx.beginPath(); mapCtx.moveTo(55,48); mapCtx.lineTo(60,60); mapCtx.lineTo(55,57); mapCtx.lineTo(50,60); mapCtx.closePath(); mapCtx.fill();
  mapCtx.fillStyle = '#f8fafc'; mapCtx.font = 'bold 9px sans-serif'; mapCtx.textAlign = 'center'; mapCtx.fillText('N', 55 + Math.sin(rotY)*45, 58 - Math.cos(rotY)*45);
  mapCtx.restore();
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  worldShader.uniforms.uTime.value += dt;
  worldShader.uniforms.uCamPos.value.copy(camera.position);
  if (myCar) parkedCars.forEach(pc => { const dx=pc.position.x-myCar.position.x, dz=pc.position.z-myCar.position.z; pc.visible=(dx*dx+dz*dz)<12000; });

  const isNSGreen = Math.floor(clock.elapsedTime / 6) % 2 === 0;
  tlGreenMat.color.setHex(isNSGreen ? 0x22c55e : 0x142e1b); tlRedMat.color.setHex(isNSGreen ? 0x3b1212 : 0xef4444);
  updatePedestrians(dt, myCar ? myCar.position : null, isNSGreen);

  let visCars = 0;
  for (let i = 0; i < traffic.length; i++) {
    const tc = traffic[i], coord = tc.axis === 'x' ? tc.position.x : tc.position.z;
    const mod80 = ((coord % 80) + 80) % 80, distToInter = tc.dir > 0 ? (80 - mod80) : mod80;
    const isRed = (tc.axis === 'z' && !isNSGreen) || (tc.axis === 'x' && isNSGreen);
    let shouldStop = isRed && Math.abs(coord) < 360 && distToInter > 10 && distToInter < 16;
    if (!shouldStop) {
      for (let j = 0; j < traffic.length; j++) {
        if (i === j) continue; const o = traffic[j];
        if (o.axis === tc.axis && o.dir === tc.dir && Math.abs(o.lane - tc.lane) < 1.5) {
          const oCoord = o.axis === 'x' ? o.position.x : o.position.z, ahead = (oCoord - coord) * tc.dir;
          if (ahead > 0 && ahead < 8.5) { shouldStop = true; break; }
        }
      }
    }
    tc.curSpd = THREE.MathUtils.lerp(tc.curSpd, shouldStop ? 0 : tc.maxSpd, 1 - Math.exp(-9*dt));
    if (tc.axis==='x') { tc.position.x+=tc.dir*tc.curSpd*dt; if(tc.position.x>420)tc.position.x=-420; if(tc.position.x<-420)tc.position.x=420; }
    else { tc.position.z+=tc.dir*tc.curSpd*dt; if(tc.position.z>420)tc.position.z=-420; if(tc.position.z<-420)tc.position.z=420; }
    if (myCar) {
      const dx = tc.position.x - myCar.position.x, dz = tc.position.z - myCar.position.z, dSq = dx*dx + dz*dz;
      tc.visible = dSq < 15000 && (tc.isBike || visCars < 6); if (tc.visible && !tc.isBike) visCars++;
      if (dSq > 95000 && Math.abs(myCar.position.x) < 420 && Math.abs(myCar.position.z) < 420) {
        if (tc.axis==='x') tc.position.x = myCar.position.x + (Math.random()-0.5)*220;
        else tc.position.z = myCar.position.z + (Math.random()-0.5)*220;
      }
    }
    if (tc.visible) tc.wheels.forEach(w => w.rotation.x += (w.userData.dir || tc.spinDir) * tc.curSpd * dt * 0.35);
  }

  for (let i = smokeGroup.length - 1; i >= 0; i--) {
    const sm = smokeGroup[i]; sm.life -= dt; sm.position.y += 1.4*dt; sm.scale.addScalar(3.2*dt); sm.material.opacity = Math.max(0, sm.life*0.55);
    if (sm.life <= 0) { scene.remove(sm); sm.material.dispose(); smokeGroup.splice(i, 1); }
  }

  if (myCar) {
    const useN = keys.nitro && state.nitro > 0 && keys.gas;
    const kmhNow = Math.abs(state.speed * 2.5);

    // Arcade driving with restored handbrake drift.
    const handbrakeDrift = keys.brake && kmhNow > 42 && (keys.left || keys.right);

    if (keys.gas) {
      if (state.speed < 0) state.speed = Math.min(0, state.speed + 75 * dt);
      else state.speed += (useN ? 82 : 44) * dt;
    } else if (keys.brake) {
      if (handbrakeDrift) {
        state.speed *= Math.exp(-0.75 * dt);
      } else if (state.speed > 0) {
        state.speed = Math.max(0, state.speed - 75 * dt);
      } else {
        state.speed -= 32 * dt;
      }
    } else {
      state.speed *= Math.exp(-1.5 * dt);
    }

    state.nitro = useN ? Math.max(0, state.nitro - 28 * dt) : Math.min(100, state.nitro + 12 * dt);
    state.speed = THREE.MathUtils.clamp(state.speed, -24, useN ? 128 : 84);

    const targetSteer = keys.left ? 1 : (keys.right ? -1 : 0);
    steerInput = THREE.MathUtils.lerp(steerInput, targetSteer, 1 - Math.exp(-7 * dt));

    const speedFactor = Math.min(1, Math.abs(state.speed) / 10);
    const isDrifting = handbrakeDrift || (kmhNow > 95 && Math.abs(steerInput) > 0.55 && myCar.position.y < 0.6);

    if (Math.abs(state.speed) > 0.3) {
      myCar.rotation.y += steerInput * 2.1 * speedFactor * (state.speed >= 0 ? 1 : -1) * dt;
    }

    // Lateral tyre slip: restores the original drift tail-out behaviour.
    const fX = -Math.sin(myCar.rotation.y), fZ = -Math.cos(myCar.rotation.y);
    const rX = Math.cos(myCar.rotation.y), rZ = -Math.sin(myCar.rotation.y);
    let latSpd = state.vx * rX + state.vz * rZ;
    const grip = isDrifting ? 1.75 : THREE.MathUtils.lerp(8.5, 6.2, Math.min(1, Math.abs(state.speed) / 55));
    latSpd *= Math.exp(-grip * dt);

    state.vx = fX * state.speed + rX * latSpd;
    state.vz = fZ * state.speed + rZ * latSpd;

    const drifting = (Math.abs(latSpd) > 3.5 || isDrifting) && kmhNow > 38 && myCar.position.y < 0.6;
    myCar.frontWheels.forEach(w => w.rotation.y = steerInput * 0.34 * (-(w.userData.dir || myCar.spinDir)));

    const spinStep = Math.sign(state.speed) * Math.min(0.28, Math.abs(state.speed) * dt * 0.16);
    myCar.wheels.forEach(w => w.rotation.x += (w.userData.dir || myCar.spinDir) * spinStep);
    myCar.rotation.x = THREE.MathUtils.lerp(myCar.rotation.x, 0, 1 - Math.exp(-8 * dt));
    myCar.rotation.z = THREE.MathUtils.lerp(myCar.rotation.z, 0, 1 - Math.exp(-8 * dt));
    myCar.flames.forEach(f => { f.visible = useN; f.scale.y = 0.8 + Math.random()*0.6; });
    if (myCar.headBeam) myCar.headBeam.visible = (weathers[wIdx] !== 'sunny');

    const px = myCar.position.x, pz = myCar.position.z;
    myCar.position.x = THREE.MathUtils.clamp(px + state.vx * dt, -1380, 1340);
    myCar.position.z = THREE.MathUtils.clamp(pz + state.vz * dt, -1380, 1340);

    let floorY = 0;
    for (let fp of footpaths) { if (myCar.position.x>fp.minX && myCar.position.x<fp.maxX && myCar.position.z>fp.minZ && myCar.position.z<fp.maxZ) { floorY = 0.29; break; } }
    if (state.vy > 0 || myCar.position.y > floorY + 0.05) {
      myCar.position.y += state.vy * dt; state.vy -= 26 * dt;
      if (myCar.position.y <= floorY) { myCar.position.y = floorY; state.vy = 0; }
    } else { myCar.position.y = THREE.MathUtils.lerp(myCar.position.y, floorY, 1 - Math.exp(-14*dt)); }

    if (drifting) {
      [-0.86, 0.86].forEach((ox, wheelIndex) => {
        const tp = new THREE.Vector3(ox, 0, 1.35).applyAxisAngle(yAxis, myCar.rotation.y).add(myCar.position);
        spawnSmoke(tp.x, myCar.position.y, tp.z);
        spawnSkid(tp.x, floorY, tp.z, wheelIndex);
      });
      state.driftCash += Math.round(dt * 45);
      document.getElementById('mission-box').innerText = `🔥 DRIFTING! +${state.driftCash}`;
    } else if (state.driftCash > 0) {
      skidLast[0] = skidLast[1] = null;
      cash += state.driftCash; document.getElementById('cash').innerText = cash;
      document.getElementById('mission-box').innerText = `✅ Drift Bonus +${state.driftCash}!`;
      state.driftCash = 0;
    }
    updateExplore(dt, myCar, state, (rew, msg) => { if (rew > 0) { cash += rew; document.getElementById('cash').innerText = cash; } document.getElementById('mission-box').innerText = msg; });

    for (let b of buildings) {
      if (myCar.position.x>b.minX && myCar.position.x<b.maxX && myCar.position.z>b.minZ && myCar.position.z<b.maxZ) { myCar.position.x = px; myCar.position.z = pz; if (Math.abs(state.speed) > 10) sound.crash(); state.speed *= -0.35; break; }
    }
    for (let tc of [...traffic, ...parkedCars]) {
      if (!tc.visible) continue;
      const dx = myCar.position.x - tc.position.x, dz = myCar.position.z - tc.position.z;
      if (dx*dx + dz*dz < 6.5) { myCar.position.x = px; myCar.position.z = pz; if(Math.abs(state.speed)>8) sound.crash(); state.speed *= -0.3; break; }
    }

    const kmh = Math.abs(Math.round(state.speed * 2.5));
    if (mType === 1 && kmh >= 200) nextMission(400);
    else if (mType !== 1 && Math.hypot(myCar.position.x - mTarget.x, myCar.position.z - mTarget.z) < 9) nextMission(500);

    const audioInfo = sound.update(kmh, useN, drifting, keys.gas);
    if (audioInfo) { document.getElementById('gear').innerText = state.speed < -0.5 ? 'R' : ('G' + audioInfo.gear); document.getElementById('rpm-fill').style.width = `${Math.min(100,(audioInfo.rpm/8000)*100)}%`; }

    sunLight.position.set(Math.round(myCar.position.x/2)*2+60, 95, Math.round(myCar.position.z/2)*2+50);
    sunLight.target.position.set(Math.round(myCar.position.x/2)*2, 0, Math.round(myCar.position.z/2)*2); sunLight.target.updateMatrixWorld();
    skyGroup.position.set(camera.position.x, 0, camera.position.z);
    clouds.forEach((c, idx) => { c.position.x += (12 + (idx%3)*4)*dt; if(c.position.x > 2500) c.position.x = -2500; });
    if (rainParticles.visible) {
      rainParticles.position.set(myCar.position.x, 0, myCar.position.z);
      const arr = rainParticles.geometry.attributes.position.array;
      for (let i = 0; i < arr.length; i += 6) {
        arr[i+1] -= 62*dt; arr[i+4] -= 62*dt;
        if (arr[i+4] < 0) { const ny = 36 + Math.random()*8; arr[i+1] = ny; arr[i+4] = ny - 1.8; }
      }
      rainParticles.geometry.attributes.position.needsUpdate = true;
      if (Math.abs(state.speed) > 12 && Math.random() > 0.35) spawnSmoke(myCar.position.x, myCar.position.y, myCar.position.z);
      rCtx.clearRect(0, 0, 180, 320);
      drops.forEach(d => {
        d.y += d.s * dt; if (d.y > 320) { d.y = -5; d.x = Math.random()*180; }
        rCtx.fillStyle = 'rgba(226,232,240,0.35)'; rCtx.beginPath(); rCtx.ellipse(d.x, d.y, d.r, d.r*1.8, 0, 0, 6.28); rCtx.fill();
      });
    }

    const pA = camInit ? (1 - Math.exp(-22 * dt)) : 1, lA = camInit ? (1 - Math.exp(-26 * dt)) : 1; camInit = true;
    const mode = camModes[camIdx];
    if (mode==='Chase') { camera.position.lerp(myCar.position.clone().add(new THREE.Vector3(0,2.25,6.6).applyAxisAngle(yAxis,myCar.rotation.y)), pA); camLook.lerp(new THREE.Vector3(myCar.position.x, myCar.position.y+1.25, myCar.position.z), lA); camera.lookAt(camLook); }
    else if (mode==='Close') { camera.position.lerp(myCar.position.clone().add(new THREE.Vector3(0,1.9,4.6).applyAxisAngle(yAxis,myCar.rotation.y)), pA); camLook.lerp(new THREE.Vector3(myCar.position.x, myCar.position.y+0.8, myCar.position.z), lA); camera.lookAt(camLook); }
    else if (mode==='Hood') { camera.position.copy(myCar.position.clone().add(new THREE.Vector3(0,1.08,-0.92).applyAxisAngle(yAxis,myCar.rotation.y))); camera.lookAt(myCar.position.clone().add(new THREE.Vector3(0,0.85,-22).applyAxisAngle(yAxis,myCar.rotation.y))); }
    else if (mode==='Bumper') { camera.position.copy(myCar.position.clone().add(new THREE.Vector3(0,0.62,-2.45).applyAxisAngle(yAxis,myCar.rotation.y))); camera.lookAt(myCar.position.clone().add(new THREE.Vector3(0,0.62,-22).applyAxisAngle(yAxis,myCar.rotation.y))); }
    else { const a = clock.elapsedTime*0.45; camera.position.lerp(myCar.position.clone().add(new THREE.Vector3(Math.sin(a)*7.5,3.5,Math.cos(a)*7.5)), pA); camera.lookAt(myCar.position.x,myCar.position.y+0.9,myCar.position.z); }
    camera.fov = THREE.MathUtils.lerp(camera.fov, useN?68:(60+kmh*0.02), 1-Math.exp(-8*dt)); camera.updateProjectionMatrix();

    document.getElementById('speed').innerText = kmh; document.getElementById('nitro-fill').style.width = `${state.nitro}%`;
    const x = myCar.position.x, z = myCar.position.z, rM = Math.max(Math.abs(x), Math.abs(z));
    document.getElementById('zone-name').innerText = rM<360?'🏙️ Metro':rM>620&&rM<1000?'🏡 Suburbs':x>1000?'🌊 Coast':'🛣️ Highway';
    socket.emit('playerMovement', { x: myCar.position.x, y: myCar.position.y, z: myCar.position.z, rotY: myCar.rotation.y, speed: state.speed });

    drawRadarGPS(x, z, myCar.rotation.y);
  } else {
    camera.position.set(140*Math.sin(clock.elapsedTime*0.15), 45, 140*Math.cos(clock.elapsedTime*0.15)); camera.lookAt(0,10,0);
  }
  Object.values(otherCars).forEach(c => { c.position.lerp(c.tPos, 1-Math.exp(-15*dt)); c.rotation.y = THREE.MathUtils.lerp(c.rotation.y, c.tRot, 1-Math.exp(-15*dt)); });
  renderer.render(scene, camera);
}
animate();
window.onresize = () => { camera.aspect=window.innerWidth/window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); };
