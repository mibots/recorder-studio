import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Lifelike Skinned 3D Human Hands with Flat First-Phalanx Pad Seal & Outward C-Arch IK
 *
 *  1. Real human skin meshes (`hand-left.glb` / `hand-right.glb`) with 100% preserved bone lengths.
 *  2. Smooth metacarpal-to-proximal knuckle blending + gentle CMC thumb angle (< 11°) so every
 *     knuckle and palm joint transitions seamlessly without creases or disjoints ("零脫扣").
 *  3. Coupled outward C-arch (`DIP = 0.16 * PIP` on fingers, `0.58 * PIP` on thumbs) with knuckles
 *     positioned at natural ~80% reach so the distal first phalanx ("手指第一節指腹") lands flat
 *     across each closed tone hole from edge to edge — completely sealing holes 0–7 ("零漏孔")
 *     without poking steeply or sinking into the white barrel.
 */

const HOLE_Z = [1.65, 1.45, 0.72, 0.0, -0.88, -1.58, -2.26, -3.02];
const HOLE_X = [0, 0, 0, 0, 0, 0, 0, 0.08];

const HAND_SCALE = 30.0;
const TOP_PAD_CLEARANCE = 0.172;   // Flat distal pad cushion resting flush over top holes 1-7
const THUMB_PAD_CLEARANCE = 0.155; // Underside thumb pad cushion on rear hole 0 & right support

const FINGERS = [
  { hand: 'left',  prefix: 'thumb',         thumb: true,  hole: 0 },
  { hand: 'left',  prefix: 'index-finger',  thumb: false, hole: 1 },
  { hand: 'left',  prefix: 'middle-finger', thumb: false, hole: 2 },
  { hand: 'left',  prefix: 'ring-finger',   thumb: false, hole: 3 },
  { hand: 'left',  prefix: 'pinky-finger',  thumb: false, hole: null },
  { hand: 'right', prefix: 'thumb',         thumb: true,  hole: null },
  { hand: 'right', prefix: 'index-finger',  thumb: false, hole: 4 },
  { hand: 'right', prefix: 'middle-finger', thumb: false, hole: 5 },
  { hand: 'right', prefix: 'ring-finger',   thumb: false, hole: 6 },
  { hand: 'right', prefix: 'pinky-finger',  thumb: false, hole: 7 },
];

function barrelR(z) {
  const t = THREE.MathUtils.clamp((z + 3.7) / 7.6, 0, 1);
  return 0.28 + t * 0.06;
}

function smooth(t) {
  const x = THREE.MathUtils.clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function createSkinMaterial() {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xefb995),
    roughness: 0.54,
    metalness: 0.0,
    clearcoat: 0.07,
    clearcoatRoughness: 0.68,
    sheen: 0.48,
    sheenRoughness: 0.58,
    sheenColor: new THREE.Color(0xffe2ce),
  });
}

function createNailMaterial() {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xffffff),
    vertexColors: true,
    roughness: 0.23,
    metalness: 0.0,
    clearcoat: 0.88,
    clearcoatRoughness: 0.16,
    reflectivity: 0.65,
    side: THREE.DoubleSide,
  });
}

/**
 * Exact dorsal nailbed specifications measured directly in each `*-phalanx-distal` bone's
 * local space (`hand-left.glb` & `hand-right.glb`), where +Y is dorsal, -Z points to fingertip.
 */
const NAIL_SPECS = {
  'thumb-phalanx-distal':         { zStart: -0.0086, zEnd: -0.0206, halfW: 0.0056, yBase: 0.00578, archDrop: 0.00165, tipDrop: 0.00020, cxL: -0.0003, cxR:  0.0003 },
  'index-finger-phalanx-distal':  { zStart: -0.0092, zEnd: -0.0196, halfW: 0.0044, yBase: 0.00615, archDrop: 0.00155, tipDrop: 0.00026, cxL: -0.0004, cxR:  0.0004 },
  'middle-finger-phalanx-distal': { zStart: -0.0104, zEnd: -0.0218, halfW: 0.0047, yBase: 0.00650, archDrop: 0.00165, tipDrop: 0.00030, cxL:  0.0004, cxR: -0.0004 },
  'ring-finger-phalanx-distal':   { zStart: -0.0096, zEnd: -0.0203, halfW: 0.0044, yBase: 0.00668, archDrop: 0.00155, tipDrop: 0.00018, cxL:  0.0000, cxR:  0.0000 },
  'pinky-finger-phalanx-distal':  { zStart: -0.0092, zEnd: -0.0189, halfW: 0.0037, yBase: 0.00598, archDrop: 0.00140, tipDrop: 0.00058, cxL:  0.0003, cxR: -0.0003 },
};

