import * as THREE from 'three';
import { RiggedHumanHands } from './realisticHands.js';

/**
 * First-Person 3D Soprano Recorder + Articulated Hands + Back Thumb-Hole PiP View
 *
 * Coordinate convention:
 *   Recorder lies along the Z axis, pointing away from the player (mouthpiece at +Z near player,
 *   footjoint at -Z away from player), tilted gently downward in a natural first-person playing angle.
 *   Left hand holds upper holes (0 back thumb, 1-3 top); Right hand holds lower holes (4-7 top).
 *   Colors match Hong Kong Primary Music textbook:
 *     Left hand markers:  Indigo/Purple (#7c5cff)
 *     Right hand markers: Warm Coral (#f06449)
 *     Half-hole (0.5):    Amber (#f59e0b)
 *     Transition pulse:   Mint/Emerald highlight when a finger changes state!
 */

const LEFT_COLOR = 0x7c5cff;
const RIGHT_COLOR = 0xf06449;
const HALF_COLOR = 0xf59e0b;
const OPEN_RING_COLOR = 0xfef3c7;
const CHANGE_PULSE_COLOR = 0x10b981;

// Z positions along the recorder barrel (mouthpiece at +4.2, foot at -4.2)
const HOLE_Z = [
  1.65,   // 0: Thumb (back, y < 0)
  1.45,   // 1: Left Index
  0.72,   // 2: Left Middle
  0.00,   // 3: Left Ring
  -0.88,  // 4: Right Index
  -1.58,  // 5: Right Middle
  -2.26,  // 6: Right Ring
  -3.02,  // 7: Right Pinky (slightly offset to the right)
];

const HOLE_X = [0, 0, 0, 0, 0, 0, 0, 0.08];

export class Recorder3DScene {
  constructor(mainCanvas, pipCanvas, { onHoleClick } = {}) {
    this.mainCanvas = mainCanvas;
    this.pipCanvas = pipCanvas;
    this.onHoleClick = onHoleClick;

    this.targetHoles = [1, 1, 1, 1, 0, 0, 0, 0]; // Default G
    this.currentHoles = [...this.targetHoles];
    this.changedFlags = new Array(8).fill(0); // Decay timer 1 -> 0 for transition highlight
    this.isBlowing = false;
    this.transparentBack = false;
    this.pipZoomed = false;

    // Camera orbit offsets (first-person default with subtle 3D depth slant)
    this.orbitYaw = -0.11;
    this.orbitPitch = 0;
    this.isDragging = false;
    this.lastPointer = { x: 0, y: 0 };

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.clickableMeshes = [];

    this._initScene();
    this._buildRecorder();
    this._buildHands();
    this._buildAirflowParticles();
    this._bindEvents();
    this._startLoop();
  }

  _initScene() {
    this.scene = new THREE.Scene();

    // Warm Taiko festival cream backdrop with gentle depth fog
    this.scene.background = new THREE.Color(0xfff7df);
    this.scene.fog = new THREE.Fog(0xfff7df, 11, 24);

    // Main First-Person Camera
    const rect = this.mainCanvas.getBoundingClientRect();
    const w = Math.max(rect.width, 320);
    const h = Math.max(rect.height, 240);

    this.camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 100);
    this._applyCameraPose();

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.mainCanvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    // PiP Back-View Camera (looking up at the underside thumb hole 0)
    this.pipCamera = new THREE.PerspectiveCamera(34, 1.35, 0.1, 50);
    this._applyPipCameraPose();

    this.pipRenderer = new THREE.WebGLRenderer({
      canvas: this.pipCanvas,
      antialias: true,
      alpha: false,
    });
    this.pipRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.pipRenderer.setSize(220, 162, false);
    this.pipRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.pipRenderer.toneMappingExposure = 1.05;

