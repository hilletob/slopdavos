import * as THREE from 'three/webgpu';
import { cityUniforms } from './tsl-materials.js';
import { plateAtlasTexture, liveryAtlasTexture, PLATE_COUNT, PLATE_ATLAS, POLICE_PLATE, LIVERY_ATLAS, POLICE_BLUE, POLICE_ORANGE } from './plates.js';
import {
  Fn,
  float,
  vec2,
  vec4,
  color,
  attribute,
  abs,
  sign,
  fract,
  floor,
  min,
  max,
  clamp,
  mix,
  step,
  smoothstep,
  length,
  fwidth,
  uniform,
  texture,
  select,
  time,
  instanceIndex
} from 'three/tsl';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// js/actor-models.js
// Realistic 3D Lofted Vehicle Geometry + TSL Materials (the skinned, animated people are in pedestrians.js)
// Ported and adapted from Three.js webgpu_generator_city:
// - LoftGeometry.js (skinning 3D cross-section rings with arc-length UVs, smooth seam normals & Newell caps)
// - CarGenerator.js (lofted sedan/taxi/SUV/police bodies with circular wheel arches, curved cabin windscreens,
//   crowned roofs, LatheGeometry tyres & recessed 5-spoke alloy wheels, side mirrors, roof signs & TSL fascia/seams)

const _vector = new THREE.Vector3();
const _down = new THREE.Vector3(0, -1, 0);

// ============================================================================
// 1. LOFT GEOMETRY (Ported from three/addons/geometries/LoftGeometry.js)
// ============================================================================
class LoftGeometry extends THREE.BufferGeometry {
  constructor(sections = [], options = {}) {
    super();
    this.type = 'LoftGeometry';

    const { closed = true, capStart = false, capEnd = false } = options;
    const rows = sections.length;
    if (rows < 2) return;
    const columns = sections[0].length;
    for (let i = 1; i < rows; i++) {
      if (sections[i].length !== columns) return;
    }

    const pointsPerRow = closed ? columns + 1 : columns;
    const indices = [];
    const vertices = [];
    const uvs = [];

    const rowU = [0];
    for (let i = 1; i < rows; i++) {
      let distance = 0;
      for (let j = 0; j < columns; j++) {
        distance += sections[i][j].distanceTo(sections[i - 1][j]);
      }
      rowU.push(rowU[i - 1] + distance / columns);
    }
    const totalU = rowU[rows - 1];

    for (let i = 0; i < rows; i++) {
      const section = sections[i];
      const colV = [0];
      for (let j = 1; j < pointsPerRow; j++) {
        colV.push(colV[j - 1] + section[j % columns].distanceTo(section[(j - 1) % columns]));
      }
      const totalV = colV[pointsPerRow - 1];

      for (let j = 0; j < pointsPerRow; j++) {
        const point = section[j % columns];
        vertices.push(point.x, point.y, point.z);
        uvs.push(
          totalU > 0 ? rowU[i] / totalU : i / (rows - 1),
          totalV > 0 ? colV[j] / totalV : j / (pointsPerRow - 1)
        );
      }
    }

    for (let i = 0; i < rows - 1; i++) {
      for (let j = 0; j < pointsPerRow - 1; j++) {
        const a = i * pointsPerRow + j;
        const b = i * pointsPerRow + j + 1;
        const c = (i + 1) * pointsPerRow + j + 1;
        const d = (i + 1) * pointsPerRow + j;
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }

    function generateCap(sectionIndex) {
      const section = sections[sectionIndex];
      const centroid = new THREE.Vector3();
      const normal = new THREE.Vector3();

      for (let i = 0; i < columns; i++) {
        const p = section[i];
        const q = section[(i + 1) % columns];
        centroid.add(p);
        normal.x += (p.y - q.y) * (p.z + q.z);
        normal.y += (p.z - q.z) * (p.x + q.x);
        normal.z += (p.x - q.x) * (p.y + q.y);
      }
      centroid.divideScalar(columns);
      normal.normalize();

      const neighbor = sections[sectionIndex === 0 ? 1 : rows - 2];
      _vector.set(0, 0, 0);
      for (let i = 0; i < columns; i++) _vector.add(neighbor[i]);
      _vector.divideScalar(columns).sub(centroid);
      if (normal.dot(_vector) > 0) normal.negate();

      const tangent = new THREE.Vector3(1, 0, 0);
      if (Math.abs(normal.x) > 0.9) tangent.set(0, 1, 0);
      const bitangent = new THREE.Vector3().crossVectors(normal, tangent).normalize();
      tangent.crossVectors(bitangent, normal);

      const contour = [];
      const points = section.slice();
      for (let i = 0; i < columns; i++) {
        _vector.subVectors(points[i], centroid);
        contour.push(new THREE.Vector2(_vector.dot(tangent), _vector.dot(bitangent)));
      }

      if (THREE.ShapeUtils.isClockWise(contour) === true) {
        contour.reverse();
        points.reverse();
      }

      const faces = THREE.ShapeUtils.triangulateShape(contour, []);
      const minV = new THREE.Vector2(Infinity, Infinity);
      const maxV = new THREE.Vector2(-Infinity, -Infinity);
      for (let i = 0; i < columns; i++) {
        minV.min(contour[i]);
        maxV.max(contour[i]);
      }
      const width = Math.max(maxV.x - minV.x, Number.EPSILON);
      const height = Math.max(maxV.y - minV.y, Number.EPSILON);

      const indexOffset = vertices.length / 3;
      for (let i = 0; i < columns; i++) {
        const point = points[i];
        vertices.push(point.x, point.y, point.z);
        uvs.push((contour[i].x - minV.x) / width, (contour[i].y - minV.y) / height);
      }
      for (let i = 0; i < faces.length; i++) {
        const face = faces[i];
        indices.push(indexOffset + face[0], indexOffset + face[1], indexOffset + face[2]);
      }
    }

    if (capStart === true) generateCap(0);
    if (capEnd === true) generateCap(rows - 1);

    this.setIndex(indices);
    this.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    this.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    this.computeVertexNormals();

    if (closed === true) {
      const normals = this.getAttribute('normal');
      for (let i = 0; i < rows; i++) {
        const a = i * pointsPerRow;
        const b = i * pointsPerRow + (pointsPerRow - 1);
        _vector.set(
          normals.getX(a) + normals.getX(b),
          normals.getY(a) + normals.getY(b),
          normals.getZ(a) + normals.getZ(b)
        ).normalize();
        normals.setXYZ(a, _vector.x, _vector.y, _vector.z);
        normals.setXYZ(b, _vector.x, _vector.y, _vector.z);
      }
    }
  }
}

function part(geometry, id) {
  const g = geometry.index ? geometry : mergeVertices(geometry);
  if (!g.attributes.uv) {
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  }
  g.setAttribute('partId', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(id), 1));
  return g;
}

// ============================================================================
// 2. LOFTED VEHICLE GEOMETRY & TSL MATERIAL
// ============================================================================
// Car bodies are lofted from ~45 cross-sections generated along the car out of a few smooth side- & plan-view curves
// (monotone cubic splines) plus elliptical roundings into the nose and tail: rounded plan-view corners, a hood that
// rolls down into the fascia, a tucked-in sill, crowned hood & deck, fender flares and circular wheel arches. A second,
// open loft sits on the belt line as the glasshouse (raked windshield & backlight, tumblehome side glass, crowned roof
// with rounded rails). All the detail (glass, seals, pillars, lamps, grilles, plates, door seams, police & taxi liveries,
// brake lights & turn signals) is painted by one TSL material from object-space position & normal, so each body type
// stays a single instanced draw call.
const CAR_PARTS = {
  BODY: 0,
  WINDOW: 1,
  TYRE: 2,
  ALLOY: 3,
  TRIM: 4,
  MIRROR: 5,
  SIGN: 6,
  FRONT: 7,
  REAR: 8
};