function buildAnatomicalNailGeometry(cfg, side) {
  const segU = 14;
  const segV = 14;
  const cx = side < 0 ? cfg.cxL : cfg.cxR;
  const lenZ = cfg.zEnd - cfg.zStart; // negative (-Z toward fingertip)

  const colBed = new THREE.Color(0xf3b8ad);    // Warm rosy pink nailbed
  const colLunula = new THREE.Color(0xfbe5de); // Pale half-moon lunula at cuticle
  const colEdge = new THREE.Color(0xfdf2e7);   // Clean trimmed natural ivory free-edge
  const tmpCol = new THREE.Color();

  const positions = [];
  const colors = [];
  const indices = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = proximal cuticle, 1 = distal free edge
    // Rounded cuticle & rounded free-edge contour taper
    let widthScale = 1.0;
    if (v < 0.22) {
      const t = v / 0.22;
      widthScale = 0.72 + 0.28 * Math.sin(t * Math.PI * 0.5);
    } else if (v > 0.78) {
      const t = (v - 0.78) / 0.22;
      widthScale = 0.76 + 0.24 * Math.cos(t * Math.PI * 0.5);
    }

    // Gentle longitudinal arch: tucks smoothly into cuticle at v=0 and follows distal pad taper
    const cuticleTuck = v < 0.16 ? -0.00042 * (1 - v / 0.16) ** 2 : 0;
    const longCrown = Math.sin(v * Math.PI) * 0.00024 - cfg.tipDrop * v * v + cuticleTuck;

    for (let iu = 0; iu <= segU; iu++) {
      const u = (iu / segU) * 2 - 1; // -1..1 across nail width
      const x = cx + u * cfg.halfW * widthScale;

      // Round out the proximal & distal corners slightly along Z for an organic squircle nail silhouette
      const cornerPull = (u * u) * (v < 0.5 ? 0.10 * (1 - v * 2) : 0.12 * (v * 2 - 1));
      const vEff = THREE.MathUtils.clamp(v + (v < 0.5 ? cornerPull : -cornerPull), 0, 1);
      const z = cfg.zStart + lenZ * vEff;

      // Transverse C-arch: lateral edges sink cleanly into skin nailfolds!
      const transDrop = cfg.archDrop * (u * u);
      const y = cfg.yBase + longCrown - transDrop;

      positions.push(x, y, z);

      // Subtle anatomical coloring: lunula crescent + rosy nailbed + short trimmed ivory free edge
      tmpCol.copy(colBed);
      const lunulaDist = Math.hypot(u * 0.85, (v - 0.04) / 0.22);
      if (lunulaDist < 1.0) {
        tmpCol.lerp(colLunula, smooth(1 - lunulaDist) * 0.78);
      }
      if (v > 0.82) {
        const edgeMix = smooth((v - 0.82) / 0.14);
        tmpCol.lerp(colEdge, edgeMix * 0.92);
      }
      // Subtle lateral nailfold shading
      if (Math.abs(u) > 0.78) {
        tmpCol.multiplyScalar(1 - 0.06 * ((Math.abs(u) - 0.78) / 0.22));
      }
      colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }
  }

  const rowStride = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * rowStride + iu;
      const b = a + 1;
      const c = a + rowStride;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeGripOrientation(side) {
  const m = new THREE.Matrix4();
  if (side < 0) {
    m.makeBasis(
      new THREE.Vector3(0, -1, 0),
      new THREE.Vector3(-1, 0, 0),
      new THREE.Vector3(0, 0, -1)
    );
  } else {
    m.makeBasis(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 0, -1)
    );
  }
  const baseQ = new THREE.Quaternion().setFromRotationMatrix(m);
  const euler = side < 0
    ? new THREE.Euler(-0.14, 0.08, 0.96, 'YXZ')
    : new THREE.Euler(-0.12, 0.16, -1.04, 'YXZ');
  return new THREE.Quaternion().setFromEuler(euler).multiply(baseQ);
}

