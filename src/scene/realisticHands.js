import * as THREE from 'three';

/**
 * Procedural IK hands (前後左右都可精準控制)
 *
 * Every finger is a 3-segment chain solved with FABRIK so that the fingertip PAD
 * lands exactly on top of its tone hole when closed (and hovers in a soft, curved
 * "ready" arch just above the hole when open).
 *  - Left thumb reaches around/under the barrel and presses the fleshy pad flat
 *    on the back hole 0 (half-hole = pad slid sideways to uncover half).
 *  - Right thumb rests underneath the barrel to support the recorder.
 *  - Joints are pushed out of the barrel so nothing clips into it.
 */

const HOLE_Z = [1.65, 1.45, 0.72, 0.0, -0.88, -1.58, -2.26, -3.02];
const HOLE_X = [0, 0, 0, 0, 0, 0, 0, 0.08];

const FINGER_R = 0.15;
const PAD_R = 0.14;

// idx: hole index (null = idle finger), side: -1 left / +1 right
const FINGERS = [
  { name: 'L-thumb',  hole: 0, side: -1, thumb: true },
  { name: 'L-index',  hole: 1, side: -1, baseX: 1.65, z: 1.45, len: 0.95 },
  { name: 'L-middle', hole: 2, side: -1, baseX: 1.7,  z: 0.72, len: 1.05 },
  { name: 'L-ring',   hole: 3, side: -1, baseX: 1.6,  z: 0.0,  len: 1.0 },
  { name: 'L-pinky',  hole: null, side: -1, baseX: 1.4, z: -0.72, len: 0.82 },
  { name: 'R-thumb',  hole: null, side: 1, thumb: true },
  { name: 'R-index',  hole: 4, side: 1, baseX: 1.65, z: -0.88, len: 0.95 },
  { name: 'R-middle', hole: 5, side: 1, baseX: 1.7,  z: -1.58, len: 1.05 },
  { name: 'R-ring',   hole: 6, side: 1, baseX: 1.6,  z: -2.26, len: 1.0 },
  { name: 'R-pinky',  hole: 7, side: 1, baseX: 1.38, z: -3.02, len: 0.82 },
];

const BASE_SEG = [0.78, 0.54, 0.44];
const THUMB_SEG = [0.85, 0.75, 0.6, 0.5];

function barrelR(z) {
  const t = (z + 3.7) / 7.6;
  return 0.28 + THREE.MathUtils.clamp(t, 0, 1) * 0.06;
}

const smooth = (t) => t * t * (3 - 2 * t);

export class RiggedHumanHands {
  constructor(recorderGroup) {
    this.group = recorderGroup;
    this.ready = false;
    this.skin = new THREE.MeshStandardMaterial({ color: 0xf0bf9a, roughness: 0.55, metalness: 0 });
    this.nailMat = new THREE.MeshStandardMaterial({ color: 0xffd9d0, roughness: 0.3, metalness: 0 });
    this.sleeveMat = new THREE.MeshStandardMaterial({ color: 0x3b6fd8, roughness: 0.85, metalness: 0 });
    this.fingers = [];
    this._tmp = new THREE.Vector3();
    this._buildStatic(-1);
    this._buildStatic(1);
    FINGERS.forEach((spec) => this.fingers.push(this._buildFinger(spec)));
    this.ready = true;
    this.update(new Array(8).fill(0), new Array(8).fill(0));
    // Settle instantly for the first frames
    for (let k = 0; k < 6; k++) this.update(new Array(8).fill(0), new Array(8).fill(0));
  }

