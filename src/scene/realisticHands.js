import * as THREE from 'three';

/**
 * High-Detail Procedural Anatomical 3D Hands for First-Person Soprano Recorder
 *
 * Uses continuous lofted BufferGeometry along CatmullRom curves with anatomical
 * elliptical cross-sections, subtle joint swells, embedded nail beds, sculpted
 * metacarpal palms with web spaces, and a procedural warm skin CanvasTexture
 * (subsurface blush at knuckles/fingertips + fine skin micro-roughness).
 */

function createSkinTextures() {
  // Albedo texture with gentle warm skin variation & subtle knuckle/tip blush
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Base warm East-Asian/natural skin tone gradient along finger length (V = 0 base -> 1 tip)
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#eac09d');
  grad.addColorStop(0.35, '#f0c7a5');
  grad.addColorStop(0.45, '#e8b691'); // Subtle PIP knuckle crease warmth
  grad.addColorStop(0.52, '#f1c8a6');
  grad.addColorStop(0.74, '#eab894'); // Subtle DIP knuckle warmth
  grad.addColorStop(0.84, '#f2c7a7');
  grad.addColorStop(1.0, '#efb99d');  // Soft rosy fingertip pad
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle horizontal knuckle skin-fold lines at PIP (45%) and DIP (74%)
  ctx.strokeStyle = 'rgba(155, 95, 62, 0.16)';
  ctx.lineWidth = 1.5;
  [112, 118, 186, 191].forEach((y) => {
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.bezierCurveTo(90, y + 2, 166, y + 2, 236, y);
    ctx.stroke();
  });

  // Fine micro-grain for non-plastic organic feel
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const alpha = 0.02 + Math.random() * 0.03;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,240,225,${alpha})` : `rgba(165,105,72,${alpha})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;

  // Matching nail plate texture (soft pink bed + ivory free edge + faint lunula)
  const nc = document.createElement('canvas');
  nc.width = 128;
  nc.height = 128;
  const nctx = nc.getContext('2d');
  const ngrad = nctx.createLinearGradient(0, 0, 0, 128);
  ngrad.addColorStop(0.0, '#f8e6de'); // Lunula pale base
  ngrad.addColorStop(0.22, '#f3cfc2'); // Translucent pink nail bed
  ngrad.addColorStop(0.76, '#f0c5b6');
  ngrad.addColorStop(0.88, '#fbf2eb'); // Ivory tip
  ngrad.addColorStop(1.0, '#f7ebe2');
  nctx.fillStyle = ngrad;
  nctx.fillRect(0, 0, 128, 128);

  const nailMap = new THREE.CanvasTexture(nc);
  nailMap.colorSpace = THREE.SRGBColorSpace;

  return { map, nailMap };
}

/**
 * Build a single continuous lofted organic finger mesh along a 3D curve.
 * Eliminates all blocky seams between phalanges!
 */