    // Warm studio lighting
    const hemi = new THREE.HemisphereLight(0xfffdf7, 0xd8cbb8, 1.15);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff6e8, 1.45);
    keyLight.position.set(3.5, 8, 5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 25;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.65);
    rimLight.position.set(-4, 3, -5);
    this.scene.add(rimLight);

    // Underside fill light so PiP thumb view is always bright & crisp
    const underLight = new THREE.DirectionalLight(0xfff8eb, 0.9);
    underLight.position.set(0.5, -5, 2);
    this.scene.add(underLight);

    // Large seamless shadow-catching floor blended with background fog
    const floorGeo = new THREE.PlaneGeometry(80, 80);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.12 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -3.4;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Root group tilted slightly downward like holding a real recorder
    this.recorderGroup = new THREE.Group();
    this.recorderGroup.rotation.x = 0.24; // Slight natural downward slant away from player
    this.scene.add(this.recorderGroup);

    if (typeof ResizeObserver !== 'undefined' && this.mainCanvas.parentElement) {
      this._ro = new ResizeObserver(() => this.resize());
      this._ro.observe(this.mainCanvas.parentElement);
    }
  }

  _buildRecorder() {
    // Classic warm pearl-ivory Yamaha YRS-23 style school soprano recorder
    this.bodyMat = new THREE.MeshStandardMaterial({
      color: 0xfaf0dc, // Authentic warm ivory ABS/maple
      roughness: 0.26,
      metalness: 0.04,
      transparent: false,
      opacity: 1.0,
    });

    this.creamTrimMat = new THREE.MeshStandardMaterial({
      color: 0xfff8eb, // Subtle lighter ivory decorative rings
      roughness: 0.22,
      metalness: 0.05,
    });

    this.woodAccentMat = new THREE.MeshStandardMaterial({
      color: 0x6b4423, // Delicate walnut/rosewood accent grooves
      roughness: 0.35,
      metalness: 0.06,
    });

    this.darkInsideMat = new THREE.MeshStandardMaterial({
      color: 0x1a110b,
      roughness: 0.92,
    });

    // Authentic Soprano Recorder turned profile (LatheGeometry rotated +90 deg on X so lathe Y -> +Z)
    // -Z (-4.28) = Flared Baroque Footjoint Bell (away from player)
    // +Z (+4.65) = Tapered Mouthpiece Beak (closest to player)
    const profile = [
      // Hollow inner bore at footjoint bell (-Z end)
      new THREE.Vector2(0.001, -3.75),
      new THREE.Vector2(0.175, -3.75),
      new THREE.Vector2(0.205, -4.24),
      // Rounded bell rim flaring cleanly outward
      new THREE.Vector2(0.365, -4.28),
      new THREE.Vector2(0.415, -4.22),
      new THREE.Vector2(0.405, -4.12),
      new THREE.Vector2(0.355, -3.92),
      new THREE.Vector2(0.312, -3.72),
      // Footjoint decorative bead & collar
      new THREE.Vector2(0.302, -3.60),
      new THREE.Vector2(0.332, -3.52),
      new THREE.Vector2(0.332, -3.45),
      new THREE.Vector2(0.292, -3.38),
      // Footjoint hole 7 zone (z = -3.02)
      new THREE.Vector2(0.286, -3.10),
      // Middle-to-foot joint subtle turned collar (z = -2.62)
      new THREE.Vector2(0.290, -2.72),
      new THREE.Vector2(0.318, -2.64),
      new THREE.Vector2(0.318, -2.58),
      new THREE.Vector2(0.292, -2.50),
      // Main middle body conical taper matching tone-hole surface (z = -2.3 to +1.7)
      new THREE.Vector2(0.295, -2.26),
      new THREE.Vector2(0.310, 0.00),
      new THREE.Vector2(0.324, 1.70),
      new THREE.Vector2(0.330, 2.24),
      // Headjoint-to-middle turned collar (z = +2.42)
      new THREE.Vector2(0.362, 2.34),
      new THREE.Vector2(0.368, 2.42),
      new THREE.Vector2(0.360, 2.52),
      new THREE.Vector2(0.342, 2.60),
      // Headjoint barrel around labium window
      new THREE.Vector2(0.340, 3.55),
      // Graceful mouthpiece beak taper toward player
      new THREE.Vector2(0.320, 3.92),
      new THREE.Vector2(0.275, 4.28),
      new THREE.Vector2(0.215, 4.55),
      new THREE.Vector2(0.155, 4.66),
      new THREE.Vector2(0.001, 4.68),
    ];

    const latheGeo = new THREE.LatheGeometry(profile, 48);
    latheGeo.rotateX(Math.PI / 2);
    this.barrelMesh = new THREE.Mesh(latheGeo, this.bodyMat);
    this.barrelMesh.castShadow = true;
    this.barrelMesh.receiveShadow = true;
    this.recorderGroup.add(this.barrelMesh);

    // Subtle decorative turned joint trim rings (flush & refined, not oversized donuts)
    [
      { z: 2.42, r: 0.366, tube: 0.016, mat: this.creamTrimMat },
      { z: 2.31, r: 0.344, tube: 0.011, mat: this.woodAccentMat },
      { z: -2.61, r: 0.316, tube: 0.015, mat: this.creamTrimMat },
      { z: -2.71, r: 0.294, tube: 0.010, mat: this.woodAccentMat },
      { z: -3.49, r: 0.330, tube: 0.015, mat: this.creamTrimMat },
    ].forEach(({ z, r, tube, mat }) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 14, 42), mat);
      ring.position.z = z;
      this.recorderGroup.add(ring);
    });

    // Authentic Labium (fipple window + beveled windway ramp on top of headjoint)
    const windowGroup = new THREE.Group();
    windowGroup.position.set(0, 0.315, 3.18);
    const windowSlot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.07, 0.24), this.darkInsideMat);
    windowSlot.position.set(0, 0.01, 0.06);
    windowGroup.add(windowSlot);
    const rampGeo = new THREE.BoxGeometry(0.17, 0.04, 0.24);
    const rampMesh = new THREE.Mesh(rampGeo, this.bodyMat);
    rampMesh.position.set(0, 0.01, -0.12);
    rampMesh.rotation.x = 0.26;
    windowGroup.add(rampMesh);
    this.recorderGroup.add(windowGroup);

    // Build tone holes 0-7 + interactive indicator rings + numbered badges
    this.holeRings = [];
    this.holeFills = [];
    this.holeHalfFills = [];
    this.holePulseRings = [];

    for (let i = 0; i < 8; i++) {
      const isThumb = i === 0;
      const isLeft = i <= 3;
      const z = HOLE_Z[i];
      const x = HOLE_X[i];
      // Barrel radius tapers gently from 0.34 (+Z) to 0.28 (-Z)
      const t = (z + 3.7) / 7.6;
      const r = 0.28 + t * 0.06;
      const y = isThumb ? -r - 0.008 : r + 0.008;

      const holeGroup = new THREE.Group();
      holeGroup.position.set(x, y, z);
      holeGroup.rotation.x = isThumb ? Math.PI / 2 : -Math.PI / 2;
      this.recorderGroup.add(holeGroup);

      // Dark bore opening
      const boreGeo = new THREE.CircleGeometry(0.105, 24);
      const boreMesh = new THREE.Mesh(boreGeo, this.darkInsideMat);
      boreMesh.userData = { holeIndex: i };
      holeGroup.add(boreMesh);
      this.clickableMeshes.push(boreMesh);

      // Colored fill disc (visible when hole is closed)
      const fillMat = new THREE.MeshBasicMaterial({
        color: isLeft ? LEFT_COLOR : RIGHT_COLOR,
        transparent: true,
        opacity: 0.92,
      });
      const fillMesh = new THREE.Mesh(new THREE.CircleGeometry(0.115, 24), fillMat);
      fillMesh.position.z = 0.005;
      fillMesh.userData = { holeIndex: i };
      holeGroup.add(fillMesh);
      this.holeFills.push(fillMesh);
      this.clickableMeshes.push(fillMesh);

      // Half-hole crescent (for pinched thumb hole 0.5)
      const halfMat = new THREE.MeshBasicMaterial({
        color: HALF_COLOR,
        transparent: true,
        opacity: 0.95,
      });
      const halfMesh = new THREE.Mesh(new THREE.CircleGeometry(0.115, 24, 0, Math.PI), halfMat);
      halfMesh.position.z = 0.008;
      halfMesh.visible = false;
      holeGroup.add(halfMesh);
      this.holeHalfFills.push(halfMesh);

      // Outer collar ring
      const ringMat = new THREE.MeshBasicMaterial({
        color: isLeft ? LEFT_COLOR : RIGHT_COLOR,
        side: THREE.DoubleSide,
      });
      const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.155, 28), ringMat);
      ringMesh.position.z = 0.01;
      ringMesh.userData = { holeIndex: i };
      holeGroup.add(ringMesh);
      this.holeRings.push(ringMesh);
      this.clickableMeshes.push(ringMesh);

      // Transition pulse ring (flashes emerald when finger changes!)
      const pulseMat = new THREE.MeshBasicMaterial({
        color: CHANGE_PULSE_COLOR,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      });
      const pulseMesh = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.24, 28), pulseMat);
      pulseMesh.position.z = 0.012;
      holeGroup.add(pulseMesh);
      this.holePulseRings.push(pulseMesh);

      // Crisp floating number sprite beside each hole
      const numSprite = this._createNumberSprite(String(i), isLeft ? '#5b3df5' : '#d9482e');
      if (isThumb) {
        numSprite.position.set(0.32, 0, 0.06);
      } else {
        numSprite.position.set(isLeft ? -0.34 : 0.34, 0, 0.05);
      }
      numSprite.scale.set(0.28, 0.28, 1);
      holeGroup.add(numSprite);
    }
  }

  _createNumberSprite(text, bgHex) {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 96;
    const ctx = c.getContext('2d');
    ctx.beginPath();
    ctx.arc(48, 48, 38, 0, Math.PI * 2);
    ctx.fillStyle = bgHex;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 48, 50);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false });
    return new THREE.Sprite(mat);
  }

  _buildHands() {
    this.riggedHands = new RiggedHumanHands(this.recorderGroup);
  }

  _buildAirflowParticles() {
    // Gentle visible breath mist near the labium window when blowing
    const count = 22;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 0.18;
      positions[i * 3 + 1] = 0.34 + Math.random() * 0.5;
      positions[i * 3 + 2] = 3.15 - Math.random() * 0.8;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0x38bdf8,
      size: 0.085,
      transparent: true,
      opacity: 0,
    });
    this.airflowPoints = new THREE.Points(geo, mat);
    this.recorderGroup.add(this.airflowPoints);
  }

  _applyCameraPose() {
    // Player's first-person POV looking slightly down along the recorder
    const baseRadius = 7.4;
    const yaw = this.orbitYaw;
    const pitch = THREE.MathUtils.clamp(0.68 + this.orbitPitch, 0.18, 1.38);

    const x = Math.sin(yaw) * Math.cos(pitch) * baseRadius;
    const y = Math.sin(pitch) * baseRadius + 0.65;
    const z = Math.cos(yaw) * Math.cos(pitch) * baseRadius + 1.45;

    this.camera.position.set(x, y, z);
    this.camera.lookAt(0, -0.35, -0.85);
  }

  _applyPipCameraPose() {
    // Looking up at the back thumb hole (0) from underneath (world pos of hole 0 is ~(0, -0.70, 1.52))
    if (this.pipZoomed) {
      this.pipCamera.position.set(-0.32, -1.92, 2.24);
      this.pipCamera.lookAt(0, -0.66, 1.52);
    } else {
      this.pipCamera.position.set(-0.52, -2.58, 2.86);
      this.pipCamera.lookAt(0, -0.62, 1.48);
    }
  }

  setFingering(holes, highlightDiff = true) {
    for (let i = 0; i < 8; i++) {
      const nextVal = holes[i] ?? 0;
      if (highlightDiff && Math.abs(nextVal - this.targetHoles[i]) > 0.05) {
        this.changedFlags[i] = 1.0; // Trigger emerald transition pulse
      }
      this.targetHoles[i] = nextVal;
    }
  }

  setBlowing(blowing) {
    this.isBlowing = blowing;
  }

  setTransparentBack(enabled) {
    this.transparentBack = enabled;
    this.bodyMat.transparent = enabled;
    this.bodyMat.opacity = enabled ? 0.52 : 1.0;
    this.bodyMat.needsUpdate = true;
  }

  setPipZoomed(zoomed) {
    this.pipZoomed = zoomed;
    this._applyPipCameraPose();
  }

  resetView() {
    this.orbitYaw = -0.11;
    this.orbitPitch = 0;
    this._applyCameraPose();
  }

  resize() {
    const rect = this.mainCanvas.parentElement?.getBoundingClientRect();
    if (rect && rect.width >= 10 && rect.height >= 10) {
      const aspect = rect.width / rect.height;
      this.camera.aspect = aspect;
      // Gently widen vertical FOV on narrow portrait viewports so both hands stay fully framed
      this.camera.fov = aspect < 1.15
        ? Math.min(52, 38 / Math.max(0.73, aspect * 0.92))
        : 38;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(rect.width, rect.height, false);
    }

    const pipRect = this.pipCanvas?.getBoundingClientRect();
    if (pipRect && pipRect.width >= 10 && pipRect.height >= 10) {
      this.pipCamera.aspect = pipRect.width / pipRect.height;
      this.pipCamera.updateProjectionMatrix();
      this.pipRenderer.setSize(pipRect.width, pipRect.height, false);
    }
  }

  _bindEvents() {
    let downPos = { x: 0, y: 0 };

    const onPointerDown = (e) => {
      this.isDragging = true;
      downPos = { x: e.clientX, y: e.clientY };
      this.lastPointer = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this.orbitYaw = THREE.MathUtils.clamp(this.orbitYaw - dx * 0.006, -1.15, 1.15);
      this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + dy * 0.005, -0.45, 0.55);
      this._applyCameraPose();
    };

    const onPointerUp = (e) => {
      if (!this.isDragging) return;
      this.isDragging = false;
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      const tapLimit = e.pointerType === 'touch' ? 15 : 7;
      if (dist < tapLimit && this.onHoleClick) {
        const rect = this.mainCanvas.getBoundingClientRect();
        this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const hits = this.raycaster.intersectObjects(this.clickableMeshes, false);
        if (hits.length > 0) {
          const idx = hits[0].object.userData?.holeIndex;
          if (typeof idx === 'number') this.onHoleClick(idx);
        }
      }
    };

    this.mainCanvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', () => { this.isDragging = false; });
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 120));

    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(() => this.resize());
      if (this.mainCanvas.parentElement) this._ro.observe(this.mainCanvas.parentElement);
      if (this.pipCanvas) this._ro.observe(this.pipCanvas);
    }
  }

  _startLoop() {
    const clock = new THREE.Clock();

    const tick = () => {
      this._rafId = requestAnimationFrame(tick);
      const dt = Math.min(clock.getDelta(), 0.05);
      const pressLerp = Math.min(1, dt * 18);
      const liftLerp = Math.min(1, dt * 13);

      for (let i = 0; i < 8; i++) {
        // Crisp downward finger press, graceful cushioned finger release
        const delta = this.targetHoles[i] - this.currentHoles[i];
        this.currentHoles[i] += delta * (delta > 0 ? pressLerp : liftLerp);
        const val = this.currentHoles[i];
        const target = this.targetHoles[i];
        const isLeft = i <= 3;

        // Update hole fill & ring visuals
        const isHalf = Math.abs(target - 0.5) < 0.1;
        this.holeFills[i].visible = !isHalf && val > 0.2;
        this.holeFills[i].material.opacity = THREE.MathUtils.clamp(val, 0, 1) * 0.92;
        this.holeHalfFills[i].visible = isHalf;

        const baseColor = isHalf
          ? HALF_COLOR
          : (isLeft ? LEFT_COLOR : RIGHT_COLOR);
        this.holeRings[i].material.color.setHex(val > 0.15 ? baseColor : OPEN_RING_COLOR);

        // Transition pulse ring decay
        if (this.changedFlags[i] > 0.01) {
          this.changedFlags[i] = Math.max(0, this.changedFlags[i] - dt * 1.45);
          const p = this.changedFlags[i];
          this.holePulseRings[i].material.opacity = p * 0.9;
          const s = 1 + (1 - p) * 0.45;
          this.holePulseRings[i].scale.set(s, s, 1);
        } else {
          this.holePulseRings[i].material.opacity = 0;
        }
      }

      // Drive the genuine 25-bone anatomical human hand skeletons
      if (this.riggedHands) {
        this.riggedHands.update(this.currentHoles, this.targetHoles, dt, this.isBlowing);
      }

      // Animate breath mist when blowing
      const airMat = this.airflowPoints.material;
      const targetAirOpacity = this.isBlowing ? 0.72 : 0;
      airMat.opacity += (targetAirOpacity - airMat.opacity) * Math.min(1, dt * 10);
      if (airMat.opacity > 0.02) {
        const pos = this.airflowPoints.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          let y = pos.getY(i) + dt * 0.95;
          let z = pos.getZ(i) - dt * 0.65;
          if (y > 1.05) {
            y = 0.32;
            z = 3.15;
          }
          pos.setY(i, y);
          pos.setZ(i, z);
        }
        pos.needsUpdate = true;
      }

      this.renderer.render(this.scene, this.camera);
      this.pipRenderer.render(this.scene, this.pipCamera);
    };

    tick();
  }
}
