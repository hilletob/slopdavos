import * as THREE from 'three/webgpu';
import { QUALITY } from './quality.js';
import { t, getLanguage } from './i18n.js';
import { VEHICLE_SPECS, CAMERA_DEFAULTS } from './vehicle-specs.js';
import { controllerPads, standardPad, snapTurn, rigPose, buttonEdge, XR_BUTTONS } from './xr-controls.js';
import { createWristHud, createHelpCard, padHints } from './xr-hud.js';
import { createXRDom } from './xr-dom.js';

// js/xr.js
// The game in a VR headset (WebXR 'immersive-vr', Meta Quest's browser; js/quality.js's profile 'quest' renders on the
// WebGL 2 backend, the one three.js presents to a headset with). Seen from the player's own eyes: on foot at its eye
// height, in a vehicle from the driver's seat (the 'pov' camera's seat, js/vehicle-specs.js), on the wing in the
// harness. The head looks round freely; the left stick walks the way the head looks (or steers), the right stick turns
// on foot in steps of 30°, its press recenters. The controllers drive the game as one standard gamepad
// (js/xr-controls.js → js/gamepad-controls.js), so every vehicle and action works as it does with a pad.
//
// The rig: a group in the scene for the tracked space's origin, placed every frame where the eye belongs. The camera
// hangs from it only while a frame is drawn (three.js places the eyes relative to the camera's parent, and does so in
// the render itself, so a vehicle's seat and the eyes in it move together without a frame's lag); in between the
// camera is the head's pose in the world, as every system reading camera.position expects. On the rig: the
// controllers, the panel on the left wrist (js/xr-hud.js) and, on the camera, the comfort vignette that narrows the
// view while the view turns or the speed changes.

const NEAR_XR = 0.08;
const FOOT_POV = { forward: 0, eye: CAMERA_DEFAULTS.pov.eye };