export class RiggedHumanHands {
  constructor(recorderGroup) {
    this.group = recorderGroup;
    this.ready = false;
    this.chains = [];
    this.phase = 0;
    this.skinMat = createSkinMaterial();
    this.nailMat = createNailMaterial();
    this.cuffMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
    this.sleeveMat = new THREE.MeshStandardMaterial({ color: 0x2f63c8, roughness: 0.82 });
    this._u = new THREE.Vector3();
    this._v = new THREE.Vector3();
    this._pole = new THREE.Vector3();
    this._load();
  }

  _toGroupPos(worldPos) {
    return this.group.worldToLocal(worldPos.clone());
  }

  _load() {
    const loader = new GLTFLoader();
    const baseUrl = new URL('./', window.location.href).href;

    const loadOne = (file, side, initPos) => new Promise((resolve, reject) => {
      loader.load(
        `${baseUrl}models/${file}`,
        (gltf) => {
          const root = gltf.scene;
          const bones = {};
          root.traverse((o) => {
            if (o.isMesh || o.isSkinnedMesh) {
              o.material = this.skinMat;
              o.castShadow = true;
              o.receiveShadow = true;
              o.frustumCulled = false;
            }
            if (o.isBone) bones[o.name] = o;
          });

          // Attach anatomical 3D fingernails directly to all 5 distal phalanx bones
          Object.entries(NAIL_SPECS).forEach(([boneName, nailCfg]) => {
            const distalBone = bones[boneName];
            if (!distalBone) return;
            const nailGeo = buildAnatomicalNailGeometry(nailCfg, side);
            const nailMesh = new THREE.Mesh(nailGeo, this.nailMat);
            nailMesh.name = `nail-${boneName}`;
            nailMesh.castShadow = false;
            nailMesh.receiveShadow = true;
            distalBone.add(nailMesh);
          });

          const wrapper = new THREE.Group();
          wrapper.position.copy(initPos);
          wrapper.quaternion.copy(makeGripOrientation(side));
          wrapper.scale.setScalar(HAND_SCALE);
          wrapper.add(root);
          this.group.add(wrapper);
          this.group.updateMatrixWorld(true);
          resolve({ wrapper, bones, side });
        },
        undefined,
        reject
      );
    });

    Promise.all([
      loadOne('hand-left.glb', -1, new THREE.Vector3(-2.6, -0.3, 0.9)),
      loadOne('hand-right.glb', 1, new THREE.Vector3(2.6, -0.3, -1.8)),
    ])
      .then(([left, right]) => {
        const anchorLocal = (hand, boneName, target) => {
          hand.wrapper.updateMatrixWorld(true);
          const b = hand.bones[boneName];
          const cur = this._toGroupPos(b.getWorldPosition(new THREE.Vector3()));
          hand.wrapper.position.add(target.clone().sub(cur));
          hand.wrapper.updateMatrixWorld(true);
        };

        // Place knuckles at ~78-84% reach so fingers lay their distal pads flat across the holes
        anchorLocal(left, 'middle-finger-phalanx-proximal', new THREE.Vector3(-1.90, 0.56, 0.72));
        anchorLocal(right, 'middle-finger-phalanx-proximal', new THREE.Vector3(1.86, 0.54, -1.62));

        const groupInvQ = this.group.getWorldQuaternion(new THREE.Quaternion()).invert();

        // Ultra-gentle CMC thumb opposition (0.28 blend -> zero palm fold/crease!)
        const computeThumbOpposition = (hand, targetPos) => {
          const wristPos = this._toGroupPos(hand.bones['wrist'].getWorldPosition(new THREE.Vector3()));
          const mcPos = this._toGroupPos(hand.bones['thumb-metacarpal'].getWorldPosition(new THREE.Vector3()));
          const curVec = mcPos.clone().sub(wristPos).normalize();
          const goalVec = targetPos.clone().sub(wristPos).normalize();
          const fullQ = new THREE.Quaternion().setFromUnitVectors(curVec, goalVec);
          const oppQ = new THREE.Quaternion().slerp(fullQ, 0.28);
          return { wristPos, oppQ };
        };

        const leftOpp = computeThumbOpposition(
          left,
          new THREE.Vector3(0.03, -(barrelR(HOLE_Z[0]) + THUMB_PAD_CLEARANCE), HOLE_Z[0])
        );
        const rightOpp = computeThumbOpposition(
          right,
          new THREE.Vector3(-0.02, -(barrelR(-1.18) + THUMB_PAD_CLEARANCE + 0.01), -1.18)
        );

        for (const spec of FINGERS) {
          const hand = spec.hand === 'left' ? left : right;
          const names = spec.thumb
            ? ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip']
            : [
                `${spec.prefix}-phalanx-proximal`,
                `${spec.prefix}-phalanx-intermediate`,
                `${spec.prefix}-phalanx-distal`,
                `${spec.prefix}-tip`,
              ];
          const bones = names.map((n) => hand.bones[n]);
          if (bones.some((b) => !b)) continue;

          hand.wrapper.updateMatrixWorld(true);
          const opp = spec.hand === 'left' ? leftOpp : rightOpp;

          // Optional palm metacarpal bone for smooth knuckle skin transition
          const mcBone = !spec.thumb ? hand.bones[`${spec.prefix}-metacarpal`] : null;
          const mcRestQ = mcBone
            ? groupInvQ.clone().multiply(mcBone.getWorldQuaternion(new THREE.Quaternion()))
            : null;

          const rest = bones.map((b) => {
            const p = this._toGroupPos(b.getWorldPosition(new THREE.Vector3()));
            if (spec.thumb) {
              p.sub(opp.wristPos).applyQuaternion(opp.oppQ).add(opp.wristPos);
            }
            return p;
          });
          const restQ = bones.map((b) => {
            const q = groupInvQ.clone().multiply(b.getWorldQuaternion(new THREE.Quaternion()));
            if (spec.thumb) q.premultiply(opp.oppQ);
            return q;
          });

          const lens = [];
          const restDir = [];
          for (let i = 0; i < rest.length - 1; i++) {
            const d = rest[i + 1].clone().sub(rest[i]);
            lens.push(d.length());
            restDir.push(d.normalize());
          }

          this.chains.push({
            spec,
            side: hand.side,
            bones,
            mcBone,
            mcRestQ,
            joints: rest.map((p) => p.clone()),
            base: rest[0].clone(),
            lens,
            restDir,
            restQ,
          });
        }

        // Seamlessly aligned forearm + white cuff + blue school sleeve along exact wrist axis
        [left, right].forEach((h) => {
          const wristPos = this._toGroupPos(h.bones['wrist'].getWorldPosition(new THREE.Vector3()));
          const palmPos = this._toGroupPos(
            h.bones['middle-finger-metacarpal'].getWorldPosition(new THREE.Vector3())
          );
          const armDir = wristPos.clone().sub(palmPos).normalize();
          const up = new THREE.Vector3(0, 1, 0);
          const armQuat = new THREE.Quaternion().setFromUnitVectors(up, armDir);

          const wristCap = new THREE.Mesh(new THREE.SphereGeometry(0.36, 22, 18), this.skinMat);
          wristCap.position.copy(wristPos);
          wristCap.castShadow = true;
          this.group.add(wristCap);

          const forearm = new THREE.Mesh(
            new THREE.CylinderGeometry(0.42, 0.36, 1.05, 28),
            this.skinMat
          );
          forearm.quaternion.copy(armQuat);
          forearm.position.copy(wristPos).addScaledVector(armDir, 0.48);
          forearm.castShadow = true;
          this.group.add(forearm);

          const cuff = new THREE.Mesh(
            new THREE.CylinderGeometry(0.50, 0.46, 0.22, 30),
            this.cuffMat
          );
          cuff.quaternion.copy(armQuat);
          cuff.position.copy(wristPos).addScaledVector(armDir, 1.02);
          cuff.castShadow = true;
          this.group.add(cuff);

          const sleeve = new THREE.Mesh(
            new THREE.CylinderGeometry(0.68, 0.52, 4.0, 32),
            this.sleeveMat
          );
          sleeve.quaternion.copy(armQuat);
          sleeve.position.copy(wristPos).addScaledVector(armDir, 3.05);
          sleeve.castShadow = true;
          this.group.add(sleeve);
        });

        this.ready = true;
        this.update([1, 1, 1, 1, 0, 0, 0, 0], [1, 1, 1, 1, 0, 0, 0, 0], 0.016, false);
      })
      .catch((e) => console.warn('Hand GLB load failed:', e));
  }

