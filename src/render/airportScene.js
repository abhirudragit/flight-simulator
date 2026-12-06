import * as THREE from 'three';
import { PHYSICAL_RUNWAYS, RUNWAYS, isOnRunway } from '../sim/airport.js';
import { createRandom } from './random.js';
import { DESIGNATION_ALONG, endMarkings, lengthMarkings } from './runwayMarkings.js';

/**
 * Builds Melbourne Airport: runways 16/34 and 09/27 from real coordinates, with markings
 * and lights, plus an approximate taxiway, apron and terminal layout.
 */
export function createAirport() {
  const group = new THREE.Group();
  const paint = [];
  const yellowPaint = [];

  PHYSICAL_RUNWAYS.forEach((runway, index) => {
    group.add(runwaySurface(runway, index));
    for (const designator of [runway.designator, runway.oppositeDesignator]) {
      const end = RUNWAYS[designator];
      for (const rect of [...endMarkings(end.length, end.width)])
        paint.push(toWorldRect(end, rect));
      group.add(designationNumber(end));
    }
    for (const rect of lengthMarkings(runway.length, runway.width)) {
      paint.push(toWorldRect(runway, rect));
    }
  });

  // Keep the cross runway's paint off the main runway where they intersect.
  const main = RUNWAYS['16'];
  const filteredPaint = paint.filter(
    (r) => r.runway === main.runwayId || !isOnRunway(main, r.x, r.z, 2),
  );
  group.add(rectsMesh(filteredPaint, 0xf4f4f4, 0.06));

  const taxiways = taxiwayLayout();
  for (const taxiway of taxiways) {
    group.add(pavement(taxiway, 0x55585c, 0.02));
    yellowPaint.push({ ...taxiway, width: 0.3, y: 0.05 });
  }
  group.add(rectsMesh(yellowPaint, 0xf2c200, 0.05));
  group.add(apronAndTerminal());
  group.add(runwayLights());
  return group;
}

function toWorldRect(runway, rect) {
  const { x, z } = runway.toWorld(rect.along, rect.across);
  return {
    x,
    z,
    heading: runway.heading,
    width: rect.width,
    length: rect.length,
    runway: runway.runwayId,
  };
}

function runwaySurface(runway, index) {
  const material = new THREE.MeshStandardMaterial({
    color: index === 0 ? 0x34373b : 0x3d4044,
    roughness: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -1 - index,
    polygonOffsetUnits: -1 - index,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(runway.width, runway.length + 10), material);
  mesh.rotation.order = 'YXZ';
  mesh.rotation.set(-Math.PI / 2, -runway.heading, 0);
  const centre = runway.toWorld(runway.length / 2);
  mesh.position.set(centre.x, index === 0 ? 0.02 : 0.01, centre.z);
  mesh.receiveShadow = true;
  return mesh;
}

/** One InstancedMesh for many flat painted rectangles. */
function rectsMesh(rects, color, y) {
  const geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.8,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, rects.length);
  const dummy = new THREE.Object3D();
  rects.forEach((r, i) => {
    dummy.position.set(r.x, r.y ?? y, r.z);
    dummy.rotation.set(0, -r.heading, 0);
    dummy.scale.set(r.width, 1, r.length);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.receiveShadow = true;
  return mesh;
}

/** A painted runway number, readable on approach. */
function designationNumber(end) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f4f4f4';
  ctx.font = 'bold 200px "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.scale(0.75, 1.15);
  ctx.fillText(end.designator, 128 / 0.75, 128 / 1.15);
  ctx.restore();
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    transparent: true,
    roughness: 0.8,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const size = end.width >= 45 ? 18 : 12;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
  mesh.rotation.order = 'YXZ';
  mesh.rotation.set(-Math.PI / 2, -end.heading, 0);
  const { x, z } = end.toWorld(DESIGNATION_ALONG);
  mesh.position.set(x, 0.07, z);
  return mesh;
}

/**
 * Approximate taxiway layout (not to chart accuracy): a parallel taxiway east of 16/34,
 * one south of 09/27, and connectors. Each taxiway is a straight segment in world space.
 */
export function taxiwayLayout() {
  const main = RUNWAYS['34']; // heading north, so +across is east
  const cross = RUNWAYS['09']; // heading east, so +across is south
  const segments = [];
  const segment = (a, b, width = 23) => {
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const heading = Math.atan2(b.x - a.x, -(b.z - a.z));
    segments.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, heading, length, width });
  };
  segment(main.toWorld(0, 190), main.toWorld(main.length, 190));
  for (const along of [0, 450, 1100, 1700, 2400, main.length]) {
    segment(main.toWorld(along, 30), main.toWorld(along, 190));
  }
  // Rapid exit taxiways angled off the runway.
  segment(main.toWorld(1900, 30), main.toWorld(2150, 190));
  segment(main.toWorld(900, 30), main.toWorld(650, 190));
  const crossStart = cross.toWorld(0, 180);
  const crossEnd = cross.toWorld(cross.length, 180);
  segment(crossStart, crossEnd);
  for (const along of [0, 700, cross.length]) {
    segment(cross.toWorld(along, 22), cross.toWorld(along, 180));
  }
  return segments;
}