function createLoftedFingerGeometry(points, baseRadius, {
  radialSegments = 20,
  tubularSegments = 36,
  flattenY = 0.84,
} = {}) {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegments, false);

  const positions = [];
  const uvs = [];
  const indices = [];

  // Radius profile along finger t in [0..1]:
  //   0.00: smooth knuckle root
  //   0.44: subtle PIP joint swell
  //   0.74: subtle DIP joint swell
  //   0.92: soft fingertip pad
  //   1.00: hemispherical rounded closure
  const radiusAt = (t) => {
    const taper = 1.0 - 0.24 * t;
    const pipSwell = 0.055 * Math.exp(-Math.pow((t - 0.44) / 0.075, 2));
    const dipSwell = 0.04 * Math.exp(-Math.pow((t - 0.74) / 0.065, 2));
    const padSwell = 0.03 * Math.exp(-Math.pow((t - 0.89) / 0.06, 2));
    let cap = 1.0;
    if (t > 0.92) {
      const u = (t - 0.92) / 0.08;
      cap = Math.sqrt(Math.max(0.0001, 1 - u * u));
    }
    return baseRadius * (taper + pipSwell + dipSwell + padSwell) * cap;
  };

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const pt = curve.getPointAt(t);
    const tangent = frames.tangents[i];

    // Build stable up/side frame (avoiding Frenet twist flips)
    const worldUp = new THREE.Vector3(0, 1, 0);
    const side = new THREE.Vector3().crossVectors(tangent, worldUp);
    if (side.lengthSq() < 1e-4) side.set(0, 0, 1);
    else side.normalize();
    const up = new THREE.Vector3().crossVectors(side, tangent).normalize();

    const r = radiusAt(t);
    for (let j = 0; j <= radialSegments; j++) {
      const theta = (j / radialSegments) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Slightly flatter underside pad on distal tip
      const yScale = sinT < 0 && t > 0.78 ? flattenY * 0.88 : flattenY;
      const vx = pt.x + (side.x * cosT + up.x * sinT * yScale) * r;
      const vy = pt.y + (side.y * cosT + up.y * sinT * yScale) * r;
      const vz = pt.z + (side.z * cosT + up.z * sinT * yScale) * r;

      positions.push(vx, vy, vz);
      uvs.push(j / radialSegments, t);
    }
  }

  const ringStride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * ringStride + j;
      const b = (i + 1) * ringStride + j;
      const c = (i + 1) * ringStride + (j + 1);
      const d = i * ringStride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Create a curved fingernail plate fitted cleanly to the dorsal tip of a finger.
 */
function createFingernailMesh(radius, nailMat) {
  const geo = new THREE.SphereGeometry(radius * 0.84, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.42);
  geo.scale(1.22, 0.36, 0.88);
  const mesh = new THREE.Mesh(geo, nailMat);
  return mesh;
}

/**
 * Build a smooth sculpted anatomical palm + wrist + forearm for Left (-1) or Right (+1) hand.
 */
function createSculptedPalm(side, zCenter, palmLength, skinMat, sleeveMat) {
  const group = new THREE.Group();
  group.position.set(side * 1.18, -0.22, zCenter);

  // Continuous lofted palm from wrist (outer) to metacarpal knuckle ridge (inner)
  const sections = 22;
  const radial = 28;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= sections; i++) {
    const t = i / sections; // 0 = wrist edge (+side), 1 = knuckle ridge (-side)
    const x = side * (0.68 - t * 1.12);
    const yCenter = -0.14 + Math.sin(t * Math.PI) * 0.14 + t * 0.10;
    const zShift = (1 - t) * 0.24;

    // Width along Z widens smoothly from wrist to knuckles
    const halfZ = (0.34 + 0.56 * Math.pow(t, 0.65)) * (palmLength / 1.9);
    // Thickness along Y is plump in palm center, gently tapered at knuckle ridge
    const halfY = 0.24 + 0.08 * Math.sin(t * Math.PI) - 0.06 * Math.pow(t, 2);

    // Smooth dome cap at both ends
    let cap = 1.0;
    if (t > 0.91) {
      const u = (t - 0.91) / 0.09;
      cap = Math.sqrt(Math.max(0.001, 1 - u * u));
    } else if (t < 0.08) {
      const u = (0.08 - t) / 0.08;
      cap = Math.sqrt(Math.max(0.08, 1 - u * u * 0.85));
    }

    for (let j = 0; j <= radial; j++) {
      const theta = (j / radial) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Slightly arched dorsal back of hand, softer cupped palm underneath
      const archBias = sinT > 0 ? 1.08 : 0.86;
      const py = yCenter + sinT * halfY * archBias * cap;
      const pz = zShift + cosT * halfZ * cap;
      // Subtle rounded bevel along X
      const px = x + side * (1 - cap) * (t > 0.5 ? -0.09 : 0.06);

      positions.push(px, py, pz);
      uvs.push(j / radial, t);
    }
  }

  const stride = radial + 1;
  for (let i = 0; i < sections; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      if (side < 0) {
        indices.push(a, b, d, b, c, d);
      } else {
        indices.push(a, d, b, b, d, c);
      }
    }
  }

  const palmGeo = new THREE.BufferGeometry();
  palmGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  palmGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  palmGeo.setIndex(indices);
  palmGeo.computeVertexNormals();

  const palmMesh = new THREE.Mesh(palmGeo, skinMat);
  palmMesh.castShadow = true;
  palmMesh.receiveShadow = true;
  group.add(palmMesh);

  // Sculpted thenar eminence (soft thumb muscle base)
  const thenarGeo = new THREE.SphereGeometry(0.30, 20, 16);
  thenarGeo.scale(1.05, 0.58, 1.35);
  const thenar = new THREE.Mesh(thenarGeo, skinMat);
  thenar.position.set(-side * 0.14, -0.14, 0.44);
  thenar.castShadow = true;
  group.add(thenar);

  // Smooth anatomical wrist + forearm extending gently back toward player
  const wristCurve = [
    new THREE.Vector3(side * 0.52, -0.16, 0.22),
    new THREE.Vector3(side * 1.15, -0.24, 0.52),
    new THREE.Vector3(side * 1.85, -0.36, 0.88),
  ];
  const wristGeo = createLoftedFingerGeometry(wristCurve, 0.36, {
    radialSegments: 22,
    tubularSegments: 18,
    flattenY: 0.78,
  });
  const wristMesh = new THREE.Mesh(wristGeo, skinMat);
  wristMesh.castShadow = true;
  group.add(wristMesh);

  // Tailored sleeve cuff further back on forearm
  const cuffCurve = [
    new THREE.Vector3(side * 1.38, -0.28, 0.64),
    new THREE.Vector3(side * 2.15, -0.44, 1.06),
    new THREE.Vector3(side * 2.95, -0.60, 1.48),
  ];
  const cuffGeo = createLoftedFingerGeometry(cuffCurve, 0.46, {
    radialSegments: 24,
    tubularSegments: 14,
    flattenY: 0.86,
  });
  const cuffMesh = new THREE.Mesh(cuffGeo, sleeveMat);
  group.add(cuffMesh);

  return group;
}