  _target(c, val, currentHoles, breathWave) {
    const s = c.spec;
    const side = c.side;
    const out = new THREE.Vector3();

    if (s.thumb) {
      if (side < 0) {
        const z = HOLE_Z[0];
        const yClosed = -(barrelR(z) + THUMB_PAD_CLEARANCE);
        const v = THREE.MathUtils.clamp(val, 0, 1);

        const openPos = new THREE.Vector3(-0.46, yClosed - 0.42 + breathWave * 0.4, z + 0.06);
        const pinchPos = new THREE.Vector3(-0.03, yClosed - 0.025, z + 0.19);
        const closedPos = new THREE.Vector3(0.03, yClosed, z + 0.01);

        if (v <= 0.5) {
          return out.copy(openPos).lerp(pinchPos, smooth(v * 2));
        }
        return out.copy(pinchPos).lerp(closedPos, smooth((v - 0.5) * 2));
      }

      const zSupport = -1.18;
      return out.set(-0.02, -(barrelR(zSupport) + THUMB_PAD_CLEARANCE + 0.01), zSupport);
    }

    if (s.hole === null) {
      // Idle left pinky: relaxed parallel curve beside left ring finger (3)
      const ringLift = 1 - THREE.MathUtils.clamp(currentHoles[3] ?? 0, 0, 1);
      return out.set(-0.42, 0.50 + ringLift * 0.10 + breathWave, -0.58);
    }

    const z = HOLE_Z[s.hole];
    const xHole = HOLE_X[s.hole];
    const yDown = barrelR(z) + TOP_PAD_CLEARANCE;
    const t = smooth(val);
    const midArc = 4 * t * (1 - t);

    // Slight cross-center reach (-side * 0.055) lays the broad distal first-phalanx pad flat
    // across the entire colored hole ring from edge to edge (zero leaking crescent!)
    const hoverX = xHole + side * 0.20;
    const hoverY = yDown + 0.31 + breathWave;
    const downX = xHole - side * 0.055;
    const downY = yDown;

    out.x = THREE.MathUtils.lerp(hoverX, downX, t) + side * midArc * 0.025;
    out.y = THREE.MathUtils.lerp(hoverY, downY, t) + midArc * 0.08;
    out.z = z + 0.055 * t + (1 - t) * 0.02;
    return out;
  }

