import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Lifelike Skinned 3D Human Hands with Analytical Coupled Outward C-Arch IK
 *
 * Key anatomical guarantees:
 *  1. Real human hand skin meshes (`hand-left.glb` / `hand-right.glb`), zero capsule segments,
 *     100% preserved bone lengths (zero skin stretching or tearing).
 *  2. Analytical Coupled Outward C-Arch 3-Segment Solver (`_solveOutwardCArch`):
 *     PIP flexion `phi >= 0` and DIP flexion `0.72 * phi >= 0` are strictly coupled in the
 *     outward radial sagittal plane, mathematically guaranteeing that EVERY finger and thumb
 *     joint arches CONVEXLY OUTWARD (`所有手指關節向外`, zero concave/swan-neck joints, zero V-claws).
 *  3. Natural CMC thumb opposition around the wrist brings the left thumb comfortably under
 *     the barrel so its fleshy pulp seals rear hole 0 (or pinches half-hole for E'+), while
 *     the right thumb cradles steadily underneath the middle of the barrel.
 *  4. Seamless forearm, white school-shirt cuff, and blue sleeve aligned along each wrist's
 *     exact anatomical axis.
 */

const HOLE_Z = [1.65, 1.45, 0.72, 0.0, -0.88, -1.58, -2.26, -3.02];
const HOLE_X = [0, 0, 0, 0, 0, 0, 0, 0.08];

const HAND_SCALE = 29.0;
const TOP_PAD_CLEARANCE = 0.245;   // Exact distal skin overhang (0.32 * sin 48°) -> flush pad contact, zero barrel sink
const THUMB_PAD_CLEARANCE = 0.155; // Underside thumb pad clearance on hole 0 & right support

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
    ? new THREE.Euler(0.05, -0.05, 0.76, 'YXZ')
    : new THREE.Euler(0.05, 0.24, -0.74, 'YXZ');
  return new THREE.Quaternion().setFromEuler(euler).multiply(baseQ);
}