// Design tables. Curves are [z, value] control points (z = +front); nose / tail entries are [length, tip value,
// superellipse exponent] roundings of the same quantities into the tips.
const BODY_SPECS = {
  sedan: {
    name: 'sedan',
    zFront: 2.25,
    zRear: -2.25,
    wheelRadius: 0.35,
    wheelZ: 1.38,
    wheelX: 0.83,
    archGap: 0.065, // wheel arch radius = wheelRadius + archGap
    archFlare: 0.02, // extra half-width over the wheels
    tuck: 0.075, // sill tucked in from the widest point
    halfWidth: [[2.25, 0.91], [1.38, 0.922], [0, 0.928], [-1.38, 0.926], [-2.25, 0.915]],
    sill: [[2.25, 0.29], [1.2, 0.265], [-1.2, 0.265], [-2.25, 0.3]],
    shoulder: [[2.25, 0.66], [0, 0.7], [-2.25, 0.76]],
    edge: [[2.1, 0.79], [1.5, 0.85], [0.85, 0.935], [0.55, 0.955], [-1.0, 0.985], [-1.62, 0.975], [-2.1, 0.91]],
    crown: [[2.1, 0.035], [0.95, 0.03], [0.66, 0.004], [-1.56, 0.004], [-1.78, 0.016], [-2.25, 0.012]],
    tumble: [[2.25, 0.11], [0.9, 0.09], [-1.6, 0.085], [-2.25, 0.105]],
    nose: { halfWidth: [0.3, 0.7, 3], edge: [0.12, 0.77, 3], crown: [0.12, 0.01, 2], sill: [0.13, 0.33, 2], shoulder: [0.2, 0.59, 2.4] },
    tail: { halfWidth: [0.3, 0.72, 2.6], edge: [0.11, 0.905, 3], crown: [0.11, 0.008, 2], sill: [0.14, 0.35, 2], shoulder: [0.2, 0.69, 2.4] },
    cabin: {
      cowl: 0.86,
      roofFront: 0.0,
      roofRear: -1.0,
      deck: -1.68,
      roofY: [[0.0, 1.435], [-0.5, 1.455], [-1.0, 1.42]],
      rail: [0.645, 0.625], // roof rail half-width at the front & rear of the roof
      inset: 0.035, // side glass base inset from the body's top edge
      bulge: 0.012, // side glass outward curvature
      roofEdge: 0.05, // roof rail rounding height
      roofCrown: 0.035,
      roofRound: 4,
      pillars: [-0.3] // B (and C) pillar centres
    },
    doors: [0.84, -0.3, -1.02], // door shut lines
    handles: [-0.13, -0.86],
    headlight: [0.59, 0.69, 0.23, 0.055], // centre |x|, y, half-width, half-height
    taillight: [0.575, 0.795, 0.255, 0.064],
    grille: [0.68, 0.31, 0.06], // upper grille between the headlights: y, half-width, half-height
    intake: [0.37, 0.46, 0.045], // lower grille
    plates: [0.555, 0.68], // front / rear plate centre heights
    bumperLine: [0.775, 0.565], // hood / bumper and trunk / bumper shut lines on the nose & tail
    bumpers: [[0.46, 0.03], [0.49, 0.035]], // front / rear trim: centre height, half-height
    chrome: true, // chrome strip along the side windows' sills
    cladding: 0, // height of the unpainted lower body cladding (SUVs)
    sign: false,
    rails: false,
    rearWiper: false
  },
  suv: {
    name: 'suv',
    zFront: 2.3,
    zRear: -2.3,
    wheelRadius: 0.39,
    wheelZ: 1.4,
    wheelX: 0.87,
    archGap: 0.075,
    archFlare: 0.03,
    tuck: 0.07,
    halfWidth: [[2.3, 0.948], [1.4, 0.96], [0, 0.966], [-1.4, 0.964], [-2.3, 0.956]],
    sill: [[2.3, 0.39], [1.2, 0.35], [-1.2, 0.35], [-2.3, 0.41]],
    shoulder: [[2.3, 0.8], [0, 0.84], [-2.3, 0.88]],
    edge: [[2.1, 0.99], [1.5, 1.045], [0.85, 1.1], [0.6, 1.12], [-1.0, 1.145], [-2.0, 1.175], [-2.3, 1.18]],
    crown: [[2.1, 0.035], [0.9, 0.03], [0.6, 0.004], [-2.3, 0.004]],
    tumble: [[2.3, 0.1], [0.9, 0.08], [-2.3, 0.08]],
    nose: { halfWidth: [0.27, 0.76, 3], edge: [0.13, 0.96, 3], crown: [0.13, 0.01, 2], sill: [0.12, 0.42, 2], shoulder: [0.2, 0.74, 2.4] },
    tail: { halfWidth: [0.24, 0.8, 2.6], edge: [0.08, 1.13, 3], crown: [0.08, 0, 2], sill: [0.14, 0.44, 2], shoulder: [0.18, 0.84, 2.4] },
    cabin: {
      cowl: 0.8,
      roofFront: 0.08,
      roofRear: -1.96,
      deck: -2.2,
      roofY: [[0.08, 1.735], [-0.9, 1.76], [-1.96, 1.745]],
      rail: [0.71, 0.7],
      inset: 0.035,
      bulge: 0.012,
      roofEdge: 0.055,
      roofCrown: 0.03,
      roofRound: 4,
      pillars: [-0.3, -1.18]
    },
    doors: [0.78, -0.3, -1.18],
    handles: [-0.13, -1.0],
    headlight: [0.64, 0.86, 0.235, 0.065],
    taillight: [0.745, 0.985, 0.105, 0.13],
    grille: [0.83, 0.36, 0.095],
    intake: [0.465, 0.44, 0.04],
    plates: [0.66, 0.82],
    bumperLine: [0.965, 0.655],
    bumpers: [[0.56, 0.04], [0.56, 0.04]],
    chrome: false,
    cladding: 0.5,
    sign: false,
    rails: true,
    rearWiper: true
  }
};
// --- European cars for Davos ------------------------------------------------------------------------------------------
// The upstream bodies are American (a 4.5 m saloon with a boot, a full-size SUV). Davos drives European: estates
// (Octavia / Passat / Subaru — the commonest car in the mountains), compact hatchbacks (Golf class), compact SUVs
// (Tiguan class) (the vans are Kia PV5s, js/kia-pv5.js). The saloon's key stays 'sedan' (traffic, police and parking use it) but
// it is now the estate; the SUV is the compact one. Narrower (1.79–1.90 m) and shorter than the US bodies.
BODY_SPECS.sedan = {
  ...BODY_SPECS.sedan,
  name: 'estate',
  zFront: 2.3,
  zRear: -2.36,
  wheelRadius: 0.34,
  wheelZ: 1.36,
  wheelX: 0.8,
  halfWidth: [[2.3, 0.88], [1.36, 0.9], [0, 0.905], [-1.36, 0.903], [-2.36, 0.89]],
  sill: [[2.3, 0.29], [1.2, 0.27], [-1.2, 0.27], [-2.36, 0.31]],
  shoulder: [[2.3, 0.66], [0, 0.71], [-2.36, 0.76]],
  edge: [[2.15, 0.8], [1.5, 0.86], [0.85, 0.93], [0.55, 0.95], [-1.0, 0.975], [-2.0, 0.985], [-2.36, 0.975]],
  crown: [[2.15, 0.035], [0.95, 0.03], [0.66, 0.004], [-2.36, 0.004]],
  tumble: [[2.3, 0.1], [0.9, 0.085], [-2.36, 0.085]],
  nose: { halfWidth: [0.28, 0.68, 3], edge: [0.12, 0.78, 3], crown: [0.12, 0.01, 2], sill: [0.13, 0.33, 2], shoulder: [0.2, 0.6, 2.4] },
  tail: { halfWidth: [0.22, 0.74, 2.6], edge: [0.06, 0.96, 3], crown: [0.06, 0.0, 2], sill: [0.14, 0.36, 2], shoulder: [0.16, 0.74, 2.4] },
  cabin: {
    ...BODY_SPECS.sedan.cabin,
    cowl: 0.86, roofFront: 0.02, roofRear: -2.02, deck: -2.26,
    roofY: [[0.02, 1.45], [-1.0, 1.475], [-2.02, 1.46]],
    rail: [0.635, 0.62],
    pillars: [-0.3, -1.22]
  },
  doors: [0.84, -0.3, -1.22],
  handles: [-0.13, -1.0],
  headlight: [0.6, 0.71, 0.22, 0.05],
  taillight: [0.7, 0.9, 0.11, 0.1],
  grille: [0.69, 0.3, 0.055],
  intake: [0.38, 0.46, 0.045],
  plates: [0.53, 0.72],
  bumperLine: [0.78, 0.6],
  bumpers: [[0.46, 0.03], [0.48, 0.035]],
  chrome: false,
  rails: true,
  rearWiper: true
};
BODY_SPECS.hatch = {
  ...BODY_SPECS.sedan,
  name: 'hatch',
  zFront: 2.12,
  zRear: -2.15,
  wheelRadius: 0.33,
  wheelZ: 1.3,
  wheelX: 0.79,
  halfWidth: [[2.12, 0.875], [1.3, 0.893], [0, 0.898], [-1.3, 0.896], [-2.15, 0.885]],
  sill: [[2.12, 0.29], [1.1, 0.27], [-1.1, 0.27], [-2.15, 0.32]],
  shoulder: [[2.12, 0.66], [0, 0.71], [-2.15, 0.78]],
  edge: [[1.98, 0.8], [1.4, 0.86], [0.8, 0.93], [0.5, 0.955], [-0.9, 0.98], [-1.8, 0.995], [-2.15, 0.99]],
  crown: [[1.98, 0.035], [0.9, 0.03], [0.6, 0.004], [-2.15, 0.004]],
  tumble: [[2.12, 0.1], [0.9, 0.085], [-2.15, 0.09]],
  nose: { halfWidth: [0.27, 0.68, 3], edge: [0.12, 0.78, 3], crown: [0.12, 0.01, 2], sill: [0.13, 0.33, 2], shoulder: [0.2, 0.6, 2.4] },
  tail: { halfWidth: [0.2, 0.74, 2.6], edge: [0.05, 0.98, 3], crown: [0.05, 0.0, 2], sill: [0.14, 0.37, 2], shoulder: [0.15, 0.76, 2.4] },
  cabin: {
    ...BODY_SPECS.sedan.cabin,
    cowl: 0.8, roofFront: 0.04, roofRear: -1.42, deck: -2.02,
    roofY: [[0.04, 1.44], [-0.7, 1.46], [-1.42, 1.43]],
    rail: [0.63, 0.6],
    pillars: [-0.36]
  },
  doors: [0.8, -0.36, -1.14],
  handles: [-0.17, -0.95],
  headlight: [0.6, 0.72, 0.2, 0.05],
  taillight: [0.66, 0.92, 0.16, 0.06],
  grille: [0.7, 0.28, 0.05],
  intake: [0.38, 0.45, 0.05],
  plates: [0.53, 0.76],
  bumperLine: [0.78, 0.63],
  bumpers: [[0.46, 0.03], [0.5, 0.035]],
  rails: false,
  rearWiper: true
};
BODY_SPECS.suv = {
  ...BODY_SPECS.suv,
  name: 'suv',
  zFront: 2.25,
  zRear: -2.25,
  wheelRadius: 0.37,
  wheelZ: 1.34,
  wheelX: 0.83,
  halfWidth: [[2.25, 0.905], [1.34, 0.92], [0, 0.925], [-1.34, 0.923], [-2.25, 0.912]],
  edge: [[2.08, 0.95], [1.5, 1.0], [0.85, 1.05], [0.6, 1.07], [-1.0, 1.095], [-1.95, 1.115], [-2.25, 1.115]],
  tail: { halfWidth: [0.24, 0.78, 2.6], edge: [0.08, 1.07, 3], crown: [0.08, 0, 2], sill: [0.14, 0.44, 2], shoulder: [0.18, 0.82, 2.4] },
  cabin: {
    ...BODY_SPECS.suv.cabin,
    roofFront: 0.06, roofRear: -1.9, deck: -2.15,
    roofY: [[0.06, 1.645], [-0.9, 1.665], [-1.9, 1.65]],
    rail: [0.685, 0.675]
  },
  headlight: [0.62, 0.84, 0.22, 0.05],
  taillight: [0.72, 0.98, 0.12, 0.07]
};
// What the lorry below, and with it the camper, the plough and the ambulance, are drawn from: a short sloping nose, a tall
// boxy glasshouse (no body of its own on the road)
const FORWARD_CAB = {
  ...BODY_SPECS.suv,
  zFront: 2.45,
  zRear: -2.45,
  wheelRadius: 0.36,
  wheelZ: 1.5,
  wheelX: 0.86,
  archGap: 0.07,
  halfWidth: [[2.45, 0.93], [1.5, 0.95], [0, 0.955], [-1.5, 0.953], [-2.45, 0.945]],
  sill: [[2.45, 0.42], [1.3, 0.38], [-1.3, 0.38], [-2.45, 0.42]],
  shoulder: [[2.45, 0.85], [0, 0.9], [-2.45, 0.92]],
  edge: [[2.3, 0.98], [1.9, 1.04], [1.6, 1.06], [0, 1.08], [-2.3, 1.09], [-2.45, 1.09]],
  crown: [[2.3, 0.03], [1.7, 0.02], [1.55, 0.004], [-2.45, 0.004]],
  tumble: [[2.45, 0.06], [-2.45, 0.06]],
  nose: { halfWidth: [0.22, 0.78, 3], edge: [0.1, 0.96, 3], crown: [0.1, 0.01, 2], sill: [0.12, 0.45, 2], shoulder: [0.18, 0.82, 2.4] },
  tail: { halfWidth: [0.16, 0.86, 2.6], edge: [0.04, 1.08, 3], crown: [0.04, 0, 2], sill: [0.1, 0.45, 2], shoulder: [0.1, 0.9, 2.4] },
  cabin: {
    ...BODY_SPECS.suv.cabin,
    cowl: 1.95, roofFront: 1.45, roofRear: -2.3, deck: -2.42,
    roofY: [[1.45, 1.93], [0, 1.96], [-2.3, 1.94]],
    rail: [0.86, 0.86],
    inset: 0.03,
    bulge: 0.006,
    pillars: [0.98, -0.45, -1.55]
  },
  doors: [1.62, 0.95, -0.5],
  handles: [1.2, -0.72],
  headlight: [0.66, 0.93, 0.21, 0.06],
  taillight: [0.87, 1.0, 0.055, 0.2],
  grille: [0.95, 0.42, 0.06],
  intake: [0.52, 0.5, 0.05],
  plates: [0.58, 0.64],
  bumperLine: [0.88, 0.72],
  bumpers: [[0.52, 0.05], [0.52, 0.05]],
  chrome: false,
  cladding: 0.48,
  rails: false,
  rearWiper: true
};
// A 7.5-tonne box lorry in the manner of a Mercedes-Benz Atego: the short cab-over cab in front, the dry freight box
// behind it standing a good half metre higher (the step over the cab is the body's own top edge, not the glasshouse),
// the chassis frame dark under both. Delivery lorries like this are what Davos sees: Volg, Coop, the breweries, the
// Werkhof. Boxier sections than a car (lowerRound / upperRound as on the bus).
BODY_SPECS.truck = {
  ...FORWARD_CAB,
  name: 'truck',
  zFront: 3.5,
  zRear: -3.5,
  wheelRadius: 0.47,
  wheelZ: 2.1,
  wheelX: 1.0,
  archGap: 0.09,
  archFlare: 0.02,
  tuck: 0.05,
  lowerRound: 2.6,
  upperRound: 6,
  halfWidth: [[3.5, 1.06], [2.6, 1.16], [1.5, 1.19], [0, 1.19], [-2.6, 1.19], [-3.5, 1.18]],
  sill: [[3.5, 0.52], [1.5, 0.48], [1.2, 0.78], [-3.5, 0.8]], // the frame under the cab, the box's floor behind it
  shoulder: [[3.5, 1.0], [1.5, 1.05], [1.2, 1.9], [-3.5, 1.95]],
  edge: [[3.42, 1.5], [2.6, 1.62], [1.5, 1.64], [1.22, 2.92], [0, 3.0], [-3.42, 3.0]],
  crown: [[3.42, 0.03], [1.5, 0.02], [1.22, 0.004], [-3.42, 0.004]],
  tumble: [[3.5, 0.05], [1.5, 0.05], [1.2, 0.02], [-3.5, 0.02]],
  nose: { halfWidth: [0.26, 0.9, 2.4], edge: [0.14, 1.36, 2.6], crown: [0.14, 0.01, 2], sill: [0.12, 0.56, 2], shoulder: [0.2, 0.95, 2.2] },
  tail: { halfWidth: [0.14, 1.12, 2.6], edge: [0.05, 2.98, 4], crown: [0.05, 0, 2], sill: [0.1, 0.84, 2], shoulder: [0.1, 1.9, 2.4] },
  cabin: {
    ...FORWARD_CAB.cabin,
    cowl: 2.62, roofFront: 2.14, roofRear: 1.78, deck: 1.62,
    roofY: [[2.14, 2.72], [1.78, 2.72]],
    rail: [1.04, 1.04],
    inset: 0.025,
    bulge: 0.004,
    roofRound: 5,
    pillars: []
  },
  doors: [2.48, 1.66],
  handles: [2.0],
  headlight: [0.74, 0.92, 0.24, 0.08],
  taillight: [0.92, 0.95, 0.09, 0.22],
  grille: [1.22, 0.56, 0.16],
  intake: [0.66, 0.62, 0.07],
  plates: [0.62, 0.72],
  bumperLine: [1.02, 0.95],
  bumpers: [[0.58, 0.07], [0.58, 0.06]],
  chrome: false,
  cladding: 0.56,
  rails: false,
  rearWiper: false
};
// A camper (a coachbuilt motorhome on the lorry's chassis, the white box behind the cab): the box's windows, its door
// with a window of its own (on the left, -x side) and a grey stripe along it, drawn by the shared material (`camper`:
// windows [z, half width, y, half height], door [z, half width, bottom, top], stripe [bottom, top])
BODY_SPECS.camper = {
  ...BODY_SPECS.truck,
  name: 'camper',
  camper: {
    windows: [[0.55, 0.42, 2.08, 0.3], [-1.45, 0.55, 2.08, 0.3], [-2.85, 0.36, 2.12, 0.26]],
    door: [-0.4, 0.31, 0.95, 2.55],
    stripe: [1.18, 1.3]
  }
};
// The dear cars of the player's homes (js/homebase.js GARAGE_MODELS), on no other car of the town: a low four-door
// notchback, and a two-door fastback with its long bonnet, the cab far back and broad haunches over larger wheels.
// What they have beyond the traffic's: smooth bumpers in the paint (`strips` false), a lip on the tail (`spoiler`: its
// trailing edge's z, how far ahead it begins, its half width and height), tailpipes ([|x|, y, radius]), broader rear
// pillars (`cabin.margins`: the glass moved in from the outline at the side window's rear edge, the rear window's foot
// and its sides), twin round tail lamps (`roundTail`) and the roof's own height for the collision box (`top`).
BODY_SPECS.sport = {
  ...BODY_SPECS.sedan,
  name: 'sport',
  zFront: 2.34,
  zRear: -2.34,
  wheelRadius: 0.35,
  wheelZ: 1.4,
  wheelX: 0.82,
  archGap: 0.05,
  archFlare: 0.03,
  tuck: 0.06,
  top: 1.4,
  halfWidth: [[2.34, 0.89], [1.4, 0.912], [0, 0.905], [-1.4, 0.918], [-2.34, 0.89]],
  sill: [[2.34, 0.23], [1.2, 0.215], [-1.2, 0.215], [-2.34, 0.27]],
  shoulder: [[2.34, 0.6], [1.4, 0.68], [0, 0.7], [-1.4, 0.74], [-2.34, 0.76]],
  edge: [[2.2, 0.72], [1.95, 0.775], [1.4, 0.845], [0.8, 0.905], [-0.4, 0.935], [-1.5, 0.965], [-2.1, 0.975], [-2.34, 0.97]],
  crown: [[2.2, 0.03], [1.3, 0.04], [0.85, 0.022], [0.6, 0.004], [-1.56, 0.004], [-1.8, 0.014], [-2.34, 0.01]],
  tumble: [[2.34, 0.14], [1.4, 0.115], [0.6, 0.1], [-1.4, 0.115], [-2.34, 0.14]],
  nose: { halfWidth: [0.44, 0.62, 2.5], edge: [0.26, 0.64, 2.4], crown: [0.2, 0.01, 2], sill: [0.16, 0.27, 2], shoulder: [0.3, 0.5, 2.2] },
  tail: { halfWidth: [0.34, 0.7, 2.5], edge: [0.09, 0.93, 2.6], crown: [0.09, 0.004, 2], sill: [0.2, 0.36, 2], shoulder: [0.24, 0.72, 2.3] },
  cabin: {
    ...BODY_SPECS.sedan.cabin,
    cowl: 0.8, roofFront: -0.1, roofRear: -0.98, deck: -1.72,
    roofY: [[-0.1, 1.375], [-0.5, 1.395], [-0.98, 1.36]],
    rail: [0.6, 0.575],
    inset: 0.03,
    pillars: [-0.42],
    margins: { side: 0.12, foot: 0.06, flank: 0.085 }
  },
  doors: [0.72, -0.42, -1.16],
  handles: [-0.25, -1.0],
  headlight: [0.62, 0.645, 0.215, 0.042],
  taillight: [0.6, 0.835, 0.235, 0.046],
  grille: [0.6, 0.3, 0.04],
  intake: [0.335, 0.56, 0.06],
  plates: [0.465, 0.62],
  bumperLine: [0.715, 0.51],
  bumpers: [[0.4, 0.03], [0.42, 0.035]],
  strips: false,
  spoiler: { z: -2.315, depth: 0.2, halfW: 0.66, height: 0.028 },
  pipes: [0.58, 0.29, 0.042],
  rails: false,
  rearWiper: false
};
BODY_SPECS.gt = {
  ...BODY_SPECS.sport,
  name: 'gt',
  zFront: 2.3,
  zRear: -2.2,
  wheelRadius: 0.365,
  wheelZ: 1.36,
  wheelX: 0.855,
  archGap: 0.045,
  archFlare: 0.05,
  tuck: 0.07,
  top: 1.29,
  halfWidth: [[2.3, 0.9], [1.36, 0.925], [0.2, 0.905], [-1.36, 0.945], [-2.2, 0.91]],
  sill: [[2.3, 0.19], [1.2, 0.18], [-1.2, 0.18], [-2.2, 0.24]],
  shoulder: [[2.3, 0.52], [1.36, 0.66], [0, 0.64], [-1.36, 0.72], [-2.2, 0.72]],
  edge: [[2.2, 0.63], [1.95, 0.71], [1.36, 0.83], [0.6, 0.845], [-0.3, 0.86], [-1.3, 0.925], [-1.8, 0.925], [-2.2, 0.895]],
  crown: [[2.2, 0.025], [1.36, 0.03], [0.7, 0.035], [0.4, 0.004], [-1.8, 0.004], [-2.2, 0.01]],
  tumble: [[2.3, 0.17], [1.36, 0.15], [0.2, 0.12], [-1.36, 0.19], [-2.2, 0.17]],
  nose: { halfWidth: [0.55, 0.56, 2.3], edge: [0.34, 0.54, 2.2], crown: [0.24, 0.008, 2], sill: [0.18, 0.24, 2], shoulder: [0.36, 0.42, 2.2] },
  tail: { halfWidth: [0.36, 0.7, 2.5], edge: [0.1, 0.86, 2.6], crown: [0.1, 0.004, 2], sill: [0.24, 0.36, 2], shoulder: [0.26, 0.68, 2.3] },
  cabin: {
    ...BODY_SPECS.sport.cabin,
    cowl: 0.52, roofFront: -0.3, roofRear: -0.78, deck: -1.92,
    roofY: [[-0.3, 1.26], [-0.55, 1.275], [-0.78, 1.262]],
    rail: [0.555, 0.52],
    roofEdge: 0.055,
    pillars: [-0.76],
    margins: { side: 0.13, foot: 0.3, flank: 0.1 }
  },
  doors: [0.46, -0.76],
  handles: [-0.6],
  headlight: [0.63, 0.575, 0.2, 0.034],
  taillight: [0.565, 0.735, 0.17, 0.074],
  roundTail: true,
  grille: [-9, 0.1, 0.02], // (none: the air comes in below)
  intake: [0.325, 0.6, 0.07],
  plates: [0.465, 0.53],
  bumperLine: [0.635, 0.42],
  bumpers: [[0.36, 0.03], [0.4, 0.035]],
  spoiler: { z: -2.2, depth: 0.32, halfW: 0.7, height: 0.055 },
  pipes: [0.5, 0.28, 0.05]
};
// Davos taxis: ordinary estates (black, white or dark grey) with a lit roof sign
BODY_SPECS.taxi = Object.assign({}, BODY_SPECS.sedan, { name: 'taxi', sign: true, rails: false });
for (const spec of Object.values(BODY_SPECS)) {
  // Kept for code that places lamp flares: lamp heights (front, rear) and centres across the car
  spec.lamps = [spec.headlight[1], spec.taillight[1]];
  spec.lampX = [spec.headlight[0], spec.taillight[0]];
}

const lerp = (a, b, t) => a + (b - a) * t;

// Monotone cubic (Fritsch-Carlson) interpolation through [x, y] control points: smooth, never overshoots
function smoothCurve(points) {
  const pts = points.slice().sort((a, b) => a[0] - b[0]);
  const n = pts.length;
  if (n === 1) return () => pts[0][1];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const h = [];
  const d = [];
  for (let i = 0; i < n - 1; i++) {
    h.push(xs[i + 1] - xs[i]);
    d.push((ys[i + 1] - ys[i]) / h[i]);
  }
  const m = [d[0]];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) {
      m.push(0);
    } else {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      m.push((w1 + w2) / (w1 / d[i - 1] + w2 / d[i]));
    }
  }
  m.push(d[n - 2]);
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const t = (x - xs[i]) / h[i];
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1];
  };
}

// 1 along the body, falling to 0 at the tip along a superelliptic quarter (vertical tangent at the tip)
function endFactor(z, zTip, length, exponent = 2) {
  const u = zTip > 0 ? (z - (zTip - length)) / length : (zTip + length - z) / length;
  if (u <= 0) return 1;
  if (u >= 1) return 0;
  return Math.pow(1 - Math.pow(u, exponent), 1 / exponent);
}

/**
 * Evaluates a body spec's curves into the cross-section parameters along the vehicle (memoized on the spec):
 *   body(z) -> { W: half-width, yB: sill, yS: shoulder (widest), yE / xE: top edge, yT: crown, xB: sill half-width }
 */
function bodyProfile(spec) {
  if (spec._body) return spec._body;
  const W0 = smoothCurve(spec.halfWidth);
  const B0 = smoothCurve(spec.sill);
  const S0 = smoothCurve(spec.shoulder);
  const E0 = smoothCurve(spec.edge);
  const C0 = smoothCurve(spec.crown);
  const T0 = smoothCurve(spec.tumble);
  const archR = spec.wheelRadius + spec.archGap;
  const axles = [spec.wheelZ, -spec.wheelZ];

  const rounded = (z, value, key) => {
    const nose = spec.nose[key];
    const tail = spec.tail[key];
    if (nose && z > 0) value = nose[1] + (value - nose[1]) * endFactor(z, spec.zFront, nose[0], nose[2]);
    if (tail && z < 0) value = tail[1] + (value - tail[1]) * endFactor(z, spec.zRear, tail[0], tail[2]);
    return value;
  };

  const body = (z) => {
    let flare = 0;
    for (const axle of axles) {
      const d = (z - axle) / (archR + 0.4);
      if (Math.abs(d) < 1) flare = Math.max(flare, (1 - d * d) ** 2);
    }
    const W = rounded(z, W0(z) + spec.archFlare * flare, 'halfWidth');
    let yB = rounded(z, B0(z), 'sill');
    for (const axle of axles) {
      const d = Math.abs(z - axle);
      if (d < archR) yB = Math.max(yB, spec.wheelRadius + Math.sqrt(archR * archR - d * d));
    }
    const yE = rounded(z, E0(z), 'edge');
    const yT = yE + Math.max(0, rounded(z, C0(z), 'crown'));
    const yS = Math.min(Math.max(rounded(z, S0(z), 'shoulder'), yB + 0.035), yE - 0.035);
    const xE = Math.max(W - T0(z), W * 0.55);
    return { z, W, yB, yS, yE, yT, xE, xB: W - spec.tuck };
  };
  spec._body = body;
  return body;
}