  _solveOutwardCArch(c, target) {
    const [L0, L1, L2] = c.lens;
    const total = L0 + L1 + L2;
    const side = c.side;
    const dipRatio = c.spec.thumb ? 0.58 : 0.16; // Gentle distal bend so first phalanx pad lays flat!

    const u = this._u.copy(target).sub(c.base);
    const rawD = u.length();
    const D = Math.min(rawD, total * 0.998);
    u.divideScalar(rawD || 1);

    const pole = this._pole;
    if (c.spec.thumb) {
      pole.set(side * 0.92, -0.30, 0.24).normalize();
    } else {
      pole.set(side * 0.24, 0.97, 0.0).normalize();
    }

    const v = this._v.copy(pole).addScaledVector(u, -pole.dot(u));
    if (v.lengthSq() < 1e-6) {
      v.set(0, 1, 0).addScaledVector(u, -u.y);
    }
    v.normalize();

    let lo = 0;
    let hi = 1.68;
    for (let it = 0; it < 14; it++) {
      const mid = 0.5 * (lo + hi);
      const t1 = mid;
      const t2 = mid * dipRatio;
      const rx = L0 + L1 * Math.cos(-t1) + L2 * Math.cos(-(t1 + t2));
      const ry = L1 * Math.sin(-t1) + L2 * Math.sin(-(t1 + t2));
      if (Math.hypot(rx, ry) > D) lo = mid;
      else hi = mid;
    }

    const phi = 0.5 * (lo + hi);
    const t1 = phi;
    const t2 = phi * dipRatio;
    const cx = L0 + L1 * Math.cos(-t1) + L2 * Math.cos(-(t1 + t2));
    const cy = L1 * Math.sin(-t1) + L2 * Math.sin(-(t1 + t2));

    const a0 = -Math.atan2(cy, cx);
    const a1 = a0 - t1;
    const a2 = a0 - t1 - t2;

    const J = c.joints;
    J[0].copy(c.base);
    J[1].copy(J[0]).addScaledVector(u, L0 * Math.cos(a0)).addScaledVector(v, L0 * Math.sin(a0));
    J[2].copy(J[1]).addScaledVector(u, L1 * Math.cos(a1)).addScaledVector(v, L1 * Math.sin(a1));
    J[3].copy(J[2]).addScaledVector(u, L2 * Math.cos(a2)).addScaledVector(v, L2 * Math.sin(a2));
  }

