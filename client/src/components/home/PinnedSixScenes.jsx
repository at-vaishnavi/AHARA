import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import biryaniFinishedImg from '../../assets/biryani-finished.jpg';

const SIX_SCENES = [
  {
    id: 'handi',
    step: 'Stage 01 / 06 • Copper Handi',
    title: 'A heavy hammered copper handi enters the warm kitchen.',
    caption: 'Slow dum cooking begins in a traditional copper vessel.',
    range: [0.0, 0.17],
  },
  {
    id: 'steam',
    step: 'Stage 02 / 06 • Rising Steam',
    title: 'Soft aromatic steam rises naturally.',
    caption: 'Warmth builds gently inside the copper vessel.',
    range: [0.16, 0.34],
  },
  {
    id: 'spices',
    step: 'Stage 03 / 06 • Whole Spices & Herbs',
    title: 'Cinnamon, cardamom, star anise, bay leaves, and mint.',
    caption: 'Whole aromatics and saffron strands enter the composition.',
    range: [0.33, 0.51],
  },
  {
    id: 'choreography',
    step: 'Stage 04 / 06 • Rice, Vegetables & Birista',
    title: 'Long-grain basmati, vegetables, and golden fried onions.',
    caption: 'Carrots, peas, beans, potato, and cauliflower move in controlled arcs.',
    range: [0.5, 0.68],
  },
  {
    id: 'assemble',
    step: 'Stage 05 / 06 • Layering & Assembly',
    title: 'Ingredients descend into rich, aromatic layers.',
    caption: 'Rice, vegetables, fried onions, and saffron settle inside the handi.',
    range: [0.67, 0.85],
  },
  {
    id: 'reveal',
    step: 'Stage 06 / 06 • Vegetable Biryani',
    title: 'Prepared with care. Shared with purpose.',
    caption: 'Freshly prepared vegetable biryani — untouched surplus ready for Every Meal Finds Its Way.',
    range: [0.84, 1.0],
    showFinalCtas: true,
  },
];

function createHammeredCopperBump() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 480; i += 1) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    const r = 3 + (i % 6);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(225, 225, 225, 0.38)');
    g.addColorStop(1, 'rgba(85, 85, 85, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 2);
  return tex;
}

function createSteamSpriteTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 248, 236, 0.38)');
  grad.addColorStop(0.55, 'rgba(255, 248, 236, 0.12)');
  grad.addColorStop(1, 'rgba(255, 248, 236, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function displaceOrganic(geometry, seed, amplitude) {
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * 11 + seed) * Math.cos(y * 13 + seed) * Math.sin(z * 9 + seed);
    const factor = 1 + n * amplitude;
    pos.setXYZ(i, x * factor, y * factor, z * factor);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function BiryaniFullWidthCanvas({ progress }) {
  const mountRef = useRef(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      container.innerHTML =
        '<div class="pinned-webgl-fallback"><p>Full-width 3D vegetable biryani sequence (WebGL unavailable).</p></div>';
      return undefined;
    }

    const w = container.clientWidth || window.innerWidth || 1280;
    const h = container.clientHeight || 680;
    const isInitialMobile = w < 640;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isInitialMobile ? 1.25 : 2));
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 100);
    camera.position.set(0, 2.55, 6.2);

    // Warm food-commercial directional studio lighting
    const ambient = new THREE.AmbientLight(0xfff3df, 0.48);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffe5c2, 2.3);
    keyLight.position.set(5, 7, 4.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffc994, 1.25);
    rimLight.position.set(-5, 3.5, -3.5);
    scene.add(rimLight);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // 1. Hammered Copper Handi
    const bumpMap = createHammeredCopperBump();
    const handiPoints = [
      new THREE.Vector2(0.0, -0.82),
      new THREE.Vector2(1.05, -0.78),
      new THREE.Vector2(1.62, -0.35),
      new THREE.Vector2(1.7, 0.08),
      new THREE.Vector2(1.5, 0.38),
      new THREE.Vector2(1.62, 0.46),
      new THREE.Vector2(1.55, 0.52),
      new THREE.Vector2(1.4, 0.38),
      new THREE.Vector2(1.34, -0.55),
      new THREE.Vector2(0.0, -0.6),
    ];
    const handiGeo = new THREE.LatheGeometry(handiPoints, 64);
    const handiMat = new THREE.MeshStandardMaterial({
      color: 0xc46f3c,
      metalness: 0.88,
      roughness: 0.25,
      bumpMap: bumpMap || undefined,
      bumpScale: 0.016,
    });
    const handi = new THREE.Mesh(handiGeo, handiMat);
    rootGroup.add(handi);

    const handleGeo = new THREE.TorusGeometry(0.2, 0.034, 12, 28, Math.PI);
    const handleMat = new THREE.MeshStandardMaterial({
      color: 0xd19f56,
      metalness: 0.9,
      roughness: 0.22,
    });
    const leftHandle = new THREE.Mesh(handleGeo, handleMat);
    leftHandle.position.set(-1.58, 0.16, 0);
    leftHandle.rotation.z = Math.PI / 2;
    rootGroup.add(leftHandle);

    const rightHandle = new THREE.Mesh(handleGeo, handleMat);
    rightHandle.position.set(1.58, 0.16, 0);
    rightHandle.rotation.z = -Math.PI / 2;
    rootGroup.add(rightHandle);

    // 2. Real Finished Biryani Dish Surface
    const loader = new THREE.TextureLoader();
    const biryaniTex = loader.load(biryaniFinishedImg);
    biryaniTex.colorSpace = THREE.SRGBColorSpace;

    const dishGeo = new THREE.CircleGeometry(1.44, 64);
    dishGeo.rotateX(-Math.PI / 2);
    const dishPos = dishGeo.attributes.position;
    for (let i = 0; i < dishPos.count; i += 1) {
      const vx = dishPos.getX(i);
      const vz = dishPos.getZ(i);
      const d = Math.sqrt(vx * vx + vz * vz) / 1.44;
      dishPos.setY(i, 0.08 + Math.max(0, 1 - d * d) * 0.32);
    }
    dishGeo.computeVertexNormals();

    const dishMat = new THREE.MeshStandardMaterial({
      map: biryaniTex,
      roughness: 0.4,
      metalness: 0.05,
      transparent: true,
      opacity: 0,
    });
    const dishMound = new THREE.Mesh(dishGeo, dishMat);
    rootGroup.add(dishMound);

    // 3. 800 Instanced Slender Tapered Basmati Rice Grains (LatheGeometry spindle profile)
    const riceProfile = [
      new THREE.Vector2(0.0, -0.055),
      new THREE.Vector2(0.011, -0.032),
      new THREE.Vector2(0.014, 0.0),
      new THREE.Vector2(0.011, 0.032),
      new THREE.Vector2(0.0, 0.055),
    ];
    const grainGeo = new THREE.LatheGeometry(riceProfile, 8);
    const grainMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.32,
      metalness: 0.02,
      clearcoat: 0.38,
      clearcoatRoughness: 0.28,
      transparent: true,
      opacity: 1,
    });
    const grainCount = isInitialMobile ? 360 : 800;
    const grainsMesh = new THREE.InstancedMesh(grainGeo, grainMat, grainCount);
    rootGroup.add(grainsMesh);

    const grainData = [];
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < grainCount; i += 1) {
      const angle = (i * 2.39996) % (Math.PI * 2);
      const r = Math.sqrt((i + 1) / grainCount) * 1.28;
      const tx = Math.cos(angle) * r;
      const tz = Math.sin(angle) * r;
      const ty = 0.14 + (1 - r / 1.35) * 0.28;

      // Spread across the stage while staying safely inside laptop viewport bounds
      const sx = tx * 2.0 + Math.sin(i * 1.7) * 0.4;
      const sy = 1.25 + (i % 13) * 0.15;
      const sz = tz * 1.8 + Math.cos(i * 1.3) * 0.35;

      grainData.push({
        start: new THREE.Vector3(sx, sy, sz),
        target: new THREE.Vector3(tx, ty, tz),
        rot: new THREE.Euler(i * 0.45, angle, i * 0.3),
        scaleVar: 0.85 + (i % 5) * 0.09,
        phase: i * 0.11,
      });

      if (i % 7 === 0) {
        col.setHex(0xe2a83a); // saffron yellow
      } else if (i % 15 === 0) {
        col.setHex(0xd67428); // saffron-orange
      } else if (i % 3 === 0) {
        col.setHex(0xf3e6cb); // warm cream
      } else {
        col.setHex(0xfcf9f2); // natural white basmati
      }
      grainsMesh.setColorAt(i, col);
    }
    if (grainsMesh.instanceColor) grainsMesh.instanceColor.needsUpdate = true;

    // 4. Irregular Organic Vegetables, Fried Onions, Herbs & Whole Spices
    const ingGroup = new THREE.Group();
    rootGroup.add(ingGroup);
    const ingItems = [];
    const disposableGeos = [];
    const disposableMats = [];

    const registerIng = (mesh, tx, ty, tz, idx) => {
      mesh.userData = {
        start: new THREE.Vector3(tx * 1.9, ty + 1.4 + (idx % 5) * 0.18, tz * 1.7),
        target: new THREE.Vector3(tx, ty, tz),
        spin: new THREE.Vector3(0.7 + (idx % 3) * 0.35, 1.1, 0.55),
      };
      ingGroup.add(mesh);
      ingItems.push(mesh);
    };

    // Organic potato & cauliflower chunks (displaced IcosahedronGeometry)
    const potatoMat = new THREE.MeshStandardMaterial({ color: 0xe3c88e, roughness: 0.68 });
    const cauliMat = new THREE.MeshStandardMaterial({ color: 0xf4eee0, roughness: 0.72 });
    disposableMats.push(potatoMat, cauliMat);

    [
      [-0.2, 0.38, 0.44, potatoMat, 0.12],
      [0.4, 0.34, -0.46, potatoMat, 0.11],
      [-0.5, 0.35, -0.25, cauliMat, 0.11],
      [0.24, 0.4, 0.22, cauliMat, 0.1],
    ].forEach(([x, y, z, mat, size], i) => {
      const geo = displaceOrganic(new THREE.IcosahedronGeometry(size, 1), i * 3.1, 0.24);
      disposableGeos.push(geo);
      const m = new THREE.Mesh(geo, mat);
      registerIng(m, x, y, z, i);
    });

    // Irregular carrot pieces
    const carrotMat = new THREE.MeshStandardMaterial({ color: 0xd96124, roughness: 0.45 });
    disposableMats.push(carrotMat);
    [
      [-0.46, 0.36, 0.34],
      [0.52, 0.33, -0.22],
      [0.14, 0.41, 0.55],
    ].forEach(([x, y, z], i) => {
      const geo = displaceOrganic(new THREE.CylinderGeometry(0.08, 0.085, 0.04, 12), i + 7, 0.16);
      disposableGeos.push(geo);
      registerIng(new THREE.Mesh(geo, carrotMat), x, y, z, i + 4);
    });

    // Green peas & beans
    const peaMat = new THREE.MeshStandardMaterial({ color: 0x3b7a3e, roughness: 0.4 });
    const beanMat = new THREE.MeshStandardMaterial({ color: 0x2e6b32, roughness: 0.46 });
    disposableMats.push(peaMat, beanMat);
    const peaGeo = new THREE.SphereGeometry(0.045, 10, 8);
    const beanGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.16, 8);
    disposableGeos.push(peaGeo, beanGeo);

    [
      [-0.24, 0.41, -0.28],
      [0.3, 0.39, 0.36],
      [-0.6, 0.3, -0.14],
    ].forEach(([x, y, z], i) => {
      registerIng(new THREE.Mesh(peaGeo, peaMat), x, y, z, i + 7);
    });

    [
      [0.55, 0.31, 0.18],
      [-0.32, 0.38, 0.12],
    ].forEach(([x, y, z], i) => {
      registerIng(new THREE.Mesh(beanGeo, beanMat), x, y, z, i + 10);
    });

    // Irregular Fried Onion Strands (birista) + Saffron Strands (TubeGeometry along organic curves)
    const onionMat = new THREE.MeshStandardMaterial({ color: 0x623218, roughness: 0.55 });
    const saffronMat = new THREE.MeshStandardMaterial({ color: 0xb8381c, roughness: 0.45 });
    disposableMats.push(onionMat, saffronMat);

    [
      [0.02, 0.44, -0.14, onionMat, 0.011],
      [-0.36, 0.38, 0.1, onionMat, 0.011],
      [0.24, 0.41, 0.18, onionMat, 0.011],
      [0.08, 0.46, 0.04, saffronMat, 0.006],
      [-0.14, 0.44, -0.06, saffronMat, 0.006],
    ].forEach(([x, y, z, mat, radius], i) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.09, 0, -0.03),
        new THREE.Vector3(-0.02, 0.03, 0.04),
        new THREE.Vector3(0.05, -0.01, 0.02),
        new THREE.Vector3(0.09, 0.02, -0.04),
      ]);
      const geo = new THREE.TubeGeometry(curve, 12, radius, 6, false);
      disposableGeos.push(geo);
      registerIng(new THREE.Mesh(geo, mat), x, y, z, i + 12);
    });

    // Whole Spices: Cinnamon, Green & Black Cardamom, Cloves, Bay Leaves, Star Anise, Peppercorns, Mint & Coriander
    const cinnMat = new THREE.MeshStandardMaterial({ color: 0x61361c, roughness: 0.78 });
    const cardMat = new THREE.MeshStandardMaterial({ color: 0x6e8242, roughness: 0.62 });
    const blackCardMat = new THREE.MeshStandardMaterial({ color: 0x2d1e17, roughness: 0.85 });
    const cloveMat = new THREE.MeshStandardMaterial({ color: 0x3b2216, roughness: 0.72 });
    const bayMat = new THREE.MeshStandardMaterial({ color: 0x6c7040, roughness: 0.68, side: THREE.DoubleSide });
    const aniseMat = new THREE.MeshStandardMaterial({ color: 0x522914, roughness: 0.74 });
    const pepperMat = new THREE.MeshStandardMaterial({ color: 0x1e1916, roughness: 0.8 });
    const mintMat = new THREE.MeshStandardMaterial({ color: 0x2a662e, roughness: 0.44, side: THREE.DoubleSide });
    const corianderMat = new THREE.MeshStandardMaterial({ color: 0x3d8236, roughness: 0.46, side: THREE.DoubleSide });
    disposableMats.push(
      cinnMat,
      cardMat,
      blackCardMat,
      cloveMat,
      bayMat,
      aniseMat,
      pepperMat,
      mintMat,
      corianderMat
    );

    const cinnGeo = new THREE.CylinderGeometry(0.025, 0.028, 0.24, 10);
    const cardGeo = new THREE.CapsuleGeometry(0.022, 0.045, 4, 8);
    const blackCardGeo = displaceOrganic(new THREE.CapsuleGeometry(0.032, 0.055, 5, 10), 4.2, 0.12);
    const cloveStemGeo = new THREE.CylinderGeometry(0.008, 0.005, 0.06, 6);
    const cloveHeadGeo = new THREE.SphereGeometry(0.015, 7, 6);
    const bayGeo = displaceOrganic(new THREE.PlaneGeometry(0.22, 0.11, 5, 5), 1.4, 0.18);
    const aniseArmGeo = new THREE.CapsuleGeometry(0.014, 0.04, 4, 6);
    const pepperGeo = displaceOrganic(new THREE.IcosahedronGeometry(0.022, 1), 6.3, 0.18);
    const leafGeo = displaceOrganic(new THREE.PlaneGeometry(0.14, 0.09, 4, 4), 2.1, 0.15);
    disposableGeos.push(
      cinnGeo,
      cardGeo,
      blackCardGeo,
      cloveStemGeo,
      cloveHeadGeo,
      bayGeo,
      aniseArmGeo,
      pepperGeo,
      leafGeo
    );

    registerIng(new THREE.Mesh(cinnGeo, cinnMat), -0.34, 0.39, -0.38, 17);
    registerIng(new THREE.Mesh(cardGeo, cardMat), 0.36, 0.38, 0.08, 18);
    registerIng(new THREE.Mesh(blackCardGeo, blackCardMat), -0.44, 0.36, 0.24, 19);
    registerIng(new THREE.Mesh(bayGeo, bayMat), 0.28, 0.42, -0.32, 20);
    registerIng(new THREE.Mesh(leafGeo, mintMat), 0.04, 0.47, 0.02, 21);
    registerIng(new THREE.Mesh(leafGeo, corianderMat), -0.22, 0.42, 0.22, 22);

    // Sculpted Cloves
    [
      [0.16, 0.43, 0.28],
      [-0.12, 0.44, -0.22],
    ].forEach(([x, y, z], idx) => {
      const clove = new THREE.Group();
      const stem = new THREE.Mesh(cloveStemGeo, cloveMat);
      const head = new THREE.Mesh(cloveHeadGeo, cloveMat);
      head.position.y = 0.032;
      clove.add(stem, head);
      registerIng(clove, x, y, z, 23 + idx);
    });

    // Sculpted 8-point Star Anise
    const anise = new THREE.Group();
    for (let k = 0; k < 8; k += 1) {
      const arm = new THREE.Mesh(aniseArmGeo, aniseMat);
      const a = (k / 8) * Math.PI * 2;
      arm.rotation.z = Math.PI / 2;
      arm.rotation.y = a;
      arm.position.set(Math.cos(a) * 0.035, 0, Math.sin(a) * 0.035);
      anise.add(arm);
    }
    registerIng(anise, -0.18, 0.46, 0.06, 25);

    // Black Peppercorns
    [
      [0.4, 0.37, -0.12],
      [-0.3, 0.39, 0.32],
      [0.06, 0.45, 0.36],
    ].forEach(([x, y, z], idx) => {
      registerIng(new THREE.Mesh(pepperGeo, pepperMat), x, y, z, 26 + idx);
    });

    // 5. Soft Curling Steam
    const steamTex = createSteamSpriteTexture();
    const steamCount = isInitialMobile ? 20 : 38;
    const steamPositions = new Float32Array(steamCount * 3);
    for (let i = 0; i < steamCount; i += 1) {
      const a = (i / steamCount) * Math.PI * 2;
      const r = 0.22 + (i % 6) * 0.2;
      steamPositions[i * 3] = Math.cos(a) * r;
      steamPositions[i * 3 + 1] = 0.35 + (i / steamCount) * 1.55;
      steamPositions[i * 3 + 2] = Math.sin(a) * r;
    }
    const steamGeo = new THREE.BufferGeometry();
    steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPositions, 3));
    const steamMat = new THREE.PointsMaterial({
      map: steamTex || undefined,
      color: 0xfff8ec,
      size: 0.55,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const steam = new THREE.Points(steamGeo, steamMat);
    rootGroup.add(steam);

    const renderAtProgress = (p) => {
      const clamped = Math.min(1, Math.max(0, p));
      const cw = container.clientWidth || window.innerWidth || 1000;
      const isDesktop = cw >= 960;
      const isTablet = cw >= 640 && cw < 960;

      // Responsive 3D composition: keep handi centered-balanced on desktop while extreme-left text stays clear
      if (isDesktop) {
        rootGroup.position.x = 0.65;
        rootGroup.position.y = THREE.MathUtils.lerp(-0.35, -0.05, Math.min(1, clamped / 0.15));
        rootGroup.scale.setScalar(1);
      } else if (isTablet) {
        rootGroup.position.x = 0;
        rootGroup.position.y = THREE.MathUtils.lerp(0.25, 0.38, Math.min(1, clamped / 0.15));
        rootGroup.scale.setScalar(0.84);
      } else {
        rootGroup.position.x = 0;
        rootGroup.position.y = THREE.MathUtils.lerp(0.55, 0.68, Math.min(1, clamped / 0.15));
        rootGroup.scale.setScalar(0.76);
      }

      const steamActive =
        clamped > 0.14
          ? Math.sin(Math.min(1, (clamped - 0.14) / 0.86) * Math.PI) * 0.35 + 0.12
          : 0;
      steamMat.opacity = steamActive;
      steam.position.y = (clamped * 2.2) % 0.5;
      steam.rotation.y = clamped * 1.8;

      const ingAppear = Math.min(1, Math.max(0, (clamped - 0.26) / 0.15));
      const assembleT = Math.min(1, Math.max(0, (clamped - 0.46) / 0.35));
      const easedAssemble = assembleT * assembleT * (3 - 2 * assembleT);

      const dishBlend = Math.min(1, Math.max(0, (clamped - 0.68) / 0.2));
      dishMat.opacity = dishBlend;

      grainsMesh.visible = ingAppear > 0.02;
      grainMat.opacity = ingAppear * (1 - dishBlend * 0.65);

      for (let i = 0; i < grainCount; i += 1) {
        const g = grainData[i];
        dummy.position.lerpVectors(g.start, g.target, easedAssemble);
        const swirl = (1 - easedAssemble) * 0.5 * ingAppear;
        dummy.position.x += Math.sin(clamped * 6 + g.phase) * swirl;
        dummy.position.z += Math.cos(clamped * 6 + g.phase) * swirl;
        dummy.rotation.copy(g.rot);
        dummy.rotation.y += clamped * 2.4;
        const s = ingAppear * g.scaleVar;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        grainsMesh.setMatrixAt(i, dummy.matrix);
      }
      grainsMesh.instanceMatrix.needsUpdate = true;

      ingItems.forEach((m) => {
        m.visible = ingAppear > 0.02;
        m.position.lerpVectors(m.userData.start, m.userData.target, easedAssemble);
        m.rotation.set(
          clamped * m.userData.spin.x * 3,
          clamped * m.userData.spin.y * 3,
          clamped * m.userData.spin.z * 2
        );
        const s = ingAppear * (1 - dishBlend * 0.35);
        m.scale.setScalar(Math.max(0.001, s));
      });

      rootGroup.rotation.y = clamped * Math.PI * 0.72 - 0.35;
      if (isDesktop) {
        camera.position.z = THREE.MathUtils.lerp(6.8, 5.0, clamped);
        camera.position.y = THREE.MathUtils.lerp(2.75, 2.25, clamped);
        camera.lookAt(0, 0.05, 0);
      } else if (isTablet) {
        camera.position.z = THREE.MathUtils.lerp(7.6, 5.8, clamped);
        camera.position.y = THREE.MathUtils.lerp(3.0, 2.45, clamped);
        camera.lookAt(0, 0.05, 0);
      } else {
        camera.position.z = THREE.MathUtils.lerp(8.6, 6.8, clamped);
        camera.position.y = THREE.MathUtils.lerp(3.2, 2.65, clamped);
        camera.lookAt(0, 0.12, 0);
      }

      renderer.render(scene, camera);
    };

    renderAtProgress(progress.get());
    const unsubscribe = progress.on('change', (v) => {
      requestAnimationFrame(() => renderAtProgress(v));
    });

    const onResize = () => {
      if (!container) return;
      const nw = container.clientWidth || window.innerWidth || 1280;
      const nh = container.clientHeight || 680;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      renderAtProgress(progress.get());
    };
    window.addEventListener('resize', onResize);

    return () => {
      unsubscribe();
      window.removeEventListener('resize', onResize);
      if (bumpMap) bumpMap.dispose();
      handiGeo.dispose();
      handiMat.dispose();
      handleGeo.dispose();
      handleMat.dispose();
      dishGeo.dispose();
      dishMat.dispose();
      biryaniTex.dispose();
      grainGeo.dispose();
      grainMat.dispose();
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      steamGeo.dispose();
      steamMat.dispose();
      if (steamTex) steamTex.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [progress]);

  return <div ref={mountRef} className="fullwidth-3d-canvas" aria-hidden="true" />;
}

function SceneCopyLayer({ scene, index, progress }) {
  const [start, end] = scene.range;
  const isFirst = index === 0;
  const isLast = index === SIX_SCENES.length - 1;

  const opacity = useTransform(
    progress,
    isFirst
      ? [0, end - 0.02, end]
      : isLast
        ? [start, start + 0.04, 1]
        : [start, start + 0.04, end - 0.02, end],
    isFirst ? [1, 1, 0] : isLast ? [0, 1, 1] : [0, 1, 1, 0]
  );

  const y = useTransform(
    progress,
    isFirst ? [0, end] : isLast ? [start, start + 0.05] : [start, start + 0.04, end],
    isFirst ? [0, -12] : isLast ? [14, 0] : [14, 0, -12]
  );

  const pointerEvents = useTransform(opacity, (val) => (val > 0.3 ? 'auto' : 'none'));

  return (
    <motion.div className="pinned-scene-copy" style={{ opacity, y, pointerEvents }}>
      <span className="pinned-scene-label">{scene.step}</span>
      <h2>{scene.title}</h2>
      <p className="pinned-scene-caption">{scene.caption}</p>
      {scene.showFinalCtas && (
        <div className="v-hero-actions" style={{ marginTop: '1.25rem' }}>
          <Link to="/donate" className="btn btn-sage btn-cta-arrow">
            DONATE FOOD <ArrowRight size={17} className="cta-arrow-icon" />
          </Link>
          <Link to="/donations" className="btn btn-outline-light">
            FIND FOOD
          </Link>
        </div>
      )}
    </motion.div>
  );
}

export function PinnedSixScenes({ autoScrollActive = false, onSequenceComplete }) {
  const prefersReduced = useReducedMotion();
  const trackRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [inView, setInView] = useState(false);

  const unifiedProgress = useMotionValue(0);
  const lastScrollTimeRef = useRef(0);
  const completedRef = useRef(false);
  const completionTimerRef = useRef(null);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start start', 'end end'],
  });

  useEffect(() => {
    const el = trackRef.current;
    if (!el || prefersReduced) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (!entry.isIntersecting) {
          completedRef.current = false;
          if (completionTimerRef.current) {
            clearTimeout(completionTimerRef.current);
            completionTimerRef.current = null;
          }
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [prefersReduced]);

  useEffect(() => {
    if (prefersReduced) return undefined;
    const unsubscribe = scrollYProgress.on('change', (v) => {
      lastScrollTimeRef.current = performance.now();
      unifiedProgress.set(v);
    });
    return () => unsubscribe();
  }, [scrollYProgress, unifiedProgress, prefersReduced]);

  useEffect(() => {
    if (!inView || prefersReduced) return undefined;
    let rafId = null;
    let lastTick = performance.now();

    const tick = (now) => {
      const dt = (now - lastTick) / 1000;
      lastTick = now;

      if (now - lastScrollTimeRef.current > 900) {
        const current = unifiedProgress.get();
        const next = current + dt / 14;

        if (autoScrollActive && onSequenceComplete) {
          if (next >= 1) {
            unifiedProgress.set(1);
            if (!completedRef.current) {
              completedRef.current = true;
              completionTimerRef.current = setTimeout(() => {
                onSequenceComplete();
              }, 800);
            }
          } else {
            unifiedProgress.set(next);
          }
        } else {
          unifiedProgress.set(next >= 1 ? 0 : next);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (completionTimerRef.current) {
        clearTimeout(completionTimerRef.current);
        completionTimerRef.current = null;
      }
    };
  }, [inView, prefersReduced, unifiedProgress, autoScrollActive, onSequenceComplete]);

  useEffect(() => {
    const unsubscribe = unifiedProgress.on('change', (v) => {
      const idx = SIX_SCENES.findIndex((s, i) =>
        i === SIX_SCENES.length - 1 ? v >= s.range[0] : v >= s.range[0] && v < s.range[1]
      );
      if (idx !== -1) setActiveIndex(idx);
    });
    return () => unsubscribe();
  }, [unifiedProgress]);

  return (
    <section id="biryani-story" className="pinned-story-section pinned-story-cinematic">
      {!prefersReduced && (
        <div ref={trackRef} className="pinned-desktop-track">
          <div className="pinned-sticky-viewport fullwidth-sticky-stage">
            {/* Full-Width Edge-to-Edge 3D Canvas */}
            <BiryaniFullWidthCanvas progress={unifiedProgress} />

            {/* Editorial Text Overlay (No Box / No Card) */}
            <div className="container fullwidth-overlay-container">
              <div className="fullwidth-overlay-col">
                <div className="pinned-text-stack">
                  {SIX_SCENES.map((scene, index) => (
                    <SceneCopyLayer
                      key={scene.id}
                      scene={scene}
                      index={index}
                      progress={unifiedProgress}
                    />
                  ))}
                </div>

                <div className="pinned-progress-meta">
                  <span>
                    Stage {String(activeIndex + 1).padStart(2, '0')} of 06 •
                    Auto-playing &amp; scroll-controlled
                  </span>
                </div>
                <div className="pinned-progress-bar" aria-hidden="true">
                  <motion.div
                    className="pinned-progress-fill"
                    style={{ scaleX: unifiedProgress }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reduced-Motion Fallback Sequence */}
      {prefersReduced && (
        <div className="pinned-mobile-list" style={{ display: 'block' }}>
          <div className="container">
            <div className="section-header">
              <span className="section-tag">Every Meal Finds Its Way</span>
              <h2>Vegetable Biryani — Prepared &amp; Shared</h2>
            </div>
            <div className="grid grid-2">
              {SIX_SCENES.map((scene) => (
                <article key={scene.id} className="card">
                  <span className="eyebrow-tag eyebrow-forest">{scene.step}</span>
                  <h3 style={{ fontSize: '1.15rem', marginBottom: '0.35rem' }}>{scene.title}</h3>
                  <p style={{ marginBottom: 0 }}>{scene.caption}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
