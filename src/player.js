import * as THREE from "three";
import { LAB_CONFIG, IS_MOBILE } from "./config.js?v=2";
import { soundFX } from "./audio.js";

const RAY_DIRS = Array.from({ length: 8 }, (_, i) => {
  const a = (i / 8) * Math.PI * 2;
  return new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
});
const DOWN_DIR = new THREE.Vector3(0, -1, 0);

export class FirstPersonPlayer {
  constructor(camera, domElement, envData, options = {}) {
    this.camera = camera;
    this.domElement = domElement;
    this.wallCollisionMeshes = envData.wallCollisionMeshes || [];
    this.furnitureBoxes = envData.furnitureBoxes || [];
    this.floorMeshes = envData.floorMeshes || [];
    this.bounds = envData.bounds || null;

    this.onInteractClick = options.onInteractClick || (() => {});
    this.onModeChange = options.onModeChange || (() => {});

    this.lookMode = IS_MOBILE ? "drag" : LAB_CONFIG.defaultLookMode; // 'fps' | 'drag'
    this.enabled = false;

    this.yaw = -Math.PI / 2; // Facing +X toward the VR CAVE
    this.pitch = 0;
    this.radius = 0.38;
    this.baseFloorY = 0;

    this.keys = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      sprint: false,
    };

    this.isDragging = false;
    this.dragMoved = false;
    this.lastPointer = { x: 0, y: 0 };
    this.touchMove = { x: 0, y: 0 };

    this.bobTimer = 0;
    this.stepAccum = 0;

    this.raycaster = new THREE.Raycaster();
    this.probeOrigin = new THREE.Vector3();