function pavement(segment, color, y) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(segment.width, segment.length + segment.width),
    new THREE.MeshStandardMaterial({
      color,
      roughness: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  mesh.rotation.order = 'YXZ';
  mesh.rotation.set(-Math.PI / 2, -segment.heading, 0);
  mesh.position.set(segment.x, y, segment.z);
  mesh.receiveShadow = true;
  return mesh;
}

/** Apron, terminal piers, a control tower, car parks and parked airliners east of 16/34. */
function apronAndTerminal() {
  const group = new THREE.Group();
  const main = RUNWAYS['34'];
  const random = createRandom(7);
  const place = (mesh, along, across, y = 0) => {
    const { x, z } = main.toWorld(along, across);
    mesh.position.set(x, y, z);
    mesh.rotation.y = -main.heading;
    group.add(mesh);
    return mesh;
  };

  const concrete = new THREE.MeshStandardMaterial({
    color: 0x8d8f8c,
    roughness: 0.95,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(300, 1200).rotateX(-Math.PI / 2), concrete);
  apron.receiveShadow = true;
  place(apron, 1850, 360, 0.015);

  const terminalMaterial = new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.6 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x4e6f8c,
    roughness: 0.15,
    metalness: 0.5,
  });
  const roof = new THREE.MeshStandardMaterial({ color: 0xe6e7e8, roughness: 0.5 });

  // Main terminal building running parallel to the runway.
  const terminal = new THREE.Mesh(new THREE.BoxGeometry(90, 22, 1100), terminalMaterial);
  place(terminal, 1850, 570, 11);
  const facade = new THREE.Mesh(new THREE.BoxGeometry(2, 12, 1080), glass);
  place(facade, 1850, 524, 12);
  const terminalRoof = new THREE.Mesh(new THREE.BoxGeometry(96, 2, 1110), roof);
  place(terminalRoof, 1850, 570, 23);

  // Piers reaching towards the apron, each lined with gates.
  for (const along of [1450, 1750, 2050, 2300]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(110, 12, 30), terminalMaterial);
    place(pier, along, 470, 6);
    const pierGlass = new THREE.Mesh(new THREE.BoxGeometry(112, 5, 31), glass);
    place(pierGlass, along, 470, 8);
    for (const side of [-1, 1]) {
      for (let g = 0; g < 2; g++) {
        const aircraft = createAirliner(random);
        const position = main.toWorld(along + side * 45, 445 - g * 50);
        aircraft.position.set(position.x, 0, position.z);
        // Parked nose-in towards the terminal (east).
        aircraft.rotation.y = -(main.heading + Math.PI / 2);
        group.add(aircraft);
      }
    }
  }

  // Control tower: a slender shaft with a glazed cab.
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(5, 7, 65, 16), terminalMaterial);
  place(shaft, 2450, 680, 32.5);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(11, 8, 9, 16), glass);
  place(cab, 2450, 680, 69);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 2, 16), roof);
  place(cap, 2450, 680, 74);

  // Multi-storey car parks and a hotel behind the terminal.
  const carPark = new THREE.MeshStandardMaterial({ color: 0xa5a29b, roughness: 0.9 });
  for (const [along, across, w, l, h] of [
    [1600, 720, 120, 220, 18],
    [1900, 720, 120, 200, 18],
    [2200, 720, 120, 160, 18],
    [1750, 860, 60, 80, 40],
  ]) {
    place(new THREE.Mesh(new THREE.BoxGeometry(w, h, l), carPark), along, across, h / 2);
  }

  // Freight and maintenance hangars at the southern end.
  const hangar = new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.7 });
  for (let i = 0; i < 4; i++) {
    place(new THREE.Mesh(new THREE.BoxGeometry(90, 25, 80), hangar), 500 + i * 140, 420, 12.5);
  }

  group.traverse((child) => {
    if (child.isMesh && child.geometry.type !== 'PlaneGeometry') {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  return group;
}

/** A generic twin-engine airliner built from primitives (no airline livery). */
export function createAirliner(random = Math.random) {
  const group = new THREE.Group();
  const tailColours = [0x1f3a93, 0xc0392b, 0x16a085, 0x7f8c8d, 0xd35400, 0x2c3e50];
  const white = new THREE.MeshStandardMaterial({ color: 0xf3f4f6, roughness: 0.4 });
  const grey = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.5 });
  const tail = new THREE.MeshStandardMaterial({
    color: tailColours[Math.floor(random() * tailColours.length)],
    roughness: 0.5,
  });
  const scale = 0.85 + random() * 0.4;

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 36, 14), white);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.y = 4;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(2, 14, 10), white);
  nose.scale.z = 1.8;
  nose.position.set(0, 4, -18);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(34, 0.5, 6), grey);
  wing.position.set(0, 3, 1);
  const stabiliser = new THREE.Mesh(new THREE.BoxGeometry(12, 0.4, 3.5), grey);
  stabiliser.position.set(0, 5, 16.5);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7, 5), tail);
  fin.position.set(0, 9, 16);
  group.add(fuselage, nose, wing, stabiliser, fin);
  for (const side of [-1, 1]) {
    const engine = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 4.5, 12), grey);
    engine.rotation.x = Math.PI / 2;
    engine.position.set(side * 6, 1.8, -1.5);
    group.add(engine);
  }
  group.scale.setScalar(scale);
  return group;
}

