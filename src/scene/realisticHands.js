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
function applyFlatChainFK(chain, angles, axis) {
  if (!chain || !chain.length || !chain[0]) return;

  const curPos = chain.map((b) => b.userData.restPos.clone());
  const curQuat = chain.map((b) => b.userData.restQuat.clone());
  const dq = new THREE.Quaternion();
  const offset = new THREE.Vector3();

  for (let j = 0; j < angles.length && j < chain.length; j++) {
    const ang = angles[j];
    if (Math.abs(ang) < 1e-5) continue;
    dq.setFromAxisAngle(axis, ang);
    const pivot = curPos[j].clone();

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
          // Gentle natural wrist roll so thumbs sit cleanly UNDER the barrel while fingers arch OVER top
          wrapper.rotateZ(side * 0.14);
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
      loadOne(`${baseUrl}models/hand-left.glb`, -1, new THREE.Vector3(-2.72, 0.12, 1.62), 25.0),
      loadOne(`${baseUrl}models/hand-right.glb`, 1, new THREE.Vector3(3.12, 0.10, -0.86), 24.8),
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

        // Pure anatomical rotation (no bone translation/stretching!):
        // Left pinky relaxed slightly lifted; Right thumb curls INWARD underneath barrel to support it
        const zAxis = new THREE.Vector3(0, 0, 1);
        const rightThumbAxis = new THREE.Vector3(0.35, -0.55, 0.76).normalize();
        applyFlatChainFK(this.leftPinkyChain, [-0.24, 0.22, 0.14], zAxis);
        applyFlatChainFK(this.rightThumbChain, [0.58, 0.28, 0.14], rightThumbAxis);

        this.ready = true;
      })
      .catch((err) => {
        console.warn('Rigged hand GLB load warning:', err);
      });
  }

  /**
   * Smoothly drive all 8 fingers via pure anatomical Forward Kinematics every frame!
   * - Closed (val = 1): natural arched finger curve clearing the barrel side and resting on top of the hole
   * - Open (val = 0):   clearly lifted upward away from tone hole
   * - Half (val = 0.5): left thumb gently bent to expose half of back hole 0
   */
  update(currentHoles, targetHoles) {
    if (!this.ready) return;
    const zAxis = new THREE.Vector3(0, 0, 1);
    const leftThumbAxis = new THREE.Vector3(0.28, 0.45, 0.85).normalize();

    for (let i = 0; i < 8; i++) {
      const c = this.chains[i];
      if (!c || !c.bones.length) continue;

      const val = currentHoles[i] ?? 0; // 0 = open, 0.5 = half, 1 = closed
      const isHalf = Math.abs((targetHoles[i] ?? 0) - 0.5) < 0.1;

      if (c.isThumb) {
        // Pure anatomical thumb rotation underneath back hole 0 (zero stretching, zero barrel penetration!)
        const openAmt = 1 - val;
        const pinch = isHalf ? 0.28 : 0;
        applyFlatChainFK(
          c.bones,
          [0.52 - openAmt * 0.48, 0.22 - openAmt * 0.22 + pinch * 0.35, 0.12 + pinch],
          leftThumbAxis
        );
      } else {
        // Left hand (side = -1): +Z curls DOWN (downSign = +1), -Z lifts UP
        // Right hand (side = +1): -Z curls DOWN (downSign = -1), +Z lifts UP
        const downSign = c.side < 0 ? 1 : -1;
        const liftAmt = 1 - val;

        // Arched natural posture: knuckle lifts slightly to clear barrel side, middle & tip curve smoothly onto hole top
        const aProx = -downSign * (0.14 * val + 0.54 * liftAmt);
        const aMid  =  downSign * (0.30 * val + 0.08 * liftAmt);
        const aDist =  downSign * (0.22 * val + 0.04 * liftAmt);

        applyFlatChainFK(c.bones, [aProx, aMid, aDist], zAxis);
      }
    }
  }
}
