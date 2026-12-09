import * as THREE from "three";
import { LAB_CONFIG, IS_MOBILE } from "./config.js?v=2";
import { soundFX } from "./audio.js";
import { buildLabEnvironment } from "./labBuilder.js?v=20";
import { buildInteractiveStations } from "./stations.js?v=34";
import { FirstPersonPlayer } from "./player.js?v=6";

// =========================================================================
// SCENE, CAMERA & RENDERER SETUP
// =========================================================================
const canvas = document.getElementById("scene-canvas");
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !IS_MOBILE,
  precision: IS_MOBILE ? "mediump" : "highp",
  powerPreference: IS_MOBILE ? "default" : "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, IS_MOBILE ? 1.25 : 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;

canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  showToast("WebGL context lost (low GPU memory). Please refresh the page.", 6000);
});

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1120);
scene.fog = new THREE.FogExp2(0x0b1120, 0.018);

const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.08, 80);

// =========================================================================
// UI DOM REFERENCES
// =========================================================================
const glbLoadingBox = document.getElementById("glb-loading");
const glbLoadingLabel = document.getElementById("glb-loading-label");
const glbProgressPct = document.getElementById("glb-progress-pct");
const glbProgressBar = document.getElementById("glb-progress-bar");
const btnEnterFps = document.getElementById("btn-enter-fps");
const btnEnterDrag = document.getElementById("btn-enter-drag");
const hudCrosshair = document.getElementById("crosshair");
const interactPrompt = document.getElementById("interact-prompt");
const interactLabel = document.getElementById("interact-label");
const toastEl = document.getElementById("toast");

const startOverlay = document.getElementById("start-overlay");
const stationModal = document.getElementById("station-modal");
const modalCategory = document.getElementById("modal-category");
const modalTitle = document.getElementById("modal-title");
const modalBody = document.getElementById("modal-body");
const modalActions = document.getElementById("modal-actions");

const mapModal = document.getElementById("map-modal");
const mapZoneList = document.getElementById("map-zone-list");

const passportStampsEl = document.getElementById("passport-stamps");
const passportCountEl = document.getElementById("passport-count");

const btnMap = document.getElementById("btn-map");
const btnMode = document.getElementById("btn-mode");
const btnAudio = document.getElementById("btn-audio");
const btnHelp = document.getElementById("btn-help");

const vrOverlay = document.getElementById("vr-visor-overlay");
const vrTimerEl = document.getElementById("vr-timer");
const vrScoreEl = document.getElementById("vr-score");
const vrExitBtn = document.getElementById("vr-exit-btn");

// =========================================================================
// PASSPORT / EXPLORER QUEST STATE
// =========================================================================
const stampStations = ["cave_console", "vr_arena", "webgl_workstation", "asset_pedestal", "seminar_kiosk"];
const earnedStamps = new Set();
let toastTimeout = null;

function notifyParentWebsite(eventName, detail = {}) {
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ source: "hksyu-vrlab", event: eventName, ...detail }, "*");
    }
  } catch {
    // Ignore cross-origin postMessage restrictions
  }
}

function showToast(msg, duration = 3200) {
  toastEl.textContent = msg;
  toastEl.classList.remove("hidden");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toastEl.classList.add("hidden");
  }, duration);
}

function renderPassport() {
  if (!stations) return;
  passportStampsEl.innerHTML = "";
  stampStations.forEach((id) => {
    const dot = document.createElement("span");
    dot.className = "stamp-dot" + (earnedStamps.has(id) ? " done" : "");
    dot.title = stations.stationsMap.get(id)?.title || id;
    passportStampsEl.appendChild(dot);
  });
  passportCountEl.textContent = `${earnedStamps.size} / ${stampStations.length}`;
}