/**
 * A car's body profile plus its glasshouse (memoized on the spec):
 *   cabin(z) -> { beltX, beltY: side glass base, railX, railY: top of the side glass, h: roof / glass crown height }
 */
function carLayout(spec) {
  if (spec._layout) return spec._layout;
  const body = bodyProfile(spec);
  const archR = spec.wheelRadius + spec.archGap;
  const cab = spec.cabin;
  const roofY = smoothCurve(cab.roofY);
  const H = cab.roofEdge + cab.roofCrown;
  const belt = (z) => {
    const s = body(z);
    return { x: s.xE - cab.inset, y: s.yE - 0.004 };
  };
  const bc = belt(cab.cowl);
  const bd = belt(cab.deck);
  const railF = { x: cab.rail[0], y: roofY(cab.roofFront) - H };
  const railR = { x: cab.rail[1], y: roofY(cab.roofRear) - H };
  const roofMid = (cab.roofFront + cab.roofRear) / 2;
  const railM = { x: (cab.rail[0] + cab.rail[1]) / 2, y: roofY(roofMid) - H };
  // At the cowl & deck the glass arch stays under the hood / trunk crown, so the glass grows out of the panel
  const hCowl = Math.max(0.006, body(cab.cowl).yT - bc.y - 0.008);
  const hDeck = Math.max(0.006, body(cab.deck).yT - bd.y - 0.008);

  const cabin = (z) => {
    const b = belt(z);
    let railX;
    let railY;
    let h;
    if (z >= cab.roofFront) {
      const t = (cab.cowl - z) / (cab.cowl - cab.roofFront);
      railX = lerp(bc.x, railF.x, t);
      railY = lerp(bc.y, railF.y, t);
      h = lerp(hCowl, H, Math.min(1, t * 1.6));
    } else if (z <= cab.roofRear) {
      const t = (z - cab.deck) / (cab.roofRear - cab.deck);
      railX = lerp(bd.x, railR.x, t);
      railY = lerp(bd.y, railR.y, t);
      h = lerp(hDeck, H, Math.min(1, t * 1.6));
    } else {
      const t = (cab.roofFront - z) / (cab.roofFront - cab.roofRear);
      railX = lerp(railF.x, railR.x, t);
      railY = roofY(z) - H;
      h = H;
    }
    return { z, beltX: Math.max(b.x, railX), beltY: Math.min(b.y, railY), railX, railY, h, bulge: cab.bulge };
  };

  // Height of the glasshouse's top surface (roof / windshield crown) at |x| for a cabin section
  const cabinTop = (c, x) => {
    const n = cab.roofRound;
    const ratio = Math.min(1, Math.abs(x) / Math.max(c.railX, 1e-4));
    const th = Math.acos(Math.pow(ratio, n / 2));
    return c.railY + c.h * Math.pow(Math.sin(th), 2 / n);
  };

  spec._layout = { spec, body, cabin, cabinTop, archR, belt: { cowl: bc, deck: bd }, rail: { front: railF, mid: railM, rear: railR, roofMid } };
  return spec._layout;
}

// Section winding used by every car loft in this file: left (-x) bottom, up & over the top, right (+x) bottom
function mirrorSection(right, center, z) {
  const pts = [];
  for (const [x, y] of right) pts.push(new THREE.Vector3(-x, y, z));
  if (center) pts.push(new THREE.Vector3(center[0], center[1], z));
  for (let i = right.length - 1; i >= 0; i--) pts.push(new THREE.Vector3(right[i][0], right[i][1], z));
  return pts;
}

const BODY_LOWER_ROUND = 2.8;
const BODY_UPPER_ROUND = 3.2;

// Right half of a body cross-section: superelliptic lower corner (sill -> widest point), superelliptic upper corner
// (widest point -> top edge) and a parabolic crown. Specs may sharpen the corners (lowerRound / upperRound) and sample
// the upper corner more densely (upperSamples).
function bodyHalfProfile(s, detail, spec = {}) {
  const n1 = spec.lowerRound || BODY_LOWER_ROUND;
  const n2 = spec.upperRound || BODY_UPPER_ROUND;
  const right = [];
  const low = detail ? [0, 0.32, 0.64, 1] : [0, 1];
  const up = detail ? spec.upperSamples || [0.38, 0.72, 1] : [1];
  const top = detail ? [0.66, 0.33] : [0.5];
  for (const a of low) {
    const th = (a * Math.PI) / 2;
    right.push([s.xB + (s.W - s.xB) * Math.pow(Math.sin(th), 2 / n1), s.yS - (s.yS - s.yB) * Math.pow(Math.cos(th), 2 / n1)]);
  }
  for (const a of up) {
    const th = (a * Math.PI) / 2;
    right.push([s.xE + (s.W - s.xE) * Math.pow(Math.cos(th), 2 / n2), s.yS + (s.yE - s.yS) * Math.pow(Math.sin(th), 2 / n2)]);
  }
  for (const f of top) right.push([s.xE * f, s.yE + (s.yT - s.yE) * (1 - f * f)]);
  return right;
}

function bodyStations(spec, detail) {
  const zs = [];
  const add = (z) => zs.push(Math.min(spec.zFront, Math.max(spec.zRear, z)));
  const step = detail ? spec.stationStep || 0.28 : 0.75;
  for (let z = spec.zRear; z < spec.zFront; z += step) add(z);
  add(spec.zFront);
  const noseLen = Math.max(...Object.values(spec.nose).map((v) => v[0]));
  const tailLen = Math.max(...Object.values(spec.tail).map((v) => v[0]));
  for (const u of detail ? [0, 0.3, 0.52, 0.7, 0.83, 0.92, 0.97, 0.993] : [0, 0.6, 0.92]) {
    add(spec.zFront - noseLen * (1 - u));
    add(spec.zRear + tailLen * (1 - u));
  }
  const archR = spec.wheelRadius + spec.archGap;
  const k = detail ? 8 : 4;
  for (const axle of [spec.wheelZ, -spec.wheelZ]) {
    for (let i = 0; i <= k; i++) add(axle + archR * Math.cos((i / k) * Math.PI));
    add(axle + archR + 0.006);
    add(axle - archR - 0.006);
  }
  if (detail && spec.cabin) {
    add(spec.cabin.cowl);
    add(spec.cabin.deck);
  }
  zs.sort((a, b) => b - a);
  const eps = detail ? 0.004 : 0.04;
  const out = [];
  for (const z of zs) {
    if (!out.length || out[out.length - 1] - z > eps) out.push(z);
  }
  out[0] = spec.zFront;
  out[out.length - 1] = spec.zRear;
  return out;
}

function buildBodyLoft(spec, detail = 1) {
  const body = bodyProfile(spec);
  const sections = bodyStations(spec, detail).map((z) => {
    const s = body(z);
    return mirrorSection(bodyHalfProfile(s, detail, spec), [0, s.yT], z);
  });
  return new LoftGeometry(sections, { capStart: true, capEnd: true });
}

function buildCarBody(spec, detail = 1) {
  return part(buildBodyLoft(spec, detail), CAR_PARTS.BODY);
}

function cabinSection(c, detail, roundness) {
  const right = [[c.beltX, c.beltY]];
  if (detail) {
    for (const s of [1 / 3, 2 / 3]) {
      right.push([lerp(c.beltX, c.railX, s) + c.bulge * 4 * s * (1 - s), lerp(c.beltY, c.railY, s)]);
    }
  }
  right.push([c.railX, c.railY]);
  for (const f of detail ? [0.2, 0.42, 0.68] : [0.5]) {
    const th = (f * Math.PI) / 2;
    right.push([c.railX * Math.pow(Math.cos(th), 2 / roundness), c.railY + c.h * Math.pow(Math.sin(th), 2 / roundness)]);
  }
  return mirrorSection(right, [0, c.railY + c.h], c.z);
}

function cabinStations(spec, detail) {
  const cab = spec.cabin;
  const zs = [];
  for (const t of detail ? [0, 0.1, 0.24, 0.42, 0.62, 0.82] : [0, 0.5]) zs.push(lerp(cab.cowl, cab.roofFront, t));
  for (const t of detail ? [0, 0.25, 0.5, 0.75] : [0, 0.5]) zs.push(lerp(cab.roofFront, cab.roofRear, t));
  for (const t of detail ? [1, 0.8, 0.6, 0.4, 0.22, 0.1, 0] : [1, 0.5, 0]) zs.push(lerp(cab.deck, cab.roofRear, t));
  return zs;
}

function buildCarCabin(spec, detail = 1) {
  const L = carLayout(spec);
  const sections = cabinStations(spec, detail).map((z) => cabinSection(L.cabin(z), detail, spec.cabin.roofRound));
  return part(new LoftGeometry(sections, { closed: false }), CAR_PARTS.WINDOW);
}

/**
 * Half-width of a body's outer skin at height y of the cross-section at z (for decals & signs that hug the sides)
 */
function carBodyHalfWidthAt(spec, z, y) {
  const s = bodyProfile(spec)(z);
  const n1 = spec.lowerRound || BODY_LOWER_ROUND;
  const n2 = spec.upperRound || BODY_UPPER_ROUND;
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const th = ((i / 16) * Math.PI) / 2;
    pts.push([s.xB + (s.W - s.xB) * Math.pow(Math.sin(th), 2 / n1), s.yS - (s.yS - s.yB) * Math.pow(Math.cos(th), 2 / n1)]);
  }
  for (let i = 1; i <= 16; i++) {
    const th = ((i / 16) * Math.PI) / 2;
    pts.push([s.xE + (s.W - s.xE) * Math.pow(Math.cos(th), 2 / n2), s.yS + (s.yE - s.yS) * Math.pow(Math.sin(th), 2 / n2)]);
  }
  if (y <= pts[0][1]) return pts[0][0];
  for (let i = 1; i < pts.length; i++) {
    if (y <= pts[i][1]) {
      const t = (y - pts[i - 1][1]) / Math.max(pts[i][1] - pts[i - 1][1], 1e-6);
      return lerp(pts[i - 1][0], pts[i][0], t);
    }
  }
  return s.xE;
}

/**
 * A thin grid patch lying `offset` m off the body side (side = +1: +x) over z0..z1, y0..y1. UVs read from the
 * front of the car to the back on both sides (u = 0 at the front on the +x side, at the back on the -x side).
 */
function buildCarSidePatch(spec, side, z0, z1, y0, y1, offset = 0.003, nz = 10, ny = 6) {
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let j = 0; j <= ny; j++) {
    const v = j / ny;
    const y = lerp(y0, y1, v);
    for (let i = 0; i <= nz; i++) {
      const u = i / nz;
      const z = side > 0 ? lerp(z1, z0, u) : lerp(z0, z1, u);
      positions.push(side * (carBodyHalfWidthAt(spec, z, y) + offset), y, z);
      uvs.push(u, v);
      if (i < nz && j < ny) {
        const a = j * (nz + 1) + i;
        const b = a + 1;
        const c = a + nz + 1;
        const d = c + 1;
        // (one winding for both sides: z already runs the other way on the −x side, so the faces look outwards on both)
        indices.push(a, b, c, b, d, c);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function roundedRectShape(hw, hh, r) {
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

// Rounded box extruded along z, centred on the origin
function roundedBox(hw, hh, depth, r, bevel = 0.012) {
  const g = new THREE.ExtrudeGeometry(roundedRectShape(hw - bevel, hh - bevel, Math.max(0.002, r - bevel)), {
    depth: Math.max(0.001, depth - 2 * bevel),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 2
  });
  return g.translate(0, 0, -(depth - 2 * bevel) / 2);
}

/**
 * Builds a single wheel assembly (LatheGeometry tyre + recessed alloy lip + dished hub)
 * centered at the origin (for steerable/spinning player wheels) or translated to (x, r, z).
 */
function buildWheelParts(spec, side, translateToAxle = false, z = 0) {
  const r = spec.wheelRadius;
  const rim = r * 0.64;
  const width = r * 0.68;
  const wheelProfile = [
    new THREE.Vector2(rim + 0.014, -width * 0.44),
    new THREE.Vector2(r * 0.96, -width * 0.33),
    new THREE.Vector2(r, -width * 0.05),
    new THREE.Vector2(r, width * 0.05),
    new THREE.Vector2(r * 0.96, width * 0.33),
    new THREE.Vector2(rim + 0.014, width * 0.44)
  ];

  const x = translateToAxle ? side * spec.wheelX : 0;
  const y = translateToAxle ? r : 0;
  const zOff = translateToAxle ? z : 0;

  const tyre = new THREE.LatheGeometry(wheelProfile, 20)
    .rotateZ(-side * Math.PI * 0.5)
    .translate(x, y, zOff);
  const lip = new THREE.LatheGeometry(
    [new THREE.Vector2(rim + 0.014, width * 0.44), new THREE.Vector2(rim, width * 0.29)],
    20
  )
    .rotateZ(-side * Math.PI * 0.5)
    .translate(x, y, zOff);
  const backLip = new THREE.LatheGeometry(
    [new THREE.Vector2(rim, -width * 0.29), new THREE.Vector2(rim + 0.014, -width * 0.44)],
    20
  )
    .rotateZ(-side * Math.PI * 0.5)
    .translate(x, y, zOff);
  const hub = new THREE.CircleGeometry(rim, 20);
  hub.attributes.position.setZ(0, -0.015);
  hub.computeVertexNormals();
  hub.rotateY(side * Math.PI * 0.5).translate(x + side * width * 0.29, y, zOff);

  const backHub = new THREE.CircleGeometry(rim, 20);
  backHub.attributes.position.setZ(0, -0.015);
  backHub.computeVertexNormals();
  backHub.rotateY(-side * Math.PI * 0.5).translate(x - side * width * 0.29, y, zOff);

  const list = [
    part(tyre, CAR_PARTS.TYRE),
    part(lip, CAR_PARTS.ALLOY),
    part(backLip, CAR_PARTS.ALLOY),
    part(hub, CAR_PARTS.ALLOY),
    part(backHub, CAR_PARTS.ALLOY)
  ];

  if (translateToAxle) list.push(buildWheelWell(spec, side, z));
  return list;
}

// Dark arch liner behind a wheel, so the arch never shows through to the other side of the car
function buildWheelWell(spec, side, z) {
  const r = spec.wheelRadius;
  const width = r * 0.68;
  const wellOuter = new THREE.CircleGeometry(spec.wheelRadius + spec.archGap + 0.01, 10, 0, Math.PI)
    .rotateY(side * Math.PI * 0.5)
    .translate(side * (spec.wheelX - (width * 0.5 + 0.02)), r, z);
  const wellInner = new THREE.CircleGeometry(spec.wheelRadius + spec.archGap + 0.01, 10, 0, Math.PI)
    .rotateY(-side * Math.PI * 0.5)
    .translate(side * (spec.wheelX - (width * 0.5 + 0.02)), r, z);
  return part(mergeGeometries([wellOuter, wellInner]), CAR_PARTS.TRIM);
}

function buildSteerableWheelGeo(spec, side) {
  return mergeGeometries(buildWheelParts(spec, side, false));
}

function buildMirrors(spec) {
  const L = carLayout(spec);
  const z = spec.cabin.cowl - 0.17;
  const c = L.cabin(z);
  const list = [];
  for (const side of [-1, 1]) {
    const housing = roundedBox(0.1, 0.06, 0.085, 0.035, 0.014)
      .rotateY(side * 0.12)
      .translate(side * (c.beltX + 0.15), c.beltY + 0.085, z - 0.02);
    const arm = new THREE.BoxGeometry(0.12, 0.035, 0.06)
      .rotateZ(side * 0.35)
      .translate(side * (c.beltX + 0.04), c.beltY + 0.045, z);
    list.push(part(housing, CAR_PARTS.MIRROR), part(arm, CAR_PARTS.TRIM));
  }
  return list;
}

function buildRoofRails(spec) {
  const L = carLayout(spec);
  const cab = spec.cabin;
  const list = [];
  for (const side of [-1, 1]) {
    const sections = [0.04, 0.1, 0.9, 0.96].map((t, i) => {
      const z = lerp(cab.roofFront, cab.roofRear, t);
      const c = L.cabin(z);
      const x = side * c.railX * 0.8;
      const y = L.cabinTop(c, x) + (i === 0 || i === 3 ? 0.004 : 0.05);
      return [
        new THREE.Vector3(x - 0.02, y - 0.016, z),
        new THREE.Vector3(x + 0.02, y - 0.016, z),
        new THREE.Vector3(x + 0.02, y + 0.016, z),
        new THREE.Vector3(x - 0.02, y + 0.016, z)
      ].reverse();
    });
    list.push(part(new LoftGeometry(sections, { capStart: true, capEnd: true }), CAR_PARTS.TRIM));
  }
  return list;
}

// NYC medallion roof light: a lit, gently tapered box on a black mount
function taxiSignPlacement(spec) {
  const L = carLayout(spec);
  const cab = spec.cabin;
  const z = lerp(cab.roofFront, cab.roofRear, 0.45);
  const c = L.cabin(z);
  return { z, y: c.railY + c.h };
}

function buildTaxiSign(spec) {
  const { z, y } = taxiSignPlacement(spec);
  const shape = new THREE.Shape();
  const hw0 = 0.3;
  const hw1 = 0.27;
  const h = 0.15;
  const r = 0.035;
  shape.moveTo(-hw0, 0);
  shape.lineTo(hw0, 0);
  shape.lineTo(hw1, h - r);
  shape.quadraticCurveTo(hw1 - 0.004, h, hw1 - r, h);
  shape.lineTo(-hw1 + r, h);
  shape.quadraticCurveTo(-hw1 + 0.004, h, -hw1, h - r);
  shape.lineTo(-hw0, 0);
  const sign = new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 3
  }).translate(0, y + 0.03, z - 0.06);
  const mount = new THREE.BoxGeometry(0.46, 0.04, 0.12).translate(0, y + 0.012, z);
  return [part(sign, CAR_PARTS.SIGN), part(mount, CAR_PARTS.TRIM)];
}

// The lip on the tail (spec.spoiler), in the body's paint: a low wedge across it, rising to its trailing edge and
// running out towards its ends
function buildSpoiler(spec) {
  const { z, depth, halfW, height } = spec.spoiler, body = bodyProfile(spec);
  const top = (x, at) => { const s = body(at), t = Math.min(1, Math.abs(x) / s.xE); return s.yE + (s.yT - s.yE) * (1 - t * t); };
  const base = Math.max(z, spec.zRear + spec.tail.edge[0]); // (the deck's height before it rolls down into the tail)
  const sections = [-1, -0.9, -0.6, -0.2, 0.2, 0.6, 0.9, 1].map((u) => {
    const x = u * halfW, rise = height * Math.min(1, (1 - Math.abs(u)) * 4 + 0.12), y = top(x, base);
    return [new THREE.Vector3(x, top(x, z + depth) - 0.006, z + depth), new THREE.Vector3(x, y - 0.07, z + 0.012), new THREE.Vector3(x, y + rise, z)];
  });
  return part(new LoftGeometry(sections, { capStart: true, capEnd: true }), CAR_PARTS.BODY);
}
// The tailpipes under the tail (spec.pipes), a bright pair with dark throats
function buildPipes(spec) {
  const [x, y, r] = spec.pipes, list = [];
  for (const side of [-1, 1]) for (const k of [-1.12, 1.12]) {
    const at = [side * x + k * r, y, spec.zRear + 0.1];
    list.push(part(new THREE.CylinderGeometry(r, r, 0.24, 12, 1, true).rotateX(Math.PI / 2).translate(...at), CAR_PARTS.ALLOY));
    list.push(part(new THREE.RingGeometry(r * 0.78, r, 12).rotateY(Math.PI).translate(at[0], y, at[2] - 0.12), CAR_PARTS.ALLOY));
    list.push(part(new THREE.CircleGeometry(r * 0.8, 12).rotateY(Math.PI).translate(at[0], y, at[2] - 0.119), CAR_PARTS.TRIM));
  }
  return list;
}

// Wrap the bumper strips around the nose and tail. Six rectangular sections cost just 44 triangles each;
// the inner faces sit in the body, while the outer faces stand 2.5 cm proud of the tips.
function buildBumpers(spec) {
  return spec.bumpers.map(([y, h], end) => {
    const direction = end === 0 ? 1 : -1;
    const tip = end === 0 ? spec.zFront : spec.zRear;
    const sections = [];
    for (const side of [-1, 1]) {
      for (const setback of side < 0 ? [0.3, 0.07, 0] : [0, 0.07, 0.3]) {
        const z = tip - direction * setback;
        const x = side * (carBodyHalfWidthAt(spec, z, y) + 0.012);
        const innerX = x - side * 0.05;
        const outerZ = z + direction * 0.025;
        const innerZ = z - direction * 0.105;
        const section = [
          new THREE.Vector3(x, y - h, outerZ),
          new THREE.Vector3(innerX, y - h, innerZ),
          new THREE.Vector3(innerX, y + h, innerZ),
          new THREE.Vector3(x, y + h, outerZ)
        ];
        sections.push(direction > 0 ? section : section.reverse());
      }
    }
    return part(new LoftGeometry(sections, { capStart: true, capEnd: true }), CAR_PARTS.TRIM);
  });
}

function buildCarGeometry(spec, includeWheels = true) {
  const parts = [buildCarBody(spec, 1), buildCarCabin(spec, 1), ...buildMirrors(spec)];
  if (spec.strips !== false) parts.push(...buildBumpers(spec));
  if (spec.spoiler) parts.push(buildSpoiler(spec));
  if (spec.pipes) parts.push(...buildPipes(spec));
  for (const side of [-1, 1]) {
    for (const z of [-spec.wheelZ, spec.wheelZ]) {
      if (includeWheels) parts.push(...buildWheelParts(spec, side, true, z));
      else parts.push(buildWheelWell(spec, side, z));
    }
  }
  if (spec.rails) parts.push(...buildRoofRails(spec));
  if (spec.sign) parts.push(...buildTaxiSign(spec));
  return mergeGeometries(parts);
}

// A ~250-triangle stand-in for distant cars (a few pixels tall): the same body & glasshouse lofted from a handful of
// coarse sections, dark wheel blocks and the taxi's roof sign. Same attributes (partId, uv, normal) as the full
// model, so it renders with the same material and per-instance paint.
function buildCarProxyGeometry(spec) {
  const parts = [buildCarBody(spec, 0), buildCarCabin(spec, 0)];
  const r = spec.wheelRadius;
  for (const side of [-1, 1]) {
    for (const z of [-spec.wheelZ, spec.wheelZ]) {
      parts.push(part(new THREE.BoxGeometry(r * 0.6, r * 1.7, r * 1.7).translate(side * spec.wheelX, r * 0.88, z), CAR_PARTS.TYRE));
    }
  }
  if (spec.sign) {
    const { z, y } = taxiSignPlacement(spec);
    parts.push(part(new THREE.BoxGeometry(0.58, 0.16, 0.16).translate(0, y + 0.1, z), CAR_PARTS.SIGN));
  }
  return mergeGeometries(parts);
}

// Police roof light bar (Swiss: blue lenses only, flashing alternately on the two halves) for a body spec's roof, lit by
// createLightbarMaterial
function buildLightbarGeometry(spec = BODY_SPECS.sedan) {
  const L = carLayout(spec);
  const cab = spec.cabin;
  const z = lerp(cab.roofFront, cab.roofRear, 0.32);
  const c = L.cabin(z);
  const y = c.railY + c.h;
  const bar = roundedBox(0.13, 0.045, 1.12, 0.04, 0.02).rotateY(Math.PI / 2).translate(0, y + 0.075, z);
  const parts = [part(bar, CAR_PARTS.SIGN)];
  for (const side of [-1, 1]) {
    parts.push(part(new THREE.BoxGeometry(0.06, 0.05, 0.16).translate(side * 0.42, y + 0.02, z), CAR_PARTS.TRIM));
  }
  return mergeGeometries(parts);
}

let _lightbarMat = null;

// Light bar lenses: Swiss blue lights only (no red), the left & right halves flashing in alternation (double strobes),
// each car on its own phase
function createLightbarMaterial() {
  if (_lightbarMat) return _lightbarMat;
  const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.18, metalness: 0.1 });
  const lightbar = () => {
    const p = attribute('position', 'vec3');
    const partId = attribute('partId', 'float');
    const isLens = step(abs(partId.sub(CAR_PARTS.SIGN)), 0.25);
    const phase = fract(float(instanceIndex).mul(0.61803)).toVar();
    const t = fract(time.mul(1.6).add(phase)).toVar();
    const strobe = step(0.5, fract(t.mul(6.0)));
    const leftOn = step(t, 0.5).mul(strobe);
    const rightOn = step(0.5, t).mul(strobe);
    const isLeft = step(p.x, -0.035);
    const isRight = step(0.035, p.x);
    return { isLens, leftOn, rightOn, isLeft, isRight };
  };
  mat.colorNode = Fn(() => {
    const s = lightbar();
    const lens = mix(color(0xd8dde2), color(0x0f3c9a), max(s.isLeft, s.isRight));
    return mix(color(0x15181b), lens, s.isLens);
  })();
  mat.emissiveNode = Fn(() => {
    const s = lightbar();
    const on = s.isLeft.mul(s.leftOn).add(s.isRight.mul(s.rightOn));
    return color(0x2a6cff).mul(on.mul(7.0)).mul(s.isLens);
  })();
  _lightbarMat = mat;
  return mat;
}