/**
 * Main entry point: builds realistic left & right hands + 8 articulated fingers
 * attached to `recorderGroup`, returning `{ fingers, clickableMeshes }`.
 */
export function buildRealisticHands(recorderGroup, holeZ, holeX) {
  const { map: skinTex, nailMap } = createSkinTextures();

  const skinMat = new THREE.MeshPhysicalMaterial({
    map: skinTex,
    color: 0xffffff,
    roughness: 0.54,
    metalness: 0.0,
    clearcoat: 0.06,
    clearcoatRoughness: 0.72,
    sheen: 0.42,
    sheenRoughness: 0.68,
    sheenColor: new THREE.Color(0xffe5d0),
  });

  const nailMat = new THREE.MeshPhysicalMaterial({
    map: nailMap,
    color: 0xffffff,
    roughness: 0.2,
    metalness: 0.0,
    clearcoat: 0.72,
    clearcoatRoughness: 0.16,
  });

  const sleeveMat = new THREE.MeshStandardMaterial({
    color: 0x2f435e,
    roughness: 0.88,
    metalness: 0.0,
  });

  // Left Hand (upper holes 0-3) & Right Hand (lower holes 4-7)
  recorderGroup.add(createSculptedPalm(-1, 0.74, 1.88, skinMat, sleeveMat));
  recorderGroup.add(createSculptedPalm(1, -1.94, 2.26, skinMat, sleeveMat));

  // Decorative natural relaxed Left Pinky (not used on recorder, rests gently curled below hole 3)
  const leftPinkyPivot = new THREE.Group();
  leftPinkyPivot.position.set(-0.92, 0.02, -0.52);
  recorderGroup.add(leftPinkyPivot);
  const lpGeo = createLoftedFingerGeometry(
    [
      new THREE.Vector3(-0.08, 0.02, 0),
      new THREE.Vector3(0.22, 0.16, -0.04),
      new THREE.Vector3(0.48, 0.14, -0.08),
      new THREE.Vector3(0.64, 0.02, -0.10),
    ],
    0.082
  );
  const lpMesh = new THREE.Mesh(lpGeo, skinMat);
  lpMesh.castShadow = true;
  leftPinkyPivot.add(lpMesh);

  // Right Support Thumb cradling the underside of the recorder barrel near holes 4–5
  const rThumbPivot = new THREE.Group();
  rThumbPivot.position.set(0.84, -0.34, -1.18);
  recorderGroup.add(rThumbPivot);
  const rtGeo = createLoftedFingerGeometry(
    [
      new THREE.Vector3(0.10, 0.02, 0.06),
      new THREE.Vector3(-0.22, -0.08, 0.04),
      new THREE.Vector3(-0.56, -0.10, 0.0),
      new THREE.Vector3(-0.82, -0.04, -0.02),
    ],
    0.112
  );
  const rtMesh = new THREE.Mesh(rtGeo, skinMat);
  rtMesh.castShadow = true;
  rThumbPivot.add(rtMesh);

  // 8 Articulated Playing Fingers (0 = Left Thumb back; 1-3 = Left Top; 4-7 = Right Top)
  const fingers = [];
  const clickableMeshes = [];

  for (let i = 0; i < 8; i++) {
    const isThumb = i === 0;
    const isLeft = i <= 3;
    const dir = isLeft ? 1 : -1;
    const z = holeZ[i];
    const xOffset = holeX[i];

    const pivot = new THREE.Group();
    if (isThumb) {
      pivot.position.set(-0.82, -0.38, z);
    } else if (isLeft) {
      pivot.position.set(-0.96, 0.06, z);
    } else {
      pivot.position.set(0.96, 0.04, z);
    }
    recorderGroup.add(pivot);

    const baseR = isThumb ? 0.118 : (i === 7 ? 0.084 : (i === 2 || i === 5 ? 0.104 : 0.098));
    let fingerGeo;

    if (isThumb) {
      // Smooth curved anatomical left thumb reaching directly under hole 0
      fingerGeo = createLoftedFingerGeometry(
        [
          new THREE.Vector3(-0.10, 0.02, 0.08),
          new THREE.Vector3(0.22, -0.05, 0.04),
          new THREE.Vector3(0.54, -0.05, 0.01),
          new THREE.Vector3(0.84, 0.02, 0.0),
        ],
        baseR
      );
      const nail = createFingernailMesh(baseR * 0.85, nailMat);
      nail.position.set(0.75, -0.06, 0.0);
      nail.rotation.x = Math.PI;
      nail.rotation.z = 0.12;
      pivot.add(nail);
    } else {
      // Smooth continuous arched human finger curving gracefully onto the tone hole
      const reach = i === 7 ? 0.88 : 1.0;
      const tipX = dir * 0.96 * reach + (i === 7 ? xOffset * 0.55 : 0);
      fingerGeo = createLoftedFingerGeometry(
        [
          new THREE.Vector3(-dir * 0.08, 0.02, 0),
          new THREE.Vector3(dir * 0.28 * reach, 0.25, 0),
          new THREE.Vector3(dir * 0.66 * reach, 0.30, 0),
          new THREE.Vector3(tipX, 0.23, 0),
        ],
        baseR
      );

      // Embedded curved glossy fingernail on top of fingertip
      const nail = createFingernailMesh(baseR * 0.8, nailMat);
      nail.position.set(tipX - dir * 0.03, 0.295, 0);
      nail.rotation.z = -dir * 0.28;
      pivot.add(nail);
    }

    const fingerMesh = new THREE.Mesh(fingerGeo, skinMat);
    fingerMesh.castShadow = true;
    fingerMesh.receiveShadow = true;
    fingerMesh.userData = { holeIndex: i };
    pivot.add(fingerMesh);
    clickableMeshes.push(fingerMesh);

    fingers.push({
      index: i,
      pivot,
      isThumb,
      isLeft,
    });
  }

  return { fingers, clickableMeshes };
}