    this.camera.position.set(4.8, LAB_CONFIG.playerHeight, -3.5);
    this.applyCameraRotation();
    this.bindEvents();
  }

  setEnabled(val) {
    this.enabled = val;
    if (!val) {
      this.keys.forward = false;
      this.keys.backward = false;
      this.keys.left = false;
      this.keys.right = false;
      this.keys.sprint = false;
      this.isDragging = false;
      if (document.pointerLockElement === this.domElement) {
        document.exitPointerLock();
      }
    }
  }

  setLookMode(mode) {
    this.lookMode = IS_MOBILE ? "drag" : mode;
    if (this.lookMode === "drag" && document.pointerLockElement === this.domElement) {
      document.exitPointerLock();
    }
    this.onModeChange(this.lookMode);
  }

  requestPointerLockSafe() {
    if (this.lookMode !== "fps" || !this.enabled) return;
    try {
      const p = this.domElement.requestPointerLock?.();
      if (p && typeof p.catch === "function") {
        p.catch(() => this.setLookMode("drag"));
      }
    } catch {
      this.setLookMode("drag");
    }
  }

  teleport(pos, yaw = 0) {
    this.camera.position.set(pos[0], pos[1], pos[2]);
    this.yaw = yaw;
    this.pitch = 0;
    this.applyCameraRotation();
  }

  applyCameraRotation() {
    const euler = new THREE.Euler(this.pitch, this.yaw, 0, "YXZ");
    this.camera.quaternion.setFromEuler(euler);
  }

  bindEvents() {
    window.addEventListener("keydown", (e) => {
      if (!this.enabled) return;
      switch (e.code) {
        case "KeyW":
        case "ArrowUp":
          this.keys.forward = true;
          break;
        case "KeyS":
        case "ArrowDown":
          this.keys.backward = true;
          break;
        case "KeyA":
        case "ArrowLeft":
          this.keys.left = true;
          break;
        case "KeyD":
        case "ArrowRight":
          this.keys.right = true;
          break;
        case "ShiftLeft":
        case "ShiftRight":
          this.keys.sprint = true;
          break;
      }
    });

    window.addEventListener("keyup", (e) => {
      switch (e.code) {
        case "KeyW":
        case "ArrowUp":
          this.keys.forward = false;
          break;
        case "KeyS":
        case "ArrowDown":
          this.keys.backward = false;
          break;
        case "KeyA":
        case "ArrowLeft":
          this.keys.left = false;
          break;
        case "KeyD":
        case "ArrowRight":
          this.keys.right = false;
          break;
        case "ShiftLeft":
        case "ShiftRight":
          this.keys.sprint = false;
          break;
      }
    });

    document.addEventListener("pointerlockerror", () => {
      this.setLookMode("drag");
    });

    document.addEventListener("mousemove", (e) => {
      if (!this.enabled) return;
      if (document.pointerLockElement === this.domElement) {
        const sens = 0.0022;
        this.yaw -= e.movementX * sens;
        this.pitch = THREE.MathUtils.clamp(
          this.pitch - e.movementY * sens,
          -Math.PI / 2.25,
          Math.PI / 2.25
        );
        this.applyCameraRotation();
      } else if (this.lookMode === "drag" && this.isDragging) {
        const dx = e.clientX - this.lastPointer.x;
        const dy = e.clientY - this.lastPointer.y;
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
          this.dragMoved = true;
        }
        this.lastPointer = { x: e.clientX, y: e.clientY };
        const sens = 0.0032;
        this.yaw -= dx * sens;
        this.pitch = THREE.MathUtils.clamp(
          this.pitch - dy * sens,
          -Math.PI / 2.25,
          Math.PI / 2.25
        );
        this.applyCameraRotation();
      }
    });

    this.domElement.addEventListener("mousedown", (e) => {
      if (!this.enabled || e.button !== 0) return;
      if (this.lookMode === "fps") {
        if (document.pointerLockElement !== this.domElement) {
          this.requestPointerLockSafe();
        } else {
          this.onInteractClick();
        }
      } else {
        this.isDragging = true;
        this.dragMoved = false;
        this.lastPointer = { x: e.clientX, y: e.clientY };
      }
    });

    window.addEventListener("mouseup", (e) => {
      if (!this.enabled || e.button !== 0) return;
      if (this.lookMode === "drag" && this.isDragging) {
        this.isDragging = false;
        if (!this.dragMoved) {
          this.onInteractClick(e);
        }
      }
    });

    let activeTouchId = null;
    let lastTouch = { x: 0, y: 0 };
    let touchMoved = false;
    this.domElement.addEventListener(
      "touchstart",
      (e) => {
        if (!this.enabled || activeTouchId !== null) return;
        const t = e.changedTouches[0];
        activeTouchId = t.identifier;
        lastTouch = { x: t.clientX, y: t.clientY };
        touchMoved = false;
      },
      { passive: true }
    );

    this.domElement.addEventListener(
      "touchmove",
      (e) => {
        if (!this.enabled || activeTouchId === null) return;
        for (const t of e.changedTouches) {
          if (t.identifier === activeTouchId) {
            const dx = t.clientX - lastTouch.x;
            const dy = t.clientY - lastTouch.y;
            if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
              touchMoved = true;
            }
            lastTouch = { x: t.clientX, y: t.clientY };
            this.yaw -= dx * 0.0042;
            this.pitch = THREE.MathUtils.clamp(
              this.pitch - dy * 0.0042,
              -Math.PI / 2.25,
              Math.PI / 2.25
            );
            this.applyCameraRotation();
          }
        }
      },
      { passive: true }
    );

    this.domElement.addEventListener(
      "touchend",
      (e) => {
        if (activeTouchId === null) return;
        for (const t of e.changedTouches) {
          if (t.identifier === activeTouchId) {
            activeTouchId = null;
            if (!touchMoved && this.enabled) {
              this.onInteractClick({ clientX: t.clientX, clientY: t.clientY });
            }
          }
        }
      },
      { passive: true }
    );
  }

  collidesAt(x, z) {
    if (this.bounds) {
      if (
        x < this.bounds.min.x + this.radius ||
        x > this.bounds.max.x - this.radius ||
        z < this.bounds.min.z + this.radius ||
        z > this.bounds.max.z - this.radius
      ) {
        return true;
      }
    }

    // 1. Instant O(1) AABB check against furniture boxes (workstations, chairs, racks, pedestals)
    const minX = x - this.radius;
    const maxX = x + this.radius;
    const minZ = z - this.radius;
    const maxZ = z + this.radius;

    for (let i = 0; i < this.furnitureBoxes.length; i++) {
      const b = this.furnitureBoxes[i];
      if (maxX >= b.min.x && minX <= b.max.x && maxZ >= b.min.z && minZ <= b.max.z) {
        return true;
      }
    }

    // 2. Broadphase + raycast only against architectural walls/curtains
    const nearbyWalls = [];
    for (let i = 0; i < this.wallCollisionMeshes.length; i++) {
      const m = this.wallCollisionMeshes[i];
      const b = m.userData.worldBox;
      if (!b || (maxX >= b.min.x && minX <= b.max.x && maxZ >= b.min.z && minZ <= b.max.z)) {
        nearbyWalls.push(m);
      }
    }
    if (nearbyWalls.length === 0) return false;

    this.probeOrigin.set(x, this.baseFloorY + 0.85, z);
    this.raycaster.near = 0.02;
    this.raycaster.far = this.radius;

    for (const dir of RAY_DIRS) {
      this.raycaster.set(this.probeOrigin, dir);
      const hits = this.raycaster.intersectObjects(nearbyWalls, false);
      if (hits.length > 0) return true;
    }
    return false;
  }

  sampleFloorY(x, z) {
    if (this.floorMeshes.length === 0) return 0;
    const nearbyFloor = [];
    for (let i = 0; i < this.floorMeshes.length; i++) {
      const m = this.floorMeshes[i];
      const b = m.userData.worldBox;
      if (!b || (x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z)) {
        nearbyFloor.push(m);
      }
    }
    if (nearbyFloor.length === 0) return this.baseFloorY;

    this.probeOrigin.set(x, this.baseFloorY + 1.1, z);
    this.raycaster.near = 0.05;
    this.raycaster.far = 3.0;
    this.raycaster.set(this.probeOrigin, DOWN_DIR);
    const hits = this.raycaster.intersectObjects(nearbyFloor, false);
    if (hits.length > 0) {
      return hits[0].point.y;
    }
    return this.baseFloorY;
  }

  update(dt) {
    if (!this.enabled) return;

    let moveForward = (this.keys.forward ? 1 : 0) - (this.keys.backward ? 1 : 0) + this.touchMove.y;
    let moveRight = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0) + this.touchMove.x;

    const len = Math.hypot(moveForward, moveRight);
    if (len > 0.01) {
      moveForward /= Math.max(1, len);
      moveRight /= Math.max(1, len);

      const speed =
        LAB_CONFIG.walkSpeed * (this.keys.sprint ? LAB_CONFIG.sprintMultiplier : 1.0);

      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);

      const dx = (-sinY * moveForward + cosY * moveRight) * speed * dt;
      const dz = (-cosY * moveForward - sinY * moveRight) * speed * dt;

      const curX = this.camera.position.x;
      const curZ = this.camera.position.z;

      if (!this.collidesAt(curX + dx, curZ)) {
        this.camera.position.x = curX + dx;
      }
      if (!this.collidesAt(this.camera.position.x, curZ + dz)) {
        this.camera.position.z = curZ + dz;
      }

      this.baseFloorY = THREE.MathUtils.lerp(
        this.baseFloorY,
        this.sampleFloorY(this.camera.position.x, this.camera.position.z),
        Math.min(1, dt * 12)
      );

      this.bobTimer += dt * (this.keys.sprint ? 12 : 8.5);
      this.camera.position.y =
        this.baseFloorY + LAB_CONFIG.playerHeight + Math.sin(this.bobTimer) * 0.025;

      this.stepAccum += speed * dt;
      if (this.stepAccum >= 1.75) {
        this.stepAccum = 0;
        soundFX.playFootstep();
      }
    } else {
      this.camera.position.y = THREE.MathUtils.lerp(
        this.camera.position.y,
        this.baseFloorY + LAB_CONFIG.playerHeight,
        Math.min(1, dt * 10)
      );
    }
  }
}
