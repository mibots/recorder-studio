import * as THREE from 'three';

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

    // Camera orbit offsets (first-person default)
    this.orbitYaw = 0;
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

    // Warm studio seamless backdrop with gentle depth fog
    this.scene.background = new THREE.Color(0xf6f1e7);
    this.scene.fog = new THREE.Fog(0xf6f1e7, 11, 24);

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
    // Classic cream & dark-brown Yamaha-style school soprano recorder
    this.bodyMat = new THREE.MeshStandardMaterial({
      color: 0xf7ebd6, // Warm ivory cream
      roughness: 0.32,
      metalness: 0.04,
      transparent: false,
      opacity: 1.0,
    });

    this.woodAccentMat = new THREE.MeshStandardMaterial({
      color: 0x5c3a21, // Warm rosewood brown rings & beak
      roughness: 0.36,
      metalness: 0.06,
    });

    this.darkInsideMat = new THREE.MeshStandardMaterial({
      color: 0x1e140e,
      roughness: 0.9,
    });

    // Main barrel (oriented along Z by rotating cylinder on X)
    const barrelGeo = new THREE.CylinderGeometry(0.28, 0.34, 7.6, 36);
    barrelGeo.rotateX(Math.PI / 2);
    this.barrelMesh = new THREE.Mesh(barrelGeo, this.bodyMat);
    this.barrelMesh.position.z = 0.1;
    this.barrelMesh.castShadow = true;
    this.barrelMesh.receiveShadow = true;
    this.recorderGroup.add(this.barrelMesh);

    // Headjoint mouthpiece beak (+Z end, closest to player)
    const headGeo = new THREE.CylinderGeometry(0.34, 0.29, 1.4, 32);
    headGeo.rotateX(Math.PI / 2);
    const headMesh = new THREE.Mesh(headGeo, this.woodAccentMat);
    headMesh.position.z = 4.25;
    headMesh.castShadow = true;
    this.recorderGroup.add(headMesh);

    // Labium (fipple window) on top of headjoint
    const windowGeo = new THREE.BoxGeometry(0.22, 0.14, 0.38);
    const windowMesh = new THREE.Mesh(windowGeo, this.darkInsideMat);
    windowMesh.position.set(0, 0.28, 3.15);
    this.recorderGroup.add(windowMesh);

    // Decorative joint rings (head/middle/foot joints)
    const ringZ = [2.45, -2.65, -3.58];
    ringZ.forEach((z, idx) => {
      const r = idx === 2 ? 0.34 : 0.35;
      const ringGeo = new THREE.TorusGeometry(r, 0.055, 16, 36);
      const ring = new THREE.Mesh(ringGeo, idx === 2 ? this.bodyMat : this.woodAccentMat);
      ring.position.z = z;
      this.recorderGroup.add(ring);
    });

    // Flared bell at footjoint (-Z end)
    const bellGeo = new THREE.CylinderGeometry(0.39, 0.29, 0.65, 36);
    bellGeo.rotateX(Math.PI / 2);
    const bellMesh = new THREE.Mesh(bellGeo, this.bodyMat);
    bellMesh.position.z = -3.85;
    bellMesh.castShadow = true;
    this.recorderGroup.add(bellMesh);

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
    // Realistic warm soft-skin material with subtle sheen
    const skinMat = new THREE.MeshPhysicalMaterial({
      color: 0xf1c29b,
      roughness: 0.56,
      metalness: 0.0,
      clearcoat: 0.08,
      clearcoatRoughness: 0.65,
      sheen: 0.35,
      sheenRoughness: 0.7,
      sheenColor: new THREE.Color(0xffe4cc),
    });

    const palmShadeMat = new THREE.MeshPhysicalMaterial({
      color: 0xeab68c,
      roughness: 0.6,
      metalness: 0.0,
      sheen: 0.25,
      sheenColor: new THREE.Color(0xffdfc4),
    });

    const nailMat = new THREE.MeshPhysicalMaterial({
      color: 0xfce7dc,
      roughness: 0.22,
      metalness: 0.0,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
    });

    const sleeveMat = new THREE.MeshStandardMaterial({
      color: 0x334766, // Clean school-uniform navy sleeve
      roughness: 0.85,
    });

    // Helper: build an organic sculpted palm + forearm for left (-1) or right (+1) hand
    const buildSculptedHandBase = (side, zCenter, palmLength) => {
      const group = new THREE.Group();
      group.position.set(side * 1.24, -0.22, zCenter);
      this.recorderGroup.add(group);

      // Soft rounded metacarpal palm (ellipsoid)
      const palmGeo = new THREE.SphereGeometry(0.54, 24, 20);
      palmGeo.scale(1.05, 0.44, palmLength / 1.05);
      const palm = new THREE.Mesh(palmGeo, skinMat);
      palm.castShadow = true;
      palm.receiveShadow = true;
      group.add(palm);

      // Thenar thumb-base muscle cushion (inner side toward +Z)
      const thenarGeo = new THREE.SphereGeometry(0.32, 18, 16);
      thenarGeo.scale(0.95, 0.58, 1.35);
      const thenar = new THREE.Mesh(thenarGeo, palmShadeMat);
      thenar.position.set(-side * 0.22, -0.14, 0.46);
      group.add(thenar);

      // Smooth tapered wrist extending outward & slightly back toward player
      const wristGeo = new THREE.CylinderGeometry(0.32, 0.38, 1.05, 22);
      wristGeo.rotateZ(side * Math.PI / 2.25);
      const wrist = new THREE.Mesh(wristGeo, skinMat);
      wrist.position.set(side * 0.72, -0.18, 0.34);
      wrist.rotation.y = -side * 0.32;
      wrist.castShadow = true;
      group.add(wrist);

      // Soft cuff & forearm
      const cuffGeo = new THREE.CylinderGeometry(0.41, 0.48, 1.65, 24);
      cuffGeo.rotateZ(side * Math.PI / 2.25);
      const cuff = new THREE.Mesh(cuffGeo, sleeveMat);
      cuff.position.set(side * 1.55, -0.34, 0.65);
      cuff.rotation.y = -side * 0.32;
      group.add(cuff);

      return group;
    };

    // Left hand (upper holes 0-3) & Right hand (lower holes 4-7)
    buildSculptedHandBase(-1, 0.76, 1.85);
    buildSculptedHandBase(1, -1.94, 2.25);

    // Right support thumb cradling the underside of the recorder near hole 4-5
    const rThumbGroup = new THREE.Group();
    rThumbGroup.position.set(0.82, -0.36, -1.16);
    this.recorderGroup.add(rThumbGroup);
    const rtSeg1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.38, 10, 16), skinMat);
    rtSeg1.rotation.z = Math.PI / 2.1;
    rtSeg1.position.set(-0.24, -0.06, 0.04);
    rThumbGroup.add(rtSeg1);
    const rtSeg2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.34, 10, 16), skinMat);
    rtSeg2.rotation.z = Math.PI / 1.95;
    rtSeg2.position.set(-0.58, -0.08, 0.02);
    rThumbGroup.add(rtSeg2);

    // Build 8 realistic multi-segment articulated fingers
    // (0 = Left Thumb underneath; 1-3 = Left Index/Middle/Ring; 4-7 = Right Index/Middle/Ring/Pinky)
    this.fingers = [];

    for (let i = 0; i < 8; i++) {
      const isThumb = i === 0;
      const isLeft = i <= 3;
      const dir = isLeft ? 1 : -1; // +1 reaches rightward from left hand, -1 reaches leftward from right hand
      const z = HOLE_Z[i];
      const xOffset = HOLE_X[i];

      const pivot = new THREE.Group();
      if (isThumb) {
        pivot.position.set(-0.84, -0.38, z);
      } else if (isLeft) {
        pivot.position.set(-0.98, 0.04, z);
      } else {
        pivot.position.set(0.98, 0.02, z);
      }
      this.recorderGroup.add(pivot);

      const baseR = isThumb ? 0.12 : (i === 7 ? 0.088 : 0.105);

      // Subtle knuckle dome at base of each finger
      const knuckle = new THREE.Mesh(new THREE.SphereGeometry(baseR * 1.12, 16, 14), skinMat);
      knuckle.position.set(0, isThumb ? 0 : 0.08, 0);
      pivot.add(knuckle);

      let tipMat;
      if (isThumb) {
        // 2-segment anatomical left thumb curving gently under hole 0
        const s1 = new THREE.Mesh(new THREE.CapsuleGeometry(baseR, 0.36, 10, 16), skinMat);
        s1.rotation.z = Math.PI / 2.08;
        s1.position.set(0.24, -0.04, 0);
        s1.castShadow = true;
        s1.userData = { holeIndex: i };
        pivot.add(s1);
        this.clickableMeshes.push(s1);

        const joint = new THREE.Mesh(new THREE.SphereGeometry(baseR * 1.02, 14, 12), skinMat);
        joint.position.set(0.45, -0.05, 0);
        pivot.add(joint);

        const s2 = new THREE.Mesh(new THREE.CapsuleGeometry(baseR * 0.94, 0.34, 10, 16), skinMat);
        s2.rotation.z = Math.PI / 1.92;
        s2.position.set(0.66, -0.03, 0);
        s2.castShadow = true;
        s2.userData = { holeIndex: i };
        pivot.add(s2);
        this.clickableMeshes.push(s2);

        // Subtle thumb nail on underside
        const nail = new THREE.Mesh(new THREE.SphereGeometry(baseR * 0.72, 12, 10), nailMat);
        nail.scale.set(1.15, 0.25, 0.85);
        nail.position.set(0.77, -0.12, 0);
        pivot.add(nail);

        tipMat = new THREE.MeshStandardMaterial({ color: LEFT_COLOR, roughness: 0.45 });
      } else {
        // 3-segment gently arched finger (proximal -> middle -> distal pad + fingernail)
        const reachScale = i === 7 ? 0.88 : 1.0;

        // Proximal phalanx (rises slightly in natural arch)
        const seg1 = new THREE.Mesh(new THREE.CapsuleGeometry(baseR, 0.36 * reachScale, 10, 16), skinMat);
        seg1.rotation.z = dir * (Math.PI / 2 - 0.34);
        seg1.position.set(dir * 0.22 * reachScale, 0.19, 0);
        seg1.castShadow = true;
        seg1.userData = { holeIndex: i };
        pivot.add(seg1);
        this.clickableMeshes.push(seg1);

        // PIP joint
        const j1 = new THREE.Mesh(new THREE.SphereGeometry(baseR * 1.0, 14, 12), skinMat);
        j1.position.set(dir * 0.43 * reachScale, 0.28, 0);
        pivot.add(j1);

        // Middle phalanx (levels across toward hole)
        const seg2 = new THREE.Mesh(new THREE.CapsuleGeometry(baseR * 0.94, 0.32 * reachScale, 10, 16), skinMat);
        seg2.rotation.z = dir * (Math.PI / 2 + 0.08);
        seg2.position.set(dir * 0.62 * reachScale, 0.29, 0);
        seg2.castShadow = true;
        seg2.userData = { holeIndex: i };
        pivot.add(seg2);
        this.clickableMeshes.push(seg2);

        // DIP joint
        const j2 = new THREE.Mesh(new THREE.SphereGeometry(baseR * 0.92, 14, 12), skinMat);
        j2.position.set(dir * 0.79 * reachScale, 0.27, 0);
        pivot.add(j2);

        // Distal fingertip pad (gently angles down to seal the tone hole flatly)
        const tipX = dir * 0.92 * reachScale + (i === 7 ? xOffset * 0.5 : 0);
        const seg3 = new THREE.Mesh(new THREE.CapsuleGeometry(baseR * 0.88, 0.22 * reachScale, 10, 16), skinMat);
        seg3.rotation.z = dir * (Math.PI / 2 + 0.26);
        seg3.position.set(tipX, 0.23, 0);
        seg3.castShadow = true;
        seg3.userData = { holeIndex: i };
        pivot.add(seg3);
        this.clickableMeshes.push(seg3);

        // Natural glossy fingernail on top of fingertip
        const nail = new THREE.Mesh(new THREE.SphereGeometry(baseR * 0.65, 12, 10), nailMat);
        nail.scale.set(1.15, 0.22, 0.82);
        nail.position.set(tipX + dir * 0.04, 0.30, 0);
        nail.rotation.z = -dir * 0.22;
        pivot.add(nail);

        // Subtle thin hand-color accent ring near knuckle (keeps fingers realistic while preserving left/right visual cue)
        tipMat = new THREE.MeshStandardMaterial({
          color: isLeft ? LEFT_COLOR : RIGHT_COLOR,
          roughness: 0.4,
        });
        const accentRing = new THREE.Mesh(new THREE.TorusGeometry(baseR * 1.02, 0.016, 10, 20), tipMat);
        accentRing.rotation.y = Math.PI / 2;
        accentRing.position.set(dir * 0.16 * reachScale, 0.16, 0);
        pivot.add(accentRing);
      }

      this.fingers.push({
        index: i,
        pivot,
        tipMat,
        isThumb,
        isLeft,
      });
    }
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
    // Looking up at the back thumb hole (0) from underneath
    if (this.pipZoomed) {
      this.pipCamera.position.set(-0.35, -1.75, 2.55);
      this.pipCamera.lookAt(0, -0.1, 1.55);
    } else {
      this.pipCamera.position.set(-0.55, -2.55, 3.35);
      this.pipCamera.lookAt(0, -0.1, 1.45);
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
    this.orbitYaw = 0;
    this.orbitPitch = 0;
    this._applyCameraPose();
  }

  resize() {
    const rect = this.mainCanvas.parentElement?.getBoundingClientRect();
    if (!rect || rect.width < 10 || rect.height < 10) return;
    this.camera.aspect = rect.width / rect.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(rect.width, rect.height, false);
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
      if (dist < 6 && this.onHoleClick) {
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
    window.addEventListener('resize', () => this.resize());
  }

  _startLoop() {
    const clock = new THREE.Clock();

    const tick = () => {
      this._rafId = requestAnimationFrame(tick);
      const dt = Math.min(clock.getDelta(), 0.05);
      const lerpSpeed = Math.min(1, dt * 14);

      for (let i = 0; i < 8; i++) {
        // Smoothly interpolate finger position
        this.currentHoles[i] += (this.targetHoles[i] - this.currentHoles[i]) * lerpSpeed;
        const val = this.currentHoles[i]; // 0 = open, 0.5 = half, 1 = closed
        const target = this.targetHoles[i];
        const f = this.fingers[i];

        if (f.isThumb) {
          // Thumb sits underneath: val=1 presses flush against back hole; val=0.5 slides slightly for pinched half-hole; val=0 lifts away downward
          const lift = (1 - val) * 0.34;
          const halfSlide = Math.abs(target - 0.5) < 0.1 ? -0.11 : 0;
          f.pivot.position.y = -0.38 - lift;
          f.pivot.position.z = HOLE_Z[0] + halfSlide;
          f.pivot.rotation.z = (1 - val) * 0.25;
        } else {
          // Top fingers lift upward smoothly when open (val=0) and press down when closed (val=1)
          const dir = f.isLeft ? 1 : -1;
          const liftAngle = (1 - val) * 0.34;
          f.pivot.rotation.z = dir * liftAngle;
          f.pivot.position.y = 0.08 + (1 - val) * 0.14;
        }

        // Update hole fill & ring visuals
        const isHalf = Math.abs(target - 0.5) < 0.1;
        this.holeFills[i].visible = !isHalf && val > 0.2;
        this.holeFills[i].material.opacity = THREE.MathUtils.clamp(val, 0, 1) * 0.92;
        this.holeHalfFills[i].visible = isHalf;

        const baseColor = isHalf
          ? HALF_COLOR
          : (f.isLeft ? LEFT_COLOR : RIGHT_COLOR);
        this.holeRings[i].material.color.setHex(val > 0.15 ? baseColor : OPEN_RING_COLOR);
        f.tipMat.color.setHex(isHalf ? HALF_COLOR : (f.isLeft ? LEFT_COLOR : RIGHT_COLOR));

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
