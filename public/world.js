import * as THREE from 'three';

function makeBuildingTex(isGlass) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512;
  const x = c.getContext('2d'); x.fillStyle = isGlass ? '#1e293b' : '#73767d'; x.fillRect(0, 0, 256, 512);
  for (let r = 0; r < 24; r++) {
    for (let col = 0; col < 8; col++) {
      const v = (r * 7 + col * 13) % 7;
      x.fillStyle = '#14171f'; x.fillRect(7 + col * 30, 7 + r * 20, 24, 15);
      if (isGlass) {
        const g = x.createLinearGradient(0, 8+r*20, 0, 20+r*20);
        g.addColorStop(0, v === 0 ? '#7dd3fc' : '#38587a'); g.addColorStop(1, '#0c233a'); x.fillStyle = g;
      } else x.fillStyle = v === 1 ? '#d8c292' : (v === 2 ? '#475569' : '#232b38');
      x.fillRect(9 + col * 30, 9 + r * 20, 20, 11);
    }
    x.fillStyle = isGlass ? '#0f172a' : '#4b5563'; x.fillRect(0, r * 20 + 23, 256, 4);
  }
  // Vertical Ambient Occlusion Gradient (Dark near sidewalk, sunlit toward top!)
  const ao = x.createLinearGradient(0, 512, 0, 0);
  ao.addColorStop(0, 'rgba(0,0,0,0.52)'); ao.addColorStop(0.28, 'rgba(0,0,0,0.10)'); ao.addColorStop(1, 'rgba(255,255,255,0.06)');
  x.fillStyle = ao; x.fillRect(0, 0, 256, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

function makeDoorTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const x = c.getContext('2d'); x.fillStyle = '#1e293b'; x.fillRect(0, 0, 128, 128);
  x.fillStyle = '#fef08a'; x.fillRect(12, 16, 46, 112); x.fillRect(70, 16, 46, 112);
  x.fillStyle = '#38bdf8'; x.fillRect(18, 22, 34, 96); x.fillRect(76, 22, 34, 96);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeHouseTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const x = c.getContext('2d'); x.fillStyle = '#f8fafc'; x.fillRect(0, 0, 256, 256);
  x.fillStyle = '#64748b'; x.fillRect(0, 230, 256, 26);
  [28, 104, 180].forEach(wx => { x.fillStyle='#1e293b'; x.fillRect(wx,30,46,52); x.fillStyle='#fef08a'; x.fillRect(wx+4,34,38,44); x.fillStyle='#fff'; x.fillRect(wx-2,82,50,5); });
  x.fillStyle = '#78350f'; x.fillRect(34, 146, 46, 86); x.fillStyle = '#cbd5e1'; x.fillRect(114, 146, 112, 86);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeAdTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d'); x.fillStyle = '#0f172a'; x.fillRect(0, 0, 512, 256);
  x.strokeStyle = '#38bdf8'; x.lineWidth = 8; x.strokeRect(8, 8, 496, 240);
  x.fillStyle = '#ffffff'; x.font = 'bold 58px sans-serif'; x.textAlign = 'center'; x.fillText('APEX TURBO', 256, 115);
  x.fillStyle = '#facc15'; x.font = 'bold 30px sans-serif'; x.fillText('OPEN WORLD RACING', 256, 182);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeTreeTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#362214'; x.fillRect(119, 148, 18, 108);
  const cols = ['#122612', '#1b3818', '#254b20', '#315d26', '#4a7735', '#659142'];
  for (let i = 0; i < 280; i++) {
    const a = Math.random()*6.28, r = Math.pow(Math.random(), 0.6)*78;
    const py = 100 + Math.sin(a)*r*0.8;
    const shade = Math.min(5, Math.max(0, Math.floor((160 - py) / 22)));
    x.fillStyle = cols[shade];
    x.beginPath(); x.arc(128+Math.cos(a)*r, py, 4+Math.random()*8, 0, 6.28); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeAsphaltTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d');

  // Broad, subtle asphalt wear patches
  x.fillStyle = '#777777';
  x.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 180; i++) {
    const shade = 65 + Math.floor(Math.random() * 75);
    x.fillStyle = `rgba(${shade},${shade},${shade},${0.025 + Math.random()*0.055})`;
    x.beginPath();
    x.ellipse(
      Math.random()*512, Math.random()*512,
      8 + Math.random()*55, 5 + Math.random()*30,
      Math.random()*Math.PI, 0, Math.PI*2
    );
    x.fill();
  }

  // Fine aggregate grain and irregular mineral particles
  const img = x.getImageData(0, 0, 512, 512);
  const d = img.data;

  for (let y = 0; y < 512; y++) {
    for (let xx = 0; xx < 512; xx++) {
      const i = (y*512 + xx)*4;
      const n = (Math.random()-0.5)*34;
      const v = Math.max(48, Math.min(165, d[i] + n));
      d[i] = d[i+1] = d[i+2] = v;
      d[i+3] = 255;
    }
  }
  x.putImageData(img, 0, 0);

  // Small visible stone flecks
  for (let i = 0; i < 5200; i++) {
    const v = Math.random() < 0.5 ? 55 : 175;
    x.fillStyle = `rgba(${v},${v},${v},${0.12 + Math.random()*0.25})`;
    const r = 0.3 + Math.random()*1.1;
    x.fillRect(Math.random()*512, Math.random()*512, r, r);
  }

  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  return t;
}
export function initWorld(scene) {
  const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.7); scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.6); sunLight.castShadow = false;
  scene.add(sunLight); scene.add(sunLight.target);

  // Visible Atmospheric Sky Dome + Sun + Moon + Stars + Clouds (Always visible!)
  const skyGroup = new THREE.Group(); scene.add(skyGroup);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x1565c0) }, uHor: { value: new THREE.Color(0x90caf9) },
      uSunCol: { value: new THREE.Color(0xfff3b0) }, uSunDir: { value: new THREE.Vector3(0.22, 0.28, -0.93).normalize() }
    },
    vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vD; uniform vec3 uTop, uHor, uSunCol, uSunDir;
      void main(){
        float h = clamp(vD.y, 0.0, 1.0);
        vec3 col = mix(uHor, uTop, pow(h, 0.28));
        float sa = max(dot(normalize(vD), normalize(uSunDir)), 0.0);
        col += uSunCol * pow(sa, 140.0) * 0.55 + uSunCol * pow(sa, 24.0) * 0.08 + uSunCol * smoothstep(0.9992, 0.9998, sa) * 1.8;
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  skyGroup.add(new THREE.Mesh(new THREE.SphereGeometry(4800, 28, 18), skyMat));

  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(48, 16, 16), new THREE.MeshBasicMaterial({ color: 0xfff9c4, fog: false }));
  skyGroup.add(sunDisc);
  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(120, 16, 16), new THREE.MeshBasicMaterial({ color: 0xf1f5f9, fog: false }));
  moonMesh.position.set(-800, 1050, -3200); moonMesh.visible = false; skyGroup.add(moonMesh);

  // Night Starfield
  const stPos = new Float32Array(700 * 3);
  for (let i = 0; i < 700; i++) {
    const a = Math.random()*6.28, el = 0.08 + Math.random()*1.3, r = 4200;
    stPos[i*3] = Math.cos(a)*Math.cos(el)*r; stPos[i*3+1] = Math.sin(el)*r; stPos[i*3+2] = Math.sin(a)*Math.cos(el)*r;
  }
  const stGeo = new THREE.BufferGeometry(); stGeo.setAttribute('position', new THREE.BufferAttribute(stPos, 3));
  const stars = new THREE.Points(stGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 18, fog: false }));
  stars.visible = false; skyGroup.add(stars);

  // Soft Moving Sky Clouds
  const cc = document.createElement('canvas'); cc.width = 128; cc.height = 64;
  const cx2 = cc.getContext('2d'), cg = cx2.createRadialGradient(64,32,6,64,32,58);
  cg.addColorStop(0,'rgba(255,255,255,0.85)'); cg.addColorStop(1,'rgba(255,255,255,0)');
  cx2.fillStyle = cg; cx2.fillRect(0,0,128,64);
  const cloudMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cc), transparent: true, opacity: 0.55, fog: false });
  const clouds = [];
  for (let i = 0; i < 20; i++) {
    const sp = new THREE.Sprite(cloudMat);
    const a = (i / 20) * 6.28, r = 1800 + (i % 3) * 400;
    sp.position.set(Math.cos(a)*r, 290 + (i%4)*65, Math.sin(a)*r); sp.scale.set(700 + (i%3)*200, 220, 1);
    skyGroup.add(sp); clouds.push(sp);
  }

  const roadTex = makeAsphaltTex();
  const grassTex = new THREE.TextureLoader().load('/models/grasslight-big.jpg');
  grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;

  const worldShader = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uRain: { value: 0 }, uGrass: { value: grassTex }, uRoad: { value: roadTex },
      uCamPos: { value: new THREE.Vector3() }, uSunDir: { value: new THREE.Vector3(0.22,0.28,-0.93) },
      uSunCol: { value: new THREE.Color(0xfff1d6) }, uSkyCol: { value: new THREE.Color(0x7dd3fc) }
    },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `
      varying vec3 vW; uniform float uTime, uRain; uniform sampler2D uGrass, uRoad;
      uniform vec3 uCamPos, uSunDir, uSunCol, uSkyCol;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      void main(){
        vec2 p=vW.xz;
        float inC=step(abs(p.x),995.0)*step(abs(p.y),995.0);
        float dx=abs(mod(p.x+40.0,80.0)-40.0), dz=abs(mod(p.y+40.0,80.0)-40.0);
        float rX=(1.0-smoothstep(7.2,7.8,dx))*inC, rZ=(1.0-smoothstep(7.2,7.8,dz))*inC;
        float hX=(1.0-smoothstep(13.5,14.5,abs(p.x)))*step(abs(p.y),1340.0);
        float hZ=(1.0-smoothstep(13.5,14.5,abs(p.y)))*step(abs(p.x),1340.0);
        float ring=1.0-smoothstep(13.0,14.0,abs(max(abs(p.x),abs(p.y))-1320.0));
        float road=clamp(rX+rZ+hX+hZ+ring,0.0,1.0);

        vec3 realGrass = texture2D(uGrass, p * 0.035).rgb * 0.85;
        vec3 bg = mix(realGrass, vec3(0.22,0.24,0.27), inC * 0.65);

        vec3 asphaltGrain = texture2D(uRoad, p * 0.14).rgb;
        float grit = (asphaltGrain.r - 0.35) * 0.055;
        float microWear = (asphaltGrain.g - 0.5) * 0.035;
        float wear = 1.0 - 0.18*sin(dx*1.7)*rX - 0.18*sin(dz*1.7)*rZ;
        vec3 asp = mix(vec3(0.105,0.110,0.118), vec3(0.030,0.038,0.047), uRain)*wear + grit + microWear;

        float lX=(1.0-smoothstep(0.18,0.32,dx))*step(0.0,sin(p.y*0.55))*rX*(1.0-rZ);
        float lZ=(1.0-smoothstep(0.18,0.32,dz))*step(0.0,sin(p.x*0.55))*rZ*(1.0-rX);
        float edgeX=(smoothstep(6.6,6.75,dx)*(1.0-smoothstep(6.9,7.05,dx)))*rX*(1.0-rZ);
        float edgeZ=(smoothstep(6.6,6.75,dz)*(1.0-smoothstep(6.9,7.05,dz)))*rZ*(1.0-rX);
        float zebra=(step(7.8,dz)*step(dz,10.8)*step(0.0,sin(p.x*3.5))*rX)+(step(7.8,dx)*step(dx,10.8)*step(0.0,sin(p.y*3.5))*rZ);
        asp=mix(asp,vec3(0.76,0.77,0.75)*(0.88+grit),clamp(lX+lZ+zebra+edgeX+edgeZ,0.0,1.0));
        float dblX=(1.0-smoothstep(0.15,0.28,abs(abs(p.x)-0.45)))*hX, dblZ=(1.0-smoothstep(0.15,0.28,abs(abs(p.y)-0.45)))*hZ;
        asp=mix(asp,vec3(0.86,0.62,0.12)*(0.9+grit),clamp(dblX+dblZ,0.0,1.0));

        vec3 col=mix(bg,asp,road);
        float sand=smoothstep(1345.0,1365.0,p.x)*(1.0-smoothstep(1375.0,1390.0,p.x));
        col=mix(col,vec3(0.76,0.62,0.32),sand);
        float ocean=smoothstep(1375.0,1395.0,p.x);
        col=mix(col,vec3(0.0,0.28,0.62)+0.05*sin(p.x*0.15+uTime*2.5)*cos(p.y*0.15+uTime*2.0),ocean);

        // World-Wide Sun Reflection, Sky Fresnel & Real Rainwater Puddles + Ripples!
        vec3 V = normalize(uCamPos - vW);
        float pudNoise = sin(p.x*0.09)*cos(p.y*0.09) + 0.5*sin(p.x*0.21 + p.y*0.17);
        float isPuddle = smoothstep(0.25, 0.72, pudNoise) * uRain * (1.0 - ocean);
        vec2 rp = fract(p * 0.42) - 0.5;
        float rip = smoothstep(0.055, 0.0, abs(length(rp) - fract(uTime*1.6 + hash(floor(p*0.42)))*0.45)) * isPuddle;
        vec3 N = normalize(vec3((grit - 0.01)*(1.2 - isPuddle) + rip*0.18, 1.0, sin(p.x*2.0)*cos(p.y*2.0)*0.03));
        vec3 H = normalize(normalize(uSunDir) + V);
        float shiny = mix(mix(24.0, 68.0, road), 180.0, max(isPuddle, ocean));
        float spec = pow(max(dot(N, H), 0.0), shiny) * mix(mix(0.22, 0.72, road), 2.1, max(isPuddle, ocean));
        float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
        col = mix(col, mix(col*0.35, uSkyCol*0.75, 0.55), isPuddle * 0.65);
        col += uSunCol * spec + uSkyCol * fres * mix(0.18, 0.72, max(max(isPuddle, ocean), uRain*0.55));
        col += vec3(0.45, 0.55, 0.7) * rip * 0.65;
        gl_FragColor=vec4(col,1.0);
      }`
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), worldShader);
  ground.rotation.x = -Math.PI / 2; scene.add(ground);

  const ridge = (x, z, f) => 1.0 - Math.abs(Math.sin(x*f + Math.cos(z*f*0.8)) * Math.cos(z*f - Math.sin(x*f*0.7)));
  const mGeo = new THREE.PlaneGeometry(6000, 6000, 64, 64); mGeo.rotateX(-Math.PI / 2);
  const pos = mGeo.attributes.position, cols = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), r = Math.max(Math.abs(x), Math.abs(z));
    let y = -18;
    if (r > 1420) {
      const t = Math.min(1, (r - 1420) / 650), eastFade = x > 1050 ? Math.max(0, 1 - (x - 1050) / 320) : 1;
      const n = ridge(x, z, 0.0022)*0.58 + ridge(x, z, 0.0052)*0.28 + ridge(x, z, 0.012)*0.14;
      y = -18 + t * t * eastFade * (110 + n * 420);
    }
    pos.setY(i, y);
    if (y > 270) cols.push(0.90,0.93,0.97); else if (y > 140) cols.push(0.36,0.34,0.33);
    else if (y > 40) cols.push(0.18,0.30,0.16); else cols.push(0.09,0.25,0.10);
  }
  mGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); mGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(mGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));
  const glassMat = new THREE.MeshStandardMaterial({ map: makeBuildingTex(true), metalness: 0.82, roughness: 0.14, envMapIntensity: 1.8 });
  const aptMat = new THREE.MeshStandardMaterial({ map: makeBuildingTex(false), roughness: 0.52, metalness: 0.25, envMapIntensity: 1.2 });
  const doorMat = new THREE.MeshStandardMaterial({ map: makeDoorTex(), roughness: 0.3 });
  const houseMat = new THREE.MeshStandardMaterial({ map: makeHouseTex(), roughness: 0.7, envMapIntensity: 1.1 });
  const pRoofMat = new THREE.MeshStandardMaterial({ roughness: 0.75 }), roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
  const fpMat = new THREE.MeshStandardMaterial({ color: 0x7a7e85, roughness: 0.85, envMapIntensity: 1.1 });
  const pathMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75, envMapIntensity: 1.2 });
  const lawnMat = new THREE.MeshStandardMaterial({ map: grassTex, color: 0x86efac, roughness: 0.9 });
  const treeMat = new THREE.MeshStandardMaterial({ map: makeTreeTex(), alphaTest: 0.5, side: THREE.DoubleSide });

  const bGeo = new THREE.BoxGeometry(1,1,1), tGeo = new THREE.PlaneGeometry(9,10), coneRoof = new THREE.ConeGeometry(1,1,4);
  const fpInst = new THREE.InstancedMesh(bGeo, fpMat, 600), pathInst = new THREE.InstancedMesh(bGeo, pathMat, 1400);
  const lawnInst = new THREE.InstancedMesh(bGeo, lawnMat, 600), glassInst = new THREE.InstancedMesh(bGeo, glassMat, 350);
  const aptInst = new THREE.InstancedMesh(bGeo, aptMat, 350), doorInst = new THREE.InstancedMesh(bGeo, doorMat, 650);
  const canopyInst = new THREE.InstancedMesh(bGeo, roofMat, 650), roofInst = new THREE.InstancedMesh(bGeo, roofMat, 650);
  const houseInst = new THREE.InstancedMesh(bGeo, houseMat, 700), garInst = new THREE.InstancedMesh(bGeo, houseMat, 700);
  const hRoofInst = new THREE.InstancedMesh(coneRoof, pRoofMat, 700), treeInst = new THREE.InstancedMesh(tGeo, treeMat, 1400);
  const allIM = [fpInst, pathInst, lawnInst, glassInst, aptInst, doorInst, canopyInst, roofInst, houseInst, garInst, hRoofInst, treeInst];
  allIM.forEach(im => { im.frustumCulled = true; });

  const glassTints = [0xffffff, 0xcbd5e1, 0x94a3b8, 0xbae6fd].map(c => new THREE.Color(c));
  const aptTints = [0xe2e8f0, 0xd6d3d1, 0xfed7aa, 0x94a3b8].map(c => new THREE.Color(c));
  const hTints = [0xfef3c7, 0xffedd5, 0xe2e8f0, 0xfecaca, 0xd9f99d].map(c => new THREE.Color(c));
  const rTints = [0x991b1b, 0x334155, 0x78350f, 0x14532d].map(c => new THREE.Color(c));

  const buildings = [], footpaths = [], dummy = new THREE.Object3D();
  let fpC = 0, ptC = 0, lwC = 0, gC = 0, aC = 0, dC = 0, rC = 0, hC = 0, tC = 0;

  const worldRadius = (navigator.deviceMemory || 4) <= 3 ? 9 : 12;
  for (let ix = -worldRadius; ix < worldRadius; ix++) {
    for (let iz = -worldRadius; iz < worldRadius; iz++) {
      let cx = ix * 80 + 40, cz = iz * 80 + 40, bw = 64.4, bd = 64.4;
      if (ix === 0) { bw = 57.0; cx += 3.7; } else if (ix === -1) { bw = 57.0; cx -= 3.7; }
      if (iz === 0) { bd = 57.0; cz += 3.7; } else if (iz === -1) { bd = 57.0; cz -= 3.7; }
      const distMax = Math.max(Math.abs(cx), Math.abs(cz)), isMetro = distMax < 360, isSuburb = distMax > 620;
      if (fpC < 600) {
        dummy.position.set(cx, 0.14, cz); dummy.scale.set(bw, 0.28, bd); dummy.rotation.set(0,0,0); dummy.updateMatrix();
        fpInst.setMatrixAt(fpC++, dummy.matrix); footpaths.push({ minX: cx-bw/2, maxX: cx+bw/2, minZ: cz-bd/2, maxZ: cz+bd/2 });
      }
      const roadEdgeZ = cz + bd/2;
      if (isSuburb) {
        if (lwC < 600) { dummy.position.set(cx, 0.29, cz); dummy.scale.set(bw-6, 0.08, bd-6); dummy.rotation.set(0,0,0); dummy.updateMatrix(); lawnInst.setMatrixAt(lwC++, dummy.matrix); }
        [[-13, -10], [13, 10]].forEach(([ox, oz]) => {
          const hx = cx + ox, hz = cz + oz, w = 11, d = 10, h = 7.0 + (Math.abs(ix+iz)%2)*2.0;
          if (hC < 700) {
            dummy.position.set(hx, h/2+0.28, hz); dummy.scale.set(w, h, d); dummy.rotation.set(0,0,0); dummy.updateMatrix();
            houseInst.setColorAt(hC, hTints[hC%5]); houseInst.setMatrixAt(hC, dummy.matrix);
            dummy.position.set(hx+7.2, 2.5, hz); dummy.scale.set(4.8, 4.4, 7.2); dummy.updateMatrix(); garInst.setMatrixAt(hC, dummy.matrix);
            dummy.position.set(hx, h+2.3, hz); dummy.scale.set(w*0.8, 4.2, d*0.8); dummy.rotation.set(0, Math.PI/4, 0); dummy.updateMatrix();
            hRoofInst.setColorAt(hC, rTints[hC%4]); hRoofInst.setMatrixAt(hC++, dummy.matrix);
            buildings.push({ minX: hx-w/2-1.5, maxX: hx+w/2+4.5, minZ: hz-d/2-1.5, maxZ: hz+d/2+1.5 });
            const pLen = Math.max(2, roadEdgeZ - (hz + d/2));
            if (ptC < 1398) { dummy.position.set(hx+4, 0.31, hz+d/2+pLen/2); dummy.scale.set(6.5, 0.08, pLen); dummy.rotation.set(0,0,0); dummy.updateMatrix(); pathInst.setMatrixAt(ptC++, dummy.matrix); }
          }
        });
        [[-25, 22], [25, -22]].forEach(([tx, tz]) => {
          if (tC < 1398) { dummy.position.set(cx+tx, 5.2, cz+tz); dummy.scale.set(1,1,1); dummy.rotation.set(0,0,0); dummy.updateMatrix(); treeInst.setMatrixAt(tC++, dummy.matrix); dummy.rotation.set(0, Math.PI/2, 0); dummy.updateMatrix(); treeInst.setMatrixAt(tC++, dummy.matrix); }
        });
      } else {
        const slots = isMetro ? [[-12,-12],[12,12]] : [[0,0]];
        for (const [ox, oz] of slots) {
          const bx = cx + ox, bz = cz + oz;
          const w = isMetro ? 18+(Math.abs(ix*7)%5) : 26+(Math.abs(ix*5)%8), d = isMetro ? 18+(Math.abs(iz*5)%5) : 26+(Math.abs(iz*7)%8);
          const h = (isMetro ? 42 : 20) + (Math.abs(ix*13+iz*17+ox) % (isMetro ? 65 : 22));
          dummy.position.set(bx, h/2+0.28, bz); dummy.scale.set(w, h, d); dummy.rotation.set(0,0,0); dummy.updateMatrix();
          if (isMetro && gC < 350) { glassInst.setColorAt(gC, glassTints[gC%4]); glassInst.setMatrixAt(gC++, dummy.matrix); }
          else if (aC < 350) { aptInst.setColorAt(aC, aptTints[aC%4]); aptInst.setMatrixAt(aC++, dummy.matrix); }
          if (dC < 650) {
            dummy.position.set(bx, 2.4, bz+d/2+0.15); dummy.scale.set(5.5, 4.2, 0.4); dummy.updateMatrix(); doorInst.setMatrixAt(dC, dummy.matrix);
            dummy.position.set(bx, 4.7, bz+d/2+1.2); dummy.scale.set(7.0, 0.4, 2.4); dummy.updateMatrix(); canopyInst.setMatrixAt(dC++, dummy.matrix);
            const pLen = Math.max(2, roadEdgeZ - (bz + d/2));
            if (ptC < 1398) { dummy.position.set(bx, 0.30, bz+d/2+pLen/2); dummy.scale.set(5.8, 0.08, pLen); dummy.updateMatrix(); pathInst.setMatrixAt(ptC++, dummy.matrix); }
          }
          if (rC < 650) { dummy.position.set(bx, h+1.7, bz); dummy.scale.set(w*0.55, 3, d*0.55); dummy.updateMatrix(); roofInst.setMatrixAt(rC++, dummy.matrix); }
          buildings.push({ minX: bx-w/2-1.5, maxX: bx+w/2+1.5, minZ: bz-d/2-1.5, maxZ: bz+d/2+1.5 });
        }
        [[25, -25], [-25, 25]].forEach(([tx, tz]) => {
          if (tC < 1398) { dummy.position.set(cx+tx, 5.2, cz+tz); dummy.scale.set(1,1,1); dummy.rotation.set(0,0,0); dummy.updateMatrix(); treeInst.setMatrixAt(tC++, dummy.matrix); dummy.rotation.set(0, Math.PI/2, 0); dummy.updateMatrix(); treeInst.setMatrixAt(tC++, dummy.matrix); }
        });
      }
    }
  }
  fpInst.count=fpC; pathInst.count=ptC; lawnInst.count=lwC; glassInst.count=gC; aptInst.count=aC; doorInst.count=dC; canopyInst.count=dC; roofInst.count=rC; houseInst.count=hC; garInst.count=hC; hRoofInst.count=hC; treeInst.count=tC;
  allIM.forEach(im => { im.instanceMatrix.needsUpdate=true; if(im.instanceColor) im.instanceColor.needsUpdate=true; scene.add(im); });

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a }), tlBodyMat = new THREE.MeshStandardMaterial({ color: 0x111827 });
  const tlRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 }), tlGreenMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const adMat = new THREE.MeshBasicMaterial({ map: makeAdTex() }), railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.8, roughness: 0.25 });

  const poleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14,0.2,1,6), poleMat, 650);
  const bulbInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5,0.22,0.5), bulbMat, 400);
  const tlBoxInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6,1.8,0.6), tlBodyMat, 120);
  const tlRedInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2,8,8), tlRedMat, 120);
  const tlGrnInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2,8,8), tlGreenMat, 120);
  const adInst = new THREE.InstancedMesh(new THREE.BoxGeometry(6.5,3.2,0.3), adMat, 140);
  const railInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.25,0.75,22), railMat, 250);
  [poleInst, bulbInst, tlBoxInst, tlRedInst, tlGrnInst, adInst, railInst].forEach(im => im.frustumCulled = true);

  let pC = 0, bC = 0, tlC = 0, adC = 0, rlC = 0;
  for (let x = -480; x <= 480; x += 80) {
    for (let z = -480; z <= 480; z += 80) {
      if (pC < 640 && bC < 398) {
        dummy.position.set(x+15.0, 4.2, z+22); dummy.scale.set(1,8.4,1); dummy.rotation.set(0,0,0); dummy.updateMatrix(); poleInst.setMatrixAt(pC++, dummy.matrix);
        dummy.position.set(x+14.3, 8.3, z+22); dummy.scale.set(1,1,1); dummy.updateMatrix(); bulbInst.setMatrixAt(bC++, dummy.matrix);
      }
      if (Math.abs(x)<=320 && Math.abs(z)<=320 && tlC < 118) {
        const off = (x===0 || z===0) ? 15.0 : 9.0;
        dummy.position.set(x-off, 3.2, z-off); dummy.scale.set(1,6.4,1); dummy.rotation.set(0,0,0); dummy.updateMatrix(); poleInst.setMatrixAt(pC++, dummy.matrix);
        dummy.position.set(x-off, 5.6, z-off); dummy.scale.set(1,1,1); dummy.updateMatrix(); tlBoxInst.setMatrixAt(tlC, dummy.matrix);
        dummy.position.set(x-off, 6.0, z-off+0.4); dummy.updateMatrix(); tlRedInst.setMatrixAt(tlC, dummy.matrix);
        dummy.position.set(x-off, 5.2, z-off+0.4); dummy.updateMatrix(); tlGrnInst.setMatrixAt(tlC++, dummy.matrix);
      }
    }
  }
  for (let z = -640; z <= 640; z += 80) {
    if (adC < 138) {
      dummy.position.set(16.0, 2.8, z+35); dummy.scale.set(1,5.6,1); dummy.rotation.set(0,0,0); dummy.updateMatrix(); if(pC<648) poleInst.setMatrixAt(pC++, dummy.matrix);
      dummy.position.set(16.0, 6.2, z+35); dummy.scale.set(1,1,1); dummy.rotation.set(0,-Math.PI/2,0); dummy.updateMatrix(); adInst.setMatrixAt(adC++, dummy.matrix);
    }
    if (rlC < 248 && Math.abs(z%80) >= 16) {
      dummy.position.set(14.8,0.5,z); dummy.scale.set(1,1,1); dummy.rotation.set(0,0,0); dummy.updateMatrix(); railInst.setMatrixAt(rlC++, dummy.matrix);
      dummy.position.set(-14.8,0.5,z); dummy.updateMatrix(); railInst.setMatrixAt(rlC++, dummy.matrix);
    }
  }
  poleInst.count=pC; bulbInst.count=bC; tlBoxInst.count=tlRedInst.count=tlGrnInst.count=tlC; adInst.count=adC; railInst.count=rlC;
  [poleInst, bulbInst, tlBoxInst, tlRedInst, tlGrnInst, adInst, railInst].forEach(im => { im.instanceMatrix.needsUpdate = true; scene.add(im); });

  // Real Diagonal 3D Falling Rain Streaks (LineSegments — 1 Draw Call!)
  const rArr = new Float32Array(600 * 6);
  for (let i = 0; i < 600; i++) {
    const rx = (Math.random()-0.5)*75, ry = Math.random()*38, rz = (Math.random()-0.5)*75;
    rArr[i*6]=rx; rArr[i*6+1]=ry; rArr[i*6+2]=rz; rArr[i*6+3]=rx-0.25; rArr[i*6+4]=ry-1.8; rArr[i*6+5]=rz-0.25;
  }
  const rGeo = new THREE.BufferGeometry(); rGeo.setAttribute('position', new THREE.BufferAttribute(rArr, 3));
  const rainParticles = new THREE.LineSegments(rGeo, new THREE.LineBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.55 }));
  rainParticles.visible = false; scene.add(rainParticles);

  return { worldShader, skyGroup, skyMat, sunDisc, moonMesh, stars, clouds, cloudMat, sunLight, hemiLight, buildings, footpaths, rainParticles, tlRedMat, tlGreenMat };
}
