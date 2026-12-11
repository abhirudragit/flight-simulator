import * as THREE from 'three';
import { MELBOURNE, project } from '../sim/airport.js';
import { createRandom } from './random.js';

/**
 * The country around the airport, placed from real coordinates: the volcanic plains to
 * the north and west, suburbs to the south and east, the city skyline 18 km south-east,
 * Port Phillip Bay beyond it, and the Macedon, Dandenong and You Yangs ranges on the horizon.
 */
export const LANDMARKS = Object.freeze({
  cbd: { lat: -37.8136, lon: 144.9631 },
  bayCentre: { lat: -38.12, lon: 144.86 },
  macedon: { lat: -37.383, lon: 144.584 },
  dandenongs: { lat: -37.833, lon: 145.35 },
  youYangs: { lat: -37.95, lon: 144.42 },
});

const at = (place) => project(place.lat, place.lon, MELBOURNE.reference);

export function createRegion() {
  const group = new THREE.Group();
  const random = createRandom(2026);
  group.add(farmland());
  group.add(airfieldGrass());
  group.add(bay());
  group.add(ranges(random));
  group.add(suburbs(random));
  group.add(cityskyline(random));
  group.add(freeway());
  return group;
}

/** Patchwork of dry paddocks, drawn once to a canvas and stretched over 160 km. */
function farmland() {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const random = createRandom(11);
  const colours = ['#a8a36a', '#9c9a5f', '#b5ad73', '#8f9a58', '#a79a63', '#7f8f4e', '#c2b27a'];
  ctx.fillStyle = '#a19e66';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = colours[Math.floor(random() * colours.length)];
    const w = 4 + random() * 18;
    const h = 4 + random() * 18;
    ctx.fillRect(random() * size, random() * size, w, h);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 4);
  texture.anisotropy = 8;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(160000, 160000).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 1 }),
  );
  mesh.position.y = -0.6;
  mesh.receiveShadow = true;
  return mesh;
}

/** Mown airfield grass with fine noise so speed is visible during the takeoff roll. */
function airfieldGrass() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const random = createRandom(5);
  ctx.fillStyle = '#8e9a55';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 9000; i++) {
    const shade = 120 + Math.floor(random() * 60);
    ctx.fillStyle = `rgb(${shade}, ${shade + 12}, ${Math.floor(shade * 0.55)})`;
    ctx.fillRect(random() * size, random() * size, 2, 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(300, 300);
  texture.anisotropy = 8;
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(4500, 64).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 1,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    }),
  );
  mesh.position.y = -0.3;
  mesh.receiveShadow = true;
  return mesh;
}

function bay() {
  const centre = at(LANDMARKS.bayCentre);
  const shape = new THREE.Shape();
  // A rough outline of Port Phillip: wide in the north, narrowing to the heads in the south.
  const outline = [
    [-22000, -14000],
    [-6000, -20000],
    [9000, -15000],
    [17000, -2000],
    [14000, 14000],
    [4000, 24000],
    [-9000, 22000],
    [-20000, 8000],
  ];
  shape.moveTo(outline[0][0], outline[0][1]);
  for (const [x, y] of outline.slice(1)) shape.lineTo(x, y);
  const mesh = new THREE.Mesh(
    new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: 0x2f6f8f,
      roughness: 0.25,
      metalness: 0.2,
      side: THREE.DoubleSide,
    }),
  );
  mesh.position.set(centre.x, -0.2, centre.z);
  return mesh;
}

/** Low, rounded ranges built from flattened spheres. */
function ranges(random) {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color: 0x55704a, roughness: 1 });
  const ridge = (place, count, spreadX, spreadZ, height) => {
    const centre = at(place);
    for (let i = 0; i < count; i++) {
      const hill = new THREE.Mesh(
        new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        material,
      );
      const radius = 2500 + random() * 3500;
      hill.scale.set(radius, height * (0.5 + random() * 0.5), radius * (0.7 + random() * 0.6));
      hill.position.set(
        centre.x + (random() - 0.5) * spreadX,
        -1,
        centre.z + (random() - 0.5) * spreadZ,
      );
      group.add(hill);
    }
  };
  ridge(LANDMARKS.macedon, 7, 14000, 9000, 950);
  ridge(LANDMARKS.dandenongs, 9, 9000, 26000, 600);
  ridge(LANDMARKS.youYangs, 4, 7000, 5000, 330);
  return group;
}

/** Instanced houses filling the suburbs south and east of the airport boundary. */
function suburbs(random) {
  const count = 9000;
  const walls = new THREE.InstancedMesh(
    new THREE.BoxGeometry(12, 5, 14),
    new THREE.MeshStandardMaterial({ roughness: 0.9 }),
    count,
  );
  const dummy = new THREE.Object3D();
  const colour = new THREE.Color();
  const roofColours = [0x8c3b2e, 0x6d6e70, 0xb05a3c, 0x4a4f55, 0xd8d4c8];
  let placed = 0;
  while (placed < count) {
    // Bearings from roughly north-east round to south-west, 3.5 to 22 km out.
    const bearing = ((40 + random() * 190) * Math.PI) / 180;
    const distance = 3500 + random() ** 0.7 * 18500;
    const x = Math.sin(bearing) * distance;
    const z = -Math.cos(bearing) * distance;
    dummy.position.set(x, 2.5, z);
    dummy.rotation.y = random() * Math.PI;
    const scale = 0.8 + random() * 0.8;
    dummy.scale.set(scale, 0.8 + random() * 0.6, scale);
    dummy.updateMatrix();
    walls.setMatrixAt(placed, dummy.matrix);
    walls.setColorAt(placed, colour.setHex(roofColours[Math.floor(random() * roofColours.length)]));
    placed++;
  }
  walls.instanceColor.needsUpdate = true;
  return walls;
}

/** A generic high-rise cluster where the city centre is, 18 km south-east. */
function cityskyline(random) {
  const centre = at(LANDMARKS.cbd);
  const count = 220;
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.4 }),
    count,
  );
  const dummy = new THREE.Object3D();
  const colour = new THREE.Color();
  const tones = [0x8fa3b3, 0x6f8494, 0xb9c4cc, 0x4f6272, 0xa7a199, 0x5d6d7a];
  for (let i = 0; i < count; i++) {
    const spread = random() ** 0.6;
    const angle = random() * Math.PI * 2;
    const x = centre.x + Math.cos(angle) * spread * 1600;
    const z = centre.z + Math.sin(angle) * spread * 1100;
    const height = (40 + random() ** 2.2 * 260) * (1.2 - spread * 0.7);
    const width = 25 + random() * 35;
    dummy.position.set(x, height / 2, z);
    dummy.rotation.y = 0.2;
    dummy.scale.set(width, height, width * (0.7 + random() * 0.6));
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, colour.setHex(tones[Math.floor(random() * tones.length)]));
  }
  mesh.instanceColor.needsUpdate = true;
  return mesh;
}

/** The freeway from the terminal towards the city. */
function freeway() {
  const start = { x: 900, z: -200 };
  const end = at(LANDMARKS.cbd);
  const length = Math.hypot(end.x - start.x, end.z - start.z);
  const heading = Math.atan2(end.x - start.x, -(end.z - start.z));
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(40, length).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: 0x4a4c4f,
      roughness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  road.rotation.y = -heading;
  road.position.set((start.x + end.x) / 2, -0.2, (start.z + end.z) / 2);
  return road;
}
