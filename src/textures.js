import * as THREE from "three";
import { IS_MOBILE } from "./config.js?v=2";

function makeCanvasTexture(width, height, drawFn, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  drawFn(ctx, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX > 1 || repeatY > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Smooth matte light-grey concrete / microcement floor from the RHB507 photos.
 */
export function createLabFloorTexture() {
  return makeCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = "#8a8d91";
      ctx.fillRect(0, 0, w, h);

      // Subtle mottled concrete variation
      for (let i = 0; i < 1800; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const r = 4 + Math.random() * 18;
        ctx.fillStyle =
          Math.random() > 0.5 ? "rgba(255,255,255,0.025)" : "rgba(40,44,50,0.03)";
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    6,
    6
  );
}

/**
 * White horizontally-grooved architectural wall panels from vrlab_front & vrlab_space.
 */
export function createGroovedWhiteWallTexture() {
  return makeCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = "#eff1f4";
      ctx.fillRect(0, 0, w, h);

      // Horizontal architectural reveal grooves
      const step = 85;
      for (let y = step; y < h; y += step) {
        ctx.fillStyle = "#cfd5dd";
        ctx.fillRect(0, y - 3, w, 4);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, y + 1, w, 2);
      }
    },
    3,
    2
  );
}

/**
 * Pleated black acoustic curtain color + bump textures from vrlab_workstations.
 */
export function createBlackCurtainTextures() {
  const colorTex = makeCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = "#1b1e24";
      ctx.fillRect(0, 0, w, h);

      const folds = 12;
      const fw = w / folds;
      for (let i = 0; i < folds; i++) {
        const grad = ctx.createLinearGradient(i * fw, 0, (i + 1) * fw, 0);
        grad.addColorStop(0, "#0f1115");
        grad.addColorStop(0.35, "#2b303a");
        grad.addColorStop(0.5, "#363c48");
        grad.addColorStop(0.65, "#282d36");
        grad.addColorStop(1, "#0f1115");
        ctx.fillStyle = grad;
        ctx.fillRect(i * fw, 0, fw, h);
      }

      // Soft vertical ambient occlusion at ceiling & floor hem
      const vGrad = ctx.createLinearGradient(0, 0, 0, h);
      vGrad.addColorStop(0, "rgba(0,0,0,0.3)");
      vGrad.addColorStop(0.18, "rgba(0,0,0,0)");
      vGrad.addColorStop(0.8, "rgba(0,0,0,0)");
      vGrad.addColorStop(1, "rgba(0,0,0,0.48)");
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, w, h);
    },
    1,
    1
  );

  const bumpTex = makeCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      const folds = 12;
      const fw = w / folds;
      for (let i = 0; i < folds; i++) {
        const grad = ctx.createLinearGradient(i * fw, 0, (i + 1) * fw, 0);
        grad.addColorStop(0, "#181818");
        grad.addColorStop(0.5, "#f0f0f0");
        grad.addColorStop(1, "#181818");
        ctx.fillStyle = grad;
        ctx.fillRect(i * fw, 0, fw, h);
      }
    },
    1,
    1
  );

  return { colorTex, bumpTex };
}

export function createBlackCurtainTexture() {
  return createBlackCurtainTextures().colorTex;
}

export function createDoorSignTexture() {
  return makeCanvasTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = "#161a22";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#8b1e3f";
    ctx.fillRect(0, 0, 18, h);
    ctx.fillStyle = "#d4a63a";
    ctx.fillRect(18, 0, 6, h);

    ctx.fillStyle = "#d4a63a";
    ctx.font = "bold 20px Segoe UI, sans-serif";
    ctx.fillText("HONG KONG SHUE YAN UNIVERSITY", 42, 62);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 46px Segoe UI, sans-serif";
    ctx.fillText("ROOM RHB507", 42, 122);
    ctx.fillStyle = "#00e5ff";
    ctx.font = "bold 24px Segoe UI, sans-serif";
    ctx.fillText("Virtual Reality Laboratory", 42, 166);
    ctx.fillStyle = "#9fb0cc";
    ctx.font = "16px Segoe UI, sans-serif";
    ctx.fillText("Research Complex High Block 5/F", 42, 212);
  });
}