// Filter-width anti-aliased 2D rounded rectangle SDF (ported from CarGenerator.js)
const roundedRect = Fn(([point, halfSize, radiusNode]) => {
  const pt = vec2(point).toVar();
  const hs = vec2(halfSize).toVar();
  const rad = float(radiusNode).toVar();
  const q = abs(pt).sub(hs).add(rad).toVar();
  const dist = length(max(q, vec2(0.0))).add(min(max(q.x, q.y), 0.0)).sub(rad).toVar();
  const edge = max(fwidth(dist), 0.001).toVar();
  return smoothstep(edge, edge.negate(), dist);
});

// IQ polynomial smooth maximum: rounds the corners of max()-combined half-plane distances
const smax = (a, b, k) => {
  const h = max(float(k).sub(abs(a.sub(b))), 0.0).div(k);
  return max(a, b).add(h.mul(h).mul(k * 0.25));
};

// Signed distance (approximate outside, exact inside) to a convex polygon given as outward half-planes [nx, ny, c]
const polygonDistance = (px, py, planes, k) => {
  let d = null;
  for (const plane of planes) {
    const [nx, ny, c] = Array.isArray(plane) ? plane : [plane.x, plane.y, plane.z]; // (numbers, or a vec3 uniform)
    const e = px.mul(nx).add(py.mul(ny)).sub(c);
    d = d === null ? e : smax(d, e, k);
  }
  return d;
};

// Outward half-planes of a counter-clockwise polygon, each edge moved in by its margin
function polygonPlanes(points, margins) {
  const planes = [];
  for (let i = 0; i < points.length; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[(i + 1) % points.length];
    const len = Math.hypot(bx - ax, by - ay);
    const nx = (by - ay) / len;
    const ny = -(bx - ax) / len;
    planes.push([nx, ny, ax * nx + ay * ny - margins[i]]);
  }
  return planes;
}

const coverage = (d) => {
  const w = max(fwidth(d), 0.0008);
  return smoothstep(w, w.negate(), d);
};

// The word TAXI as strokes, [x0, y0, x1, y1] each: the letters 1 high about y = 0, the word centred on x = 0
const TAXI_STROKES = [[-1.64, 0.5, -0.92, 0.5], [-1.28, 0.5, -1.28, -0.5], [-0.72, -0.5, -0.3, 0.5], [-0.3, 0.5, 0.12, -0.5], [-0.58, -0.18, -0.02, -0.18],
  [0.38, -0.5, 1.12, 0.5], [0.38, 0.5, 1.12, -0.5], [1.52, -0.5, 1.52, 0.5]];
/** How much of a roof sign's face at (u, v) (m from its middle, u to the reader's right) is lettering: TAXI, `height` m high */
const taxiLettering = (u, v, height) => {
  let d = null;
  for (const [x0, y0, x1, y1] of TAXI_STROKES) {
    const dx = x1 - x0, dy = y1 - y0, pu = u.div(height).sub(x0), pv = v.div(height).sub(y0), h = clamp(pu.mul(dx).add(pv.mul(dy)).div(dx * dx + dy * dy), 0.0, 1.0);
    const s = length(vec2(pu.sub(h.mul(dx)), pv.sub(h.mul(dy))));
    d = d ? min(d, s) : s;
  }
  return coverage(d.sub(0.1).mul(height));
};

const _carMaterialCache = new Map();
/** carState.w from here on: the car carries plate w - OWN_PLATE of js/plates.js plateList(), whatever its paint */
const OWN_PLATE = 10;
// The most pillars, door shut lines and handles a body has (the shared shader is built for that many; a body with
// fewer puts the rest CAR_FAR metres away, where no vertex is)
const CAR_PILLARS = 3, CAR_DOORS = 3, CAR_HANDLES = 2, CAR_FAR = 1000, CAMPER_WINDOWS = 3;
/**
 * Creates the TSL material for lofted vehicles.
 * Instanced traffic reads the per-instance `paintColor` (vec3) and `carState` (vec4: brake, left (+x) & right (-x)
 * turn signal, livery: 1 = police, OWN_PLATE + n = plate n of js/plates.js) attributes; with a fixed `fixedColorHex` (the player's taxi, wheels) the state is the
 * `material.userData.carState` uniform instead, with its fourth component controlling reverse lights.
 * Every mask is built once and shared by the colour, roughness, metalness & emissive graphs (TSL turns nodes used
 * more than once into temporaries), so the fragment shader evaluates each SDF a single time.
 */
