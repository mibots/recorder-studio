import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Real Anatomical Rigged 3D Human Hands with Forward Kinematics (FK)
 *
 * WebXR generic-hand GLB stores all 25 joints as flat siblings under Armature.
 * Therefore, to animate realistic finger lifting & pressing without tearing the mesh,
 * we compute exact 3-joint Forward Kinematics around each finger's proximal knuckle
 * pivot in Armature space, updating both position and quaternion of proximal,
 * intermediate, distal, and tip bones every frame!
 */

const FINGER_BONE_SPEC = [
  { hand: 'left',  prefix: 'thumb',         isThumb: true  }, // 0: Left Thumb (back)
  { hand: 'left',  prefix: 'index-finger',  isThumb: false }, // 1: Left Index
  { hand: 'left',  prefix: 'middle-finger', isThumb: false }, // 2: Left Middle
  { hand: 'left',  prefix: 'ring-finger',   isThumb: false }, // 3: Left Ring
  { hand: 'right', prefix: 'index-finger',  isThumb: false }, // 4: Right Index
  { hand: 'right', prefix: 'middle-finger', isThumb: false }, // 5: Right Middle
  { hand: 'right', prefix: 'ring-finger',   isThumb: false }, // 6: Right Ring
  { hand: 'right', prefix: 'pinky-finger',  isThumb: false }, // 7: Right Pinky
];

function createLifelikeSkinMaterial() {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xefbe98),
    roughness: 0.56,
    metalness: 0.0,
    clearcoat: 0.06,
    clearcoatRoughness: 0.72,
    sheen: 0.45,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(0xffe4ce),
  });
}

function makeHandOrientation(side) {
  // Left hand (side = -1):  model X (palm) -> (0,-1,0), model Y (wrist) -> (-1,0,0), model Z (pinky) -> (0,0,-1)
  // Right hand (side = +1): model X (dorsal)-> (0,+1,0), model Y (wrist) -> (+1,0,0), model Z (pinky) -> (0,0,-1)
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
  return new THREE.Quaternion().setFromRotationMatrix(m);
}

/**
 * Forward Kinematics for a flat-sibling chain of bones `[b0, b1, b2, b3]`.
 * Applies sequential rotations `[a0, a1, a2]` around `axis` (in Armature local space)
 * at each joint's pivot, updating both `position` and `quaternion` of all downstream bones!
 */
function applyFlatChainFK(chain, angles, axis, baseOffset = null) {
  if (!chain || !chain.length || !chain[0]) return;

  // Start from saved rest positions & quaternions
  const curPos = chain.map((b) => {
    const p = b.userData.restPos.clone();
    if (baseOffset) p.add(baseOffset);
    return p;
  });
  const curQuat = chain.map((b) => b.userData.restQuat.clone());
  const dq = new THREE.Quaternion();
  const offset = new THREE.Vector3();

  for (let j = 0; j < angles.length && j < chain.length; j++) {
    const ang = angles[j];
    if (Math.abs(ang) < 1e-5) continue;
    dq.setFromAxisAngle(axis, ang);
    const pivot = curPos[j].clone();

    // Rotate joint j and every downstream joint k >= j around pivot
    for (let k = j; k < chain.length; k++) {
      if (k > j) {
        offset.copy(curPos[k]).sub(pivot).applyQuaternion(dq);
        curPos[k].copy(pivot).add(offset);
      }
      curQuat[k].premultiply(dq);
    }
  }

  for (let i = 0; i < chain.length; i++) {
    chain[i].position.copy(curPos[i]);
    chain[i].quaternion.copy(curQuat[i]);
  }
}

export class RiggedHumanHands {
  constructor(recorderGroup) {
    this.recorderGroup = recorderGroup;
    this.ready = false;
    this.chains = new Array(8).fill(null);
    this.leftPinkyChain = null;
    this.rightThumbChain = null;
    this.skinMat = createLifelikeSkinMaterial();
    this._loadHands();
  }

