import * as THREE from '/vendor/three/three.module.min.js';

/**
 * Photorealistic 3D Tabletop Scene for Kallanum Polisum (കള്ളനും പോലീസും)
 * - Dark polished walnut wood table with procedural PBR albedo, bump & roughness maps
 * - Warm moody overhead pendant lamp lighting + soft PCF shadows + drifting dust motes
 * - Realistic tri-folded textured paper slips with shuffling, tossing, bounce, and gliding physics
 * - Seated player silhouettes & brass-framed photo portrait medallions around an oval table (up to 15)
 * - Dynamic spotlight/glow on Police reveal, speaking players, and accusation hover targets
 */

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(t) {
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/** Deterministic pseudo-random noise for procedural PBR textures */
function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x, y) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    val += amp * valueNoise(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

function generateWalnutTextures() {
  const w = 512;
  const h = 512;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = roughCanvas.width = w;
  colorCanvas.height = bumpCanvas.height = roughCanvas.height = h;

  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');

  const cImg = cCtx.createImageData(w, h);
  const bImg = bCtx.createImageData(w, h);
  const rImg = rCtx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    // Subtle plank seam modulation across 4 wide solid walnut boards
    const plank = Math.floor((y / h) * 4);
    const plankDist = Math.abs(((y / h) * 4) - Math.round((y / h) * 4));
    const seamDark = plankDist < 0.014 ? 0.55 : 1.0;
    const plankTone = 0.92 + (plank % 2 === 0 ? 0.06 : -0.04) + (hash2(plank, 9) - 0.5) * 0.08;

    for (let x = 0; x < w; x++) {
      const nx = x / w;
      const ny = y / h;
      const n1 = fbm(nx * 3.0 + plank * 2.1, ny * 18.0);
      const wave = Math.sin((ny * 26.0 + n1 * 4.5 + plank * 1.7) * Math.PI);
      const ring = 0.5 + 0.5 * wave;
      const pore = fbm(nx * 36.0, ny * 120.0);
      const fine = Math.pow(pore, 1.8);

      // Rich dark walnut espresso tones
      const grain = (0.62 + 0.38 * ring) * (0.88 + 0.16 * (1 - fine)) * plankTone * seamDark;
      const r = clamp(Math.floor(84 * grain + 12 * ring), 14, 130);
      const g = clamp(Math.floor(52 * grain + 7 * ring), 9, 88);
      const b = clamp(Math.floor(33 * grain + 4 * ring), 6, 60);

      // Bump height
      const bv = clamp(Math.floor((145 + 55 * ring - 65 * fine) * seamDark), 20, 240);

      // Satin-polished roughness (lower = glossier varnish on smooth wood, rougher in pores)
      const rv = clamp(Math.floor(72 + 48 * fine + 22 * (1 - ring) + (seamDark < 1 ? 85 : 0)), 50, 220);

      const idx = (y * w + x) * 4;
      cImg.data[idx] = r;
      cImg.data[idx + 1] = g;
      cImg.data[idx + 2] = b;
      cImg.data[idx + 3] = 255;

      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;

      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Subtle warm radial polish sheen in center of table
  const sheen = cCtx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, w * 0.55);
  sheen.addColorStop(0, 'rgba(195, 138, 78, 0.14)');
  sheen.addColorStop(1, 'rgba(10, 6, 4, 0.25)');
  cCtx.fillStyle = sheen;
  cCtx.fillRect(0, 0, w, h);

  const map = new THREE.CanvasTexture(colorCanvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return { map, bumpMap, roughnessMap };
}

function generatePaperTextures() {
  const s = 256;
  const cCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  cCanvas.width = bCanvas.width = s;
  cCanvas.height = bCanvas.height = s;
  const cCtx = cCanvas.getContext('2d');
  const bCtx = bCanvas.getContext('2d');

  const cImg = cCtx.createImageData(s, s);
  const bImg = bCtx.createImageData(s, s);

  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const nx = x / s;
      const ny = y / s;
      const fiber = fbm(nx * 24, ny * 24);
      const crinkle = fbm(nx * 6.5 + 3.1, ny * 6.5 - 1.2);
      const edgeX = Math.min(nx, 1 - nx);
      const edgeY = Math.min(ny, 1 - ny);
      const edge = clamp(Math.min(edgeX, edgeY) * 18, 0, 1);

      // Slight crease shadow across center fold
      const creaseH = Math.exp(-Math.pow((ny - 0.5) * 28, 2));
      const creaseV = Math.exp(-Math.pow((nx - 0.5) * 32, 2)) * 0.45;
      const crease = clamp(creaseH + creaseV, 0, 1);

      const tone = 228 + (fiber - 0.5) * 22 + (crinkle - 0.5) * 16 - crease * 24 - (1 - edge) * 18;
      const r = clamp(Math.floor(tone + 6), 170, 248);
      const g = clamp(Math.floor(tone + 1), 164, 242);
      const b = clamp(Math.floor(tone - 12), 148, 228);

      const bv = clamp(Math.floor(128 + (fiber - 0.5) * 70 + (crinkle - 0.5) * 90 - crease * 80), 20, 240);

      const idx = (y * s + x) * 4;
      cImg.data[idx] = r;
      cImg.data[idx + 1] = g;
      cImg.data[idx + 2] = b;
      cImg.data[idx + 3] = 255;

      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  // Subtle folded envelope diagonal lines & faint seal stamp shadow
  cCtx.strokeStyle = 'rgba(130, 112, 86, 0.25)';
  cCtx.lineWidth = 1.5;
  cCtx.beginPath();
  cCtx.moveTo(0, s * 0.5);
  cCtx.lineTo(s, s * 0.5);
  cCtx.stroke();

  cCtx.strokeStyle = 'rgba(145, 126, 98, 0.16)';
  cCtx.beginPath();
  cCtx.moveTo(10, 10);
  cCtx.lineTo(s * 0.5, s * 0.56);
  cCtx.lineTo(s - 10, 10);
  cCtx.stroke();

  const map = new THREE.CanvasTexture(cCanvas);
  const bumpMap = new THREE.CanvasTexture(bCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bumpMap };
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export class TabletopScene3D {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks; // { onPickSlip(slipIndex), onAccusePlayer(playerId) }

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.tableGroup = null;
    this.slipsGroup = null;
    this.seatsGroup = null;
    this.dustPoints = null;

    this.slipMeshes = [];
    this.seatNodes = new Map(); // playerId -> { group, hitMesh, portraitMat, labelCanvas, labelTex, spotlight, glowRing, ... }
    this.textureCache = new Map(); // avatarUrl -> THREE.Texture
    this.paperTextures = null;

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-99, -99);
    this.hoveredSlipIndex = -1;
    this.hoveredPlayerId = null;

    this.phase = 'LOBBY';
    this.myId = null;
    this.isPolice = false;
    this.hasPickedMySlip = false;
    this.dealingStart = 0;
    this.isDealingAnim = false;
    this.clock = new THREE.Clock();
    this.rafId = null;
    this.disposed = false;
    this.lastStateKey = '';
    this.activeState = null;

    // Camera target smoothing
    this.camTargetPos = new THREE.Vector3(0, 7.6, 8.8);
    this.camLookAt = new THREE.Vector3(0, 0.0, 0.2);
    this.currentTableRx = 4.6;
    this.currentTableRz = 3.05;

    this.pointerDownPos = { x: 0, y: 0 };

    this.init();
  }

  init() {
    if (!this.container) return;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c0907);
    this.scene.fog = new THREE.FogExp2(0x0c0907, 0.052);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 60);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.buildLighting();
    this.buildRoomBackdrop();
    this.buildTable();
    this.buildDustMotes();

    this.slipsGroup = new THREE.Group();
    this.seatsGroup = new THREE.Group();
    this.scene.add(this.slipsGroup);
    this.scene.add(this.seatsGroup);

    this.paperTextures = generatePaperTextures();

    this.updateCameraFraming(true);
    this.bindEvents();
    this.animate();
  }

  buildLighting() {
    // Cozy warm-cool evening fill
    const hemi = new THREE.HemisphereLight(0xf6dab0, 0x261a14, 0.82);
    this.scene.add(hemi);

    // Primary overhead pendant lamp cone spotlight (warm tungsten)
    const lampSpot = new THREE.SpotLight(0xffe1b5, 118, 30, Math.PI * 0.42, 0.62, 1.15);
    lampSpot.position.set(0.2, 8.8, 0.4);
    lampSpot.target.position.set(0, 0, 0);
    lampSpot.castShadow = true;
    lampSpot.shadow.mapSize.set(1024, 1024);
    lampSpot.shadow.camera.near = 2.0;
    lampSpot.shadow.camera.far = 16.0;
    lampSpot.shadow.bias = -0.0005;
    lampSpot.shadow.radius = 3.2;
    this.scene.add(lampSpot);
    this.scene.add(lampSpot.target);

    // Subtle warm bounce light from table edge for crisp portrait lighting
    const rimBack = new THREE.DirectionalLight(0xd9a56d, 0.88);
    rimBack.position.set(-4.5, 4.5, -5.5);
    this.scene.add(rimBack);

    const fillFront = new THREE.DirectionalLight(0x9fb0c4, 0.48);
    fillFront.position.set(4.0, 4.0, 6.5);
    this.scene.add(fillFront);

    // Dedicated Police reveal spotlight (initially dim/hidden)
    this.policeSpot = new THREE.SpotLight(0xffe19c, 0, 12, Math.PI * 0.16, 0.65, 1.2);
    this.policeSpot.position.set(0, 5.2, 0);
    this.scene.add(this.policeSpot);
    this.scene.add(this.policeSpot.target);
  }

  buildRoomBackdrop() {
    // Ground floor far beneath table
    const floorGeo = new THREE.CircleGeometry(22, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0f0b08,
      roughness: 0.92,
      metalness: 0.05
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -2.2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Subtle curved pendant lamp shade rim high overhead
    const lampMat = new THREE.MeshBasicMaterial({
      color: 0xfff0cf,
      transparent: true,
      opacity: 0.22
    });
    const lampHalo = new THREE.Mesh(new THREE.CircleGeometry(1.1, 32), lampMat);
    lampHalo.rotation.x = Math.PI / 2;
    lampHalo.position.set(0, 7.9, 0);
    this.scene.add(lampHalo);
  }

  buildTable() {
    this.tableGroup = new THREE.Group();
    const wood = generateWalnutTextures();

    // Oval tabletop surface (dark polished walnut)
    const rx = this.currentTableRx;
    const rz = this.currentTableRz;
    const topShape = new THREE.Shape();
    topShape.absellipse(0, 0, rx, rz, 0, Math.PI * 2, false, 0);

    const extrudeSettings = {
      depth: 0.24,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.12,
      bevelThickness: 0.09,
      curveSegments: 64
    };
    const topGeo = new THREE.ExtrudeGeometry(topShape, extrudeSettings);
    topGeo.rotateX(Math.PI / 2);

    // Normalize UVs across the tabletop so wood grain flows lengthwise cleanly
    const pos = topGeo.attributes.position;
    const uv = topGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) + rx) / (rx * 2), (pos.getZ(i) + rz) / (rz * 2));
    }

    const topMat = new THREE.MeshStandardMaterial({
      map: wood.map,
      bumpMap: wood.bumpMap,
      bumpScale: 0.018,
      roughnessMap: wood.roughnessMap,
      roughness: 0.78,
      metalness: 0.08
    });

    const tableTop = new THREE.Mesh(topGeo, topMat);
    tableTop.position.y = 0.0;
    tableTop.receiveShadow = true;
    tableTop.castShadow = true;
    this.tableGroup.add(tableTop);

    // Dark carved wood apron underneath
    const apronShape = new THREE.Shape();
    apronShape.absellipse(0, 0, rx - 0.35, rz - 0.3, 0, Math.PI * 2, false, 0);
    const apronGeo = new THREE.ExtrudeGeometry(apronShape, {
      depth: 0.45,
      bevelEnabled: false,
      curveSegments: 48
    });
    apronGeo.rotateX(Math.PI / 2);
    const apronMat = new THREE.MeshStandardMaterial({
      color: 0x1b110c,
      roughness: 0.72,
      metalness: 0.05
    });
    const apron = new THREE.Mesh(apronGeo, apronMat);
    apron.position.y = -0.26;
    this.tableGroup.add(apron);

    // Heavy central pedestal leg
    const pedestalGeo = new THREE.CylinderGeometry(0.65, 1.15, 1.85, 24);
    const pedestal = new THREE.Mesh(pedestalGeo, apronMat);
    pedestal.position.y = -1.35;
    this.tableGroup.add(pedestal);

    // Subtle hairline brushed-brass inlay ellipse on the tabletop surface
    const brassCurve = new THREE.EllipseCurve(0, 0, rx - 0.58, rz - 0.42, 0, Math.PI * 2, false, 0);
    const brassPts = brassCurve.getPoints(96).map((p) => new THREE.Vector3(p.x, 0.095, p.y));
    const brassGeo = new THREE.BufferGeometry().setFromPoints(brassPts);
    const brassMat = new THREE.LineBasicMaterial({
      color: 0xc29c57,
      transparent: true,
      opacity: 0.42
    });
    const brassRing = new THREE.LineLoop(brassGeo, brassMat);
    this.tableGroup.add(brassRing);

    // Inner muted felt/leather playing medallion ring in center (subtle tonal depth)
    const centerInlayGeo = new THREE.CircleGeometry(1.55, 64);
    centerInlayGeo.scale(1.28, 0.88, 1);
    const centerInlayMat = new THREE.MeshStandardMaterial({
      color: 0x1f1510,
      roughness: 0.9,
      metalness: 0.06,
      transparent: true,
      opacity: 0.55
    });
    const centerInlay = new THREE.Mesh(centerInlayGeo, centerInlayMat);
    centerInlay.rotation.x = -Math.PI / 2;
    centerInlay.position.y = 0.093;
    centerInlay.receiveShadow = true;
    this.tableGroup.add(centerInlay);

    // Soft center brass compass ring
    const innerBrassCurve = new THREE.EllipseCurve(0, 0, 2.0, 1.37, 0, Math.PI * 2, false, 0);
    const innerPts = innerBrassCurve.getPoints(72).map((p) => new THREE.Vector3(p.x, 0.096, p.y));
    const innerRing = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(innerPts),
      new THREE.LineBasicMaterial({ color: 0xb89352, transparent: true, opacity: 0.25 })
    );
    this.tableGroup.add(innerRing);

    // Subtle decorative brass oil lamp / candle glow at very top-edge center for cozy evening vibe?
    // Keep center totally unobstructed for paper slips. Place a tiny subtle brass rim coaster edge? Better kept clean!

    this.scene.add(this.tableGroup);
  }

  buildDustMotes() {
    const count = 48;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 9.5;
      positions[i * 3 + 1] = 0.5 + Math.random() * 5.2;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 6.5;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xf4d299,
      size: 0.045,
      transparent: true,
      opacity: 0.32,
      depthWrite: false
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.scene.add(this.dustPoints);
  }

  createFoldedSlipMesh(slipIndex) {
    const group = new THREE.Group();
    group.userData = { slipIndex };

    // Base crinkled folded paper body
    const paperMat = new THREE.MeshStandardMaterial({
      map: this.paperTextures.map,
      bumpMap: this.paperTextures.bumpMap,
      bumpScale: 0.025,
      roughness: 0.88,
      metalness: 0.02,
      color: 0xf6efe2
    });

    const baseGeo = new THREE.BoxGeometry(0.68, 0.032, 0.48);
    const base = new THREE.Mesh(baseGeo, paperMat);
    base.castShadow = true;
    base.receiveShadow = true;
    base.userData = { slipIndex };
    group.add(base);

    // Top folded flap slightly angled for authentic tri-fold silhouette
    const flapGeo = new THREE.BoxGeometry(0.66, 0.018, 0.24);
    const flapMat = paperMat.clone();
    flapMat.color = new THREE.Color(0xfcf7ed);
    const flap = new THREE.Mesh(flapGeo, flapMat);
    flap.position.set(0, 0.025, -0.105);
    flap.rotation.x = 0.08;
    flap.castShadow = true;
    flap.receiveShadow = true;
    flap.userData = { slipIndex };
    group.add(flap);

    // Subtle wax/ink crease band accent on slip center
    const sealGeo = new THREE.CylinderGeometry(0.055, 0.06, 0.014, 16);
    const sealMat = new THREE.MeshStandardMaterial({
      color: 0x7b2d24,
      roughness: 0.55,
      metalness: 0.1
    });
    const seal = new THREE.Mesh(sealGeo, sealMat);
    seal.position.set(0, 0.036, -0.005);
    seal.castShadow = true;
    seal.userData = { slipIndex };
    group.add(seal);

    // Invisible warm selection rim glow beneath slip
    const glowGeo = new THREE.PlaneGeometry(0.88, 0.66);
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xe6bf74,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    const glow = new THREE.Mesh(glowGeo, glowMat);
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = -0.012;
    group.add(glow);

    // Larger invisible hit box for effortless mobile finger tapping
    const hitGeo = new THREE.BoxGeometry(0.86, 0.25, 0.66);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hit = new THREE.Mesh(hitGeo, hitMat);
    hit.position.y = 0.06;
    hit.userData = { slipIndex };
    group.add(hit);

    group.userData = {
      slipIndex,
      base,
      flap,
      seal,
      glow,
      hit,
      paperMat,
      flapMat,
      basePos: new THREE.Vector3(),
      targetPos: new THREE.Vector3(),
      startPos: new THREE.Vector3(),
      targetRotY: 0,
      tossDelay: 0,
      pickedByMe: false,
      picked: false
    };
    return group;
  }

  getSeatPosition(seatIdx, totalPlayers) {
    // Rotate oval angle so local viewer (seatIdx 0 relative) sits at bottom center (angle = PI/2)
    const angle = Math.PI / 2 + (seatIdx / Math.max(totalPlayers, 1)) * Math.PI * 2;
    const rx = this.currentTableRx + 0.58;
    const rz = this.currentTableRz + 0.58;
    return {
      x: Math.cos(angle) * rx,
      z: Math.sin(angle) * rz,
      angle,
      tableEdgeX: Math.cos(angle) * (this.currentTableRx - 0.9),
      tableEdgeZ: Math.sin(angle) * (this.currentTableRz - 0.72)
    };
  }

  getAvatarTexture(url) {
    if (!url) url = '/avatars/avatar-1.jpg';
    if (this.textureCache.has(url)) return this.textureCache.get(url);

    const loader = new THREE.TextureLoader();
    if (/^https?:\/\//i.test(url) && !url.startsWith(window.location.origin)) {
      loader.crossOrigin = 'anonymous';
    }
    const tex = loader.load(url, () => {
      tex.needsUpdate = true;
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textureCache.set(url, tex);
    return tex;
  }

  createLabelCanvas() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 76;
    return c;
  }

  updateLabelCanvas(canvas, player, isMe, phase) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Sleek dark glass nameplate
    drawRoundedRect(ctx, 8, 6, w - 16, h - 12, 16);
    ctx.fillStyle = player.isPoliceRevealed
      ? 'rgba(54, 40, 14, 0.92)'
      : isMe
      ? 'rgba(34, 26, 18, 0.92)'
      : 'rgba(16, 12, 10, 0.88)';
    ctx.fill();

    ctx.lineWidth = player.isPoliceRevealed ? 3 : isMe ? 2.5 : 1.5;
    ctx.strokeStyle = player.isPoliceRevealed
      ? '#e2ba64'
      : isMe
      ? 'rgba(212, 175, 55, 0.75)'
      : 'rgba(201, 168, 120, 0.32)';
    ctx.stroke();

    // Player name
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 22px "Inter", "Noto Sans Malayalam", sans-serif';
    ctx.fillStyle = player.connected ? '#f6eee0' : '#9c8f80';
    let label = player.name || '';
    if (label.length > 13) label = label.slice(0, 12) + '…';
    ctx.fillText(label, w / 2, 29);

    // Score & compact indicator
    ctx.font = '500 17px "Inter", sans-serif';
    ctx.fillStyle = player.isPoliceRevealed ? '#f1cf7e' : '#c8a974';
    const subParts = [`${player.score} pts`];
    if (player.isPoliceRevealed) subParts.unshift('POLICE');
    else if (phase === 'PICKING' && player.hasPicked) subParts.push('• PICKED');
    else if (!player.connected) subParts.push('• OFFLINE');
    ctx.fillText(subParts.join(' '), w / 2, 54);
  }

  createSeatNode(player, isMe) {
    const group = new THREE.Group();

    // Subtle dark leather/walnut curved chair silhouette tucked behind frame
    const chairMat = new THREE.MeshStandardMaterial({
      color: 0x16100c,
      roughness: 0.78,
      metalness: 0.08
    });
    const chairBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.62, 1.05, 16, 1, false, Math.PI * 0.65, Math.PI * 0.7),
      chairMat
    );
    chairBack.position.set(0, -0.05, 0.38);
    chairBack.castShadow = true;
    group.add(chairBack);

    // Upright brushed-brass & walnut portrait frame medallion
    const frameGroup = new THREE.Group();
    frameGroup.position.set(0, 0.68, 0);

    const outerRingGeo = new THREE.CylinderGeometry(0.49, 0.49, 0.075, 36);
    outerRingGeo.rotateX(Math.PI / 2);
    const outerRingMat = new THREE.MeshStandardMaterial({
      color: 0xb99352,
      roughness: 0.32,
      metalness: 0.78
    });
    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
    outerRing.castShadow = true;
    frameGroup.add(outerRing);

    // Real Photo Avatar plane inside frame
    const portraitGeo = new THREE.CircleGeometry(0.43, 36);
    const portraitMat = new THREE.MeshStandardMaterial({
      map: this.getAvatarTexture(player.avatar),
      roughness: 0.62,
      metalness: 0.05
    });
    const portraitMesh = new THREE.Mesh(portraitGeo, portraitMat);
    portraitMesh.position.z = 0.042;
    portraitMesh.userData = { playerId: player.id };
    frameGroup.add(portraitMesh);

    // Subtle portrait backing so rear views look polished wood
    const backDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.44, 24),
      new THREE.MeshStandardMaterial({ color: 0x241710, roughness: 0.7 })
    );
    backDisc.rotation.y = Math.PI;
    backDisc.position.z = -0.04;
    frameGroup.add(backDisc);

    // Warm halo glow ring behind frame (for Police reveal / Speaking / Accusation hover)
    const glowRingGeo = new THREE.RingGeometry(0.48, 0.66, 36);
    const glowRingMat = new THREE.MeshBasicMaterial({
      color: 0xf2c96c,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const glowRing = new THREE.Mesh(glowRingGeo, glowRingMat);
    glowRing.position.z = 0.015;
    frameGroup.add(glowRing);

    // Invisible larger tap sphere/box for reliable mobile selection during Police guess
    const hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.68, 0.35, 16),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.rotation.x = Math.PI / 2;
    hitMesh.userData = { playerId: player.id };
    frameGroup.add(hitMesh);

    // Nameplate sprite billboard beneath portrait
    const labelCanvas = this.createLabelCanvas();
    this.updateLabelCanvas(labelCanvas, player, isMe, this.phase);
    const labelTex = new THREE.CanvasTexture(labelCanvas);
    labelTex.colorSpace = THREE.SRGBColorSpace;
    const labelMat = new THREE.SpriteMaterial({
      map: labelTex,
      transparent: true,
      depthTest: false
    });
    const labelSprite = new THREE.Sprite(labelMat);
    labelSprite.scale.set(1.58, 0.47, 1);
    labelSprite.position.set(0, -0.62, 0.1);
    frameGroup.add(labelSprite);

    group.add(frameGroup);

    // Subtle table spotlight disc right in front of the seat on the wood surface
    const seatPoolGeo = new THREE.CircleGeometry(0.68, 28);
    const seatPoolMat = new THREE.MeshBasicMaterial({
      color: 0xe6bb6a,
      transparent: true,
      opacity: 0.0,
      depthWrite: false
    });
    const seatPool = new THREE.Mesh(seatPoolGeo, seatPoolMat);
    seatPool.rotation.x = -Math.PI / 2;
    seatPool.position.set(0, 0.1, -0.58);
    group.add(seatPool);

    return {
      group,
      frameGroup,
      chairBack,
      portraitMat,
      outerRingMat,
      glowRingMat,
      seatPoolMat,
      labelCanvas,
      labelTex,
      hitMesh,
      avatarUrl: player.avatar,
      isMe
    };
  }

  triggerDealAnimation() {
    this.dealingStart = performance.now();
    this.isDealingAnim = true;
    for (const mesh of this.slipMeshes) {
      mesh.userData.startPos.set(
        (Math.random() - 0.5) * 0.18,
        0.18 + Math.random() * 0.18,
        (Math.random() - 0.5) * 0.18
      );
      mesh.position.copy(mesh.userData.startPos);
    }
  }

  updateState(state) {
    if (!state || this.disposed) return;
    this.activeState = state;
    this.phase = state.phase;
    this.myId = state.myId;
    this.isPolice = Boolean(state.mySlip && state.mySlip.role && state.mySlip.role.id === 'police');
    this.hasPickedMySlip = Boolean(state.mySlip);

    // Rotate player order so viewer (myId) sits at bottom center seat
    const players = state.players || [];
    const myIdx = Math.max(0, players.findIndex((p) => p.id === state.myId));
    const ordered = [];
    for (let i = 0; i < players.length; i++) {
      ordered.push(players[(myIdx + i) % players.length]);
    }

    // Remove departed seats
    const liveIds = new Set(ordered.map((p) => p.id));
    for (const [pid, node] of this.seatNodes.entries()) {
      if (!liveIds.has(pid)) {
        this.seatsGroup.remove(node.group);
        node.labelTex.dispose();
        node.portraitMat.dispose();
        this.seatNodes.delete(pid);
      }
    }

    // Update or create seats
    const seatByPlayerId = new Map();
    ordered.forEach((p, idx) => {
      const isMe = p.id === state.myId;
      const pos = this.getSeatPosition(idx, ordered.length);
      seatByPlayerId.set(p.id, pos);

      let node = this.seatNodes.get(p.id);
      if (!node) {
        node = this.createSeatNode(p, isMe);
        this.seatNodes.set(p.id, node);
        this.seatsGroup.add(node.group);
      }

      // Scale seats slightly smaller for large 12-15 player rooms so nothing overlaps
      const seatScale = ordered.length <= 6 ? 1.0 : ordered.length <= 10 ? 0.88 : 0.76;
      node.group.position.set(pos.x, 0, pos.z);
      node.group.scale.setScalar(seatScale);

      // Update chair orientation outward from table center
      node.chairBack.rotation.y = Math.atan2(pos.x, pos.z);

      // Update avatar texture if changed
      if (node.avatarUrl !== p.avatar) {
        node.avatarUrl = p.avatar;
        node.portraitMat.map = this.getAvatarTexture(p.avatar);
        node.portraitMat.needsUpdate = true;
      }

      // Update nameplate label
      this.updateLabelCanvas(node.labelCanvas, p, isMe, state.phase);
      node.labelTex.needsUpdate = true;

      // Update frame metallic tint
      node.outerRingMat.color.setHex(
        p.isPoliceRevealed ? 0xecd078 : isMe ? 0xcfa962 : p.connected ? 0xa3824c : 0x5d5247
      );
      node.playerData = p;
      node.seatPos = pos;
    });

    // Update Police spotlight target on 3D table
    if (state.policeRevealed && state.policePlayerId && seatByPlayerId.has(state.policePlayerId)) {
      const pPos = seatByPlayerId.get(state.policePlayerId);
      this.policeSpot.target.position.set(pPos.x, 0.5, pPos.z);
      this.policeSpot.intensity = 55;
    } else {
      this.policeSpot.intensity = 0;
    }

    // Rebuild or reposition folded paper slips on the walnut table
    const slips = state.slips || [];
    const showSlips = state.phase !== 'LOBBY' && slips.length > 0;

    if (!showSlips) {
      while (this.slipMeshes.length) {
        const m = this.slipMeshes.pop();
        this.slipsGroup.remove(m);
      }
      return;
    }

    if (this.slipMeshes.length !== slips.length) {
      while (this.slipMeshes.length) {
        this.slipsGroup.remove(this.slipMeshes.pop());
      }
      for (let i = 0; i < slips.length; i++) {
        const mesh = this.createFoldedSlipMesh(slips[i].slipIndex);
        this.slipsGroup.add(mesh);
        this.slipMeshes.push(mesh);
      }
      if (state.phase === 'DEALING') {
        this.triggerDealAnimation();
      }
    }

    // Arrange unpicked slips in a natural scattered oval cluster in the center
    const count = slips.length;
    slips.forEach((slip, i) => {
      const mesh = this.slipMeshes[i];
      if (!mesh) return;
      mesh.userData.slipIndex = slip.slipIndex;
      mesh.userData.base.userData.slipIndex = slip.slipIndex;
      mesh.userData.flap.userData.slipIndex = slip.slipIndex;
      mesh.userData.seal.userData.slipIndex = slip.slipIndex;
      mesh.userData.hit.userData.slipIndex = slip.slipIndex;
      mesh.userData.picked = slip.picked;
      mesh.userData.pickedByMe = slip.pickedByMe;

      // Deterministic scatter offset so table looks naturally tossed, never rigid grid
      const seedA = hash2(slip.slipIndex + 1, count * 3.1);
      const seedB = hash2(slip.slipIndex + 7, count * 1.7);
      const ringRadiusX = count <= 5 ? 1.15 : count <= 9 ? 1.55 : 1.95;
      const ringRadiusZ = count <= 5 ? 0.78 : count <= 9 ? 1.05 : 1.28;
      const angle = (i / count) * Math.PI * 2 + (seedA - 0.5) * 0.25;
      const radMult = count <= 6 ? 0.75 + seedB * 0.35 : (i % 2 === 0 ? 0.96 : 0.48) + (seedB - 0.5) * 0.14;

      const scatterX = Math.cos(angle) * ringRadiusX * radMult;
      const scatterZ = Math.sin(angle) * ringRadiusZ * radMult;

      mesh.userData.basePos.set(scatterX, 0.115, scatterZ);
      mesh.userData.tossDelay = i * 0.065;

      if (slip.picked && slip.pickedBy && seatByPlayerId.has(slip.pickedBy)) {
        const ownerSeat = seatByPlayerId.get(slip.pickedBy);
        mesh.userData.targetPos.set(ownerSeat.tableEdgeX, 0.115, ownerSeat.tableEdgeZ);
        mesh.userData.targetRotY = Math.atan2(ownerSeat.x, ownerSeat.z) + (seedA - 0.5) * 0.25;
      } else {
        mesh.userData.targetPos.copy(mesh.userData.basePos);
        mesh.userData.targetRotY = (seedA - 0.5) * 1.4;
      }

      // Scale slips neatly for dense 12-15 player tables
      const slipScale = count <= 6 ? 1.0 : count <= 10 ? 0.88 : 0.76;
      mesh.scale.setScalar(slipScale);

      // Subtle tint change for revealed / picked slips
      if (state.phase === 'ROUND_REVEAL' || state.phase === 'FINISHED') {
        const rId = slip.revealedRole?.id;
        if (rId === 'thief') {
          mesh.userData.seal.material.color.setHex(0xb3382e);
          mesh.userData.paperMat.color.setHex(0xf3dcd8);
        } else if (rId === 'police') {
          mesh.userData.seal.material.color.setHex(0xd4a93d);
          mesh.userData.paperMat.color.setHex(0xfff4d4);
        } else {
          mesh.userData.seal.material.color.setHex(0x7b2d24);
          mesh.userData.paperMat.color.setHex(0xf6efe2);
        }
      } else if (slip.pickedByMe) {
        mesh.userData.seal.material.color.setHex(0xc99c3c);
        mesh.userData.paperMat.color.setHex(0xfff6e0);
      } else {
        mesh.userData.seal.material.color.setHex(0x7b2d24);
        mesh.userData.paperMat.color.setHex(0xf6efe2);
      }
    });
  }

  updateCameraFraming(immediate = false) {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / Math.max(h, 1);

    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);

    // Pull back on tall mobile portrait screens so all 15 seats around oval remain visible
    if (aspect < 0.75) {
      this.camTargetPos.set(0, 12.6, 12.8);
      this.camLookAt.set(0, 0.0, 0.1);
    } else if (aspect < 1.1) {
      this.camTargetPos.set(0, 10.2, 10.8);
      this.camLookAt.set(0, 0.0, 0.15);
    } else {
      this.camTargetPos.set(0, 7.6, 8.9);
      this.camLookAt.set(0, 0.1, 0.25);
    }

    if (immediate) {
      this.camera.position.copy(this.camTargetPos);
      this.camera.lookAt(this.camLookAt);
    }
  }

  getNormalizedPointer(evt) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: ((evt.clientX - rect.left) / rect.width) * 2 - 1,
      y: -((evt.clientY - rect.top) / rect.height) * 2 + 1
    };
  }

  pickRaycast(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    // 1. Slip picking
    if (this.phase === 'PICKING' && !this.hasPickedMySlip) {
      const hits = this.slipMeshes
        .filter((m) => !m.userData.picked)
        .map((m) => m.userData.hit);
      const intersects = this.raycaster.intersectObjects(hits, false);
      if (intersects.length > 0) {
        return { type: 'slip', slipIndex: intersects[0].object.userData.slipIndex };
      }
    }

    // 2. Police accusation target picking on portrait frames
    if (this.phase === 'POLICE_GUESS' && this.isPolice) {
      const seatHits = [];
      for (const [pid, node] of this.seatNodes.entries()) {
        if (pid !== this.myId) seatHits.push(node.hitMesh);
      }
      const intersects = this.raycaster.intersectObjects(seatHits, false);
      if (intersects.length > 0) {
        return { type: 'seat', playerId: intersects[0].object.userData.playerId };
      }
    }

    return null;
  }

  bindEvents() {
    this.onResize = () => this.updateCameraFraming(false);
    window.addEventListener('resize', this.onResize);

    const dom = this.renderer.domElement;

    this.onPointerMove = (evt) => {
      const hit = this.pickRaycast(evt.clientX, evt.clientY);
      this.hoveredSlipIndex = hit && hit.type === 'slip' ? hit.slipIndex : -1;
      this.hoveredPlayerId = hit && hit.type === 'seat' ? hit.playerId : null;
      dom.style.cursor = hit ? 'pointer' : 'default';
    };

    this.onPointerDown = (evt) => {
      this.pointerDownPos = { x: evt.clientX, y: evt.clientY };
    };

    this.onPointerUp = (evt) => {
      const dist = Math.hypot(
        evt.clientX - this.pointerDownPos.x,
        evt.clientY - this.pointerDownPos.y
      );
      if (dist > 14) return;
      const hit = this.pickRaycast(evt.clientX, evt.clientY);
      if (!hit) return;
      if (hit.type === 'slip' && typeof this.callbacks.onPickSlip === 'function') {
        this.callbacks.onPickSlip(hit.slipIndex);
      } else if (hit.type === 'seat' && typeof this.callbacks.onAccusePlayer === 'function') {
        this.callbacks.onAccusePlayer(hit.playerId);
      }
    };

    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointerup', this.onPointerUp);
  }

  animate() {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(() => this.animate());

    const elapsed = this.clock.getElapsedTime();
    const nowMs = performance.now();

    // Subtle cinematic breathing camera drift
    const driftX = Math.sin(elapsed * 0.22) * 0.14;
    const driftY = Math.cos(elapsed * 0.18) * 0.06;
    this.camera.position.lerp(
      new THREE.Vector3(this.camTargetPos.x + driftX, this.camTargetPos.y + driftY, this.camTargetPos.z),
      0.06
    );
    this.camera.lookAt(this.camLookAt);

    // Gentle floating golden dust motes under lamp
    if (this.dustPoints) {
      this.dustPoints.rotation.y = elapsed * 0.02;
      this.dustPoints.position.y = Math.sin(elapsed * 0.35) * 0.12;
    }

    // Animate seated portraits always facing viewer smoothly + dynamic spotlight glow
    for (const [pid, node] of this.seatNodes.entries()) {
      node.frameGroup.lookAt(this.camera.position.x, node.frameGroup.position.y + 1.0, this.camera.position.z);

      const p = node.playerData || {};
      const isHovered = pid === this.hoveredPlayerId;
      const isTargetable = this.phase === 'POLICE_GUESS' && this.isPolice && pid !== this.myId;
      const isSpeaking = Boolean(p.isSpeaking);
      const isPolice = Boolean(p.isPoliceRevealed);

      let targetGlow = 0.0;
      let targetColor = 0xe8be6a;

      if (isPolice) {
        targetGlow = 0.55 + Math.sin(elapsed * 3.0) * 0.14;
        targetColor = 0xf4cf70;
      } else if (isHovered && isTargetable) {
        targetGlow = 0.72;
        targetColor = 0xc94f42;
      } else if (isSpeaking) {
        targetGlow = 0.5 + Math.sin(elapsed * 6.0) * 0.18;
        targetColor = 0xe8b96a;
      } else if (isTargetable) {
        targetGlow = 0.16 + Math.sin(elapsed * 2.5 + node.group.position.x) * 0.08;
        targetColor = 0xc96958;
      } else if (node.isMe) {
        targetGlow = 0.12;
        targetColor = 0xd4af5e;
      }

      node.glowRingMat.color.setHex(targetColor);
      node.glowRingMat.opacity += (targetGlow - node.glowRingMat.opacity) * 0.12;

      node.seatPoolMat.color.setHex(targetColor);
      node.seatPoolMat.opacity += ((targetGlow * 0.42) - node.seatPoolMat.opacity) * 0.1;
    }

    // Animate folded paper slips (shuffle swirl -> parabolic toss -> settle -> glide to picker)
    const dealElapsed = (nowMs - this.dealingStart) / 1000;
    const shufflePhase = this.isDealingAnim && dealElapsed < 0.75;
    const tossDone = !this.isDealingAnim || dealElapsed > 2.3;

    if (tossDone) this.isDealingAnim = false;

    for (let i = 0; i < this.slipMeshes.length; i++) {
      const m = this.slipMeshes[i];
      const u = m.userData;

      if (this.isDealingAnim && shufflePhase) {
        // Brisk circular shuffle in center stack
        const ang = elapsed * 10 + i * 0.85;
        const rad = 0.18 + 0.15 * Math.sin(elapsed * 7 + i);
        m.position.set(
          Math.cos(ang) * rad,
          0.16 + (i / this.slipMeshes.length) * 0.28,
          Math.sin(ang) * rad
        );
        m.rotation.set(0.08 * Math.sin(ang), ang, 0.06 * Math.cos(ang));
      } else if (this.isDealingAnim) {
        // Individual parabolic toss onto walnut table with soft bounce settle
        const tLocal = clamp((dealElapsed - 0.75 - u.tossDelay) / 0.65, 0, 1);
        const eased = easeOutCubic(tLocal);
        const tx = THREE.MathUtils.lerp(0, u.targetPos.x, eased);
        const tz = THREE.MathUtils.lerp(0, u.targetPos.z, eased);
        const arcY = Math.sin(tLocal * Math.PI) * 1.15;
        const bounce = tLocal > 0.8 ? Math.abs(Math.sin(((tLocal - 0.8) / 0.2) * Math.PI)) * 0.08 : 0;
        m.position.set(tx, u.targetPos.y + arcY + bounce, tz);
        m.rotation.x = Math.sin(tLocal * Math.PI) * 0.55;
        m.rotation.z = Math.cos(tLocal * Math.PI) * 0.25;
        m.rotation.y = THREE.MathUtils.lerp(0, u.targetRotY + Math.PI * 2, easeOutBack(Math.min(tLocal, 1)));
      } else {
        // Smooth glide to target position + gentle hover lift for pickable slips
        const isHovered = this.phase === 'PICKING' && !this.hasPickedMySlip && u.slipIndex === this.hoveredSlipIndex && !u.picked;
        const pickLift = isHovered ? 0.14 : 0;
        m.position.x += (u.targetPos.x - m.position.x) * 0.12;
        m.position.z += (u.targetPos.z - m.position.z) * 0.12;
        m.position.y += (u.targetPos.y + pickLift - m.position.y) * 0.14;

        m.rotation.x += (0 - m.rotation.x) * 0.12;
        m.rotation.z += (0 - m.rotation.z) * 0.12;
        m.rotation.y += (u.targetRotY - m.rotation.y) * 0.1;

        const targetGlow = isHovered
          ? 0.65
          : this.phase === 'PICKING' && !this.hasPickedMySlip && !u.picked
          ? 0.18 + Math.sin(elapsed * 2.8 + i * 0.6) * 0.08
          : u.pickedByMe
          ? 0.35
          : 0;
        u.glow.material.opacity += (targetGlow - u.glow.material.opacity) * 0.14;
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    if (this.renderer && this.renderer.domElement) {
      this.renderer.domElement.removeEventListener('pointermove', this.onPointerMove);
      this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
      this.renderer.domElement.removeEventListener('pointerup', this.onPointerUp);
      this.renderer.dispose();
    }
  }
}