function createLoftedCarMaterial(spec, fixedColorHex = null) {
  const cacheKey = `${spec.name}_${fixedColorHex ?? 'instanced'}`;
  if (_carMaterialCache.has(cacheKey)) {
    return _carMaterialCache.get(cacheKey);
  }

  const L = carLayout(spec);
  const cab = spec.cabin;
  const fixed = fixedColorHex !== null;
  const stateUniform = fixed ? uniform(new THREE.Vector4(0, 0, 0, 0)) : null;
  const state = fixed ? stateUniform : attribute('carState', 'vec4');
  const paint = fixed ? uniform(new THREE.Color(fixedColorHex)) : attribute('paintColor', 'vec3');

  // Every number of the body's own (its layout, lamps, plates, doors) is a uniform, and the parts a body may lack
  // (chrome strip, rear wiper, cladding, a third pillar) are built for all and switched by one: all the bodies share
  // one shader, so Safari's GPU process compiles and holds one pipeline for the fleet instead of one a body (each was
  // ~44 KB of WGSL; iOS kills that process at 300 MB)
  const U = (v) => uniform(v);
  const planeUniforms = (planes) => planes.map(([nx, ny, c]) => uniform(new THREE.Vector3(nx, ny, c)));
  const on = (flag) => U(flag ? 1 : 0);
  const axleZ = U(spec.wheelZ);
  const wheelR = U(spec.wheelRadius);
  const archR = U(L.archR);
  const cowl = U(cab.cowl), deck = U(cab.deck), roofRear = U(cab.roofRear);

  // Glass outlines from the glasshouse layout: side windows in side view (z, y), windshield & backlight from above
  // (|x|, z). Each edge is pulled in by its pillar / frame width; the seal outline sits a little further out.
  const bc = L.belt.cowl;
  const bd = L.belt.deck;
  const rf = L.rail.front;
  const rm = L.rail.mid;
  const rr = L.rail.rear;
  const sidePoly = [[cab.cowl, bc.y], [cab.roofFront, rf.y], [L.rail.roofMid, rm.y], [cab.roofRear, rr.y], [cab.deck, bd.y]];
  const { side: sideM, foot: footM, flank: flankM } = cab.margins || { side: 0.065, foot: 0.045, flank: 0.065 };
  const sideGlassPlanes = planeUniforms(polygonPlanes(sidePoly, [0.05, 0.03, 0.03, sideM, 0.02]));
  const sideSealPlanes = planeUniforms(polygonPlanes(sidePoly, [0.034, 0.016, 0.016, sideM - 0.015, 0.004]));
  const frontPoly = [[-1, cab.cowl], [-1, cab.roofFront], [rf.x, cab.roofFront], [bc.x, cab.cowl]];
  const frontGlassPlanes = planeUniforms(polygonPlanes(frontPoly, [0, 0.045, 0.06, 0.05]));
  const frontSealPlanes = planeUniforms(polygonPlanes(frontPoly, [0, 0.03, 0.045, 0.035]));
  const rearPoly = [[-1, cab.roofRear], [-1, cab.deck], [bd.x, cab.deck], [rr.x, cab.roofRear]];
  const rearGlassPlanes = planeUniforms(polygonPlanes(rearPoly, [0, footM, flankM, 0.05]));
  const rearSealPlanes = planeUniforms(polygonPlanes(rearPoly, [0, footM - 0.015, flankM - 0.015, 0.035]));
  const [hlX, hlY, hlW, hlH] = spec.headlight.map(U);
  const [tlX, tlY, tlW, tlH] = spec.taillight.map(U);
  const tallLamp = on(spec.taillight[3] > spec.taillight[2]); // (taller SUV lamps stack their sections vertically)
  // (twin round lamps, spec.roundTail: the lamp folded about its middle, a disc of its height on either side)
  const roundTail = on(spec.roundTail), [, , tailW, tailH] = spec.taillight;
  const tlHalfW = U(spec.roundTail ? tailH : tailW), tlCorner = U(spec.roundTail ? tailH : 0.022), tlFold = U(tailW - tailH);
  const [grY, grW, grH] = spec.grille.map(U);
  const [inY, inW, inH] = spec.intake.map(U);
  const [plateF, plateR] = spec.plates.map(U);
  const zFront = U(spec.zFront), zRear = U(spec.zRear);
  const frontZone = zFront.sub(0.55);
  const rearZone = zRear.add(0.55);
  const sillY = U(spec.sill[1][1]);
  const rearSill = U(spec.tail.sill[1]);
  const signY = U(taxiSignPlacement(spec).y + 0.105);
  const bumperLine = spec.bumperLine.map(U);
  const bumperRear = U(spec.bumpers[1][0]);
  const tailEdge = U(spec.tail.edge[1]);
  const bcY = U(bc.y), bdY = U(bd.y);
  const claddingY = U(spec.cladding || 0), hasCladding = on(spec.cladding > 0);
  const one = float(1.0);

  const p = attribute('position', 'vec3');
  const n = attribute('normal', 'vec3');
  const partId = attribute('partId', 'float');
  const isPart = (id) => step(abs(partId.sub(id)), 0.25);
  const isBody = isPart(CAR_PARTS.BODY);
  const isWindow = isPart(CAR_PARTS.WINDOW);
  const isTyre = isPart(CAR_PARTS.TYRE);
  const isAlloy = isPart(CAR_PARTS.ALLOY);
  const isTrim = isPart(CAR_PARTS.TRIM);
  const isMirror = isPart(CAR_PARTS.MIRROR);
  const isSign = isPart(CAR_PARTS.SIGN);
  const ax = abs(p.x);
  const isSide = smoothstep(0.45, 0.7, abs(n.x));
  const front = smoothstep(0.12, 0.38, n.z).mul(step(frontZone, p.z)).mul(isBody);
  const rear = smoothstep(0.12, 0.38, n.z.negate()).mul(step(p.z, rearZone)).mul(isBody);
  const under = smoothstep(-0.25, -0.55, n.y).mul(isBody);
  const belt = mix(bdY, bcY, clamp(p.z.sub(deck).div(cowl.sub(deck)), 0.0, 1.0));

  // Glasshouse: side windows (minus the B / C pillars), windshield & backlight, their black seals, chrome sill strip
  let sideG = polygonDistance(p.z, p.y, sideGlassPlanes, 0.07);
  for (let k = 0; k < CAR_PILLARS; k++) sideG = max(sideG, float(0.036).sub(abs(p.z.sub(U(cab.pillars[k] ?? CAR_FAR)))));
  const backlight = coverage(polygonDistance(ax, p.z, rearGlassPlanes, 0.09)).mul(isWindow);
  const glass = max(max(coverage(sideG), coverage(polygonDistance(ax, p.z, frontGlassPlanes, 0.09))), backlight.div(max(isWindow, 1e-4)))
    .mul(isWindow);
  const seal = max(
    coverage(polygonDistance(p.z, p.y, sideSealPlanes, 0.07)),
    max(coverage(polygonDistance(ax, p.z, frontSealPlanes, 0.09)), coverage(polygonDistance(ax, p.z, rearSealPlanes, 0.09)))
  ).mul(isWindow);
  const chromeBelt = smoothstep(0.003, 0.006, p.y.sub(belt))
    .mul(smoothstep(0.016, 0.012, p.y.sub(belt)))
    .mul(smoothstep(0.5, 0.7, abs(n.x)))
    .mul(step(deck.add(0.05), p.z))
    .mul(step(p.z, cowl.sub(0.08)))
    .mul(isWindow)
    .mul(on(spec.chrome));
  const chmsl = roundedRect(vec2(p.x, p.z.sub(roofRear.sub(0.075))), vec2(0.14, 0.012), 0.005).mul(backlight).mul(step(n.z, -0.1));
  const rearWiper = roundedRect(vec2(p.x.add(0.15), p.z.sub(deck.add(0.075))), vec2(0.22, 0.006), 0.003).mul(backlight).mul(on(spec.rearWiper));

  // Wheel arches: distance from the nearest axle in side view (or from the hub of a centred, spinning wheel)
  const isCenteredWheel = step(abs(p.z), wheelR.add(0.05)).mul(max(isTyre, isAlloy));
  const wheelVec = mix(vec2(abs(p.z).sub(axleZ), p.y.sub(wheelR)), vec2(p.z, p.y), isCenteredWheel);
  const wheelDist = length(wheelVec);
  // (the arch's inner wall: dark and dull, or it catches the sky's light round the tyre)
  const archWall = max(step(abs(wheelVec.x), archR.add(0.008)).mul(step(p.y, wheelR)), step(wheelDist, archR)).mul(isBody);

  // Lamps, grilles & plates on the nose and tail (projected along z, so the lamps wrap around the corners)
  const hlUV = vec2(ax.sub(hlX), p.y.sub(hlY));
  const headlight = roundedRect(hlUV, vec2(hlW, hlH), 0.01).mul(smoothstep(0.02, 0.25, n.z)).mul(step(frontZone, p.z)).mul(isBody);
  const turnFront = smoothstep(hlX.add(hlW.mul(0.65)), hlX.add(hlW.mul(0.72)), ax).mul(headlight);
  const divider = smoothstep(max(fwidth(ax), 0.007), 0.002, abs(hlUV.x.add(hlW.mul(0.1))));
  const headlightLens = roundedRect(hlUV, vec2(hlW.sub(0.012), hlH.sub(0.012)), 0.006)
    .mul(headlight).mul(one.sub(max(divider, turnFront)));
  const drlDist = abs(hlUV.y.add(hlH.mul(0.6)));
  const drlEdge = max(fwidth(drlDist), 0.006);
  const drl = smoothstep(drlEdge, 0.0, drlDist).mul(headlight).mul(one.sub(turnFront));
  const grille = roundedRect(vec2(p.x, p.y.sub(grY)), vec2(grW, grH), 0.015).mul(front);
  const intake = roundedRect(vec2(p.x, p.y.sub(inY)), vec2(inW, inH), 0.04).mul(front);
  // Swiss plates (plates.js): front 300 × 80 mm, rear long format 500 × 110 mm
  const plateFront = roundedRect(vec2(p.x, p.y.sub(plateF)), vec2(0.15, 0.04), 0.006).mul(front);
  const tlUV = vec2(ax.sub(tlX), p.y.sub(tlY));
  const tlAt = vec2(mix(tlUV.x, abs(tlUV.x).sub(tlFold), roundTail), tlUV.y);
  const taillight = roundedRect(tlAt, vec2(tlHalfW, tlH), tlCorner)
    .mul(smoothstep(0.02, 0.25, n.z.negate()))
    .mul(step(p.z, rearZone))
    .mul(isBody);
  // Sedans use horizontal lenses; taller SUV lamps stack their three sections vertically.
  // (Round ones: the hearts of the outer pair are amber, those of the inner pair clear, the rings round them red.)
  const tailHeart = smoothstep(0.52, 0.38, length(tlAt).div(tlH)).mul(sign(tlUV.x));
  const tailAxis = mix(mix(tlUV.x.div(tlW), tlUV.y.div(tlH), tallLamp), tailHeart, roundTail);
  const tailDivider = coverage(min(abs(tailAxis.sub(0.52)), abs(tailAxis.add(0.55))).sub(0.025));
  const tailLens = roundedRect(tlAt, vec2(tlHalfW.sub(0.006), tlH.sub(0.006)), tlCorner.sub(0.005))
    .mul(taillight).mul(one.sub(tailDivider));
  const turnRearSection = smoothstep(0.50, 0.54, tailAxis);
  const reverseRearSection = smoothstep(-0.53, -0.57, tailAxis);
  const turnRear = turnRearSection.mul(tailLens);
  const redLens = tailLens.mul(one.sub(max(turnRearSection, reverseRearSection)));
  const plateRear = roundedRect(vec2(p.x, p.y.sub(plateR)), vec2(0.25, 0.055), 0.006).mul(rear);
  const platePocket = roundedRect(vec2(p.x, p.y.sub(plateR.add(0.01))), vec2(0.29, 0.1), 0.03).mul(rear);
  const trunkHandle = roundedRect(vec2(p.x, p.y.sub(plateR.add(0.125))), vec2(0.18, 0.012), 0.008).mul(rear);
  const plateRecess = max(
    roundedRect(vec2(p.x, p.y.sub(plateF)), vec2(0.168, 0.056), 0.01).mul(front),
    roundedRect(vec2(p.x, p.y.sub(plateR)), vec2(0.27, 0.073), 0.016).mul(rear)
  );
  const rearValance = smoothstep(rearSill.add(0.07), rearSill.add(0.015), p.y).mul(rear);
  const reflector = roundedRect(vec2(ax.sub(0.64), p.y.sub(bumperRear.add(0.065))), vec2(0.065, 0.012), 0.006).mul(rear);
  const trunkWidth = mix(tlX.sub(tlW).sub(0.025), tlX, smoothstep(tlY.sub(tlH), tailEdge, p.y));
  const trunkEdge = max(ax.sub(trunkWidth), bumperLine[1].sub(p.y));
  const panelSeam = max(
    smoothstep(0.006, 0.0025, abs(p.y.sub(bumperLine[0]))).mul(step(ax, hlX.sub(hlW.mul(0.6)))).mul(front),
    coverage(abs(trunkEdge).sub(0.003)).mul(rear)
  );
  const cowlPanel = smoothstep(cowl.add(0.085), cowl.add(0.07), p.z)
    .mul(smoothstep(cowl.sub(0.04), cowl.sub(0.02), p.z))
    .mul(step(0.6, n.y))
    .mul(isBody);
  const signFace = smoothstep(0.55, 0.75, abs(n.z)).mul(isSign);
  const signGlyph = taxiLettering(p.x.mul(sign(n.z)), p.y.sub(signY), 0.088); // (read from ahead and from behind)
  const mirrorGlass = isMirror.mul(step(0.55, n.z.negate()));
  const lamp = max(headlight, taillight);
  const plates = max(plateFront, plateRear);
  const cladding = max(smoothstep(claddingY.add(0.01), claddingY.sub(0.01), p.y), smoothstep(archR.add(0.075), archR.add(0.06), wheelDist))
    .mul(isBody)
    .mul(one.sub(lamp))
    .mul(one.sub(plates))
    .mul(hasCladding);

  // 5-spoke alloys (branchless 5-ray star SDF) with rim ring & hub, lug ribs on the tyre tread
  const wDir = wheelVec.div(max(wheelDist, 0.0001));
  let spokes = float(0.0);
  for (let k = 0; k < 5; k++) {
    const ang = (k * Math.PI * 2) / 5;
    const cs = Math.cos(ang);
    const sn = Math.sin(ang);
    const alongSpoke = wDir.x.mul(cs).add(wDir.y.mul(sn));
    const perp = abs(wDir.x.mul(sn).sub(wDir.y.mul(cs))).mul(wheelDist);
    spokes = max(spokes, smoothstep(0.034, 0.018, perp).mul(step(0.0, alongSpoke)));
  }
  const rimRing = smoothstep(wheelR.mul(0.56), wheelR.mul(0.6), wheelDist);
  const centerHub = smoothstep(0.068, 0.042, wheelDist);
  const centerCap = smoothstep(0.03, 0.018, wheelDist);
  const valveDot = smoothstep(0.028, 0.014, length(wheelVec.sub(vec2(0.0, wheelR.mul(-0.48)))));
  const alloyMetal = clamp(max(max(spokes, valveDot), max(rimRing, centerHub)).sub(centerCap.mul(0.85)), 0.0, 1.0);

  // Black plastic & rubber (grilles, seals, trims, tyres, cladding) is matte; lamps, glass & chrome are glossy
  const matte = max(
    max(max(isTyre, isTrim), max(intake, grille)),
    max(max(rearValance, max(under, archWall)), max(max(cowlPanel, cladding), max(rearWiper, seal.mul(one.sub(max(glass, chromeBelt))))))
  );

  // ---- Colour ---------------------------------------------------------------------------------------------------
  // Liveries: the Kantonspolizei Graubünden's patrol cars (white estates with a fluorescent-orange retro-reflective
  // band and a blue stripe along the flanks, "POLIZEI" in blue on the front doors and bonnet, the cantonal shield on
  // the wings, the force's trilingual name small on the rear doors: the lettering from plates.js's livery atlas).
  // Davos taxis carry only their roof sign.
  const isPoliceCar = fixed ? float(0) : step(0.5, state.w).mul(step(state.w, 1.5));
  const isPolice = isPoliceCar.mul(isSide).mul(isBody);
  const along = smoothstep(zRear.add(0.22), zRear.add(0.3), p.z).mul(smoothstep(zFront.sub(0.28), zFront.sub(0.36), p.z));
  const orangeBand = smoothstep(0.505, 0.51, p.y).mul(smoothstep(0.655, 0.65, p.y)).mul(along);
  const blueStripe = smoothstep(0.455, 0.46, p.y).mul(smoothstep(0.5, 0.495, p.y)).mul(along);
  const band = max(orangeBand, blueStripe);
  const LA = LIVERY_ATLAS, LS = LA.side, LH = LA.hood;
  const livery = liveryAtlasTexture();
  // Flank decals, read from outside: the nose to the viewer's left on the +x side, to the right on the -x side
  const sideU = mix(p.z.sub(LS.zRear), float(LS.zFront).sub(p.z), step(0.0, n.x)).div(LS.zFront - LS.zRear);
  const sideV = float(LS.top).sub(p.y).div(LS.top - LS.bottom);
  const sideUV = vec2(sideU.mul(LS.w).add(LS.x).div(LA.w), one.sub(sideV.mul(LS.h).add(LS.y).div(LA.h)));
  const inSide = step(abs(sideU.sub(0.5)), 0.5).mul(step(abs(sideV.sub(0.5)), 0.5));
  const sideDecal = livery ? texture(livery, sideUV) : vec4(0.0);
  // The bonnet's decal, read from ahead
  const hoodU = p.x.add(LH.halfWidth).div(2 * LH.halfWidth);
  const hoodV = p.z.sub(LH.zCowl).div(LH.zNose - LH.zCowl);
  const hoodUV = vec2(hoodU.mul(LH.w).add(LH.x).div(LA.w), one.sub(hoodV.mul(LH.h).add(LH.y).div(LA.h)));
  const onHood = isPoliceCar.mul(isBody).mul(step(0.6, n.y)).mul(step(abs(hoodU.sub(0.5)), 0.5)).mul(step(abs(hoodV.sub(0.5)), 0.5));
  const hoodDecal = livery ? texture(livery, hoodUV) : vec4(0.0);
  const decalA = max(sideDecal.a.mul(inSide).mul(isPolice), hoodDecal.a.mul(onHood));
  const decalRGB = mix(sideDecal.rgb, hoodDecal.rgb, onHood);
  const foil = mix(color(POLICE_ORANGE), color(POLICE_BLUE), blueStripe);
  const painted = mix(mix(paint, foil, band.mul(isPolice)), decalRGB, decalA);

  // Panel shading: soft occlusion low down & under the arch lips; unpainted cladding (SUVs); door shut lines &
  // handles; trunk / hood shut lines; black cowl panel under the windshield
  const archLip = smoothstep(archR.add(0.05), archR.sub(0.005), wheelDist).mul(smoothstep(0.6, 0.9, ax));
  const ao = smoothstep(0.2, 0.62, p.y).mul(0.22).add(0.78).mul(one.sub(archLip.mul(0.55)));
  const onDoors = isSide.mul(smoothstep(sillY.add(0.04), sillY.add(0.07), p.y)).mul(smoothstep(0.0, -0.015, p.y.sub(belt)));
  let seams = float(0.0);
  for (let k = 0; k < CAR_DOORS; k++) seams = max(seams, smoothstep(0.009, 0.003, abs(p.z.sub(U(spec.doors[k] ?? CAR_FAR)))));
  for (let k = 0; k < CAR_HANDLES; k++) {
    seams = max(seams, roundedRect(vec2(p.z.sub(U(spec.handles[k] ?? CAR_FAR)), p.y.sub(belt.sub(0.095))), vec2(0.06, 0.011), 0.008));
  }
  let body = mix(painted.mul(ao), color(0x1e2124), cladding);
  body = body.mul(one.sub(seams.mul(onDoors).mul(0.55))).mul(one.sub(panelSeam.mul(0.5)));
  body = mix(body, color(0x15181b), cowlPanel);
  // A camper's box (BODY_SPECS.camper): framed windows, the door with its own window, a stripe (a body without them puts
  // them CAR_FAR metres away)
  const cp = spec.camper || {}, cpWin = cp.windows || [], cpDoor = cp.door || [CAR_FAR, 0.1, 0, 0.1], cpStripe = cp.stripe || [CAR_FAR, CAR_FAR];
  const onBoxSide = isSide.mul(isBody);
  let boxGlass = float(0.0), boxFrame = float(0.0);
  for (let k = 0; k < CAMPER_WINDOWS; k++) {
    const [wz, ww, wy, wh] = cpWin[k] || [CAR_FAR, 0.1, 0, 0.1];
    const at = vec2(p.z.sub(U(wz)), p.y.sub(U(wy)));
    boxGlass = max(boxGlass, roundedRect(at, vec2(U(ww), U(wh)), 0.07));
    boxFrame = max(boxFrame, roundedRect(at, vec2(U(ww + 0.035), U(wh + 0.035)), 0.09));
  }
  const doorMid = U((cpDoor[2] + cpDoor[3]) / 2), doorHalf = U((cpDoor[3] - cpDoor[2]) / 2);
  const doorAt = vec2(p.z.sub(U(cpDoor[0])), p.y.sub(doorMid));
  const doorLine = roundedRect(doorAt, vec2(U(cpDoor[1]), doorHalf), 0.05).sub(roundedRect(doorAt, vec2(U(cpDoor[1] - 0.018), doorHalf.sub(0.018)), 0.04))
    .mul(step(p.x, 0.0));
  const doorWin = roundedRect(vec2(p.z.sub(U(cpDoor[0])), p.y.sub(doorMid.add(doorHalf.mul(0.45)))), vec2(U(cpDoor[1] - 0.09), doorHalf.mul(0.22)), 0.05).mul(step(p.x, 0.0));
  boxGlass = max(boxGlass, doorWin).mul(onBoxSide);
  boxFrame = max(boxFrame, doorLine).mul(onBoxSide);
  const boxStripe = smoothstep(U(cpStripe[0]).sub(0.005), U(cpStripe[0]), p.y).mul(smoothstep(U(cpStripe[1]).add(0.005), U(cpStripe[1]), p.y))
    .mul(onBoxSide).mul(step(p.z, U(1.15)));
  body = mix(body, color(0x5d6369), boxStripe);
  body = mix(body, color(0x26292c), boxFrame);
  body = mix(body, mix(color(0x141b21), color(0x2b3640), smoothstep(-0.4, 0.4, p.y.sub(U(2.1)))), boxGlass);

  // Nose: slatted grilles and broad divided reflectors inside squared lamp housings, with outer amber indicators.
  const slats = step(0.5, fract(p.y.mul(42.0))).mul(0.4).add(0.6);
  body = mix(body, color(0x111417).mul(slats), max(intake, grille));
  const lensShade = smoothstep(0.0, hlH, abs(hlUV.y)).mul(0.35).add(0.65);
  const lampColor = mix(mix(color(0x30383e), color(0xc2ccd2).mul(lensShade), headlightLens), color(0xe4e9eb), drl);
  body = mix(body, mix(lampColor, color(0xc5802b), turnFront), headlight);
  // Tail: thin rubber seals around divided red, amber and clear lenses.
  const tailShade = smoothstep(0.0, tlH, abs(tlUV.y)).mul(-0.3).add(1.0);
  const tailColor = mix(mix(color(0xae1821).mul(tailShade), color(0xc56b18), turnRearSection), color(0xbac4c9), reverseRearSection);
  body = mix(body, color(0x15181b), rearValance);
  body = mix(body, color(0x7a0a10), reflector);
  body = mix(body, color(0x222326), taillight);
  body = mix(body, tailColor, tailLens);
  // Shaded recess and handle sit in the painted trunk / hatch, above the bumper.
  const pocketShade = smoothstep(plateR.sub(0.09), plateR.add(0.115), p.y).mul(-0.25).add(0.9);
  body = mix(body, body.mul(pocketShade), platePocket);
  body = mix(body, color(0x303438), trunkHandle);
  body = mix(body, color(0x24292d), plateRecess);
  // One of the atlas's plates per car (from its paint; the player's car carries plate 0, from Graubünden): the rear plate
  // read from behind (x mirrored), the front one from ahead
  // (the patrol cars carry POLICE_PLATE, which no other car does: a hash landing on it moves on to the next plate)
  const hashedVariant = fixed ? float(0) : floor(fract(paint.r.mul(7).add(paint.g.mul(13)).add(paint.b.mul(17))).mul(PLATE_COUNT));
  // (a car of the player's own its own one: carState.w = OWN_PLATE + its index)
  const plateVariant = fixed ? hashedVariant : mix(
    mix(hashedVariant.add(step(abs(hashedVariant.sub(POLICE_PLATE)), 0.5)), float(POLICE_PLATE), isPoliceCar),
    floor(state.w.sub(OWN_PLATE).add(0.5)), step(OWN_PLATE - 0.5, state.w)
  );
  const plateRow = floor(plateVariant.div(PLATE_ATLAS.cols)), plateCol = plateVariant.sub(plateRow.mul(PLATE_ATLAS.cols));
  const atlasUV = (u, v, top, h) => vec2(plateCol.add(u).div(PLATE_ATLAS.cols), one.sub(plateRow.add(one.sub(v)).mul(h).add(top).div(PLATE_ATLAS.size)));
  const plateAtlas = plateAtlasTexture();
  const rearPlateColor = texture(plateAtlas, atlasUV(p.x.div(-0.5).add(0.5), p.y.sub(plateR).div(0.11).add(0.5), 0, PLATE_ATLAS.rearH)).rgb;
  const frontPlateColor = texture(plateAtlas, atlasUV(p.x.div(0.3).add(0.5), p.y.sub(plateF).div(0.08).add(0.5), PLATE_ATLAS.frontY, PLATE_ATLAS.frontH)).rgb;
  body = mix(body, color(0xf2f2ee), plates);
  body = mix(body, rearPlateColor, plateRear);
  body = mix(body, frontPlateColor, plateFront);
  body = mix(body, color(0x0e1013), max(under, archWall));

  // Glasshouse: tinted glass, black seals & B / C pillars, painted roof & A pillars, chrome sill strip, CHMSL
  const glassCol = mix(color(0x0a1016), color(0x1a2632), smoothstep(0.2, 0.9, n.y));
  let windowCol = mix(mix(mix(mix(paint, color(0x111315), seal), glassCol, glass), color(0xc9ced3), chromeBelt), color(0x6a0a0e), chmsl);
  windowCol = mix(windowCol, color(0x15181b), rearWiper);

  // Mirror caps (paint, glass facing back), taxi roof light, trims, alloys & tyres
  const mirrorCol = mix(paint, color(0x7c8a94), mirrorGlass);
  const signCol = mix(color(0xf3efe2), mix(color(0xffe9a0), color(0x0c0d0f), signGlyph), signFace);
  const alloyCol = mix(color(0x0b0e12), color(0xd8e0e8), alloyMetal);
  const treadZone = smoothstep(wheelR.mul(0.74), wheelR.mul(0.83), wheelDist);
  const tyreBase = smoothstep(wheelR.mul(0.85), wheelR.mul(0.94), wheelDist).mul(0.22).add(0.78);
  const tyreCol = color(0x16181b).mul(tyreBase.add(spokes.mul(treadZone).mul(0.24)));

  let col = mix(body, windowCol, isWindow);
  col = mix(col, mirrorCol, isMirror);
  col = mix(col, signCol, isSign);
  col = mix(col, color(0x1b1e21), isTrim);
  col = mix(col, alloyCol, isAlloy);
  col = mix(col, tyreCol, isTyre);

  // ---- Roughness & metalness ---------------------------------------------------------------------------------------
  const alloySpokes = max(spokes, rimRing).mul(isAlloy);
  const glossy = max(max(max(max(glass, chromeBelt), mirrorGlass), lamp), boxGlass);
  let rough = mix(float(0.26), float(0.15), glossy);
  rough = mix(rough, float(0.4), plates);
  rough = mix(rough, float(0.35), isSign);
  rough = mix(rough, float(0.82), max(matte, isAlloy.sub(alloySpokes)));

  let metal = mix(float(0.34), float(0.14), glass);
  metal = mix(metal, float(0.6), max(lamp, mirrorGlass));
  metal = mix(metal, float(0.95), chromeBelt);
  metal = mix(metal, float(0.86), alloySpokes);
  metal = mix(metal, float(0.08), plates);
  metal = mix(metal, float(0.04), max(matte, isSign));

  // ---- Emissive: running, brake, reverse & turn lights, CHMSL, taxi roof light -----------------------------------
  const brake = state.x;
  const blink = max(state.y.mul(step(0.0, p.x)), state.z.mul(step(p.x, 0.0)));
  const nightHeadlamp = smoothstep(0.60, 1.15, cityUniforms.uInteriorGlow);
  const headlamps = color(0xfff8ec)
    .mul(headlightLens.mul(2.2).add(drl.mul(0.65)))
    .mul(nightHeadlamp)
    .mul(one.sub(turnFront.mul(blink)));
  const tail = color(0xff0a12).mul(redLens.mul(tailShade).mul(brake.mul(2.1).add(nightHeadlamp.mul(0.4))));
  const stop = color(0xff0a12).mul(chmsl.mul(brake).mul(2.1));
  const turn = color(0xff9a14).mul(max(turnFront, turnRear).mul(blink).mul(2.2));
  // (faint by day, so that the lettering stands out; full at night)
  const signLight = color(0xffe28a).mul(signFace.mul(one.sub(signGlyph)).mul(nightHeadlamp.mul(0.75).add(0.2)));
  // The retro-reflective foil catches the street lights at night
  const foilGlow = foil.mul(band.mul(isPolice).mul(nightHeadlamp).mul(0.3));

  const mat = new THREE.MeshStandardNodeMaterial();
  if (fixed) mat.userData.carState = stateUniform;
  mat.colorNode = col;
  mat.roughnessNode = rough;
  mat.metalnessNode = metal;
  mat.emissiveNode = headlamps.add(tail).add(stop).add(turn).add(signLight).add(foilGlow);
  if (fixed) mat.emissiveNode = mat.emissiveNode.add(color(0xf0f6ff).mul(tailLens).mul(reverseRearSection).mul(state.w).mul(1.8));

  _carMaterialCache.set(cacheKey, mat);
  return mat;
}