function awardStamp(stationId) {
  if (!stampStations.includes(stationId) || earnedStamps.has(stationId)) return;
  earnedStamps.add(stationId);
  renderPassport();
  soundFX.playStamp();
  const station = stations.stationsMap.get(stationId);
  showToast(`Passport Stamp Earned: ${station.title} (${earnedStamps.size}/${stampStations.length})`);
  notifyParentWebsite("stamp", { stationId, total: earnedStamps.size });

  if (earnedStamps.size === stampStations.length) {
    setTimeout(() => {
      soundFX.playFanfare();
      showToast("Congratulations! You completed the HKSYU VR Lab Explorer Passport!", 5200);
      notifyParentWebsite("completed", { total: earnedStamps.size });
    }, 900);
  }
}

// =========================================================================
// PLAYER CONTROLLER & RAYCAST INTERACTION
// =========================================================================
const raycaster = new THREE.Raycaster();
const centerNDC = new THREE.Vector2(0, 0);
let hoveredStationId = null;
let isModalOpen = false;

let envData = null;
let stations = null;
let player = null;

async function initScene() {
  try {
    envData = await buildLabEnvironment(scene, (pct, loadedBytes = 0) => {
      glbProgressPct.textContent = `${pct}%`;
      glbProgressBar.style.width = `${pct}%`;
      if (pct >= 99) {
        glbLoadingLabel.textContent = "Decoding 3D scene & textures…";
      } else if (loadedBytes > 0) {
        glbLoadingLabel.textContent = `Downloading 3D Lab (${(loadedBytes / 1048576).toFixed(1)} MB)…`;
      }
    });
    stations = buildInteractiveStations(scene, envData);
    player = new FirstPersonPlayer(camera, canvas, envData, {
      onInteractClick: (mouseEvent) => handleInteractAction(mouseEvent),
      onModeChange: (mode) => {
        btnMode.textContent = `Mode: ${mode === "fps" ? "FPS" : "Drag"}`;
      },
    });
    renderPassport();
    glbLoadingBox.classList.add("hidden");
    btnEnterFps.disabled = false;
    btnEnterDrag.disabled = false;
  } catch (err) {
    glbLoadingLabel.textContent = `Load error: ${err?.message || "Failed to load vrlab-v2.glb"}`;
    glbProgressPct.textContent = "Error";
    showToast("Could not load vrlab-v2.glb. Check browser console (F12) for details.", 6000);
    console.error(err);
  }
}

initScene();

function setGameActive(active) {
  isModalOpen = !active;
  if (player) player.setEnabled(active);
}

function openModal(modalEl) {
  modalEl.classList.remove("hidden");
  setGameActive(false);
}

function closeAllModals() {
  startOverlay.classList.add("hidden");
  stationModal.classList.add("hidden");
  mapModal.classList.add("hidden");
  setGameActive(true);
  if (player.lookMode === "fps") {
    player.requestPointerLockSafe();
  }
}

// =========================================================================
// VR SPATIAL CALIBRATION MINI-GAME
// =========================================================================
function startVrChallenge() {
  closeAllModals();
  const g = stations.vrGameState;
  g.active = true;
  g.timeLeft = LAB_CONFIG.vrChallengeDuration;
  g.captured = 0;
  vrOverlay.classList.remove("hidden");
  vrScoreEl.textContent = `ORBS: 0 / ${g.totalTargets}`;
  vrTimerEl.textContent = `${g.timeLeft.toFixed(1)}s`;
  // Move player cleanly inside the VR arena facing the calibration orbs
  player.teleport([11.8, LAB_CONFIG.playerHeight, 0.4], Math.PI);
  stations.spawnCalibrationOrb();
  showToast("VR Visor Active! Aim at the glowing cyan orbs and click or press E!", 3600);
}

function endVrChallenge(won) {
  const g = stations.vrGameState;
  g.active = false;
  stations.clearCalibrationOrbs();
  vrOverlay.classList.add("hidden");

  if (won) {
    const scoreTime = (LAB_CONFIG.vrChallengeDuration - g.timeLeft).toFixed(1);
    if (g.bestScore === null || Number(scoreTime) < Number(g.bestScore)) {
      g.bestScore = scoreTime;
    }
    soundFX.playFanfare();
    awardStamp("vr_arena");
    showToast(`VR Calibration Complete in ${scoreTime}s!`, 4500);
  } else {
    showToast("VR Calibration session ended. Try again anytime at the VR Arena!", 3200);
  }
}

