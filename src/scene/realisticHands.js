import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Real Anatomical Rigged 3D Human Hands Loader (WebXR Generic Hand GLB + 25-Bone Skeleton)
 *
 * Loads genuine sculpted left & right human hand meshes (`./models/hand-left.glb` and
 * `./models/hand-right.glb`) and drives their real phalanx bones (`proximal`, `intermediate`,
 * `distal`) smoothly for each recorder hole (0 = Left Thumb, 1-3 = Left Index/Middle/Ring,
 * 4-7 = Right Index/Middle/Ring/Pinky).
 */

const FINGER_BONE_SPEC = [
  // 0: Left Thumb (back hole 0)
  { hand: 'left',  prefix: 'thumb',        isThumb: true  },
  // 1-3: Left Index, Middle, Ring
  { hand: 'left',  prefix: 'index-finger', isThumb: false },
  { hand: 'left',  prefix: 'middle-finger', isThumb: false },
  { hand: 'left',  prefix: 'ring-finger',  isThumb: false },
  // 4-7: Right Index, Middle, Ring, Pinky
  { hand: 'right', prefix: 'index-finger', isThumb: false },
  { hand: 'right', prefix: 'middle-finger', isThumb: false },
  { hand: 'right', prefix: 'ring-finger',  isThumb: false },
  { hand: 'right', prefix: 'pinky-finger', isThumb: false },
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

/**
 * Builds an exact orthonormal rotation matrix mapping the WebXR hand GLB axes
 * into our first-person recorder space (recorder along Z, mouthpiece +Z, holes facing +Y).
 */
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
  const q = new THREE.Quaternion().setFromRotationMatrix(m);
  return q;
}

export class RiggedHumanHands {
  constructor(recorderGroup) {
    this.recorderGroup = recorderGroup;
    this.ready = false;
    this.boneSets = new Array(8).fill(null);
    this.leftPinkyBones = null;
    this.rightThumbBones = null;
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
              obj.userData.restQuat = obj.quaternion.clone();
            }
          });

          const wrapper = new THREE.Group();
          wrapper.position.copy(pos);
          wrapper.quaternion.copy(makeHandOrientation(side));
          // Slight natural wrist tilt inward for realistic recorder grip
          wrapper.rotateZ(side * 0.06);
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
      // Left hand positioned on left (-X) covering holes 0 (back thumb) and 1-3 (z = 1.45, 0.72, 0.00)
      loadOne(`${baseUrl}models/hand-left.glb`, -1, new THREE.Vector3(-2.62, -0.34, 1.04), 25.8),
      // Right hand positioned on right (+X) scaled consistently with left hand so fingertips land cleanly on holes 4-7
      loadOne(`${baseUrl}models/hand-right.glb`, 1, new THREE.Vector3(3.04, -0.36, -1.52), 25.5),
    ])
      .then(([left, right]) => {
        FINGER_BONE_SPEC.forEach((spec, idx) => {
          const bank = spec.hand === 'left' ? left.bones : right.bones;
          if (spec.isThumb) {
            this.boneSets[idx] = {
              isThumb: true,
              side: -1,
              metacarpal: bank['thumb-metacarpal'],
              proximal: bank['thumb-phalanx-proximal'],
              distal: bank['thumb-phalanx-distal'],
            };
          } else {
            this.boneSets[idx] = {
              isThumb: false,
              side: spec.hand === 'left' ? -1 : 1,
              proximal: bank[`${spec.prefix}-phalanx-proximal`],
              intermediate: bank[`${spec.prefix}-phalanx-intermediate`],
              distal: bank[`${spec.prefix}-phalanx-distal`],
            };
          }
        });

        // Relaxed left pinky (gently curled out of the way) & right support thumb (cradling under barrel)
        this.leftPinkyBones = {
          proximal: left.bones['pinky-finger-phalanx-proximal'],
          intermediate: left.bones['pinky-finger-phalanx-intermediate'],
          distal: left.bones['pinky-finger-phalanx-distal'],
        };
        this.rightThumbBones = {
          metacarpal: right.bones['thumb-metacarpal'],
          proximal: right.bones['thumb-phalanx-proximal'],
          distal: right.bones['thumb-phalanx-distal'],
        };

        this._applyStaticPostures();
        this.ready = true;
      })
      .catch((err) => {
        console.warn('Rigged hand GLB load warning:', err);
      });
  }

  _applyBoneDelta(bone, axis, angle) {
    if (!bone || !bone.userData.restQuat) return;
    const dq = new THREE.Quaternion().setFromAxisAngle(axis, angle);
    bone.quaternion.copy(bone.userData.restQuat).multiply(dq);
  }

  _applyStaticPostures() {
    const zAxis = new THREE.Vector3(0, 0, 1);
    const xAxis = new THREE.Vector3(1, 0, 0);

    // Relaxed left pinky curled softly
    if (this.leftPinkyBones) {
      this._applyBoneDelta(this.leftPinkyBones.proximal, zAxis, 0.35);
      this._applyBoneDelta(this.leftPinkyBones.intermediate, zAxis, 0.45);
      this._applyBoneDelta(this.leftPinkyBones.distal, zAxis, 0.25);
    }

    // Right support thumb tucked snugly behind/underneath the recorder barrel
    if (this.rightThumbBones) {
      this._applyBoneDelta(this.rightThumbBones.metacarpal, zAxis, -0.75);
      this._applyBoneDelta(this.rightThumbBones.proximal, xAxis, -0.35);
      this._applyBoneDelta(this.rightThumbBones.distal, xAxis, -0.15);
    }
  }

  /**
   * Update all 8 finger skeletons each frame based on current smooth hole values (0=open, 0.5=half, 1=closed).
   */
  update(currentHoles, targetHoles) {
    if (!this.ready) return;
    const zAxis = new THREE.Vector3(0, 0, 1);
    const xAxis = new THREE.Vector3(1, 0, 0);

    for (let i = 0; i < 8; i++) {
      const b = this.boneSets[i];
      if (!b) continue;
      const val = currentHoles[i] ?? 0; // 0 = open, 0.5 = half, 1 = closed
      const isHalf = Math.abs((targetHoles[i] ?? 0) - 0.5) < 0.1;

      if (b.isThumb) {
        // Left thumb reaches underneath hole 0 so it is clearly visible in the rear PiP inset
        const openAmt = 1 - val;
        const pinchBend = isHalf ? 0.34 : 0;
        this._applyBoneDelta(b.metacarpal, zAxis, 0.68 - openAmt * 0.48);
        this._applyBoneDelta(b.proximal, xAxis, -0.32 - openAmt * 0.32 + pinchBend * 0.45);
        this._applyBoneDelta(b.distal, xAxis, -0.16 + pinchBend);
      } else {
        // Top fingers (1-3 Left, 4-7 Right):
        // Because left & right hands are mirrored in model X, flexion sign flips by `side`.
        //   val = 1 (closed): gently curved down so fingertip pad seals the tone hole
        //   val = 0 (open):   smoothly lifted upward above the tone hole
        const sign = b.side < 0 ? 1 : -1;
        const closedFlex = 0.26 * val;
        const openLift = -0.44 * (1 - val);

        this._applyBoneDelta(b.proximal, zAxis, sign * (closedFlex + openLift));
        this._applyBoneDelta(b.intermediate, zAxis, sign * (0.28 * val + 0.08 * (1 - val)));
        this._applyBoneDelta(b.distal, zAxis, sign * (0.14 * val));
      }
    }
  }
}
