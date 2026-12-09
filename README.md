# HKSYU VR Lab (Room RHB507) — Interactive 3D Web Game

A zero-build, browser-ready 3D WebGL interactive web game built with **Three.js** for embedding directly into a website. Visitors can walk inside **Hong Kong Shue Yan University's Virtual Reality Laboratory (Room RHB507)** and interact with its signature facilities.

## Features Inside Room RHB507
1. **Walk-in VR CAVE System**: Step inside the 3-wall + floor projection room and switch live animated CAVE projections (*HK Heritage Tour*, *Braemar Hill Topo*, *ADS Data Universe*).
2. **VR Headset & Spatial Calibration Arena**: Put on the virtual HMD to launch a timed 30-second 3D orb calibration mini-game inside the 4m × 4m tracking grid.
3. **Unity → WebGL Dev Workstations & Server Rack**: Inspect the WebGL export pipeline and toggle the holographic shader preview.
4. **3D Virtual Asset Library Pedestal**: Cycle between 3D digital assets (*HK Heritage Lantern*, *HKSYU XR Sensor Drone*, *ADS Neural Data Knot*) and toggle wireframe mode.
5. **Seminar & Lab Info Kiosk**: View HKSYU program info and lab details (customizable in `src/config.js`).
6. **Lab Passport & Quick Zone Map (`Tab`)**: Collect all 5 facility stamps or teleport directly between stations.
7. **Dual Control Modes + Mobile Touch Support**: Supports both **FPS Pointer Lock** (`WASD` + mouse) and **Click & Drag** mode (ideal for `<iframe>` embeds and mobile devices).

## How to Put It on Your Website
Because this project uses standard ES Modules (`index.html`, `styles.css`, `src/*.js`), **no build step is required**:

1. Upload the entire `hksyu-vr-lab-game/` folder to your web server (e.g., `/vr-lab/`).
2. Either link visitors directly to `/vr-lab/index.html`, or embed it in any page using an `<iframe>`:
   ```html
   <iframe
     src="/vr-lab/index.html"
     title="HKSYU VR Lab Interactive 3D Explorer"
     style="width: 100%; height: 640px; border: 0; border-radius: 16px;"
     allowfullscreen
   ></iframe>
   ```
3. Customize the booking link, lab title, or default look mode in `src/config.js`.
4. (Optional) Listen for visitor progress events in your parent page via `window.addEventListener("message", ...)` — see `embed-demo.html` for a working example.

## Local Preview
ES modules require serving over HTTP (not `file://`). You can preview locally with any static server, e.g.:
- VS Code **Live Server** extension (`index.html` or `embed-demo.html`)
- `npx serve .` or `python -m http.server 8080`