export class RiggedHumanHands {
  constructor(recorderGroup) {
    this.group = recorderGroup;
    this.ready = false;
    this.chains = [];
    this.phase = 0;
    this.skinMat = createSkinMaterial();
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
      loadOne('hand-left.glb', -1, new THREE.Vector3(-2.4, -0.3, 0.9)),
      loadOne('hand-right.glb', 1, new THREE.Vector3(2.4, -0.3, -1.8)),
    ])
      .then(([left, right]) => {
        const anchorLocal = (hand, boneName, target) => {
          hand.wrapper.updateMatrixWorld(true);
          const b = hand.bones[boneName];
          const cur = this._toGroupPos(b.getWorldPosition(new THREE.Vector3()));
          hand.wrapper.position.add(target.clone().sub(cur));
          hand.wrapper.updateMatrixWorld(true);
        };

        // Place knuckles out to the sides so all fingers curve inward with smooth outward C-arches
        anchorLocal(left, 'middle-finger-phalanx-proximal', new THREE.Vector3(-1.46, 0.48, 0.72));
        anchorLocal(right, 'middle-finger-phalanx-proximal', new THREE.Vector3(1.46, 0.46, -1.62));

        const groupInvQ = this.group.getWorldQuaternion(new THREE.Quaternion()).invert();

        // Precompute natural CMC thumb opposition around each wrist (100% preserving wrist->metacarpal length)
        const computeThumbOpposition = (hand, targetPos) => {
          const wristPos = this._toGroupPos(hand.bones['wrist'].getWorldPosition(new THREE.Vector3()));
          const mcPos = this._toGroupPos(hand.bones['thumb-metacarpal'].getWorldPosition(new THREE.Vector3()));
          const curVec = mcPos.clone().sub(wristPos).normalize();
          const goalVec = targetPos.clone().sub(wristPos).normalize();
          const fullQ = new THREE.Quaternion().setFromUnitVectors(curVec, goalVec);
          const oppQ = new THREE.Quaternion().slerp(fullQ, 0.76);
          return { wristPos, oppQ };
        };

        const leftOpp = computeThumbOpposition(
          left,
          new THREE.Vector3(0.03, -(barrelR(HOLE_Z[0]) + THUMB_PAD_CLEARANCE), HOLE_Z[0])
        );
        const rightOpp = computeThumbOpposition(
          right,
          new THREE.Vector3(-0.02, -(barrelR(-1.20) + THUMB_PAD_CLEARANCE + 0.01), -1.20)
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
            joints: rest.map((p) => p.clone()),
            base: rest[0].clone(),
            lens,
            restDir,
            restQ,
          });
        }

        // Build seamlessly aligned forearm + white shirt cuff + blue sleeve along exact wrist axis
        [left, right].forEach((h) => {
          const wristPos = this._toGroupPos(h.bones['wrist'].getWorldPosition(new THREE.Vector3()));
          const palmPos = this._toGroupPos(
            h.bones['middle-finger-metacarpal'].getWorldPosition(new THREE.Vector3())
          );
          const armDir = wristPos.clone().sub(palmPos).normalize();
          const up = new THREE.Vector3(0, 1, 0);
          const armQuat = new THREE.Quaternion().setFromUnitVectors(up, armDir);

          const wristCap = new THREE.Mesh(new THREE.SphereGeometry(0.35, 22, 18), this.skinMat);
          wristCap.position.copy(wristPos);
          wristCap.castShadow = true;
          this.group.add(wristCap);

          const forearm = new THREE.Mesh(
            new THREE.CylinderGeometry(0.41, 0.35, 1.05, 28),
            this.skinMat
          );
          forearm.quaternion.copy(armQuat);
          forearm.position.copy(wristPos).addScaledVector(armDir, 0.48);
          forearm.castShadow = true;
          this.group.add(forearm);

          const cuff = new THREE.Mesh(
            new THREE.CylinderGeometry(0.49, 0.45, 0.22, 30),
            this.cuffMat
          );
          cuff.quaternion.copy(armQuat);
          cuff.position.copy(wristPos).addScaledVector(armDir, 1.02);
          cuff.castShadow = true;
          this.group.add(cuff);

          const sleeve = new THREE.Mesh(
            new THREE.CylinderGeometry(0.68, 0.51, 4.0, 32),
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

        const openPos = new THREE.Vector3(-0.44, yClosed - 0.42 + breathWave * 0.4, z + 0.06);
        const pinchPos = new THREE.Vector3(-0.03, yClosed - 0.025, z + 0.19);
        const closedPos = new THREE.Vector3(0.03, yClosed, z + 0.01);

        if (v <= 0.5) {
          return out.copy(openPos).lerp(pinchPos, smooth(v * 2));
        }
        return out.copy(pinchPos).lerp(closedPos, smooth((v - 0.5) * 2));
      }

      const zSupport = -1.20;
      return out.set(-0.02, -(barrelR(zSupport) + THUMB_PAD_CLEARANCE + 0.01), zSupport);
    }

    if (s.hole === null) {
      // Idle left pinky: gently curved parallel to left ring finger (3), never crossing the barrel
      const ringLift = 1 - THREE.MathUtils.clamp(currentHoles[3] ?? 0, 0, 1);
      return out.set(-0.34, 0.48 + ringLift * 0.10 + breathWave, -0.56);
    }

    const z = HOLE_Z[s.hole];
    const xHole = HOLE_X[s.hole];
    const yDown = barrelR(z) + TOP_PAD_CLEARANCE;
    const t = smooth(val);
    const midArc = 4 * t * (1 - t);

    // Open finger lifts by extending gently upward at the knuckle (preserving a soft outward C-curve!)
    const hoverX = xHole + side * 0.18;
    const hoverY = yDown + 0.28 + breathWave;
    const downX = xHole + side * 0.08;
    const downY = yDown;

    out.x = THREE.MathUtils.lerp(hoverX, downX, t) + side * midArc * 0.025;
    out.y = THREE.MathUtils.lerp(hoverY, downY, t) + midArc * 0.08;
    out.z = z + (1 - t) * 0.02;
    return out;
  }

  /**
   * Analytical Coupled Outward C-Arch 3-Segment Solver:
   * Solves `[L0, L1, L2]` in the radial outward plane (`u = base->target`, `v = outward pole`)
   * with coupled positive flexion (`PIP = phi`, `DIP = 0.72 * phi`), guaranteeing every single
   * joint bends strictly outward in a smooth C-curve (`所有手指關節向外`).
   */
  _solveOutwardCArch(c, target) {
    const [L0, L1, L2] = c.lens;
    const total = L0 + L1 + L2;
    const side = c.side;

    const u = this._u.copy(target).sub(c.base);
    const rawD = u.length();
    const D = Math.min(rawD, total * 0.997);
    u.divideScalar(rawD || 1);

    const pole = this._pole;
    if (c.spec.thumb) {
      // Thumbs bow radially outward around the left (-X) / right (+X) underside of the barrel
      pole.set(side * 0.92, -0.30, 0.24).normalize();
    } else {
      // Fingers bow upward and outward in a smooth pianist/recorder C-arch
      pole.set(side * 0.34, 0.94, 0.0).normalize();
    }

    const v = this._v.copy(pole).addScaledVector(u, -pole.dot(u));
    if (v.lengthSq() < 1e-6) {
      v.set(0, 1, 0).addScaledVector(u, -u.y);
    }
    v.normalize();

    let lo = 0;
    let hi = 1.72;
    for (let it = 0; it < 14; it++) {
      const mid = 0.5 * (lo + hi);
      const t1 = mid;
      const t2 = mid * 0.72;
      const rx = L0 + L1 * Math.cos(-t1) + L2 * Math.cos(-(t1 + t2));
      const ry = L1 * Math.sin(-t1) + L2 * Math.sin(-(t1 + t2));
      if (Math.hypot(rx, ry) > D) lo = mid;
      else hi = mid;
    }

    const phi = 0.5 * (lo + hi);
    const t1 = phi;
    const t2 = phi * 0.72;
    const cx = L0 + L1 * Math.cos(-t1) + L2 * Math.cos(-(t1 + t2));
    const cy = L1 * Math.sin(-t1) + L2 * Math.sin(-(t1 + t2));

    const a0 = -Math.atan2(cy, cx); // Positive outward angle into +v!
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
      : new THREE.Vector3(-side * 0.16, -0.98, 0.0).normalize();
    const twistWeights = c.spec.thumb ? [0.28, 0.65, 0.95, 0.95] : [0.22, 0.58, 0.92, 0.92];

    let lastSegDir = c.restDir[0];
    let lastDq = new THREE.Quaternion();

    for (let i = 0; i < n; i++) {
      if (i < n - 1) {
        newDir.copy(J[i + 1]).sub(J[i]).normalize();
        dq.setFromUnitVectors(c.restDir[i], newDir);
        lastSegDir = newDir.clone();
        lastDq.copy(dq);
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