  _loadHands() {
    const loader = new GLTFLoader();
    const baseUrl = new URL('./', window.location.href).href;

    const loadOne = (url, side, pos, scale) => new Promise((resolve, reject) => {
      loader.load(
        url,
        (gltf) => {
          const root = gltf.scene;
          const bones = {};

          root.traverse((obj) => {
            if (obj.isMesh || obj.isSkinnedMesh) {
              obj.material = this.skinMat;
              obj.castShadow = true;
              obj.receiveShadow = true;
              obj.frustumCulled = false;
            }
            if (obj.isBone) {
              bones[obj.name] = obj;
              obj.userData.restPos = obj.position.clone();
              obj.userData.restQuat = obj.quaternion.clone();
            }
          });

          const wrapper = new THREE.Group();
          wrapper.position.copy(pos);
          wrapper.quaternion.copy(makeHandOrientation(side));
          wrapper.rotateZ(side * 0.05);
          wrapper.scale.setScalar(scale);
          wrapper.add(root);
          this.recorderGroup.add(wrapper);

          resolve({ wrapper, bones });
        },
        undefined,
        reject
      );
    });

    Promise.all([
      loadOne(`${baseUrl}models/hand-left.glb`, -1, new THREE.Vector3(-2.95, 0.42, 1.04), 25.2),
      loadOne(`${baseUrl}models/hand-right.glb`, 1, new THREE.Vector3(3.38, 0.40, -1.52), 25.0),
    ])
      .then(([left, right]) => {
        const grabChain = (bank, names) => names.map((n) => bank[n]).filter(Boolean);

        FINGER_BONE_SPEC.forEach((spec, idx) => {
          const bank = spec.hand === 'left' ? left.bones : right.bones;
          if (spec.isThumb) {
            this.chains[idx] = {
              isThumb: true,
              side: -1,
              bones: grabChain(bank, [
                'thumb-metacarpal',
                'thumb-phalanx-proximal',
                'thumb-phalanx-distal',
                'thumb-tip',
              ]),
            };
          } else {
            this.chains[idx] = {
              isThumb: false,
              side: spec.hand === 'left' ? -1 : 1,
              bones: grabChain(bank, [
                `${spec.prefix}-phalanx-proximal`,
                `${spec.prefix}-phalanx-intermediate`,
                `${spec.prefix}-phalanx-distal`,
                `${spec.prefix}-tip`,
              ]),
            };
          }
        });

        this.leftPinkyChain = grabChain(left.bones, [
          'pinky-finger-phalanx-proximal',
          'pinky-finger-phalanx-intermediate',
          'pinky-finger-phalanx-distal',
          'pinky-finger-tip',
        ]);
        this.rightThumbChain = grabChain(right.bones, [
          'thumb-metacarpal',
          'thumb-phalanx-proximal',
          'thumb-phalanx-distal',
          'thumb-tip',
        ]);

        this.leftWrapper = left.wrapper;
        this.leftThumbAnchorOffset = new THREE.Vector3();

        // Static relaxed postures for unused left pinky & right support thumb (kept clear of barrel)
        const zAxis = new THREE.Vector3(0, 0, 1);
        applyFlatChainFK(this.leftPinkyChain, [-0.15, 0.25, 0.15], zAxis);
        applyFlatChainFK(this.rightThumbChain, [-0.85, -0.35, -0.15], zAxis);

        // Auto-calibrate left thumb so its pad lands DEAD-CENTER on underside back hole 0 (0, -0.35, 1.65)!
        const thumbChain = this.chains[0]?.bones;
        if (thumbChain && thumbChain.length >= 4) {
          applyFlatChainFK(thumbChain, [0.55, 0.22, 0.10], zAxis);
          left.wrapper.updateMatrixWorld(true);
          const tipLocal = thumbChain[3].position.clone();
          const tipInRecorder = tipLocal.clone().applyMatrix4(left.wrapper.matrix);
          const targetHole0 = new THREE.Vector3(0.0, -0.35, 1.65);
          const deltaRecorder = targetHole0.sub(tipInRecorder);
          const invMat = left.wrapper.matrix.clone().invert();
          const zeroInLocal = new THREE.Vector3(0, 0, 0).applyMatrix4(invMat);
          const deltaInLocal = deltaRecorder.clone().applyMatrix4(invMat).sub(zeroInLocal);
          this.leftThumbAnchorOffset.copy(deltaInLocal);
        }

        // Auto-calibrate right support thumb cleanly UNDERNEATH the recorder barrel between holes 4 & 5 (0, -0.34, -1.22)!
        if (this.rightThumbChain && this.rightThumbChain.length >= 4) {
          applyFlatChainFK(this.rightThumbChain, [-0.55, -0.22, -0.10], zAxis);
          right.wrapper.updateMatrixWorld(true);
          const rTipLocal = this.rightThumbChain[3].position.clone();
          const rTipInRecorder = rTipLocal.clone().applyMatrix4(right.wrapper.matrix);
          const targetSupport = new THREE.Vector3(0.0, -0.34, -1.22);
          const rDeltaRecorder = targetSupport.sub(rTipInRecorder);
          const rInvMat = right.wrapper.matrix.clone().invert();
          const rZeroInLocal = new THREE.Vector3(0, 0, 0).applyMatrix4(rInvMat);
          const rDeltaInLocal = rDeltaRecorder.clone().applyMatrix4(rInvMat).sub(rZeroInLocal);
          applyFlatChainFK(this.rightThumbChain, [-0.55, -0.22, -0.10], zAxis, rDeltaInLocal);
        }

        this.ready = true;
      })
      .catch((err) => {
        console.warn('Rigged hand GLB load warning:', err);
      });
  }