// ============================================================================
// 3. TUBE SECTIONS ALONG A POLYLINE (the helicopter's skids; the people are built in pedestrians.js)
// ============================================================================
function ring(center, rx, rz, segments = 6, phase = 0) {
  return Array.from({ length: segments }, (_, i) => {
    const a = (i / segments) * Math.PI * 2 + phase;
    return new THREE.Vector3(center.x + Math.cos(a) * rx, center.y, center.z + Math.sin(a) * rz);
  });
}

function limbSections(joints, segments = 6, phase = 0) {
  const rotation = new THREE.Quaternion();
  return joints.map(([center, rx, rz], i) => {
    const before = joints[Math.max(0, i - 1)][0];
    const after = joints[Math.min(joints.length - 1, i + 1)][0];
    rotation.setFromUnitVectors(_down, after.clone().sub(before).normalize());
    return ring(new THREE.Vector3(), rx, rz, segments, phase).map((p) =>
      p.applyQuaternion(rotation).add(center)
    );
  });
}

// ============================================================================
// 4. LOFTED MTA BUS GEOMETRY & TSL MATERIAL
// ============================================================================
// A 40-ft low-floor MTA bus lofted with the car body machinery: rounded plan-view corners, a raked windshield, a
// tight roof radius and arches over the wheels; bumpers, the folded front bike rack, stalk mirrors and the roof AC &
// battery pods are separate pieces of the same mesh (partId). Windows, doors, livery & lamps are painted by
// createLoftedBusMaterial(); destination signs are textured panels (buildBusSignGeometry).
const BUS_PARTS = {
  BODY: 0,
  TRIM: 1,
  POD: 2
};

const BUS_SPEC = {
  name: 'bus',
  headlight: [0.79, 0.8], // midpoint of each pair of white lamps; excludes the outer amber indicator
  zFront: 5.78,
  zRear: -5.78,
  wheelRadius: 0.48,
  wheelZ: 3.6,
  wheelX: 1.24,
  archGap: 0.09,
  archFlare: 0,
  tuck: 0.05,
  stationStep: 0.62,
  lowerRound: 2.6,
  upperRound: 6,
  upperSamples: [0.3, 0.56, 0.74, 0.88, 1],
  halfWidth: [[5.78, 1.3], [-5.78, 1.3]],
  sill: [[5.78, 0.36], [-5.78, 0.36]],
  shoulder: [[5.78, 1.05], [-5.78, 1.05]],
  edge: [[5.78, 2.96], [-5.78, 2.96]],
  crown: [[5.78, 0.045], [-5.78, 0.045]],
  tumble: [[5.78, 0.17], [-5.78, 0.17]],
  nose: { halfWidth: [0.28, 1.02, 2], edge: [0.24, 2.68, 2], crown: [0.24, 0.005, 2], sill: [0.07, 0.44, 2], shoulder: [0.2, 0.95, 2] },
  tail: { halfWidth: [0.24, 1.06, 2], edge: [0.2, 2.72, 2], crown: [0.2, 0.005, 2], sill: [0.09, 0.46, 2], shoulder: [0.2, 0.95, 2] },
  rake: 0.15, // how far the top of the windshield leans back
  window: [1.24, 2.44], // side window band (y)
  frontDoor: [4.36, 5.36], // curb-side (-x) doors (z ranges)
  rearDoor: [-1.52, -0.5]
};

// The windshield rake: the upper front leans back by up to BUS_SPEC.rake, fading out along the first metre
function busRake(y, z) {
  const s = BUS_SPEC;
  const along = Math.min(1, Math.max(0, (z - (s.zFront - 1.0)) / 1.0));
  const up = Math.min(1, Math.max(0, (y - 1.0) / 1.75));
  return s.rake * along * along * Math.pow(up, 1.3);
}

function buildLoftedBusBodyGeometry() {
  const s = BUS_SPEC;
  const body = buildBodyLoft(s, 1);
  const pos = body.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) - busRake(pos.getY(i), pos.getZ(i)));
  body.computeVertexNormals();
  const parts = [part(body, BUS_PARTS.BODY)];

  // Bumpers, front bike rack (folded), stalk mirrors
  parts.push(part(roundedBox(1.24, 0.12, 0.24, 0.07, 0.03).translate(0, 0.5, s.zFront - 0.05), BUS_PARTS.TRIM));
  parts.push(part(roundedBox(1.24, 0.11, 0.22, 0.06, 0.03).translate(0, 0.48, s.zRear + 0.05), BUS_PARTS.TRIM));
  const rackZ = s.zFront + 0.13;
  parts.push(part(roundedBox(0.5, 0.024, 0.05, 0.02, 0.008).translate(0, 1.0, rackZ + 0.05), BUS_PARTS.TRIM));
  parts.push(part(roundedBox(0.46, 0.02, 0.05, 0.018, 0.008).translate(0, 0.74, rackZ), BUS_PARTS.TRIM));
  for (const side of [-1, 1]) {
    parts.push(part(new THREE.BoxGeometry(0.035, 0.36, 0.035).rotateX(-0.14).translate(side * 0.47, 0.83, rackZ + 0.02), BUS_PARTS.TRIM));
    // Mirror stalk from the roof corner, curving forward & out to a tall mirror head ahead of the windshield corner
    const stalk = new THREE.BoxGeometry(0.035, 0.035, 0.5)
      .rotateX(0.55)
      .rotateY(side * 0.35)
      .translate(side * 1.2, 2.58, s.zFront - 0.12);
    const head = roundedBox(0.075, 0.2, 0.06, 0.03, 0.012).translate(side * 1.36, 2.24, s.zFront + 0.12);
    parts.push(part(stalk, BUS_PARTS.TRIM), part(head, BUS_PARTS.TRIM));
  }

  // Roof equipment: air-conditioning pod at the rear, hybrid battery pod ahead of it
  const roofY = s.edge[0][1] + s.crown[0][1];
  parts.push(part(roundedBox(0.98, 0.15, 2.5, 0.12, 0.05).translate(0, roofY + 0.1, -3.55), BUS_PARTS.POD));
  parts.push(part(roundedBox(0.82, 0.1, 3.0, 0.08, 0.04).translate(0, roofY + 0.06, 1.1), BUS_PARTS.POD));

  // Arch liners
  for (const side of [-1, 1]) {
    for (const z of [-s.wheelZ, s.wheelZ]) {
      const well = new THREE.CircleGeometry(s.wheelRadius + s.archGap + 0.01, 10, 0, Math.PI)
        .rotateY(side * Math.PI * 0.5)
        .translate(side * (s.wheelX - 0.2), s.wheelRadius, z);
      parts.push(part(well, BUS_PARTS.TRIM));
    }
  }
  return mergeGeometries(parts);
}

/**
 * Destination sign panels for the bus's sign texture (route badge + destination): above the windshield, on the curb
 * side by the front door, and the route badge alone above the rear window. Same object space as the bus body.
 */
function buildBusSignGeometry() {
  const s = BUS_SPEC;
  const panels = [];
  const yF = 2.55;
  const front = new THREE.PlaneGeometry(1.9, 0.27);
  front.rotateX(-Math.atan2(s.rake * 1.3 * 0.62, 1.75));
  front.translate(0, yF, s.zFront - busRake(yF, s.zFront) + 0.012);
  panels.push(front);
  const side = new THREE.PlaneGeometry(1.15, 0.2).rotateY(-Math.PI / 2);
  side.translate(-(carBodyHalfWidthAt(s, 3.9, 2.58) + 0.006), 2.58, 3.9);
  panels.push(side);
  const rear = new THREE.PlaneGeometry(0.52, 0.2);
  const uv = rear.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.29);
  rear.rotateY(Math.PI).translate(0, 2.55, s.zRear - 0.012);
  panels.push(rear);
  return mergeGeometries(panels);
}

// Bus wheel: tall tyre with a deep steel disc, 10 lug nuts and a hub cap on both outer and inner faces (spins about x, centred on the origin)
function buildBusWheelGeo(side) {
  const r = BUS_SPEC.wheelRadius;
  const w = 0.3;
  const tyre = new THREE.LatheGeometry(
    [
      new THREE.Vector2(r * 0.72, -w * 0.5),
      new THREE.Vector2(r * 0.97, -w * 0.38),
      new THREE.Vector2(r, 0),
      new THREE.Vector2(r * 0.97, w * 0.38),
      new THREE.Vector2(r * 0.72, w * 0.5)
    ],
    20
  );
  const disc = new THREE.LatheGeometry(
    [new THREE.Vector2(r * 0.72, w * 0.5), new THREE.Vector2(r * 0.66, w * 0.4), new THREE.Vector2(r * 0.56, w * 0.18), new THREE.Vector2(0.15, w * 0.16)],
    20
  );
  const backDisc = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0, -w * 0.16),
      new THREE.Vector2(0.15, -w * 0.16),
      new THREE.Vector2(r * 0.56, -w * 0.18),
      new THREE.Vector2(r * 0.66, -w * 0.4),
      new THREE.Vector2(r * 0.72, -w * 0.5)
    ],
    20
  );
  const cap = new THREE.CylinderGeometry(0.1, 0.13, 0.12, 14).translate(0, w * 0.2, 0);
  const backCap = new THREE.CylinderGeometry(0.13, 0.1, 0.12, 14).translate(0, -w * 0.2, 0);
  const parts = [
    part(tyre, CAR_PARTS.TYRE),
    part(disc, CAR_PARTS.ALLOY),
    part(backDisc, CAR_PARTS.ALLOY),
    part(cap, CAR_PARTS.ALLOY),
    part(backCap, CAR_PARTS.ALLOY)
  ];
  for (const g of parts) g.rotateZ(-side * Math.PI * 0.5);
  return mergeGeometries(parts);
}

let _busWheelMat = null;

function createBusWheelMaterial() {
  if (_busWheelMat) return _busWheelMat;
  const p = attribute('position', 'vec3');
  const partId = attribute('partId', 'float');
  const isTyre = step(abs(partId.sub(CAR_PARTS.TYRE)), 0.25);
  const radial = length(vec2(p.z, p.y));
  const angle = vec2(p.z, p.y).div(max(radial, 0.0001));
  let lugs = float(0.0);
  for (let k = 0; k < 10; k++) {
    const a = (k * Math.PI * 2) / 10;
    lugs = max(lugs, smoothstep(0.024, 0.014, length(vec2(p.z, p.y).sub(vec2(Math.cos(a) * 0.205, Math.sin(a) * 0.205)))));
  }
  const groove = smoothstep(0.006, 0.0, abs(radial.sub(0.29)));
  const steel = color(0xb9c0c6).mul(float(1.0).sub(groove.mul(0.5)));
  const hub = mix(steel, color(0x6b7176), smoothstep(0.13, 0.1, radial));
  const disc = mix(hub, color(0x2a2e33), lugs.mul(0.8));
  const sidewall = smoothstep(0.37, 0.43, radial).mul(0.25).add(0.75);
  const tread = step(0.5, fract(angle.y.mul(9.0).add(angle.x.mul(9.0)))).mul(0.08);
  const mat = new THREE.MeshStandardNodeMaterial();
  mat.colorNode = mix(disc, color(0x17191c).mul(sidewall.add(tread)), isTyre);
  mat.roughnessNode = mix(float(0.35), float(0.88), isTyre);
  mat.metalnessNode = mix(float(0.75), float(0.0), isTyre);
  _busWheelMat = mat;
  return mat;
}

let _busLoftedMat = null;

/**
 * Creates the TSL procedural material for MTA buses:
 * - Wraparound split windshield with gasket & centre post, destination sign band above it; rear window & engine
 *   louvres on the rear face
 * - Continuous side window band with mullions, the driver's window, glazed curb-side front & rear doors
 * - MTA livery: pearl white with the vivid blue band & cyan ribbon below the windows and a dark skirt
 * - Headlamps, turn signals (per-instance `busState`: brake, left (+x), right (-x)), tail / brake light columns,
 *   NY plates; black trims & light-grey roof pods
 */
