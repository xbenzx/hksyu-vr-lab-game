import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { IS_MOBILE } from "./config.js?v=2";
import { createBlackCurtainTextures } from "./textures.js?v=12";

/**
 * Loads the real HKSYU VR Lab GLB environment (`./assets/vrlab-v2.glb`),
 * sets up single-pass PBR lighting, separates lightweight Box3 furniture colliders
 * from wall raycast colliders, and freezes static matrices for high FPS.
 */
export async function buildLabEnvironment(scene, onProgress = () => {}) {
  const wallCollisionMeshes = [];
  const furnitureBoxes = [];
  const floorMeshes = [];
  const caveMeshes = [];

  const interactiveNodes = {
    cave: [],
    screen: [],
    scrollSign: [],
  };

  // Single Hemisphere + Directional light (preserves original GLB baked shadows cleanly)
  const hemi = new THREE.HemisphereLight(0xf8fafc, 0x2d3343, 1.55);
  scene.add(hemi);

  const dirMain = new THREE.DirectionalLight(0xffffff, 1.15);
  dirMain.position.set(10, 14, 6);
  scene.add(dirMain);

  const loader = new GLTFLoader();
  const KNOWN_GLB_BYTES = 15927604;
  const gltf = await new Promise((resolve, reject) => {
    loader.load(
      "./assets/vrlab-v2.glb",
      (loaded) => resolve(loaded),
      (xhr) => {
        const total = xhr.lengthComputable && xhr.total > 0 ? xhr.total : KNOWN_GLB_BYTES;
        const pct = Math.min(99, Math.round((xhr.loaded / total) * 100));
        onProgress(pct, xhr.loaded);
      },
      (err) => reject(err)
    );
  });
  onProgress(100, KNOWN_GLB_BYTES);

  const root = gltf.scene;
  scene.add(root);
  root.updateMatrixWorld(true);

  function hasAncestorMatching(obj, regex) {
    let cur = obj;
    while (cur) {
      if (cur.name && regex.test(cur.name)) return true;
      cur = cur.parent;
    }
    return false;
  }

  const seenTextures = new Set();
  const { colorTex: curtainTex, bumpTex: curtainBump } = createBlackCurtainTextures();
  curtainTex.wrapS = THREE.RepeatWrapping;
  curtainTex.repeat.set(8, 1);
  curtainBump.wrapS = THREE.RepeatWrapping;
  curtainBump.repeat.set(8, 1);

  // Pure transparent soft contact AO shadow texture (no opaque grey patch)
  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = 64;
  maskCanvas.height = 256;
  const mctx = maskCanvas.getContext("2d");

  // Soft dark ambient-occlusion contact shadow tapering cleanly to 0 alpha
  const aoGrad = mctx.createLinearGradient(0, 0, 64, 0);
  aoGrad.addColorStop(0.0, "rgba(8, 10, 14, 0)");
  aoGrad.addColorStop(0.25, "rgba(8, 10, 14, 0.14)");
  aoGrad.addColorStop(0.45, "rgba(6, 8, 12, 0.42)");
  aoGrad.addColorStop(0.5, "rgba(4, 6, 10, 0.55)");
  aoGrad.addColorStop(0.55, "rgba(6, 8, 12, 0.42)");
  aoGrad.addColorStop(0.75, "rgba(8, 10, 14, 0.14)");
  aoGrad.addColorStop(1.0, "rgba(8, 10, 14, 0)");
  mctx.fillStyle = aoGrad;
  mctx.fillRect(0, 0, 64, 256);

  const curtainShadowMaskTex = new THREE.CanvasTexture(maskCanvas);
  curtainShadowMaskTex.colorSpace = THREE.SRGBColorSpace;
  const curtainShadowMaskMat = new THREE.MeshBasicMaterial({
    map: curtainShadowMaskTex,
    transparent: true,
    depthWrite: false,
  });

  // Low-poly (96-tri) curtain in Blender's local X-Z Grid plane with subtle hem waves
  // so it aligns cleanly with the baked floor shadows while bumpMap renders crisp fabric folds
  function makeLowPolyCurtainXZ() {
    const segs = 48;
    const geom = new THREE.PlaneGeometry(2, 2, segs, 1);
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i); // -1..1
      pos.setZ(i, Math.sin(u * Math.PI * 16) * 0.012);
    }
    geom.rotateX(-Math.PI / 2);
    geom.computeVertexNormals();
    return geom;
  }

  const rackBox = new THREE.Box3();
  const rackLeds = [];

  // Compute one Box3 per top-level workstation / chair / rack / drawer / pillar for O(1) collision
  // (Exclude curtains so wide/curved curtain bounding boxes never block the walkway)
  root.traverse((obj) => {
    if (
      obj.name &&
      /^(Workstation|administrator|chair|drawer|rack|cabinet|pillar|av|avdoor)/i.test(obj.name) &&
      !/shape|cushion/i.test(obj.name)
    ) {
      const box = new THREE.Box3().setFromObject(obj);
      if (!box.isEmpty()) {
        furnitureBoxes.push(box);
        if (/^rack/i.test(obj.name)) {
          rackBox.union(box);
        }
      }
    }
  });

  root.traverse((child) => {
    // Freeze static transforms to avoid per-frame matrixWorld updates across 167 GLB nodes
    child.matrixAutoUpdate = false;
    child.updateMatrix();

    if (!child.isMesh) return;

    const matName = child.material?.name || "";
    const meshName = child.name || "";

    // Remove the Earth globe inside the CAVE
    if (hasAncestorMatching(child, /^earth$/i) || /earthMat/i.test(matName)) {
      child.visible = false;
      return;
    }

    // Replace 40k-80k triangle curtain meshes with a 96-triangle pleated X-Z curtain at exact GLB transform
    if (hasAncestorMatching(child, /^curtain/i) || /curtainBlackMat/i.test(matName)) {
      child.geometry.dispose();
      child.geometry = makeLowPolyCurtainXZ();
      if (hasAncestorMatching(child, /^curtain1$/i)) {
        // Reduce curtain1 width so the corridor to the workstation area is wide and easy to walk through
        child.scale.x *= 0.45;
        child.updateMatrix();
      } else if (hasAncestorMatching(child, /^curtain2$/i)) {
        // Slightly inset curtain2 so its edge never z-fights with wallWhite
        child.scale.x *= 0.92;
        child.updateMatrix();
      } else if (hasAncestorMatching(child, /^curtain3$/i)) {
        // Trim curtain3 span so it stays neatly beside the CAVE without protruding into wallWhite
        child.scale.x *= 0.45;
        child.updateMatrix();
      }
      child.material = new THREE.MeshStandardMaterial({
        map: curtainTex,
        bumpMap: curtainBump,
        bumpScale: 0.045,
        color: 0x707785,
        roughness: 0.85,
        metalness: 0.03,
        side: THREE.DoubleSide,
      });
      child.visible = true;

      // Align soft AO contact shadow directly along the curtain's world span (not axis-aligned Box3)
      child.updateMatrixWorld(true);
      const pLeft = new THREE.Vector3(-1, 0, 0).applyMatrix4(child.matrixWorld);
      const pRight = new THREE.Vector3(1, 0, 0).applyMatrix4(child.matrixWorld);
      const midX = (pLeft.x + pRight.x) * 0.5;
      const midZ = (pLeft.z + pRight.z) * 0.5;
      const spanLen = Math.hypot(pRight.x - pLeft.x, pRight.z - pLeft.z);
      const angle = Math.atan2(pRight.z - pLeft.z, pRight.x - pLeft.x);

      const stripGeom = new THREE.PlaneGeometry(0.45, spanLen);
      stripGeom.rotateX(-Math.PI / 2);
      const strip = new THREE.Mesh(stripGeom, curtainShadowMaskMat);
      strip.position.set(midX, 0.008, midZ);
      strip.rotation.y = -angle + Math.PI / 2;
      scene.add(strip);
      return;
    }

    // Make server rack front glass semi-transparent so internal LEDs & telemetry screen shine through
    if (hasAncestorMatching(child, /^rack/i) && /glassMat/i.test(matName) && child.material) {
      child.material.transparent = true;
      child.material.opacity = 0.25;
      child.material.needsUpdate = true;
    }

    // Optimize textures on mobile/iOS & disable unnecessary anisotropy
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m) => {
        if (/curtain|cave|screen|scroll/i.test(matName + meshName)) {
          m.side = THREE.DoubleSide;
        }
        if (IS_MOBILE) {
          ["map", "roughnessMap", "metalnessMap", "normalMap", "emissiveMap"].forEach((k) => {
            const tex = m[k];
            if (tex && !seenTextures.has(tex)) {
              seenTextures.add(tex);
              tex.generateMipmaps = false;
              tex.minFilter = THREE.LinearFilter;
              tex.anisotropy = 1;
              tex.needsUpdate = true;
            }
          });
        }
      });
    }

    // Floor & walk-up seating surfaces (preserve original GLB baked shadows)
    if (/floor/i.test(meshName) || /floorMat/i.test(matName)) {
      child.userData.worldBox = new THREE.Box3().setFromObject(child);
      floorMeshes.push(child);
    } else if (hasAncestorMatching(child, /^seat$/i) || /seatWhiteMat/i.test(matName)) {
      child.userData.worldBox = new THREE.Box3().setFromObject(child);
      floorMeshes.push(child);
      wallCollisionMeshes.push(child);
    }

    // CAVE projection surface(s)
    if (hasAncestorMatching(child, /^C A V E$/i) || /caveMat/i.test(matName)) {
      caveMeshes.push(child);
      interactiveNodes.cave.push(child);
    }

    // Only keep architectural walls for triangle raycast (curtains & furniture use O(1) furnitureBoxes)
    const isArchWall =
      hasAncestorMatching(child, /^(wallWhite|wallBlack|caveWall)/i) ||
      /wallWhiteMat|wallBlackMat|caveBlackMat/i.test(matName);

    if (isArchWall) {
      child.userData.worldBox = new THREE.Box3().setFromObject(child);
      wallCollisionMeshes.push(child);
    }

    // Lightweight interactive GLB nodes
    if (hasAncestorMatching(child, /^screen$/i)) {
      interactiveNodes.screen.push(child);
    } else if (hasAncestorMatching(child, /^scrollSign$/i)) {
      interactiveNodes.scrollSign.push(child);
    }
  });

  const bounds = new THREE.Box3().setFromObject(root);

  // Build animated server rack telemetry monitor & blinking blade LEDs inside/on rackBox
  let rackCanvas = null;
  let rackCtx = null;
  let rackScreenTex = null;
  let rackSweepBar = null;
  let lastRackDraw = -1;

  if (!rackBox.isEmpty()) {
    const rCenter = new THREE.Vector3();
    const rSize = new THREE.Vector3();
    rackBox.getCenter(rCenter);
    rackBox.getSize(rSize);

    // Rack faces -X (toward the front amphitheater / CAVE entrance)
    const frontX = rackBox.min.x + 0.03;

    // 1. Animated Telemetry Screen inside upper rack
    rackCanvas = document.createElement("canvas");
    rackCanvas.width = 256;
    rackCanvas.height = 160;
    rackCtx = rackCanvas.getContext("2d");
    rackScreenTex = new THREE.CanvasTexture(rackCanvas);
    rackScreenTex.colorSpace = THREE.SRGBColorSpace;

    const rackMonitor = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.28),
      new THREE.MeshBasicMaterial({ map: rackScreenTex })
    );
    rackMonitor.position.set(frontX - 0.04, rackBox.min.y + rSize.y * 0.66, rCenter.z);
    rackMonitor.rotation.y = -Math.PI / 2;
    scene.add(rackMonitor);

    // 2. Sweeping cyan activity bar
    rackSweepBar = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(0.46, rSize.z * 0.68), 0.018),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.75 })
    );
    rackSweepBar.position.set(frontX - 0.042, rackBox.min.y + rSize.y * 0.4, rCenter.z);
    rackSweepBar.rotation.y = -Math.PI / 2;
    scene.add(rackSweepBar);

    // 3. 18 Blinking Blade Status LEDs (6 rows x 3 columns)
    const ledPalette = [0x00e5ff, 0x34d399, 0xf59e0b];
    for (let row = 0; row < 6; row++) {
      const ly = rackBox.min.y + 0.28 + row * 0.14;
      for (let col = 0; col < 3; col++) {
        const lz = rCenter.z - 0.16 + col * 0.14;
        const led = new THREE.Mesh(
          new THREE.PlaneGeometry(0.038, 0.018),
          new THREE.MeshBasicMaterial({ color: ledPalette[(row + col) % ledPalette.length] })
        );
        led.position.set(frontX - 0.042, ly, lz);
        led.rotation.y = -Math.PI / 2;
        scene.add(led);
        rackLeds.push({ mesh: led, speed: 2.5 + ((row * 3 + col) % 5) * 1.1, phase: row * 1.3 + col * 0.7 });
      }
    }
  }

  function updateAnimatedProps(elapsed) {
    // Blink server rack LEDs
    for (let i = 0; i < rackLeds.length; i++) {
      const item = rackLeds[i];
      item.mesh.visible = Math.sin(elapsed * item.speed + item.phase) > -0.25;
    }

    // Gentle vertical activity scan bar
    if (rackSweepBar && !rackBox.isEmpty()) {
      const minY = rackBox.min.y + 0.25;
      const spanY = 0.78;
      rackSweepBar.position.y = minY + ((Math.sin(elapsed * 1.4) + 1) * 0.5) * spanY;
    }

    // Redraw telemetry monitor at ~5 Hz for crisp animated bars with negligible CPU cost
    if (rackCtx && rackScreenTex && elapsed - lastRackDraw >= 0.2) {
      lastRackDraw = elapsed;
      const w = 256;
      const h = 160;
      rackCtx.fillStyle = "#06111e";
      rackCtx.fillRect(0, 0, w, h);

      rackCtx.fillStyle = "#0b2239";
      rackCtx.fillRect(0, 0, w, 28);
      rackCtx.fillStyle = "#00e5ff";
      rackCtx.font = "bold 13px monospace";
      rackCtx.fillText("CAVE CLUSTER • ONLINE", 10, 19);

      // Animated node load bars
      for (let b = 0; b < 6; b++) {
        const val = 28 + Math.round((Math.sin(elapsed * 2.1 + b * 0.9) * 0.5 + 0.5) * 84);
        rackCtx.fillStyle = b % 2 === 0 ? "#00e5ff" : "#34d399";
        rackCtx.fillRect(14 + b * 38, 134 - val, 24, val);
      }

      rackCtx.fillStyle = "#94a3b8";
      rackCtx.font = "11px monospace";
      rackCtx.fillText("GPU NODES 1-4: SYNCED", 10, 152);
      rackScreenTex.needsUpdate = true;
    }
  }

  return {
    root,
    bounds,
    wallCollisionMeshes,
    furnitureBoxes,
    floorMeshes,
    caveMeshes,
    interactiveNodes,
    updateAnimatedProps,
  };
}