export function createXR({ renderer, scene, cameraSystem, controllerManager: cm, actions, colorGrade = null, missionActive = () => false, onPresenting = () => {} }) {
  const xr = renderer.xr;
  xr.enabled = true;
  xr.setReferenceSpaceType('local');
  try { xr.setFramebufferScaleFactor(QUALITY.xrScale || 1); } catch { /* (only before a session) */ }
  xr.setFoveation?.(1);
  // (the eyes' matrices are made to the game's reversed depth before each frame: render())
  xr.cameraAutoUpdate = false;

  const camera = cameraSystem.camera;
  const rig = new THREE.Group();
  rig.name = 'XR rig';
  rig.visible = false;
  scene.add(rig);

  // the head's pose in the rig, from the last frame drawn
  const headLocal = new THREE.Matrix4();
  const headPos = new THREE.Vector3(), headScale = new THREE.Vector3();
  const offset = new THREE.Vector3(); // (what the recentering shifts the rig by, in its own frame)
  const tmpM = new THREE.Matrix4(), tmpV = new THREE.Vector3(), euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const state = {
    presenting: false, session: null, footYaw: 0, seatYaw: 0, seated: null, snap: { armed: true },
    recenterIn: 0, vignette: 0, help: false, helpT: 0, helpPlaced: false, helpEdges: {}, lastYaw: 0, lastSpeed: 0, savedNear: camera.near, person: null,
    expectPos: new THREE.Vector3(), expectQ: new THREE.Quaternion(), override: null
  };

  // --- the controllers: simple shapes, the wrist panel on the left ------------------------------------------------
  const hud = createWristHud();
  const handMat = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.6, metalness: 0.1 });
  for (let i = 0; i < 2; i++) {
    const grip = xr.getControllerGrip(i);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.11, 12), handMat);
    body.rotation.x = Math.PI / 2 - 0.5;
    grip.add(body);
    grip.addEventListener('connected', (e) => { if (e.data?.handedness === 'left') grip.add(hud.mesh); });
    grip.addEventListener('disconnected', () => { if (hud.mesh.parent === grip) grip.remove(hud.mesh); });
    rig.add(grip);
  }

  // --- the page in VR: the missions' dialogs and HUDs on a panel, the right hand's ray as the mouse (js/xr-dom.js) -----
  const dom = createXRDom({
    renderer, rig, camera, glCanvas: renderer.domElement, missionActive, headPose: () => (state.posed ? headLocal : null),
    // (the wrist panel: its left half the controls card, its right half the menu, the toolbar's missions and map)
    extraTargets: [{ mesh: hud.mesh, onPress: (uv) => { if (uv && uv.x < 0.5) { if (!state.helpClosedNow) showHelp(!state.help); } else dom.toggleMenu(); } }]
  });

  // --- the controls card: before the eyes at the start of a session, again from the wrist's "?" --------------------
  const help = createHelpCard();
  rig.add(help.mesh);
  function showHelp(on) {
    state.help = on;
    state.helpT = 0;
    state.helpPlaced = false;
    help.mesh.visible = false; // (shown once it stands before the head: updateHelp)
    if (on) help.draw(getLanguage() === 'en' ? 'en' : 'de');
  }
  function updateHelp(dt, left, right) {
    const edge = buttonEdge(state.helpEdges, 'l', left, XR_BUTTONS.trigger) | buttonEdge(state.helpEdges, 'r', right, XR_BUTTONS.trigger);
    state.helpClosedNow = false;
    if (!state.help) return;
    state.helpT += dt;
    if (!state.helpPlaced && state.posed) {
      headPos.setFromMatrixPosition(headLocal);
      euler.setFromRotationMatrix(headLocal);
      const yaw = euler.y;
      help.mesh.position.set(headPos.x - Math.sin(yaw) * 1.1, headPos.y - 0.1, headPos.z - Math.cos(yaw) * 1.1);
      help.mesh.rotation.set(0, yaw, 0);
      help.mesh.visible = true;
      state.helpPlaced = true;
    }
    // (a trigger closes it; the one that opened it from the wrist is let go of first)
    if (edge && state.helpT > 0.4) { showHelp(false); state.helpClosedNow = true; } // (the wrist's "?" pressed with it: not again)
  }

  // --- the comfort vignette: dark round the edge of the view, its opening narrowing with the motion --------------
  const vignette = buildVignette();
  vignette.position.z = -0.3;
  camera.add(vignette);
  vignette.visible = false;

  // --- the session --------------------------------------------------------------------------------------------------
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'xr-enter';
  button.hidden = true;
  let buttonLabel = 'Play in VR';
  const label = (text) => { buttonLabel = text; button.textContent = t(text); };
  label('Play in VR');
  addEventListener('languagechange', () => label(buttonLabel));
  document.body.append(button);
  navigator.xr?.isSessionSupported?.('immersive-vr').then((ok) => { button.hidden = !ok; }).catch(() => {});
  button.addEventListener('click', async () => {
    if (state.session) { state.session.end(); return; }
    try {
      const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
      await xr.setSession(session);
    } catch (error) {
      console.warn('[xr] no VR session', error);
      label('VR not available');
    }
  });

  xr.addEventListener('sessionstart', () => {
    state.session = xr.getSession();
    state.presenting = true;
    state.posed = false;
    state.seated = null;
    state.footYaw = cm.getActiveEntity().heading + Math.PI; // (looking the way the player faces)
    state.recenterIn = 0.4; // (once the headset reports a pose)
    showHelp(true);
    state.savedNear = camera.near;
    camera.near = NEAR_XR;
    camera.updateProjectionMatrix();
    rig.visible = true;
    vignette.visible = !!QUALITY.xrVignette;
    label('Leave VR');
    xr.getReferenceSpace()?.addEventListener?.('reset', () => { state.recenterIn = 0.1; });
    if (colorGrade?.screenExposure) renderer.toneMappingExposure = colorGrade.screenExposure();
    document.body.classList.add('xr-presenting');
    onPresenting(true);
  });
  xr.addEventListener('sessionend', () => {
    state.session = null;
    state.presenting = false;
    rig.visible = false;
    vignette.visible = false;
    if (camera.parent === rig) rig.remove(camera);
    camera.near = state.savedNear;
    camera.updateProjectionMatrix();
    cameraSystem.setCameraPreset(cameraSystem.activePresetId, true);
    cameraSystem.onResize(window.innerWidth, window.innerHeight);
    cm.setDirectionalSteering(cameraSystem.activePresetId === 'topdown');
    showPerson(false);
    dom.end();
    showHelp(false);
    state.override = null;
    renderer.toneMappingExposure = 1;
    label('Play in VR');
    document.body.classList.remove('xr-presenting');
    onPresenting(false);
  });

  // --- input --------------------------------------------------------------------------------------------------------
  const pads = () => controllerPads(state.session?.inputSources);
  const seatedNow = () => cm.activeMode !== 'person' || !!cm.paragliding;
  /** The standard pad js/gamepad-controls.js reads (null: no controllers) */
  function pad() {
    if (!state.presenting) return null;
    const p = pads();
    if (!p.left && !p.right) return null;
    let walkDir = null;
    if (!seatedNow()) {
      tmpV.set(0, 0, -1).applyQuaternion(camera.quaternion);
      // (straight up or down there is no way on the ground: the rig's own)
      if (Number.isFinite(tmpV.x) && Number.isFinite(tmpV.z) && Math.hypot(tmpV.x, tmpV.z) > 0.05) walkDir = { fx: tmpV.x, fz: tmpV.z };
      else walkDir = { fx: -Math.sin(state.footYaw), fz: -Math.cos(state.footYaw) };
    }
    const pad = standardPad(p, walkDir);
    // (the ray on the page: the trigger clicks and the right stick scrolls there, they don't drive)
    if (dom.capturing) for (const i of [7, 12, 13]) pad.buttons[i] = { pressed: false, value: 0 };
    return pad;
  }
  /** What js/gamepad-controls.js takes for the camera: in VR the head looks, the right stick's press recenters */
  const padCamera = { applyGamepadInput() {}, resetOrbit() { state.recenterIn = 0.01; } };

  // --- each frame ---------------------------------------------------------------------------------------------------
  /** Before the controllers move: the snap turn, the left stick's way, a recentering's moment */
  function update(dt) {
    if (!state.presenting) return;
    const seated = seatedNow();
    if (seated !== state.seated) {
      // getting in: the seat faces where the head looks (the recentering below); getting out: on as the seat faced
      if (state.seated === true) state.footYaw = state.lastYaw; // (the seat's last yaw: the walker may face elsewhere)
      if (seated) state.recenterIn = Math.max(state.recenterIn, 0.01);
      else offset.set(0, 0, 0);
      state.seated = seated;
    }
    cm.setDirectionalSteering(!seated);
    const { left, right } = pads();
    updateHelp(dt, left, right);
    dom.update(dt, right);
    if (!seated) state.footYaw += snapTurn(state.snap, right);
    if (state.recenterIn > 0) {
      state.recenterIn -= dt;
      if (state.recenterIn <= 0) recenter();
    }
  }

  /** The head back to the seat (or the player's eye) and the view straight ahead of it */
  function recenter() {
    headPos.setFromMatrixPosition(headLocal);
    euler.setFromRotationMatrix(headLocal);
    if (state.seated) state.seatYaw -= euler.y;
    else state.footYaw -= euler.y;
    // (the head's place in the tracked space is kept as it is: the rig shifts by it, in its own frame, so that the eye
    // stands over the seat whichever way the rig now faces)
    offset.set(-headPos.x, -headPos.y, -headPos.z);
    if (!state.seated) offset.y = 0; // (on foot the head's own height counts: crouch and you see lower)
  }

  /** In place of js/cameras.js's presets while presenting: the rig at the eye, the camera at the head */
  function place(entity, dt) {
    const seated = state.seated ?? seatedNow();
    const pov = seated ? (VEHICLE_SPECS[entity.type]?.camera?.pov ?? CAMERA_DEFAULTS.pov) : FOOT_POV;
    const pose = rigPose(entity, pov, { seated, yaw: seated ? state.seatYaw : state.footYaw });
    rig.position.set(pose.x, pose.y, pose.z);
    rig.rotation.set(0, pose.yaw, 0);
    rig.position.add(tmpV.copy(offset).applyAxisAngle(THREE.Object3D.DEFAULT_UP, pose.yaw));
    rig.updateMatrixWorld(true);
    // the head where it will be drawn this frame (the pose of the last one, carried with the rig)
    tmpM.multiplyMatrices(rig.matrixWorld, headLocal);
    tmpM.decompose(camera.position, camera.quaternion, headScale);
    camera.updateMatrix();
    camera.updateMatrixWorld();
    state.expectPos.copy(camera.position);
    state.expectQ.copy(camera.quaternion);
    cameraSystem.currentPos.copy(camera.position);
    tmpV.set(0, 0, -20).applyQuaternion(camera.quaternion).add(camera.position);
    cameraSystem.currentLookAt.copy(tmpV);
    showPerson(seated);
    // the vignette: the view's turn (seated: with the vehicle) and the change of speed
    const yawRate = Math.abs(angleDiff(pose.yaw, state.lastYaw)) / Math.max(dt, 1e-3);
    const accel = Math.abs(Math.abs(entity.speed || 0) - state.lastSpeed) / Math.max(dt, 1e-3);
    state.lastYaw = pose.yaw;
    state.lastSpeed = Math.abs(entity.speed || 0);
    const target = Math.min(1, Math.max(0, (yawRate - 0.35) * 0.45) + Math.max(0, (accel - 1.5) * 0.08) + (seated ? 0 : Math.min(0.35, state.lastSpeed * 0.06)));
    state.vignette += (target - state.vignette) * Math.min(1, dt * (target > state.vignette ? 10 : 3));
    vignette.material.opacity = state.vignette;
    vignette.visible = !!QUALITY.xrVignette && state.vignette > 0.02;
  }

  /** The frame drawn to both eyes: no post-processing chain (bloom, reflections, the screen's grade) in VR */
  function render() {
    if (colorGrade?.screenExposure) renderer.toneMappingExposure = colorGrade.screenExposure();
    missionCamera();
    // (the flat camera's lens, which XR replaces while it draws: put back after, for the missions' pointer aim)
    const fov = camera.fov, aspect = camera.aspect;
    rig.add(camera);
    rig.updateMatrixWorld(true);
    try {
      xr.updateCamera(camera);
      // The headset's projections are made for a depth of −1..1, near to far; the game draws with a reversed depth
      // buffer (0..1, far to near: the Alps 90 km off, js/main.js), which three.js applies only outside XR. Each eye's
      // matrix (and their union, which culls) turned to it as three.js's own makePerspective would build it
      if (renderer.reversedDepthBuffer) {
        const both = xr.getCamera();
        toReversedDepth(both);
        for (const eye of both.cameras) toReversedDepth(eye);
      }
      renderer.render(scene, camera);
      // the head's pose in the rig for the next frame (a frame without a pose, before the headset tracks: the last)
      tmpM.copy(rig.matrixWorld).invert().multiply(camera.matrixWorld);
      if (validPose(tmpM)) { headLocal.copy(tmpM); state.posed = true; }
    } finally {
      // the camera loose again, with the head's pose in the world
      rig.remove(camera);
      tmpM.multiplyMatrices(rig.matrixWorld, headLocal);
      tmpM.decompose(camera.position, camera.quaternion, headScale);
      camera.updateMatrix();
      camera.updateMatrixWorld();
      camera.fov = fov;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
  }

  // A mission that places the camera itself (a bar's counter, a cab, a game's table: js/missions*.js, after the game's
  // camera) moves the rig there instead: the eye where its camera stands, facing its way, the head free to look about
  // (its turn and its lean from that moment on count; the mission's pitch and roll are left to the head)
  function missionCamera() {
    const moved = camera.position.distanceToSquared(state.expectPos) > 1e-4 || 1 - Math.abs(camera.quaternion.dot(state.expectQ)) > 1e-6;
    if (!moved) { state.override = null; return; }
    if (!state.override) {
      headPos.setFromMatrixPosition(headLocal);
      euler.setFromRotationMatrix(headLocal);
      state.override = { pos: headPos.clone(), yaw: euler.y };
    }
    euler.setFromQuaternion(camera.quaternion);
    const yaw = euler.y - state.override.yaw;
    rig.rotation.set(0, yaw, 0);
    rig.position.copy(camera.position).sub(tmpV.copy(state.override.pos).applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw));
    rig.updateMatrixWorld(true);
  }

  /** The wrist panel, on the HUD's beat (js/main.js) */
  function updateHud(info) {
    if (!state.presenting) return;
    hud.draw({ ...info, hints: padHints(actions, t), menu: `☰ ${t(dom.menuOpen ? 'Close' : 'Menu')}`, help: `? ${t('Help')}` });
  }

  // the player's own figure: not seen from inside its head on foot (the wing's pilot is seen sitting); what the game
  // does with it otherwise (hidden in a vehicle) is left alone, and it comes back as it was
  function showPerson(seated) {
    const p = cm.entities?.person;
    if (!p?.mesh) return;
    const hide = state.presenting && cm.activeMode === 'person' && !seated;
    if (hide && state.person === null) {
      // (the figure itself is the crowd's skinned mesh, in the scene apart from the entity's group: js/controllers.js)
      const parts = [p.mesh, ...(p.crowd?.meshes || [])];
      state.person = parts.map((o) => [o, o.visible]);
      for (const o of parts) o.visible = false;
    } else if (!hide && state.person !== null) {
      // (got into a vehicle: js/gta.js hides the walker itself, and that stays)
      if (!p.hidden) for (const [o, visible] of state.person) o.visible = visible;
      else for (const [o, visible] of state.person) if (o !== p.mesh) o.visible = visible;
      state.person = null;
    }
  }

  return {
    get presenting() { return state.presenting; },
    get helpShown() { return state.help; },
    showHelp,
    get missionCamera() { return !!state.override; }, // (a mission placing the camera: the rig there)
    pad, padCamera, update, place, render, updateHud, recenter, rig, dom,
    get button() { return button; }
  };
}

// A WebGL projection (clip z from −w at the near plane to +w at the far one) to the reversed depth (z from w to 0):
// its third row becomes half the fourth less the third. Only once: a reversed matrix has a positive e[10]
function toReversedDepth(camera) {
  const e = camera.projectionMatrix.elements;
  if (!(e[10] < 0)) return;
  for (let c = 0; c < 4; c++) e[c * 4 + 2] = 0.5 * (e[c * 4 + 3] - e[c * 4 + 2]);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera._reversedDepth = true; // (three.js's flag, read by its frustum culling)
}

// (a pose matrix: finite, a rotation without scale; the zeros of a frame without tracking are not)
function validPose(m) {
  const e = m.elements;
  for (let i = 0; i < 16; i++) if (!Number.isFinite(e[i])) return false;
  return Math.abs(m.determinant() - 1) < 0.01;
}

const angleDiff = (a, b) => { let d = a - b; d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2; return d; };

function buildVignette() {
  // (clear in the middle, black at the rim, on a plane 0.3 m before the eyes: ~36° open, black from ~59° out)
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.22, size / 2, size / 2, size * 0.5);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.name = 'XR comfort vignette';
  mesh.renderOrder = 20;
  mesh.frustumCulled = false;
  return mesh;
}