  /**
   * Smoothly drive all 8 fingers via Forward Kinematics every frame!
   * val = 1 (closed): arched naturally onto the top surface of the tone hole (no barrel clipping!)
   * val = 0 (open):   clearly lifted upward away from tone hole so students see every move!
   * val = 0.5 (half): thumb pinched slightly back to expose half of hole 0
   */
  update(currentHoles, targetHoles) {
    if (!this.ready) return;
    const zAxis = new THREE.Vector3(0, 0, 1);

    for (let i = 0; i < 8; i++) {
      const c = this.chains[i];
      if (!c || !c.bones.length) continue;

      const val = currentHoles[i] ?? 0; // 0 = open, 0.5 = half, 1 = closed
      const isHalf = Math.abs((targetHoles[i] ?? 0) - 0.5) < 0.1;

      if (c.isThumb) {
        // Left thumb auto-calibrated directly onto underside back hole 0 (0, -0.35, 1.65):
        //   In Left Armature local space: +X = world -Y (away downward), +Y = world -X (outward left), +Z = world -Z (toward foot)
        //   val = 1 (closed):   lands dead-center covering back hole 0!
        //   val = 0.5 (half):   slides slightly outward/downward to expose half of hole 0!
        //   val = 0 (open):     lifts clearly away downward & outward so hole 0 is 100% open!
        const openAmt = 1 - val;
        const pinch = isHalf ? 0.32 : 0;
        const thumbOffset = this.leftThumbAnchorOffset.clone().add(
          new THREE.Vector3(
            openAmt * 0.014,                         // +X local = drop away downward from barrel
            openAmt * 0.012 + (isHalf ? 0.0045 : 0), // +Y local = slide outward left to reveal half/full hole
            isHalf ? 0.003 : 0
          )
        );
        applyFlatChainFK(
          c.bones,
          [0.55 - openAmt * 0.45, 0.22 - openAmt * 0.22 + pinch * 0.4, 0.10 + pinch],
          zAxis,
          thumbOffset
        );
      } else {
        // In Armature space:
        //   Left hand (side = -1):  +Z rotation curls downward onto hole top, -Z lifts clearly UPWARD!
        //   Right hand (side = +1): -Z rotation curls downward onto hole top, +Z lifts clearly UPWARD!
        const downSign = c.side < 0 ? 1 : -1;
        const liftAmt = 1 - val;

        // Gentle arch onto top barrel surface when closed; unmistakable upward lift when open
        const aProx = downSign * (0.14 * val - 0.52 * liftAmt);
        const aMid  = downSign * (0.20 * val + 0.06 * liftAmt);
        const aDist = downSign * (0.12 * val);

        applyFlatChainFK(c.bones, [aProx, aMid, aDist], zAxis);
      }
    }
  }
}