function createLoftedBusMaterial() {
  if (_busLoftedMat) return _busLoftedMat;
  const s = BUS_SPEC;
  const p = attribute('position', 'vec3');
  const n = attribute('normal', 'vec3');
  const partId = attribute('partId', 'float');
  const state = attribute('busState', 'vec4');
  const isBody = step(abs(partId.sub(BUS_PARTS.BODY)), 0.25);
  const isTrim = step(abs(partId.sub(BUS_PARTS.TRIM)), 0.25);
  const isPod = step(abs(partId.sub(BUS_PARTS.POD)), 0.25);
  const ax = abs(p.x);
  const one = float(1.0);

  const front = smoothstep(0.1, 0.35, n.z).mul(step(s.zFront - 0.9, p.z)).mul(isBody);
  const rear = smoothstep(0.1, 0.35, n.z.negate()).mul(step(p.z, s.zRear + 0.9)).mul(isBody);
  const side = smoothstep(0.5, 0.75, abs(n.x)).mul(isBody);
  const curb = step(p.x, 0.0);

  // Windshield (wrapping round the corners), sign band, gasket; rear window & engine louvres
  const frontGlass = roundedRect(vec2(p.x, p.y.sub(1.82)), vec2(1.2, 0.58), 0.14).mul(smoothstep(0.012, 0.024, ax)).mul(front);
  const frontSeal = roundedRect(vec2(p.x, p.y.sub(1.82)), vec2(1.24, 0.62), 0.16).mul(front);
  const signBand = roundedRect(vec2(p.x, p.y.sub(2.55)), vec2(1.02, 0.16), 0.04).mul(front);
  const rearGlass = roundedRect(vec2(p.x, p.y.sub(2.06)), vec2(0.92, 0.36), 0.08).mul(rear);
  const rearSeal = roundedRect(vec2(p.x, p.y.sub(2.06)), vec2(0.96, 0.4), 0.1).mul(rear);
  const louvres = roundedRect(vec2(p.x, p.y.sub(0.98)), vec2(0.78, 0.34), 0.05).mul(rear);
  const slats = step(0.5, fract(p.y.mul(16.0))).mul(0.45).add(0.4);

  // Side window band with mullions; driver's window; curb-side doors (glazed leaves, frames)
  const [wy0, wy1] = s.window;
  const winMid = (wy0 + wy1) / 2;
  const winHalf = (wy1 - wy0) / 2;
  const sideBand = roundedRect(vec2(p.z.add(0.5), p.y.sub(winMid)), vec2(4.82, winHalf), 0.08).mul(side);
  const mullion = smoothstep(0.03, 0.045, abs(fract(p.z.mul(0.8).add(0.35)).sub(0.5).mul(1.25)));
  const sideSeal = roundedRect(vec2(p.z.add(0.5), p.y.sub(winMid)), vec2(4.86, winHalf + 0.04), 0.1).mul(side);
  const driverWin = roundedRect(vec2(p.z.sub(4.86), p.y.sub(winMid + 0.04)), vec2(0.5, winHalf + 0.04), 0.1).mul(side).mul(one.sub(curb));
  const door = (z0, z1) => {
    const zc = (z0 + z1) / 2;
    const hw = (z1 - z0) / 2;
    const frame = roundedRect(vec2(p.z.sub(zc), p.y.sub(1.44)), vec2(hw, 1.0), 0.05);
    const leaves = roundedRect(vec2(abs(p.z.sub(zc)).sub(hw * 0.5), p.y.sub(1.5)), vec2(hw * 0.4, 0.84), 0.035);
    return { frame: frame.mul(side).mul(curb), glass: leaves.mul(side).mul(curb) };
  };
  const d0 = door(s.frontDoor[0], s.frontDoor[1]);
  const d1 = door(s.rearDoor[0], s.rearDoor[1]);
  const doorFrame = max(d0.frame, d1.frame);
  const glass = clamp(max(max(frontGlass, rearGlass), max(max(sideBand.mul(mullion), driverWin), max(d0.glass, d1.glass))), 0.0, 1.0);
  const seal = clamp(max(max(frontSeal, rearSeal), max(max(sideSeal, signBand), doorFrame)), 0.0, 1.0);

  // MTA livery
  const shadeY = smoothstep(0.34, 1.2, p.y).mul(0.2).add(0.8);
  const blueStripe = smoothstep(0.9, 0.93, p.y).mul(smoothstep(1.2, 1.17, p.y));
  const cyanRibbon = smoothstep(0.84, 0.86, p.y).mul(smoothstep(0.885, 0.865, p.y));
  const skirt = smoothstep(0.53, 0.5, p.y);
  const livery = mix(mix(mix(color(0xf0f4f8), color(0x0058b8), blueStripe), color(0x00a8e8), cyanRibbon), color(0x1c2026), skirt).mul(shadeY);

  // Lamps: twin round headlamps & amber turn signals in black pods; red tail / brake light columns, amber turn &
  // white reverse lamps at the rear corners; plates
  const pod = roundedRect(vec2(ax.sub(0.86), p.y.sub(0.8)), vec2(0.27, 0.085), 0.06).mul(front);
  const headLamp = max(
    smoothstep(0.05, 0.04, length(vec2(ax.sub(0.72), p.y.sub(0.8)))),
    smoothstep(0.05, 0.04, length(vec2(ax.sub(0.86), p.y.sub(0.8))))
  ).mul(pod);
  const turnFront = smoothstep(0.045, 0.035, length(vec2(ax.sub(1.02), p.y.sub(0.8)))).mul(pod);
  const tailCol = roundedRect(vec2(ax.sub(1.04), p.y.sub(0.92)), vec2(0.075, 0.27), 0.05).mul(rear);
  const tailLamp = tailCol.mul(smoothstep(0.93, 0.95, p.y));
  const turnRear = tailCol.mul(smoothstep(0.92, 0.9, p.y)).mul(smoothstep(0.76, 0.78, p.y));
  const reverse = tailCol.mul(smoothstep(0.75, 0.73, p.y));
  const plate = roundedRect(vec2(p.x, p.y.sub(0.77)), vec2(0.16, 0.06), 0.008).mul(max(front.mul(step(ax, 0.3)), rear));

  let body = mix(livery, color(0x15191e), seal);
  body = mix(body, color(0x1a1e23).mul(slats), louvres);
  body = mix(body, color(0x111418), pod);
  body = mix(body, mix(color(0xdcefff), color(0xffa21a), turnFront), max(headLamp, turnFront));
  body = mix(body, color(0x9a0d14), tailLamp);
  body = mix(body, color(0xc8641a), turnRear);
  body = mix(body, color(0xe8eef2), reverse);
  body = mix(body, color(0xf2b718), plate);
  const glassTint = mix(color(0x0e1a26), color(0x1b3046), clamp(p.y.sub(1.3).mul(0.8), 0.0, 1.0));
  body = mix(body, glassTint, glass);

  const col = mix(mix(body, color(0x1b1f24), isTrim), color(0xc9ced3), isPod);

  const mat = new THREE.MeshStandardNodeMaterial();
  mat.colorNode = col;
  mat.roughnessNode = mix(mix(mix(float(0.3), float(0.16), max(glass, max(headLamp, tailCol))), float(0.7), max(isTrim, seal.mul(one.sub(glass)))), float(0.45), isPod);
  mat.metalnessNode = mix(mix(float(0.22), float(0.7), glass), float(0.05), max(isTrim, isPod));

  const brake = state.x;
  const blink = max(state.y.mul(step(0.0, p.x)), state.z.mul(step(p.x, 0.0)));
  const nightHeadlamp = smoothstep(0.60, 1.15, cityUniforms.uInteriorGlow);
  mat.emissiveNode = color(0xd9efff)
    .mul(pod.mul(0.45).add(headLamp.mul(1.35)))
    .mul(nightHeadlamp)
    .add(color(0xff9a14).mul(max(turnFront, turnRear).mul(blink).mul(2.0)))
    .add(color(0xff0a12).mul(tailLamp.mul(brake.mul(1.5).add(0.75))));

  _busLoftedMat = mat;
  return mat;
}

// ============================================================================
// 5. 3D LOFTED MANHATTAN SIGHTSEEING HELICOPTER GEOMETRY & TSL MATERIAL
// ============================================================================
const HELI_PARTS = {
  FUSELAGE: 0,
  COWLING: 1,
  FIN: 2,
  SKID: 3,
  ROTOR: 4,
  EXHAUST: 5
};

/**
 * Helper to create a 12-point symmetric helicopter fuselage cross-section
 * with flattened belly floor, rounded lower chines, wide panoramic cabin flanks,
 * tumblehome upper glass/shoulder, and crowned roof/tailboom.
 */
function heliFuselageSection(z, halfW, botY, topY, bellyFlat = 0.68, shoulderRatio = 0.52) {
  const h = Math.max(0.08, topY - botY);
  const chineY = botY + h * 0.16;
  const shoulderY = botY + h * shoulderRatio;
  const eaveY = botY + h * 0.86;

  const right = [
    new THREE.Vector3(halfW * bellyFlat * 0.55, botY, z),
    new THREE.Vector3(halfW * 0.92, chineY, z),
    new THREE.Vector3(halfW, shoulderY, z),
    new THREE.Vector3(halfW * 0.88, eaveY, z),
    new THREE.Vector3(halfW * 0.46, topY - h * 0.03, z),
    new THREE.Vector3(0.0, topY, z)
  ];
  const left = right
    .slice(0, 5)
    .reverse()
    .map((p) => new THREE.Vector3(-p.x, p.y, p.z));
  const bottomCenter = [new THREE.Vector3(0.0, botY, z)];
  return [...bottomCenter, ...right, ...left].reverse();
}

/**
 * Helper to create an 8-point symmetric airfoil / cowling cross-section.
 */
function heliAirfoilSection(xCenter, yCenter, zCenter, halfThickX, halfHeightY, chordZ) {
  // Airfoil lying along Z (for vertical fin) or X (for horizontal stabilizer)
  return [
    new THREE.Vector3(xCenter, yCenter, zCenter + chordZ * 0.5),
    new THREE.Vector3(xCenter + halfThickX, yCenter, zCenter + chordZ * 0.18),
    new THREE.Vector3(xCenter + halfThickX * 0.65, yCenter, zCenter - chordZ * 0.25),
    new THREE.Vector3(xCenter, yCenter, zCenter - chordZ * 0.5),
    new THREE.Vector3(xCenter - halfThickX * 0.65, yCenter, zCenter - chordZ * 0.25),
    new THREE.Vector3(xCenter - halfThickX, yCenter, zCenter + chordZ * 0.18)
  ];
}

// The Airbus H145 D3 as flown by Rega (rega.ch: 13.54 m long overall, 10.8 m rotor, 4.00 m high). Frame: +z forward,
// y up from the skids' ground line, the rotor mast at z = -0.25. Nose at z +3.2, Fenestron at z -7.55: ~11.3 m of
// fuselage; cabin 1.8 m wide; skid track 2.4 m.
const H145 = { mastZ: -0.25, hubY: 2.95, fenestron: { y: 2.2, z: -7.55, r: 0.45 }, stab: { y: 1.86, z: -6.1, span: 1.17 } };

function buildHelicopterBodyGeometry() {
  const parts = [];

  // 1. Fuselage and tail boom, lofted: the rounded nose under the big windscreen, the tall cabin (cockpit doors, the
  //    sliding doors), the clamshell doors at the back of the cabin under the high-set boom, the slim boom to the fin
  // [z, halfW, botY, topY, bellyFlat, shoulderRatio]
  const fuselageProfile = [
    [3.20, 0.10, 0.98, 1.06, 0.50, 0.50], // nose tip
    [3.04, 0.42, 0.80, 1.30, 0.60, 0.46], // chin windows
    [2.72, 0.68, 0.66, 1.56, 0.70, 0.44],
    [2.25, 0.83, 0.58, 1.84, 0.76, 0.42], // windscreen
    [1.65, 0.89, 0.55, 2.03, 0.80, 0.44], // cockpit door front edge
    [0.80, 0.90, 0.54, 2.08, 0.82, 0.45],
    [0.00, 0.90, 0.54, 2.08, 0.82, 0.46], // sliding doors
    [-0.90, 0.90, 0.55, 2.07, 0.82, 0.47],
    [-1.70, 0.88, 0.58, 2.05, 0.80, 0.48],
    [-2.15, 0.82, 0.70, 2.03, 0.76, 0.50], // clamshell doors
    [-2.45, 0.60, 1.20, 2.00, 0.62, 0.55],
    [-2.80, 0.34, 1.52, 1.98, 0.45, 0.55], // boom root
    [-4.00, 0.27, 1.60, 1.96, 0.42, 0.55],
    [-5.50, 0.22, 1.66, 1.94, 0.40, 0.55],
    [-6.80, 0.18, 1.70, 1.93, 0.38, 0.55],
    [-7.25, 0.16, 1.70, 1.94, 0.38, 0.55] // into the Fenestron shroud
  ];
  parts.push(part(new LoftGeometry(fuselageProfile.map((s) => heliFuselageSection(...s)), { capStart: true, capEnd: true }), HELI_PARTS.FUSELAGE));

  // 2. Engine deck: the twin Arriel 2E cowling, highest just behind the mast, with its exhausts aft
  const cowlingProfile = [
    [0.95, 0.30, 2.00, 2.12, 0.85, 0.45],
    [0.50, 0.58, 2.00, 2.44, 0.85, 0.48],
    [-0.40, 0.66, 1.98, 2.60, 0.85, 0.50],
    [-1.40, 0.62, 1.97, 2.55, 0.82, 0.50],
    [-2.20, 0.46, 1.95, 2.36, 0.78, 0.50],
    [-2.85, 0.24, 1.92, 2.08, 0.70, 0.50]
  ];
  parts.push(part(new LoftGeometry(cowlingProfile.map((s) => heliFuselageSection(...s)), { capStart: true, capEnd: true }), HELI_PARTS.COWLING));
  for (const side of [-1, 1]) {
    const exhaust = new THREE.CylinderGeometry(0.11, 0.135, 0.38, 14)
      .rotateX(Math.PI * 0.46)
      .rotateZ(side * 0.35)
      .translate(side * 0.36, 2.38, -2.0);
    parts.push(part(exhaust, HELI_PARTS.EXHAUST));
  }
  // Mast fairing (the "doghouse" round the rotor mast)
  parts.push(part(new THREE.CylinderGeometry(0.2, 0.32, 0.32, 16).translate(0, 2.74, H145.mastZ), HELI_PARTS.COWLING));

  // 3. Fin: the Fenestron's shroud is a ring (built with the entity) at the end of the boom; above it the swept upper
  //    fin, below it the ventral fin with the tail bumper
  const { y: fy, z: fz } = H145.fenestron;
  const upperFin = [
    [0.0, fy + 0.5, fz + 0.05, 0.12, 0.0, 1.05],
    [0.0, fy + 0.8, fz - 0.15, 0.09, 0.0, 0.82],
    [0.0, fy + 1.15, fz - 0.38, 0.06, 0.0, 0.55]
  ].map(([x, y, z, hx, hy, cz]) => heliAirfoilSection(x, y, z, hx, hy, cz).reverse());
  parts.push(part(new LoftGeometry(upperFin, { capStart: true, capEnd: true }), HELI_PARTS.FIN));
  const ventralFin = [
    [0.0, 1.22, fz + 0.1, 0.04, 0.0, 0.42],
    [0.0, 1.55, fz + 0.05, 0.09, 0.0, 0.92],
    [0.0, 1.78, fz + 0.05, 0.12, 0.0, 1.05]
  ].map(([x, y, z, hx, hy, cz]) => heliAirfoilSection(x, y, z, hx, hy, cz).reverse());
  parts.push(part(new LoftGeometry(ventralFin, { capStart: true, capEnd: true }), HELI_PARTS.FIN));

  // 4. Horizontal stabiliser on the boom with the end-plate fins at its tips
  const { y: sy, z: sz, span } = H145.stab;
  const hStabSections = [-span, -span / 2, 0.0, span / 2, span].map((x) => {
    const taper = 1.0 - (Math.abs(x) / span) * 0.2;
    const chord = 0.56 * taper, thick = 0.05 * taper, z = sz - Math.abs(x) * 0.06;
    return [
      new THREE.Vector3(x, sy, z + chord * 0.5),
      new THREE.Vector3(x, sy + thick, z + chord * 0.15),
      new THREE.Vector3(x, sy + thick * 0.6, z - chord * 0.25),
      new THREE.Vector3(x, sy, z - chord * 0.5),
      new THREE.Vector3(x, sy - thick * 0.6, z - chord * 0.25),
      new THREE.Vector3(x, sy - thick, z + chord * 0.15)
    ];
  });
  parts.push(part(new LoftGeometry(hStabSections, { capStart: true, capEnd: true }), HELI_PARTS.FIN));
  for (const side of [-1, 1]) {
    const wx = side * span, wz = sz - span * 0.06;
    const endPlate = [
      [-0.26, 0.03, 0.34],
      [0.0, 0.04, 0.46],
      [0.32, 0.028, 0.32]
    ].map(([dy, hx, cz]) => heliAirfoilSection(wx, sy + dy, wz - Math.abs(dy) * 0.25, hx, 0, cz).reverse());
    parts.push(part(new LoftGeometry(endPlate, { capStart: true, capEnd: true }), HELI_PARTS.FIN));
  }

  // 5. Skids: runners with the upturned front ends, two arched cross tubes, boarding steps by the doors
  for (const side of [-1, 1]) {
    const sx = side * 1.2;
    const skidJoints = [
      [new THREE.Vector3(sx, 0.34, 2.35), 0.038],
      [new THREE.Vector3(sx, 0.15, 2.08), 0.046],
      [new THREE.Vector3(sx, 0.07, 1.65), 0.05],
      [new THREE.Vector3(sx, 0.07, 0.0), 0.05],
      [new THREE.Vector3(sx, 0.07, -1.85), 0.05],
      [new THREE.Vector3(sx, 0.12, -2.15), 0.04]
    ];
    const skidSections = skidJoints.map(([c, r]) =>
      Array.from({ length: 8 }, (_, k) => {
        const a = (k / 8) * Math.PI * 2;
        return new THREE.Vector3(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, c.z);
      }).reverse()
    );
    parts.push(part(new LoftGeometry(skidSections, { capStart: true, capEnd: true }), HELI_PARTS.SKID));
    for (const z of [1.05, -0.75]) {
      parts.push(part(new THREE.BoxGeometry(0.16, 0.03, 0.42).translate(side * 1.04, 0.36, z), HELI_PARTS.SKID));
    }
  }
  for (const cz of [1.0, -1.15]) {
    const crossPoints = [
      [new THREE.Vector3(-1.2, 0.09, cz), 0.044, 0.044],
      [new THREE.Vector3(-1.0, 0.42, cz), 0.046, 0.046],
      [new THREE.Vector3(-0.7, 0.58, cz), 0.048, 0.048],
      [new THREE.Vector3(0.7, 0.58, cz), 0.048, 0.048],
      [new THREE.Vector3(1.0, 0.42, cz), 0.046, 0.046],
      [new THREE.Vector3(1.2, 0.09, cz), 0.044, 0.044]
    ];
    parts.push(part(new LoftGeometry(limbSections(crossPoints, 8), { capStart: true, capEnd: true }), HELI_PARTS.SKID));
  }

  // 6. Details: pitot tubes beside the nose, the wire cutters above and below the cockpit, antennas on the boom and
  //    the belly, the cargo hook under the cabin
  for (const side of [-1, 1]) {
    parts.push(part(new THREE.CylinderGeometry(0.012, 0.02, 0.32, 6).rotateX(Math.PI * 0.5).translate(side * 0.22, 1.16, 3.1), HELI_PARTS.SKID));
  }
  parts.push(part(new THREE.BoxGeometry(0.04, 0.42, 0.06).rotateX(-0.6).translate(0, 2.18, 1.72), HELI_PARTS.SKID));
  parts.push(part(new THREE.BoxGeometry(0.04, 0.36, 0.06).rotateX(0.7).translate(0, 0.5, 2.85), HELI_PARTS.SKID));
  parts.push(part(new THREE.BoxGeometry(0.03, 0.34, 0.12).rotateX(-0.35).translate(0, 2.08, -4.2), HELI_PARTS.SKID));
  parts.push(part(new THREE.BoxGeometry(0.03, 0.26, 0.1).rotateX(0.4).translate(0, 0.45, -0.2), HELI_PARTS.SKID));
  parts.push(part(new THREE.BoxGeometry(0.22, 0.12, 0.32).translate(0, 0.48, -0.55), HELI_PARTS.EXHAUST));

  return mergeGeometries(parts);
}