// =========================================================================
// STATION MODAL RENDERERS
// =========================================================================
function openStationModal(stationId) {
  const st = stations.stationsMap.get(stationId);
  if (!st) return;

  soundFX.playInteract();
  if (st.stamp && stationId !== "vr_arena") {
    awardStamp(stationId);
  }

  modalCategory.textContent = st.category;
  modalTitle.textContent = st.title;
  modalBody.innerHTML = "";
  modalActions.innerHTML = "";

  if (stationId === "entrance_board") {
    modalBody.innerHTML = `
      <p>Welcome to the <b>${LAB_CONFIG.labName}</b> (${LAB_CONFIG.roomCode}, ${LAB_CONFIG.building}).</p>
      <p>Explore the room and interact with all <b>5 lab stations</b> to fill your Explorer Passport:</p>
      <ul>
        <li><b>VR CAVE System</b> — Walk inside and switch live immersive projections</li>
        <li><b>VR Headset Arena</b> — Put on the HMD for the 8-orb calibration challenge</li>
        <li><b>Unity → WebGL Terminal</b> — Inspect browser-ready 3D pipeline</li>
        <li><b>3D Virtual Asset Library</b> — Cycle heritage &amp; research 3D models</li>
        <li><b>Seminar &amp; Booking Kiosk</b> — Discover programs &amp; booking info</li>
      </ul>
      <p><b>Progress:</b> ${earnedStamps.size} / ${stampStations.length} stamps collected.</p>
    `;
    addModalBtn("Open Quick Zone Map", () => {
      stationModal.classList.add("hidden");
      openMapModal();
    });
  } else if (stationId === "cave_console") {
    const current = stations.getCaveMode();
    modalBody.innerHTML = `
      <p>The <b>VOTANIC 4-Surface VR CAVE</b> projects synchronized stereoscopic visuals across 3 walls and the floor. Switch the live CAVE projection below using real HKSYU VR Lab projects, then step inside!</p>
    `;
    const modes = [
      { id: "original", label: "Default GLB CAVE Scene" },
      { id: "yulan", label: "Yulan Festival Virtual Museum" },
      { id: "cheungchau", label: "Cheung Chau Jiao Festival" },
      { id: "cosmos", label: "ADS Data Universe" },
    ];
    modes.forEach((m) => {
      const btn = addModalBtn(
        m.label,
        () => {
          stations.setCaveMode(m.id);
          soundFX.playCaveSwitch();
          openStationModal("cave_console");
          showToast(`CAVE Projection switched to: ${m.label}`);
        },
        current === m.id ? "active" : ""
      );
      if (current === m.id) btn.textContent += " ✓";
    });
    addModalBtn("Step Inside CAVE", () => {
      closeAllModals();
      player.teleport([11.8, LAB_CONFIG.playerHeight, -4.25], -Math.PI / 2);
    }, "gold");
  } else if (stationId === "vr_arena") {
    const best = stations.vrGameState.bestScore;
    const hasStamp = earnedStamps.has("vr_arena");
    modalBody.innerHTML = `
      <p>Equipped with <b>standalone &amp; tethered VR headsets</b>, <b>backpack computers</b>, and corner <b>spatial tracking sensors</b>, this arena supports untethered room-scale XR testing.</p>
      <div class="spec-grid">
        <div class="spec-box"><strong>Tracking Volume</strong>4m × 4m Lighthouse Grid</div>
        <div class="spec-box"><strong>Challenge</strong>Capture ${LAB_CONFIG.vrChallengeTargetCount} Orbs in ${LAB_CONFIG.vrChallengeDuration}s</div>
      </div>
      <p style="margin-top:10px;color:${hasStamp ? "#34d399" : "#d4a63a"};">
        <b>Passport Stamp:</b> ${hasStamp ? "Earned ✓" : "Complete the VR Calibration Challenge below to earn this stamp!"}
      </p>
      ${best !== null ? `<p style="color:#34d399;"><b>Your Fastest Calibration:</b> ${best}s</p>` : ""}
    `;
    addModalBtn("Put On VR Headset & Start Challenge", startVrChallenge, "gold");
  } else if (stationId === "webgl_workstation") {
    modalBody.innerHTML = `
      <p>HKSYU VR Lab provides specialized <b>WebGL technology consultancy</b>—converting complex <b>Unity Engine</b> environments into lightweight browser-accessible virtual tours, museums, and interactive web games.</p>
      <div class="spec-grid">
        <div class="spec-box"><strong>Workstations</strong>6+ High-Spec VR Dev Rigs</div>
        <div class="spec-box"><strong>Target</strong>WebGL 2.0 / Browser XR</div>
      </div>
    `;
  } else if (stationId === "asset_pedestal") {
    const idx = stations.getActiveAssetIndex();
    const isWf = stations.getAssetWireframe();
    modalBody.innerHTML = `
      <p>The lab maintains a growing <b>Virtual Asset Library</b> of 3D models, 360° panoramic imagery, and digital cultural heritage artifacts for student prototyping and interdisciplinary research.</p>
      <p><b>Currently Displayed:</b> ${stations.assetModels[idx].name} (${isWf ? "Wireframe" : "Shaded"} Mode)</p>
    `;
    stations.assetModels.forEach((m, i) => {
      addModalBtn(
        m.name,
        () => {
          stations.setAssetModel(i);
          soundFX.playInteract();
          openStationModal("asset_pedestal");
        },
        i === idx ? "active" : ""
      );
    });
    addModalBtn(isWf ? "Switch to Solid Shader" : "Switch to Wireframe", () => {
      stations.toggleAssetWireframe();
      soundFX.playInteract();
      openStationModal("asset_pedestal");
    }, "gold");
  } else if (stationId === "seminar_kiosk") {
    modalBody.innerHTML = `
      <p>Situated in <b>${LAB_CONFIG.roomCode} (${LAB_CONFIG.building})</b>, the VR Lab supports interdisciplinary research, VR classrooms, and student showcases (e.g., <i>Yulan Festival</i>, <i>Cheung Chau Jiao</i>, <i>Ving Tsun</i>).</p>
      <ul>
        <li><b>Service Hours:</b> Monday – Friday, 10:00 – 17:00 (Closed Sat, Sun &amp; Public Holidays)</li>
        <li><b>Booking Policy:</b> First-come, first-served; submit reservation requests at least <b>7 working days</b> in advance (~48h confirmation).</li>
        <li><b>Location:</b> ${LAB_CONFIG.address}</li>
      </ul>
    `;
    const link = document.createElement("a");
    link.href = LAB_CONFIG.bookingUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.className = "action-btn gold";
    link.textContent = LAB_CONFIG.bookingButtonLabel;
    modalActions.appendChild(link);
  }

  addModalBtn("Return to Lab", closeAllModals);
  openModal(stationModal);
}