  _apply(c) {
    const J = c.joints;
    const n = J.length;
    const side = c.side;
    const gq = this.group.getWorldQuaternion(new THREE.Quaternion());
    const dq = new THREE.Quaternion();
    const twistQ = new THREE.Quaternion();
    const wq = new THREE.Quaternion();
    const pq = new THREE.Quaternion();
    const newDir = new THREE.Vector3();
    const curPulp = new THREE.Vector3();
    const wantPulp = new THREE.Vector3();
    const wpos = new THREE.Vector3();

    const targetNormal = c.spec.thumb
      ? new THREE.Vector3(-side * 0.14, 0.98, -0.10).normalize()
      : new THREE.Vector3(-side * 0.12, -0.99, 0.0).normalize();
    const twistWeights = c.spec.thumb ? [0.25, 0.62, 0.94, 0.94] : [0.18, 0.54, 0.92, 0.92];

    let lastSegDir = c.restDir[0];
    let lastDq = new THREE.Quaternion();

    for (let i = 0; i < n; i++) {
      if (i < n - 1) {
        newDir.copy(J[i + 1]).sub(J[i]).normalize();
        dq.setFromUnitVectors(c.restDir[i], newDir);
        lastSegDir = newDir.clone();
        lastDq.copy(dq);

        // Gently blend 20% of proximal knuckle flexion onto palm metacarpal so base knuckle never pinches
        if (i === 0 && c.mcBone && c.mcRestQ) {
          const mcDelta = new THREE.Quaternion().slerp(dq, 0.20);
          const mcWorldQ = mcDelta.multiply(c.mcRestQ).premultiply(gq);
          c.mcBone.parent.getWorldQuaternion(pq).invert();
          c.mcBone.quaternion.copy(pq).multiply(mcWorldQ);
        }
      }

      wq.copy(lastDq).multiply(c.restQ[i]);

      curPulp.set(0, -1, 0).applyQuaternion(wq);
      curPulp.addScaledVector(lastSegDir, -curPulp.dot(lastSegDir));
      wantPulp.copy(targetNormal).addScaledVector(lastSegDir, -targetNormal.dot(lastSegDir));
      if (curPulp.lengthSq() > 1e-4 && wantPulp.lengthSq() > 1e-4) {
        curPulp.normalize();
        wantPulp.normalize();
        twistQ.setFromUnitVectors(curPulp, wantPulp);
        wq.premultiply(new THREE.Quaternion().slerp(twistQ, twistWeights[i] ?? 0.9));
      }

      const bone = c.bones[i];
      wq.premultiply(gq);
      bone.parent.getWorldQuaternion(pq).invert();
      bone.quaternion.copy(pq).multiply(wq);

      wpos.copy(J[i]);
      this.group.localToWorld(wpos);
      bone.position.copy(bone.parent.worldToLocal(wpos));
    }
  }

  update(currentHoles, _targetHoles, dt = 0.016, isBlowing = false) {
    if (!this.ready) return;
    this.phase += dt * (isBlowing ? 3.2 : 1.7);
    const breathWave = Math.sin(this.phase) * (isBlowing ? 0.012 : 0.006);

    this.group.updateMatrixWorld(true);
    for (const c of this.chains) {
      const val = c.spec.hole !== null ? (currentHoles[c.spec.hole] ?? 0) : 0;
      const target = this._target(c, val, currentHoles, breathWave);
      this._solveOutwardCArch(c, target);
      this._apply(c);
    }
  }
}