export function createWorkstationScreenTexture(variant = 0) {
  return makeCanvasTexture(512, 320, (ctx, w, h) => {
    ctx.fillStyle = "#0b111e";
    ctx.fillRect(0, 0, w, h);

    if (variant === 0) {
      // 3D City / Heritage Street Scene (like left monitor in photo)
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#7ab4d8");
      sky.addColorStop(1, "#dbeafe");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h * 0.65);

      ctx.fillStyle = "#5b6472";
      ctx.fillRect(0, h * 0.65, w, h * 0.35);

      ctx.fillStyle = "#334155";
      ctx.fillRect(20, 40, 110, 180);
      ctx.fillRect(360, 30, 130, 195);
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(160, 80, 160, 130);
    } else if (variant === 1) {
      // Warm Architectural / Museum Hallway (like center monitor in photo)
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#7c4a2d");
      bg.addColorStop(1, "#e5b887");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = "rgba(25, 16, 12, 0.55)";
      ctx.fillRect(0, 0, 140, h);
      ctx.fillRect(370, 0, 142, h);

      ctx.fillStyle = "#fef3c7";
      ctx.font = "bold 20px Segoe UI, sans-serif";
      ctx.fillText("YULAN VIRTUAL MUSEUM", 145, 58);
    } else {
      // Neon Stage / VR Concert & Unity Viewport (like right monitor in photo)
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#090d1f");
      bg.addColorStop(1, "#3b175e");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = "#00e5ff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(40, 260);
      ctx.lineTo(256, 90);
      ctx.lineTo(472, 260);
      ctx.stroke();

      ctx.fillStyle = "#f472b6";
      ctx.beginPath();
      ctx.arc(256, 150, 34, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle bottom taskbar
    ctx.fillStyle = "rgba(10, 14, 22, 0.85)";
    ctx.fillRect(0, h - 22, w, 22);
    ctx.fillStyle = "#00e5ff";
    ctx.font = "12px monospace";
    ctx.fillText("Unity WebGL • HKSYU VR Lab", 12, h - 7);
  });
}

export function createSeminarScreenTexture() {
  return makeCanvasTexture(1024, 576, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#101626");
    grad.addColorStop(1, "#1e1222");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#8b1e3f";
    ctx.fillRect(0, 0, w, 72);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 30px Segoe UI, sans-serif";
    ctx.fillText("HKSYU VR Lab (RHB507) • Projects & Facilities", 36, 47);

    const cards = [
      { title: "Yulan Festival Virtual Museum", desc: "Triangle Pier Yulan 3D Tour & Altar", color: "#d4a63a" },
      { title: "Cheung Chau Jiao Festival", desc: "Bamboo Theatre, Bun Tower & Kirin", color: "#00e5ff" },
      { title: "Ving Tsun Spatial Archive", desc: "Wooden Dummy & Martial Arts VR", color: "#f472b6" },
      { title: "VOTANIC 4-Wall VR CAVE", desc: "Multi-projector stereoscopic room", color: "#34d399" },
    ];

    cards.forEach((c, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 44 + col * 476;
      const y = 112 + row * 206;
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.fillRect(x, y, 452, 178);
      ctx.fillStyle = c.color;
      ctx.fillRect(x, y, 10, 178);
      ctx.font = "bold 28px Segoe UI, sans-serif";
      ctx.fillText(c.title, x + 28, y + 66);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "22px Segoe UI, sans-serif";
      ctx.fillText(c.desc, x + 28, y + 114);
    });
  });
}

/**
 * 4-Quadrant CAVE Atlas (1024x1024, flipY=false) matching vrlab-v2.glb's UV layout:
 *   Top-Right    (512, 0)   -> Screen 1 (Center Wall: User's exact image)
 *   Top-Left     (0,   0)   -> Screen 2 (Left Wall: Generated matching extension)
 *   Bottom-Left  (0,   512) -> Screen 3 (Right Wall: Generated matching extension)
 *   Bottom-Right (512, 512) -> Screen 4 (Floor: Generated matching ground)
 */