/**
 * The five-bladed bearingless main rotor of the H145 D3 (10.8 m): mast, swashplate, the star-shaped hub with the
 * pitch links (scissors) and the five tapered blades.
 */
function buildHelicopterMainRotorGeometry() {
  const parts = [];
  parts.push(
    part(new THREE.CylinderGeometry(0.1, 0.13, 0.42, 14).translate(0, -0.16, 0), HELI_PARTS.SKID), // mast
    part(new THREE.CylinderGeometry(0.24, 0.26, 0.07, 16).translate(0, -0.1, 0), HELI_PARTS.EXHAUST), // swashplate
    part(new THREE.CylinderGeometry(0.2, 0.26, 0.12, 5).translate(0, 0.02, 0), HELI_PARTS.ROTOR), // hub star
    part(new THREE.SphereGeometry(0.16, 14, 8).scale(1.0, 0.5, 1.0).translate(0, 0.1, 0), HELI_PARTS.ROTOR) // hub cap
  );
  for (let b = 0; b < 5; b++) {
    const angle = (b * Math.PI * 2) / 5;
    const flexbeam = new THREE.BoxGeometry(0.7, 0.05, 0.12).translate(0.55, 0.02, 0).rotateY(angle);
    const scissor = new THREE.BoxGeometry(0.035, 0.16, 0.035).translate(0.32, -0.04, 0.1).rotateY(angle);
    const blade = new THREE.BoxGeometry(4.55, 0.026, 0.3)
      .rotateX(0.07)
      .translate(0.85 + 4.55 / 2, 0.02, 0)
      .rotateY(angle);
    // Swept, tapered tip
    const tip = new THREE.BoxGeometry(0.4, 0.022, 0.2).translate(5.6, 0.02, -0.04).rotateY(angle);
    parts.push(part(flexbeam, HELI_PARTS.SKID), part(scissor, HELI_PARTS.EXHAUST), part(blade, HELI_PARTS.ROTOR), part(tip, HELI_PARTS.ROTOR));
  }
  return mergeGeometries(parts);
}

/**
 * Builds the 4-Bladed Tail Rotor Assembly.
 */
function buildHelicopterTailRotorGeometry() {
  // The H145's Fenestron: a ten-bladed fan (unevenly spaced on the real one, to spread its noise) in the shroud of the
  // fin; the shroud and stator are built with the entity and don't spin
  const parts = [];
  const r = H145.fenestron.r;
  parts.push(part(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 12).rotateZ(Math.PI * 0.5), HELI_PARTS.EXHAUST));
  const spacing = [0, 0.58, 1.22, 1.79, 2.46, 3.14, 3.72, 4.36, 4.93, 5.6];
  for (const angle of spacing) {
    const blade = new THREE.BoxGeometry(0.02, r - 0.1, 0.1)
      .rotateY(0.35)
      .translate(0, (r - 0.1) / 2 + 0.1, 0)
      .rotateX(angle);
    parts.push(part(blade, HELI_PARTS.ROTOR));
  }
  return mergeGeometries(parts);
}

// Rega's markings, drawn (no logo artwork is copied): "REGA" for the tail boom, a white Swiss cross for the cabin and
// the registration of one of the five-bladed H145s (HB-ZQO). Rows of a 1024 x 256 canvas: lettering (top half), the
// cross (bottom left), the registration (bottom right). White where painted (alpha).
function createRegaDecalTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.font = '900 118px "Arial Black", "Helvetica Neue", Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('REGA', 512, 66);
  // Swiss cross in the lower left quarter (arms 1/6 longer than wide, as in the federal coat of arms)
  const cx = 128, cy = 192, a = 44, w = 15;
  g.fillRect(cx - w, cy - a, 2 * w, 2 * a);
  g.fillRect(cx - a, cy - w, 2 * a, 2 * w);
  g.font = '700 56px Arial, Helvetica, sans-serif';
  g.fillText('HB-ZQO', 700, 192);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}

// The H145's glazing (masks over the lofted fuselage, frame +z forward): { glass, frame }
function heliGlass(p, n, isFuselage) {
  const sideFace = step(0.45, abs(n.x));
  const windscreen = roundedRect(vec2(p.z.sub(2.38), p.y.sub(1.46)), vec2(0.66, 0.5), 0.16).mul(step(1.72, p.z))
    .mul(smoothstep(0.018, 0.032, abs(p.x))); // centre post
  const chin = roundedRect(vec2(abs(p.x).sub(0.32), p.y.sub(0.84)), vec2(0.2, 0.13), 0.05)
    .mul(smoothstep(2.4, 2.55, p.z)).mul(smoothstep(3.1, 2.95, p.z));
  const roof = roundedRect(vec2(abs(p.x).sub(0.3), p.z.sub(1.55)), vec2(0.2, 0.32), 0.06).mul(step(1.98, p.y));
  const cockpitDoor = roundedRect(vec2(p.z.sub(1.06), p.y.sub(1.5)), vec2(0.46, 0.36), 0.1).mul(sideFace);
  const slidingDoor = roundedRect(vec2(p.z.add(0.68), p.y.sub(1.48)), vec2(0.78, 0.36), 0.1).mul(sideFace);
  const rearWindow = roundedRect(vec2(p.z.add(1.92), p.y.sub(1.0)), vec2(0.14, 0.18), 0.05).mul(sideFace);
  const glass = max(max(windscreen, chin), max(max(roof, cockpitDoor), max(slidingDoor, rearWindow))).mul(isFuselage);
  const frame = max(
    max(roundedRect(vec2(p.z.sub(2.38), p.y.sub(1.46)), vec2(0.72, 0.56), 0.18).mul(step(1.66, p.z)),
      roundedRect(vec2(p.z.sub(1.06), p.y.sub(1.5)), vec2(0.52, 0.42), 0.12).mul(sideFace)),
    roundedRect(vec2(p.z.add(0.68), p.y.sub(1.48)), vec2(0.84, 0.42), 0.12).mul(sideFace)
  ).mul(isFuselage);
  return { glass, frame };
}

let _heliLoftedMat = null;

/**
 * Creates the TSL procedural material for the 3D Lofted Sightseeing Helicopter:
 * - Renders wrap-around panoramic windscreen, chin bubble windows, sightseeing cabin side windows,
 *   and overhead skylight glass using anti-aliased `roundedRect` SDFs with rubber seals & frame pillars.
 * - Renders a sleek flush executive NYC Sightseeing livery (Pearl Aviation White upper cabin,
 *   Deep Midnight Navy belly/tailboom, and a sweeping Metallic Gold & Crimson accent stripe).
 * - Renders slatted turbine air intakes on the engine cowling and high-visibility yellow tips on rotor blades.
 */
function createLoftedHelicopterMaterial() {
  if (_heliLoftedMat) return _heliLoftedMat;

  const mat = new THREE.MeshStandardNodeMaterial();
  const regaDecals = createRegaDecalTexture();

  const evaluateHeliSurface = Fn(() => {
    const partId = attribute('partId', 'float');
    const isCowling = step(abs(partId.sub(HELI_PARTS.COWLING)), 0.25);
    const isFin = step(abs(partId.sub(HELI_PARTS.FIN)), 0.25);
    const isSkid = step(abs(partId.sub(HELI_PARTS.SKID)), 0.25);
    const isRotor = step(abs(partId.sub(HELI_PARTS.ROTOR)), 0.25);
    const isExhaust = step(abs(partId.sub(HELI_PARTS.EXHAUST)), 0.25);
    const isFuselage = step(abs(partId.sub(HELI_PARTS.FUSELAGE)), 0.25);

    const p = attribute('position', 'vec3').toVar();
    const n = attribute('normal', 'vec3').toVar();

    // 1. H145 glazing: the big two-piece windscreen wrapping round the nose, the chin windows below it, the roof
    //    windows over the pilots, the cockpit door windows, the large windows in the sliding doors and a small one
    //    aft of them; black frames round all of them
    const { glass: rawWindowMask, frame: rawSealMask } = heliGlass(p, n, isFuselage);
    // 2. Door seams and handles: cockpit doors (z 1.62 .. 0.5), sliding doors (z 0.3 .. -1.65), the clamshell doors
    const sideFace = step(0.55, abs(n.x));
    const seam = (z0) => smoothstep(0.012, 0.004, abs(p.z.sub(z0)));
    const doorSeams = max(max(seam(1.62), seam(0.5)), max(seam(0.3), seam(-1.65)))
      .mul(smoothstep(0.6, 0.66, p.y)).mul(smoothstep(2.0, 1.94, p.y)).mul(sideFace);
    const doorSill = smoothstep(0.012, 0.004, abs(p.y.sub(0.66))).mul(step(-1.65, p.z)).mul(step(p.z, 1.62)).mul(sideFace);
    const slideRail = smoothstep(0.02, 0.008, abs(p.y.sub(1.98))).mul(step(-2.0, p.z)).mul(step(p.z, 0.3)).mul(sideFace);
    const handles = max(
      roundedRect(vec2(p.z.sub(0.62), p.y.sub(1.12)), vec2(0.07, 0.014), 0.006),
      roundedRect(vec2(p.z.sub(0.12), p.y.sub(1.1)), vec2(0.08, 0.014), 0.006)
    ).mul(sideFace);
    const panelLines = max(max(doorSeams, doorSill), max(slideRail, handles));
    const goldStripeDist = abs(p.y.sub(0.74));

    // Rega livery (Airbus H145 D3): signal red all over with a thin white pinstripe, "REGA" in white on both sides of
    // the tail boom, a white Swiss cross aft of the cabin and the registration near the fin
    const whitePaint = color(0xf4f6f8);
    const regaRed = color(0xd2101c);
    const greyPaint = color(0x2a2e33);
    const isWhiteStripe = smoothstep(0.03, 0.018, goldStripeDist);
    let baseLivery = mix(regaRed, whitePaint, isWhiteStripe).mul(float(1.0).sub(panelLines.mul(0.45)));
    if (regaDecals) {
      // Readable on both sides: on the port side (+x) the text runs nose to tail, on the starboard side tail to nose
      const side = step(0.45, abs(n.x));
      // "REGA": tail boom z -3.0 .. -5.2, y 1.6 .. 2.0
      const uR = select(p.x.greaterThan(0), p.z.negate().sub(3.0).div(2.2), p.z.add(5.2).div(2.2));
      const vR = p.y.sub(1.6).div(0.4);
      const inR = step(0, uR).mul(step(uR, 1)).mul(step(0, vR)).mul(step(vR, 1));
      const lettering = texture(regaDecals, vec2(uR, vR.mul(0.5).add(0.5))).a.mul(inR);
      // Swiss cross on the rear cabin panel aft of the sliding door: z -1.72 .. -2.27, y 1.2 .. 1.75
      const uC = select(p.x.greaterThan(0), p.z.negate().sub(1.72).div(0.55), p.z.add(2.27).div(0.55));
      const vC = p.y.sub(1.2).div(0.55);
      const inC = step(0, uC).mul(step(uC, 1)).mul(step(0, vC)).mul(step(vC, 1));
      const cross = texture(regaDecals, vec2(uC.mul(0.25), vC.mul(0.5))).a.mul(inC);
      // Registration: tail boom z -6.4 .. -7.2, y 1.72 .. 1.9
      const uG = select(p.x.greaterThan(0), p.z.negate().sub(6.4).div(0.8), p.z.add(7.2).div(0.8));
      const vG = p.y.sub(1.72).div(0.18);
      const inG = step(0, uG).mul(step(uG, 1)).mul(step(0, vG)).mul(step(vG, 1));
      const reg = texture(regaDecals, vec2(uG.mul(0.5).add(0.45), vG.mul(0.3).add(0.1))).a.mul(inG);
      baseLivery = mix(baseLivery, whitePaint, lettering.max(cross).max(reg).mul(side));
    }
    // The belly under the floor line in dark grey (scuff-resistant), as on the rescue H145s
    baseLivery = mix(baseLivery, color(0x2c3036), smoothstep(0.6, 0.56, p.y));

    const glassCol = mix(color(0x102234), color(0x1e3c58), clamp(n.y.mul(0.5).add(0.5), 0.0, 1.0));
    const fuselageCol = mix(mix(baseLivery, color(0x14181e), rawSealMask), glassCol, rawWindowMask);

    // 3. Engine Cowling: red, with dark slatted turbine intake grilles
    const intakeGrille = roundedRect(vec2(p.z.sub(0.1), p.y.sub(2.3)), vec2(0.42, 0.1), 0.04)
      .mul(step(0.35, abs(n.x)));
    const louverSlats = step(0.45, fract(p.y.mul(55.0))).mul(0.4).add(0.35);
    const cowlingCol = mix(regaRed, color(0x181c22).mul(louverSlats), intakeGrille);

    // 4. Fin & stabilizer: red, a white band near the top
    const finWhiteBand = smoothstep(3.08, 3.11, p.y).mul(smoothstep(3.26, 3.23, p.y));
    const finCol = mix(regaRed, whitePaint, finWhiteBand);
    const goldPaint = whitePaint; // (blade tips: white on Rega's grey blades)
    void greyPaint;

    // 5. Rotor Blades: Matte Anthracite Carbon with High-Visibility Yellow Safety Tips
    const radialDist = length(vec2(p.x, p.z));
    const isBladeTip = smoothstep(5.25, 5.32, radialDist).add(
      smoothstep(0.65, 0.68, abs(p.y)).mul(step(radialDist, 0.35))
    );
    const rotorCol = mix(color(0x3a3f45), goldPaint, clamp(isBladeTip, 0.0, 1.0));

    const skidCol = color(0x22272e);
    const exhaustBore = step(0.65, n.z.negate());
    const exhaustCol = mix(color(0x484f58), color(0x101318), exhaustBore);

    return mix(
      mix(
        mix(
          mix(
            mix(fuselageCol, cowlingCol, isCowling),
            finCol,
            isFin
          ),
          skidCol,
          isSkid
        ),
        rotorCol,
        isRotor
      ),
      exhaustCol,
      isExhaust
    );
  });

  mat.colorNode = evaluateHeliSurface();

  mat.roughnessNode = Fn(() => {
    const partId = attribute('partId', 'float');
    const isFuselage = step(abs(partId.sub(HELI_PARTS.FUSELAGE)), 0.25);
    const isSkid = step(abs(partId.sub(HELI_PARTS.SKID)), 0.25);
    const isRotor = step(abs(partId.sub(HELI_PARTS.ROTOR)), 0.25);
    const p = attribute('position', 'vec3');
    const n = attribute('normal', 'vec3');
    const isGlass = heliGlass(p, n, isFuselage).glass;
    return mix(mix(float(0.20), float(0.05), isGlass), float(0.55), max(isSkid, isRotor));
  })();

  mat.metalnessNode = Fn(() => {
    const partId = attribute('partId', 'float');
    const isFuselage = step(abs(partId.sub(HELI_PARTS.FUSELAGE)), 0.25);
    const isExhaust = step(abs(partId.sub(HELI_PARTS.EXHAUST)), 0.25);
    const p = attribute('position', 'vec3');
    const n = attribute('normal', 'vec3');
    const isGlass = heliGlass(p, n, isFuselage).glass;
    return mix(mix(float(0.35), float(0.88), isGlass), float(0.82), isExhaust);
  })();

  _heliLoftedMat = mat;
  return mat;
}

export {
  CAR_PARTS,
  BODY_SPECS,
  OWN_PLATE,
  taxiLettering,
  carLayout,
  carBodyHalfWidthAt,
  buildCarSidePatch,
  buildSteerableWheelGeo,
  buildCarGeometry,
  buildCarProxyGeometry,
  createLoftedCarMaterial,
  buildLightbarGeometry,
  createLightbarMaterial,
  BUS_SPEC,
  buildLoftedBusBodyGeometry,
  buildBusSignGeometry,
  buildBusWheelGeo,
  createBusWheelMaterial,
  createLoftedBusMaterial,
  buildHelicopterBodyGeometry,
  buildHelicopterMainRotorGeometry,
  buildHelicopterTailRotorGeometry,
  createLoftedHelicopterMaterial,
  H145
};