  _mesh(geo, mat) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    this.group.add(m);
    return m;
  }

  /** Palm, thenar, wrist, and sleeve (static parts) */
  _buildStatic(side) {
    const sx = side;
    const sphere = new THREE.SphereGeometry(1, 32, 24);

    // Palm slab
    const palm = this._mesh(sphere, this.skin);
    palm.scale.set(1.3, 0.3, 1.3);
    const palmZ = side < 0 ? 0.42 : -1.95;
    palm.position.set(sx * 2.4, 0.5, side < 0 ? 0.4 : -1.95);

    // Wrist + forearm in sleeve
    const wrist = this._mesh(new THREE.CylinderGeometry(0.46, 0.48, 1, 24), this.skin);
    wrist.rotation.z = Math.PI / 2;
    wrist.scale.set(1, 1.0, 1);
    wrist.position.set(sx * 3.5, 0.52, palmZ);
    wrist.scale.y = 1.0;

    const sleeve = this._mesh(new THREE.CylinderGeometry(0.5, 0.62, 3.2, 28), this.sleeveMat);
    sleeve.rotation.z = Math.PI / 2;
    sleeve.position.set(sx * 5.4, 0.45, palmZ);

    // Thenar (thumb base mound)
    const thenar = this._mesh(sphere, this.skin);
    thenar.scale.set(0.8, 0.36, 0.62);
    const thenarPos = side < 0 ? new THREE.Vector3(-2.3, 0.35, 1.45) : new THREE.Vector3(2.3, 0.35, -0.5);
    thenar.position.copy(thenarPos);
  }

  _buildFinger(spec) {
    const segLens = spec.thumb ? THUMB_SEG.slice() : BASE_SEG.map((l) => l * spec.len);
    const n = segLens.length + 1;
    const f = {
      spec,
      segLens,
      joints: [],
      segMeshes: [],
      jointMeshes: [],
      nail: null,
    };

    // Anchor (knuckle / thumb base)
    if (spec.thumb) {
      f.base = spec.side < 0
        ? new THREE.Vector3(-2.2, 0.3, 1.45)
        : new THREE.Vector3(2.2, 0.3, -0.5);
    } else {
      f.base = new THREE.Vector3(spec.side * spec.baseX, 0.62, spec.z);
    }

    // Initial arched pose
    const dirTo = new THREE.Vector3(-spec.side, 0, 0);
    let p = f.base.clone();
    f.joints.push(p.clone());
    let acc = 0;
    for (let i = 0; i < segLens.length; i++) {
      acc += segLens[i];
      const bend = spec.thumb ? 0 : (i === 0 ? 0.15 : -0.1 * i);
      p = p.clone().addScaledVector(dirTo, segLens[i]);
      p.y += bend;
      f.joints.push(p.clone());
    }

    // Meshes
    const unitCyl = new THREE.CylinderGeometry(FINGER_R, FINGER_R, 1, 20);
    for (let i = 0; i < segLens.length; i++) {
      f.segMeshes.push(this._mesh(unitCyl, this.skin));
    }
    for (let i = 0; i < n; i++) {
      const r = i === n - 1 ? PAD_R : FINGER_R * (i === 0 ? 1.12 : 1);
      const m = this._mesh(new THREE.SphereGeometry(r, 20, 16), this.skin);
      f.jointMeshes.push(m);
    }
    const nailGeo = new THREE.SphereGeometry(1, 14, 10);
    f.nail = this._mesh(nailGeo, this.nailMat);
    f.nail.scale.set(0.075, 0.14, 0.03);
    return f;
  }

  /** Where this finger's tip centre should be for a given coverage value */
  _targetFor(f, val, isHalf) {
    const s = f.spec;
    const out = new THREE.Vector3();
    if (s.thumb) {
      if (s.side < 0) {
        // Left thumb pad flat on back hole 0 (underside)
        const z = HOLE_Z[0];
        const yPad = -(barrelR(z) + PAD_R * 0.92);
        const v = THREE.MathUtils.clamp(val, 0, 1);
        if (v >= 0.5) {
          const t = smooth((v - 0.5) * 2);
          out.set(HOLE_X[0] - 0.02, yPad, z + 0.15 * (1 - t));
        } else {
          const t = smooth(1 - v * 2);
          out.set(HOLE_X[0] - 0.35 * t, yPad - 0.65 * t, z + 0.15 + 0.15 * t);
        }
      } else {
        // Right thumb supports the recorder from below
        const z = -0.62;
        out.set(0.02, -(barrelR(z) + PAD_R * 0.92), z);
      }
      return out;
    }

    const holeIdx = s.hole;
    if (holeIdx === null) {
      // Idle pinky: relaxed, gently curled above the barrel
      out.set(-0.75, 0.8, -0.55);
      if (s.side > 0) out.set(0.35, 0.95, s.z);
      return out;
    }
    const z = HOLE_Z[holeIdx];
    const yPad = barrelR(z) + PAD_R * 0.9;
    const t = smooth(THREE.MathUtils.clamp(val, 0, 1));
    const hover = new THREE.Vector3(s.side * 0.32, yPad + 0.55, z);
    const down = new THREE.Vector3(HOLE_X[holeIdx], yPad, z);
    return out.copy(hover).lerp(down, t);
  }

  _solve(f, target) {
    const J = f.joints;
    const L = f.segLens;
    const n = J.length;
    const s = f.spec;
    const root = f.base;

    // Pole: nudge middle joints to keep a natural arch (knuckles up, thumb bulging toward player)
    const pole = s.thumb ? new THREE.Vector3(0, -0.15, 0.55) : new THREE.Vector3(0, 1, 0);
    for (let i = 1; i < n - 1; i++) J[i].addScaledVector(pole, s.thumb ? 0.06 : 0.1);

    const tmp = this._tmp;
    for (let it = 0; it < 10; it++) {
      // backward
      J[n - 1].copy(target);
      for (let i = n - 2; i >= 0; i--) {
        tmp.copy(J[i]).sub(J[i + 1]).normalize();
        J[i].copy(J[i + 1]).addScaledVector(tmp, L[i]);
      }
      // forward
      J[0].copy(root);
      for (let i = 1; i < n; i++) {
        tmp.copy(J[i]).sub(J[i - 1]).normalize();
        J[i].copy(J[i - 1]).addScaledVector(tmp, L[i - 1]);
      }
      // Barrel collision for intermediate joints
      for (let i = 1; i < n - 1; i++) {
        const j = J[i];
        if (j.z < -3.9 || j.z > 4.4) continue;
        const minD = barrelR(j.z) + FINGER_R * 1.02;
        const d = Math.hypot(j.x, j.y);
        if (d < minD) {
          if (d < 1e-4) { j.y = minD; } else { j.x *= minD / d; j.y *= minD / d; }
        }
      }
    }
  }

  _applyMeshes(f) {
    const J = f.joints;
    const up = new THREE.Vector3(0, 1, 0);
    const dir = new THREE.Vector3();
    for (let i = 0; i < f.segMeshes.length; i++) {
      const a = J[i];
      const b = J[i + 1];
      dir.copy(b).sub(a);
      const len = dir.length();
      dir.divideScalar(len || 1);
      const m = f.segMeshes[i];
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(up, dir);
      m.scale.set(1, len, 1);
    }
    for (let i = 0; i < J.length; i++) f.jointMeshes[i].position.copy(J[i]);

    // Nail on the dorsal side of the last segment
    const k = f.segMeshes.length - 1;
    dir.copy(J[k + 1]).sub(J[k]).normalize();
    const dorsal = f.spec.thumb && f.spec.side < 0
      ? new THREE.Vector3(0, -1, 0.3)
      : new THREE.Vector3(0, f.spec.thumb ? -1 : 1, 0);
    dorsal.addScaledVector(dir, -dorsal.dot(dir)).normalize();
    const side = new THREE.Vector3().crossVectors(dir, dorsal).normalize();
    const m4 = new THREE.Matrix4().makeBasis(side, dir, dorsal);
    f.nail.quaternion.setFromRotationMatrix(m4);
    f.nail.position.copy(J[k + 1]).addScaledVector(dir, -0.2).addScaledVector(dorsal, PAD_R * 0.8);
  }

  update(currentHoles, targetHoles) {
    if (!this.ready) return;
    for (const f of this.fingers) {
      const s = f.spec;
      let val = 0;
      let half = false;
      if (s.hole !== null) {
        val = currentHoles[s.hole] ?? 0;
        half = Math.abs((targetHoles[s.hole] ?? 0) - 0.5) < 0.1;
      }
      const target = this._targetFor(f, val, half);
      this._solve(f, target);
      this._applyMeshes(f);
    }
  }
}