export class CaveProjectionCanvas {
  constructor(flipY = false) {
    this.mode = "yulan";
    const size = IS_MOBILE ? 1024 : 2048;
    this.size = size;
    this.half = size / 2;

    this.canvas = document.createElement("canvas");
    this.canvas.width = size;
    this.canvas.height = size;
    this.ctx = this.canvas.getContext("2d");

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.flipY = flipY;
    this.surfaces = [{ texture: this.texture }];

    this.yulanCombinedImg = null;
    this.cheungImg = null;
    this.needsRedraw = true;

    const loadImg = (url, cb) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        cb(img);
        this.needsRedraw = true;
      };
      img.src = url;
    };

    loadImg("./assets/cave/yulan/combined-image.jpg", (img) => {
      this.yulanCombinedImg = img;
    });
    loadImg("./assets/cheung-chau-jiao.png", (img) => {
      this.cheungImg = img;
    });
  }

  setMode(mode) {
    if (this.mode !== mode) {
      this.mode = mode;
      this.needsRedraw = true;
    }
  }

  drawYulan(ctx) {
    if (this.yulanCombinedImg) {
      ctx.drawImage(
        this.yulanCombinedImg,
        0,
        0,
        this.yulanCombinedImg.width,
        this.yulanCombinedImg.height,
        0,
        0,
        this.size,
        this.size
      );
    } else {
      ctx.fillStyle = "#111827";
      ctx.fillRect(0, 0, this.size, this.size);
    }
  }

  drawCheungChau(ctx) {
    // 1. Screen 1 (Center Wall, 512, 0): User's exact Cheung Chau Jiao Festival image
    if (this.cheungImg) {
      ctx.drawImage(this.cheungImg, 0, 0, this.cheungImg.width, this.cheungImg.height, 512, 0, 512, 512);
    }

    const drawCheungPerspective = (ox, oy, isLeft) => {
      // Blue sky
      const sky = ctx.createLinearGradient(0, oy, 0, oy + 290);
      sky.addColorStop(0, "#1d5ec4");
      sky.addColorStop(1, "#7ab4f5");
      ctx.fillStyle = sky;
      ctx.fillRect(ox, oy, 512, 290);

      // Cobblestone plaza ground (angled perspective meeting Screen 1)
      ctx.fillStyle = "#878b92";
      ctx.fillRect(ox, oy + 290, 512, 222);
      for (let i = 0; i < 420; i++) {
        const rx = ox + ((i * 73) % 506);
        const ry = oy + 292 + ((i * 41) % 216);
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.1)" : "rgba(35,38,44,0.14)";
        ctx.fillRect(rx, ry, 10, 6);
      }

      // Perspective Bamboo Scaffolding Grid (from ref-cheung-chau.jpeg)
      ctx.strokeStyle = "#b38e5d";
      ctx.lineWidth = 6;
      const topOuter = oy + 38;
      const topInner = oy + 170;
      const botOuter = oy + 425;
      const botInner = oy + 310;

      // Horizontal bamboo rails
      for (let r = 0; r <= 4; r++) {
        const t = r / 4;
        const yOuter = topOuter + (botOuter - topOuter) * t;
        const yInner = topInner + (botInner - topInner) * t;
        ctx.beginPath();
        ctx.moveTo(ox, isLeft ? yOuter : yInner);
        ctx.lineTo(ox + 512, isLeft ? yInner : yOuter);
        ctx.stroke();
      }
      // Vertical bamboo poles
      for (let c = 0; c <= 6; c++) {
        const u = c / 6;
        const px = ox + u * 512;
        const tTop = isLeft ? topOuter + (topInner - topOuter) * u : topInner + (topOuter - topInner) * u;
        const tBot = isLeft ? botOuter + (botInner - botOuter) * u : botInner + (botOuter - botInner) * u;
        ctx.beginPath();
        ctx.moveTo(px, tTop);
        ctx.lineTo(px, tBot);
        ctx.stroke();
      }

      // Top Red-and-Gold Cheung Chau Flower Plaque Banners (from ref-cheung-chau.jpeg)
      ctx.fillStyle = "#9e1c20";
      ctx.beginPath();
      ctx.moveTo(ox, oy + (isLeft ? 10 : 120));
      ctx.lineTo(ox + 512, oy + (isLeft ? 120 : 10));
      ctx.lineTo(ox + 512, oy + (isLeft ? 195 : 105));
      ctx.lineTo(ox, oy + (isLeft ? 105 : 195));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = "#fef08a";
      ctx.font = "bold 24px Segoe UI, sans-serif";
      ctx.fillText(isLeft ? "神恩浩蕩" : "太平清醮 • 長洲", ox + (isLeft ? 280 : 140), oy + 125);

      // Right Wall white FestiVerse Info Board (from ref-cheung-chau.jpeg)
      if (!isLeft) {
        ctx.fillStyle = "#f1ede4";
        ctx.fillRect(ox + 85, oy + 195, 195, 115);
        ctx.fillStyle = "#1f2937";
        ctx.font = "bold 14px Segoe UI, sans-serif";
        ctx.fillText("太平清醮虛擬元宇宙", ox + 98, oy + 220);
        ctx.font = "11px Segoe UI, sans-serif";
        ctx.fillText("Jiao FestiVerse: Agora × Museum", ox + 98, oy + 240);
      }
    };

    // 2. Screen 2 (Left Wall, 0, 0) & Screen 3 (Right Wall, 0, 512)
    drawCheungPerspective(0, 0, true);
    drawCheungPerspective(0, 512, false);

    // 4. Screen 4 (Floor, 512, 512): Cobblestone plaza floor matching ref-cheung-chau.jpeg
    ctx.fillStyle = "#b7b9bd";
    ctx.fillRect(512, 512, 512, 512);
    for (let i = 0; i < 650; i++) {
      const rx = 512 + ((i * 89) % 500);
      const ry = 512 + ((i * 53) % 500);
      ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.16)" : "rgba(60,65,75,0.14)";
      ctx.fillRect(rx, ry, 12, 9);
    }
    ctx.strokeStyle = "rgba(80, 84, 92, 0.25)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(768, 512);
    ctx.lineTo(768, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(512, 768);
    ctx.lineTo(1024, 768);
    ctx.stroke();
  }

  drawCosmos(ctx, time) {
    const bg = ctx.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, "#040714");
    bg.addColorStop(1, "#0d1630");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 512);
    ctx.fillRect(0, 512, 512, 512);

    const drawWallNodes = (ox, oy, offset) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(ox, oy, 512, 512);
      ctx.clip();
      const cx = ox + 256;
      const cy = oy + 256;
      for (let i = 0; i < 20; i++) {
        const ang = time * 0.35 + i * 0.55 + offset;
        const rad = 45 + ((i * 23) % 190);
        const px = cx + Math.cos(ang) * rad;
        const py = cy + Math.sin(ang * 0.9) * rad * 0.65;
        ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.fillStyle = i % 3 === 0 ? "#00e5ff" : i % 3 === 1 ? "#a78bfa" : "#f472b6";
        ctx.beginPath();
        ctx.arc(px, py, 4 + (i % 4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    drawWallNodes(0, 0, 0.0);
    drawWallNodes(512, 0, 1.4);
    drawWallNodes(0, 512, 2.8);

    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 24px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("ADS DATA UNIVERSE • HKSYU VR LAB", 768, 62);
    ctx.textAlign = "left";

    ctx.fillStyle = "#060b19";
    ctx.fillRect(512, 512, 512, 512);
    ctx.strokeStyle = "rgba(0, 229, 255, 0.32)";
    ctx.lineWidth = 2;
    for (let r = 45; r <= 230; r += 45) {
      ctx.beginPath();
      ctx.arc(768, 768, r + Math.sin(time * 1.5) * 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  update(time) {
    if (this.mode === "cosmos") {
      this.ctx.save();
      this.ctx.scale(this.size / 1024, this.size / 1024);
      this.drawCosmos(this.ctx, time);
      this.ctx.restore();
      this.texture.needsUpdate = true;
      return;
    }
    if (!this.needsRedraw) return;
    this.needsRedraw = false;

    if (this.mode === "yulan") {
      this.drawYulan(this.ctx);
    } else if (this.mode === "cheungchau") {
      this.ctx.save();
      this.ctx.scale(this.size / 1024, this.size / 1024);
      this.drawCheungChau(this.ctx);
      this.ctx.restore();
    }
    this.texture.needsUpdate = true;
  }
}