function addModalBtn(label, onClick, extraClass = "") {
  const btn = document.createElement("button");
  btn.className = `action-btn ${extraClass}`.trim();
  btn.textContent = label;
  btn.addEventListener("click", onClick);
  modalActions.appendChild(btn);
  return btn;
}

function openMapModal() {
  if (!stations || !player) return;
  mapZoneList.innerHTML = "";
  stations.stationsMap.forEach((st) => {
    const btn = document.createElement("button");
    btn.className = "zone-btn";
    const done = earnedStamps.has(st.id) ? " ✓" : "";
    btn.innerHTML = `
      <div class="zone-btn-title">${st.title}${done}</div>
      <div class="zone-btn-sub">${st.zoneDesc}</div>
    `;
    btn.addEventListener("click", () => {
      player.teleport(st.teleport.pos, st.teleport.yaw);
      soundFX.playInteract();
      closeAllModals();
      showToast(`Moved to ${st.title}`);
    });
    mapZoneList.appendChild(btn);
  });
  openModal(mapModal);
}

// =========================================================================
// INTERACTION HANDLER (CROSSHAIR OR CLICK)
// =========================================================================
function handleInteractAction(mouseEvent = null) {
  if (isModalOpen) return;

  // Check if VR mini-game orb is targeted
  if (stations.vrGameState.active && stations.vrGameState.activeOrb) {
    let ndc = centerNDC;
    if (mouseEvent && player.lookMode === "drag") {
      const rect = canvas.getBoundingClientRect();
      ndc = new THREE.Vector2(
        ((mouseEvent.clientX - rect.left) / rect.width) * 2 - 1,
        -((mouseEvent.clientY - rect.top) / rect.height) * 2 + 1
      );
    }
    raycaster.setFromCamera(ndc, camera);
    const orbHits = raycaster.intersectObjects(stations.vrOrbsGroup.children, true);
    if (orbHits.length > 0 && orbHits[0].distance <= 8.5) {
      const g = stations.vrGameState;
      g.captured += 1;
      soundFX.playOrbHit(g.captured);
      vrScoreEl.textContent = `ORBS: ${g.captured} / ${g.totalTargets}`;
      if (g.captured >= g.totalTargets) {
        endVrChallenge(true);
      } else {
        stations.spawnCalibrationOrb();
      }
      return;
    }
  }

  // In Drag mode, clicking directly on an object can also raycast under cursor
  if (mouseEvent && player.lookMode === "drag") {
    const rect = canvas.getBoundingClientRect();
    const clickNDC = new THREE.Vector2(
      ((mouseEvent.clientX - rect.left) / rect.width) * 2 - 1,
      -((mouseEvent.clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(clickNDC, camera);
    const hits = raycaster.intersectObjects(stations.interactables, true);
    if (hits.length > 0 && hits[0].distance <= 4.8) {
      const id = hits[0].object.userData.stationId;
      if (id) {
        openStationModal(id);
        return;
      }
    }
  }

  if (hoveredStationId) {
    openStationModal(hoveredStationId);
  }
}

// =========================================================================
// HUD & KEYBOARD BINDINGS
// =========================================================================
document.getElementById("btn-enter-fps").addEventListener("click", () => {
  soundFX.ensureContext();
  player.setLookMode("fps");
  closeAllModals();
  notifyParentWebsite("ready");
});

document.getElementById("btn-enter-drag").addEventListener("click", () => {
  soundFX.ensureContext();
  player.setLookMode("drag");
  closeAllModals();
  notifyParentWebsite("ready");
});

document.getElementById("modal-close").addEventListener("click", closeAllModals);
document.getElementById("map-close").addEventListener("click", closeAllModals);

btnMap.addEventListener("click", () => {
  if (mapModal.classList.contains("hidden")) openMapModal();
  else closeAllModals();
});

btnMode.addEventListener("click", () => {
  const next = player.lookMode === "fps" ? "drag" : "fps";
  player.setLookMode(next);
  if (next === "fps" && !isModalOpen) player.requestPointerLockSafe();
  showToast(`Look Mode: ${next === "fps" ? "FPS Pointer Lock" : "Click & Drag"}`);
});

btnAudio.addEventListener("click", () => {
  const on = soundFX.toggle();
  btnAudio.textContent = `Sound: ${on ? "ON" : "OFF"}`;
});

btnHelp.addEventListener("click", () => {
  openModal(startOverlay);
});

vrExitBtn.addEventListener("click", () => endVrChallenge(false));

window.addEventListener("keydown", (e) => {
  if (e.code === "KeyE" && !isModalOpen) {
    handleInteractAction();
  } else if (e.code === "KeyX" && stations.vrGameState.active) {
    endVrChallenge(false);
  } else if (e.code === "Tab") {
    e.preventDefault();
    if (mapModal.classList.contains("hidden")) openMapModal();
    else closeAllModals();
  } else if (e.code === "KeyM") {
    const on = soundFX.toggle();
    btnAudio.textContent = `Sound: ${on ? "ON" : "OFF"}`;
  } else if (e.code === "KeyH") {
    if (startOverlay.classList.contains("hidden")) openModal(startOverlay);
    else closeAllModals();
  } else if (e.code === "Escape") {
    if (!stationModal.classList.contains("hidden") || !mapModal.classList.contains("hidden")) {
      closeAllModals();
    }
  }
});

// =========================================================================
// MOBILE TOUCH JOYSTICK SETUP
// =========================================================================
const isTouchDevice = IS_MOBILE || "ontouchstart" in window || navigator.maxTouchPoints > 0;
const touchControls = document.getElementById("touch-controls");
if (isTouchDevice) {
  touchControls.classList.remove("hidden");
  btnEnterFps.classList.add("hidden");
  btnEnterDrag.textContent = "Enter Lab (Touch Mode)";
  btnMode.classList.add("hidden");
}

const joyBase = document.getElementById("touch-joystick-base");
const joyKnob = document.getElementById("touch-joystick-knob");
const touchInteractBtn = document.getElementById("touch-interact-btn");

let joyTouchId = null;
joyBase.addEventListener(
  "touchstart",
  (e) => {
    joyTouchId = e.changedTouches[0].identifier;
  },
  { passive: true }
);
joyBase.addEventListener(
  "touchmove",
  (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouchId) {
        const rect = joyBase.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const maxR = rect.width * 0.4;
        let dx = t.clientX - cx;
        let dy = t.clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
        player.touchMove.x = dx / maxR;
        player.touchMove.y = -dy / maxR;
      }
    }
  },
  { passive: true }
);
joyBase.addEventListener(
  "touchend",
  (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouchId) {
        joyTouchId = null;
        joyKnob.style.transform = "translate(0px, 0px)";
        player.touchMove.x = 0;
        player.touchMove.y = 0;
      }
    }
  },
  { passive: true }
);
touchInteractBtn.addEventListener("click", () => handleInteractAction());

