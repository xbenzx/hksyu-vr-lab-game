import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { CaveProjectionCanvas, createGroovedWhiteWallTexture } from "./textures.js?v=28";
import { LAB_CONFIG, IS_MOBILE } from "./config.js?v=2";

/**
 * Wires interactive stations onto the loaded GLB model (`vrlab-v2.glb`),
 * including dynamic CAVE photo projection switching, VR Calibration mini-game,
 * and the 3D Heritage Asset Pedestal.
 */
export function buildInteractiveStations(scene, envData) {
  const interactables = [];
  const stationsMap = new Map();
  const beacons = [];

  const { caveMeshes, interactiveNodes, furnitureBoxes } = envData;

  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1b2232,
    roughness: 0.4,
    metalness: 0.65,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0x8b1e3f,
    roughness: 0.45,
    metalness: 0.2,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd4a63a,
    roughness: 0.3,
    metalness: 0.7,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xb08352,
    roughness: 0.55,
    metalness: 0.08,
  });
  const cyanGlowMat = new THREE.MeshBasicMaterial({
    color: 0x00e5ff,
    transparent: true,
    opacity: 0.85,
  });

  function registerInteractableGroup(objOrArray, station) {
    stationsMap.set(station.id, station);
    const list = Array.isArray(objOrArray) ? objOrArray : [objOrArray];
    list.forEach((item) => {
      item.traverse((child) => {
        if (child.isMesh) {
          child.userData.stationId = station.id;
        }
      });
      interactables.push(item);
    });
  }

  function addBeaconRing(x, y, z, color = 0x00e5ff) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.31, 32),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.8,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, y, z);
    scene.add(ring);
    beacons.push({ mesh: ring, phase: Math.random() * Math.PI * 2 });
    return ring;
  }

  // =========================================================================
  // 1. ENTRANCE MISSION & PASSPORT BOARD (Near scrollSign in GLB)
  // =========================================================================
  const scrollStation = {
    id: "entrance_board",
    stamp: false,
    category: "WELCOME • ROOM RHB507",
    title: "HKSYU VR Lab Explorer Guide",
    promptLabel: "Inspect Lab Mission Board",
    teleport: { pos: [3.6, LAB_CONFIG.playerHeight, -3.7], yaw: Math.PI / 2 },
    zoneDesc: "Entrance & Passport Briefing",
  };

  if (interactiveNodes.scrollSign.length > 0) {
    registerInteractableGroup(interactiveNodes.scrollSign, scrollStation);
  }
  const missionRing = addBeaconRing(2.8, 0.04, -3.7, 0xd4a63a);
  missionRing.userData.stationId = "entrance_board";
  interactables.push(missionRing);
  stationsMap.set("entrance_board", scrollStation);

  // =========================================================================
  // 2. VR CAVE PROJECTION SWITCHER (Uses real GLB `C A V E` mesh + Photos)
  // =========================================================================
  const caveStation = {
    id: "cave_console",
    stamp: true,
    category: "FACILITY 01 • VOTANIC VR CAVE",
    title: "4-Surface VR CAVE System",
    promptLabel: "Switch CAVE Projection Scene",
    teleport: { pos: [9.2, LAB_CONFIG.playerHeight, -4.2], yaw: -Math.PI / 2 },
    zoneDesc: "Walk-in 4-Surface VR CAVE",
  };

  // Capture original GLB CAVE textures so we can restore them cleanly
  const originalCaveData = caveMeshes.map((m) => ({
    mesh: m,
    material: m.material,
    map: m.material?.map || null,
    flipY: m.material?.map ? m.material.map.flipY : false,
  }));

  const caveFlipY = originalCaveData[0]?.flipY ?? false;
  const caveCanvas = new CaveProjectionCanvas(caveFlipY);
  const texLoader = new THREE.TextureLoader();
  const yulanStripTex = texLoader.load("./assets/cave/yulan/yulan-atlas.png");
  yulanStripTex.colorSpace = THREE.SRGBColorSpace;
  yulanStripTex.flipY = caveFlipY;

  const cheungChauAtlasTex = texLoader.load("./assets/cave/cheung-chau-atlas.png?v=34");
  cheungChauAtlasTex.colorSpace = THREE.SRGBColorSpace;
  cheungChauAtlasTex.flipY = caveFlipY;
  cheungChauAtlasTex.magFilter = THREE.LinearFilter;
  if (!IS_MOBILE) {
    cheungChauAtlasTex.anisotropy = 8;
  }

  let currentCaveMode = "original"; // 'original' | 'yulan' | 'cheungchau' | 'cosmos'

  function setCaveMode(mode) {
    currentCaveMode = mode;
    if (mode === "cosmos") {
      caveCanvas.setMode(mode);
    }
    originalCaveData.forEach((entry) => {
      if (!entry.material) return;
      if (mode === "original") {
        entry.material.map = entry.map;
      } else if (mode === "yulan") {
        entry.material.map = yulanStripTex;
      } else if (mode === "cheungchau") {
        entry.material.map = cheungChauAtlasTex;
      } else {
        entry.material.map = caveCanvas.surfaces[0].texture;
      }
      entry.material.needsUpdate = true;
    });
  }

  if (interactiveNodes.cave.length > 0) {
    registerInteractableGroup(interactiveNodes.cave, caveStation);
  }
  const caveBeacon = addBeaconRing(10.6, 0.04, -3.5, 0x00e5ff);
  caveBeacon.userData.stationId = "cave_console";
  interactables.push(caveBeacon);
  stationsMap.set("cave_console", caveStation);

  // =========================================================================
  // 3. VR HEADSET & SPATIAL CALIBRATION MINI-GAME (GLB Headsets + Open Floor)
  // =========================================================================
  const vrStation = {
    id: "vr_arena",
    stamp: true,
    category: "FACILITY 02 • XR TRACKING ARENA",
    title: "VR Headset & Spatial Calibration",
    promptLabel: "Put On VR Headset (Mini-Game)",
    teleport: { pos: [11.8, LAB_CONFIG.playerHeight, 0.4], yaw: Math.PI },
    zoneDesc: "VR Headset & Calibration Challenge",
  };

  // Sleek VR Calibration Stand in open workstation floor space (12.4, 0, 2.2)
  const vrStand = new THREE.Group();
  vrStand.position.set(12.4, 0, 2.2);
  const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.08, 20), darkMetal);
  standBase.position.y = 0.04;
  const standPost = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.12, 12), darkMetal);
  standPost.position.y = 0.6;
  const standTray = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.36), crimsonMat);
  standTray.position.y = 1.16;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.15), darkMetal);
  visor.position.set(0, 1.25, 0.02);
  const visorGlow = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.02), cyanGlowMat);
  visorGlow.position.set(0, 1.25, 0.1);
  vrStand.add(standBase, standPost, standTray, visor, visorGlow);
  scene.add(vrStand);
  vrStand.updateMatrixWorld(true);
  furnitureBoxes.push(new THREE.Box3().setFromObject(vrStand));
  registerInteractableGroup(vrStand, vrStation);
  addBeaconRing(12.4, 0.04, 2.2, 0x34d399);

  const vrOrbsGroup = new THREE.Group();
  scene.add(vrOrbsGroup);

  const vrGameState = {
    active: false,
    timeLeft: LAB_CONFIG.vrChallengeDuration,
    captured: 0,
    totalTargets: LAB_CONFIG.vrChallengeTargetCount,
    bestScore: null,
    activeOrb: null,
  };

  function spawnCalibrationOrb() {
    while (vrOrbsGroup.children.length > 0) {
      vrOrbsGroup.remove(vrOrbsGroup.children[0]);
    }
    const orbGroup = new THREE.Group();
    const ox = 11.4 + Math.random() * 2.2;
    const oy = 1.15 + Math.random() * 1.05;
    const oz = 1.4 + Math.random() * 2.2;
    orbGroup.position.set(ox, oy, oz);

    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.22, 1),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff })
    );
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.025, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0xd4a63a })
    );
    orbGroup.add(core, halo);
    orbGroup.traverse((c) => {
      if (c.isMesh) c.userData.isVrOrb = true;
    });
    vrOrbsGroup.add(orbGroup);
    vrGameState.activeOrb = orbGroup;
  }

  function clearCalibrationOrbs() {
    while (vrOrbsGroup.children.length > 0) {
      vrOrbsGroup.remove(vrOrbsGroup.children[0]);
    }
    vrGameState.activeOrb = null;
  }

  // =========================================================================
  // 4. UNITY -> WEBGL WORKSTATIONS (Direct GLB Workstation Meshes)
  // =========================================================================
  const wsStation = {
    id: "webgl_workstation",
    stamp: true,
    category: "FACILITY 03 • WEBGL CONSULTANCY",
    title: "Unity → WebGL Dev Workstations",
    promptLabel: "Inspect WebGL Pipeline Workstations",
    teleport: { pos: [13.2, LAB_CONFIG.playerHeight, 1.4], yaw: -Math.PI / 2 },
    zoneDesc: "VR Lab Workstations",
  };

  // Lightweight proxy hitbox over workstation row (avoids raycasting 100k+ workstation/Quest triangles)
  const wsProxy = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 1.4, 4.6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  wsProxy.position.set(14.8, 0.9, 2.4);
  scene.add(wsProxy);
  registerInteractableGroup(wsProxy, wsStation);

  const wsRing = addBeaconRing(14.3, 0.04, 1.4, 0x00e5ff);
  wsRing.userData.stationId = "webgl_workstation";
  interactables.push(wsRing);
  stationsMap.set("webgl_workstation", wsStation);

  // =========================================================================
  // 5. 3D HERITAGE ASSET DISPLAY TABLE (Architectural White & Matte Black)
  // =========================================================================
  const assetGroup = new THREE.Group();
  assetGroup.position.set(7.5, 0, -2.5);

  const whitePanelMat = new THREE.MeshStandardMaterial({
    map: createGroovedWhiteWallTexture(),
    color: 0xf4f6f9,
    roughness: 0.45,
    metalness: 0.05,
  });
  const matteBlackTrimMat = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    roughness: 0.55,
    metalness: 0.35,
  });
  const brushedSteelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.3,
    metalness: 0.75,
  });

  // Recessed matte-black shadow-gap kickplate (matches RHB507 amphitheater base)
  const pedKick = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 1.18), matteBlackTrimMat);
  pedKick.position.y = 0.04;

  // Main white horizontally-grooved architectural plinth
  const pedPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.76, 1.26), whitePanelMat);
  pedPlinth.position.y = 0.46;

  // Slim matte-black reveal collar & brushed-steel gallery rim
  const pedCollar = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.04, 1.22), matteBlackTrimMat);
  pedCollar.position.y = 0.86;

  const pedTableTop = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.045, 1.34), whitePanelMat);
  pedTableTop.position.y = 0.905;

  // Subtle recessed LED light strip & dark display turntable pad on top
  const pedTurntable = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.025, 36), matteBlackTrimMat);
  pedTurntable.position.y = 0.935;

  const pedLedRing = new THREE.Mesh(
    new THREE.RingGeometry(0.47, 0.51, 36),
    new THREE.MeshBasicMaterial({ color: 0xe2f6ff, side: THREE.DoubleSide })
  );
  pedLedRing.rotation.x = -Math.PI / 2;
  pedLedRing.position.y = 0.932;

  // Minimalist brushed-steel corner posts supporting a clear glass display frame
  const glassTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.14,
    roughness: 0.08,
    depthWrite: false,
  });
  const glassVitrine = new THREE.Mesh(new THREE.BoxGeometry(1.14, 1.12, 1.14), glassTrimMat);
  glassVitrine.position.y = 1.5;

  [
    [-0.57, -0.57],
    [0.57, -0.57],
    [-0.57, 0.57],
    [0.57, 0.57],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.12, 10), brushedSteelMat);
    post.position.set(px, 1.5, pz);
    assetGroup.add(post);
  });

  // Angled HKSYU Exhibition Plaque on the front (-X facing spawn)
  const plaqueCanvas = document.createElement("canvas");
  plaqueCanvas.width = 512;
  plaqueCanvas.height = 160;
  const pctx = plaqueCanvas.getContext("2d");
  pctx.fillStyle = "#16181d";
  pctx.fillRect(0, 0, 512, 160);
  pctx.fillStyle = "#8b1e3f";
  pctx.fillRect(0, 0, 14, 160);
  pctx.fillStyle = "#d4a63a";
  pctx.font = "bold 20px Segoe UI, sans-serif";
  pctx.fillText("HKSYU VR LAB • RHB507", 36, 52);
  pctx.fillStyle = "#ffffff";
  pctx.font = "bold 30px Segoe UI, sans-serif";
  pctx.fillText("3D Heritage Asset Archive", 36, 98);
  pctx.fillStyle = "#94a3b8";
  pctx.font = "18px Segoe UI, sans-serif";
  pctx.fillText("Press [E] or Tap to Cycle Models", 36, 134);
  const plaqueTex = new THREE.CanvasTexture(plaqueCanvas);
  plaqueTex.colorSpace = THREE.SRGBColorSpace;

  const plaqueHolder = new THREE.Group();
  plaqueHolder.position.set(-0.64, 0.73, 0);
  plaqueHolder.rotation.y = -Math.PI / 2;

  const plaqueBack = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.21, 0.02), matteBlackTrimMat);
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.18),
    new THREE.MeshBasicMaterial({ map: plaqueTex })
  );
  plaque.position.z = 0.012;
  plaqueHolder.add(plaqueBack, plaque);

  pedPlinth.castShadow = !IS_MOBILE;
  pedPlinth.receiveShadow = !IS_MOBILE;
  pedTableTop.castShadow = !IS_MOBILE;
  pedTableTop.receiveShadow = !IS_MOBILE;
  assetGroup.add(pedKick, pedPlinth, pedCollar, pedTableTop, pedTurntable, pedLedRing, glassVitrine, plaqueHolder);

  const assetHolder = new THREE.Group();
  assetHolder.position.y = 1.48;
  assetGroup.add(assetHolder);

  // Loading placeholder shown while a GLB heritage model downloads
  const loadingSpinner = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.2, 0),
    new THREE.MeshBasicMaterial({ color: 0x00e5ff, wireframe: true })
  );
  assetHolder.add(loadingSpinner);

  const heritageLoader = new GLTFLoader();
  const assetModels = [
    {
      name: "Yulan Festival — Dragon Incense (盂蘭勝會龍香)",
      url: "./assets/models/01-yulan-dragon-incense.glb",
      group: new THREE.Group(),
      loaded: false,
      loading: false,
    },
    {
      name: "Cheung Chau Jiao — Kirin (長洲太平清醮麒麟)",
      url: "./assets/models/02-cheung-chau-kirin.glb",
      group: new THREE.Group(),
      loaded: false,
      loading: false,
    },
    {
      name: "Ving Tsun — Wooden Dummy (詠春木人樁)",
      url: "./assets/models/03-wooden-dummy.glb",
      group: new THREE.Group(),
      loaded: false,
      loading: false,
    },
  ];
  let activeAssetIndex = 0;
  let assetWireframe = false;

  assetModels.forEach((m, idx) => {
    m.group.visible = idx === 0;
    assetHolder.add(m.group);
  });

  function applyWireframeToModel(group, wf) {
    group.traverse((child) => {
      if (child.isMesh && child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((mat) => {
          mat.wireframe = wf;
        });
      }
    });
  }

  function loadHeritageModel(index) {
    const entry = assetModels[index];
    if (!entry || entry.loaded || entry.loading) {
      loadingSpinner.visible = entry ? !entry.loaded : false;
      return;
    }
    entry.loading = true;
    loadingSpinner.visible = index === activeAssetIndex;

    heritageLoader.load(
      entry.url,
      (gltf) => {
        const model = gltf.scene;
        model.updateMatrixWorld(true);

        // Normalize size to ~1.0m max dimension and center bottom on pedestal
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const normScale = 1.05 / maxDim;
        model.scale.setScalar(normScale);
        model.position.set(
          -center.x * normScale,
          -box.min.y * normScale - 0.52,
          -center.z * normScale
        );

        model.traverse((child) => {
          if (!child.isMesh) return;
          child.userData.stationId = "asset_pedestal";
          if (IS_MOBILE && child.material) {
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            mats.forEach((mat) => {
              ["map", "roughnessMap", "metalnessMap", "normalMap", "emissiveMap"].forEach((k) => {
                if (mat[k]) {
                  mat[k].generateMipmaps = false;
                  mat[k].minFilter = THREE.LinearFilter;
                  mat[k].anisotropy = 1;
                  mat[k].needsUpdate = true;
                }
              });
            });
          }
        });

        applyWireframeToModel(model, assetWireframe);
        entry.group.add(model);
        entry.loaded = true;
        entry.loading = false;
        if (index === activeAssetIndex) {
          loadingSpinner.visible = false;
        }
      },
      undefined,
      (err) => {
        entry.loading = false;
        console.error("Failed to load heritage model:", entry.url, err);
      }
    );
  }

  // Start loading the first model (Yulan Dragon Incense) right away
  loadHeritageModel(0);

  scene.add(assetGroup);
  assetGroup.updateMatrixWorld(true);
  furnitureBoxes.push(new THREE.Box3().setFromObject(pedPlinth));
  addBeaconRing(6.55, 0.04, -2.5, 0xd4a63a);

  registerInteractableGroup(assetGroup, {
    id: "asset_pedestal",
    stamp: true,
    category: "FACILITY 04 • 3D ASSET LIBRARY",
    title: "HKSYU 3D Heritage Asset Library",
    promptLabel: "Cycle & Inspect 3D Heritage Models",
    teleport: { pos: [5.8, LAB_CONFIG.playerHeight, -2.5], yaw: -Math.PI / 2 },
    zoneDesc: "3D Heritage Asset Pedestal",
  });

  // =========================================================================
  // 6. SEMINAR SCREEN & BOOKING INFO KIOSK (GLB `screen` node)
  // =========================================================================
  const seminarStation = {
    id: "seminar_kiosk",
    stamp: true,
    category: "FACILITY 05 • TEACHING & BOOKING",
    title: "Seminar Area & Booking Info",
    promptLabel: "Open Lab Hours & Booking Info",
    teleport: { pos: [3.8, LAB_CONFIG.playerHeight, -2.2], yaw: Math.PI },
    zoneDesc: "Presentation Screen & Booking Info",
  };

  if (interactiveNodes.screen.length > 0) {
    registerInteractableGroup(interactiveNodes.screen, seminarStation);
  }
  const semRing = addBeaconRing(3.7, 0.04, -1.2, 0xd4a63a);
  semRing.userData.stationId = "seminar_kiosk";
  interactables.push(semRing);
  stationsMap.set("seminar_kiosk", seminarStation);

  function setAssetModel(index) {
    activeAssetIndex = ((index % assetModels.length) + assetModels.length) % assetModels.length;
    assetModels.forEach((m, idx) => {
      m.group.visible = idx === activeAssetIndex;
    });
    loadHeritageModel(activeAssetIndex);
  }

  function toggleAssetWireframe() {
    assetWireframe = !assetWireframe;
    assetModels.forEach((m) => applyWireframeToModel(m.group, assetWireframe));
    return assetWireframe;
  }

  function update(time, dt) {
    if (currentCaveMode === "cosmos") {
      caveCanvas.update(time);
    }

    if (loadingSpinner.visible) {
      loadingSpinner.rotation.y += dt * 2.0;
      loadingSpinner.rotation.x += dt * 1.2;
    }

    assetHolder.rotation.y += dt * 0.7;
    assetHolder.position.y = 1.48 + Math.sin(time * 2.0) * 0.03;

    beacons.forEach((b) => {
      const s = 1 + Math.sin(time * 3.0 + b.phase) * 0.1;
      b.mesh.scale.set(s, s, 1);
    });

    if (vrGameState.activeOrb) {
      vrGameState.activeOrb.rotation.y += dt * 2.2;
      vrGameState.activeOrb.rotation.x += dt * 1.4;
      vrGameState.activeOrb.position.y += Math.sin(time * 4.5) * 0.0025;
    }
  }

  return {
    interactables,
    stationsMap,
    vrOrbsGroup,
    vrGameState,
    assetModels,
    getCaveMode: () => currentCaveMode,
    setCaveMode,
    getActiveAssetIndex: () => activeAssetIndex,
    getAssetWireframe: () => assetWireframe,
    setAssetModel,
    toggleAssetWireframe,
    spawnCalibrationOrb,
    clearCalibrationOrbs,
    update,
  };
}