/** Edge, centreline, threshold and approach lights as instanced emissive markers. */
function runwayLights() {
  const group = new THREE.Group();
  const white = [];
  const green = [];
  const red = [];
  for (const runway of PHYSICAL_RUNWAYS) {
    for (let along = 0; along <= runway.length; along += 60) {
      white.push(runway.toWorld(along, -runway.width / 2 - 1.5));
      white.push(runway.toWorld(along, runway.width / 2 + 1.5));
    }
    for (let across = -runway.width / 2; across <= runway.width / 2; across += 4) {
      green.push(runway.toWorld(-2, across));
      red.push(runway.toWorld(runway.length + 2, across));
    }
    for (const designator of [runway.designator, runway.oppositeDesignator]) {
      const end = RUNWAYS[designator];
      if (!end.hasApproachLights) continue;
      for (let distance = 30; distance <= 900; distance += 30) {
        for (const across of [-1.5, 0, 1.5]) white.push(end.toWorld(-distance, across));
        if (distance === 300) {
          for (let across = -15; across <= 15; across += 1.5)
            white.push(end.toWorld(-distance, across));
        }
      }
    }
  }
  const geometry = new THREE.BoxGeometry(0.6, 0.5, 0.6);
  for (const [points, color] of [
    [white, 0xfff6d5],
    [green, 0x40ff70],
    [red, 0xff4040],
  ]) {
    const mesh = new THREE.InstancedMesh(
      geometry,
      new THREE.MeshBasicMaterial({ color }),
      points.length,
    );
    const matrix = new THREE.Matrix4();
    points.forEach((p, i) => mesh.setMatrixAt(i, matrix.makeTranslation(p.x, 0.3, p.z)));
    group.add(mesh);
  }
  return group;
}