// =========================================================================
// RESIZE & MAIN GAME LOOP
// =========================================================================
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
let hoverCheckAccum = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  if (player && stations) {
    player.update(dt);
    stations.update(elapsed, dt);
    envData?.updateAnimatedProps?.(elapsed);

    // Update VR Mini-Game Timer
    if (stations.vrGameState.active) {
      stations.vrGameState.timeLeft -= dt;
      vrTimerEl.textContent = `${Math.max(0, stations.vrGameState.timeLeft).toFixed(1)}s`;
      if (stations.vrGameState.timeLeft <= 0) {
        endVrChallenge(false);
      }
    }

    // Center-screen raycast for interaction prompt (throttled to ~10 Hz for high FPS)
    hoverCheckAccum += dt;
    if (!isModalOpen) {
      if (hoverCheckAccum >= 0.1) {
        hoverCheckAccum = 0;
        raycaster.setFromCamera(centerNDC, camera);
        const hits = raycaster.intersectObjects(stations.interactables, true);
        if (hits.length > 0 && hits[0].distance <= 4.5) {
          const id = hits[0].object.userData.stationId;
          hoveredStationId = id;
          const st = stations.stationsMap.get(id);
          if (st) {
            hudCrosshair.classList.add("active");
            interactPrompt.classList.remove("hidden");
            interactLabel.textContent = st.promptLabel;
          }
        } else {
          hoveredStationId = null;
          hudCrosshair.classList.remove("active");
          interactPrompt.classList.add("hidden");
        }
      }
    } else {
      hoveredStationId = null;
      hudCrosshair.classList.remove("active");
      interactPrompt.classList.add("hidden");
    }
  }

  renderer.render(scene, camera);
}

animate();
