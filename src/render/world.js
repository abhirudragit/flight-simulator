import * as THREE from 'three';
import { RUNWAY } from '../sim/airport.js';

/** Deterministic pseudo-random generator so the scenery is the same on every load. */
export function createRandom(seed = 1) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

/** Creates the scene, lights, terrain, runway and scenery. */
export function createWorld() {
  const scene = new THREE.Scene();
  const skyColor = new THREE.Color(0x9cc9ef);
  scene.background = skyColor;
  scene.fog = new THREE.Fog(skyColor, 800, 9000);

  scene.add(new THREE.HemisphereLight(0xdfefff, 0x4a6b35, 1.4));
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.2);
  sun.position.set(-300, 600, 200);
  scene.add(sun);

  addGround(scene);
  addRunway(scene);
  const random = createRandom(42);
  addTrees(scene, random);
  addBuildings(scene);
  addHills(scene, random);
  addClouds(scene, random);
  return scene;
}

function addGround(scene) {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(40000, 40000),
    new THREE.MeshStandardMaterial({ color: 0x5f8f3e, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.4; // well below the runway to avoid z-fighting at a distance
  scene.add(ground);
}

function addRunway(scene) {
  const { length, width, startZ } = RUNWAY;
  const centreZ = startZ - length / 2;

  const asphalt = new THREE.Mesh(
    new THREE.PlaneGeometry(width, length + 60),
    new THREE.MeshStandardMaterial({
      color: 0x3b3e42,
      roughness: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    }),
  );
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.position.set(0, 0, centreZ);
  scene.add(asphalt);

  const paint = new THREE.MeshBasicMaterial({ color: 0xf2f2f2 });
  const addStripe = (x, z, w, l) => {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(w, l), paint);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(x, 0.03, z);
    scene.add(stripe);
  };

  // Edge lines and centreline dashes.
  addStripe(-width / 2 + 0.6, centreZ, 0.6, length);
  addStripe(width / 2 - 0.6, centreZ, 0.6, length);
  for (let z = startZ - 80; z > startZ - length + 60; z -= 50) addStripe(0, z, 0.9, 30);

  // Threshold "piano keys" at both ends.
  for (const endZ of [startZ - 12, startZ - length + 12]) {
    for (let i = 0; i < 6; i++) {
      const offset = 2.5 + i * 1.8;
      addStripe(-offset, endZ, 1.0, 20);
      addStripe(offset, endZ, 1.0, 20);
    }
  }

  // Aiming point markers.
  for (const z of [startZ - 300, startZ - length + 300]) {
    addStripe(-6, z, 3, 45);
    addStripe(6, z, 3, 45);
  }

  // Edge lights.
  const lightGeometry = new THREE.BoxGeometry(0.4, 0.4, 0.4);
  const white = new THREE.MeshBasicMaterial({ color: 0xfffbe6 });
  const green = new THREE.MeshBasicMaterial({ color: 0x3cff6a });
  const red = new THREE.MeshBasicMaterial({ color: 0xff4040 });
  for (let z = startZ; z >= startZ - length; z -= 60) {
    for (const side of [-1, 1]) {
      const light = new THREE.Mesh(lightGeometry, white);
      light.position.set(side * (width / 2 + 1.5), 0.2, z);
      scene.add(light);
    }
  }
  for (let x = -width / 2; x <= width / 2; x += 3) {
    const start = new THREE.Mesh(lightGeometry, green);
    start.position.set(x, 0.2, startZ + 2);
    scene.add(start);
    const end = new THREE.Mesh(lightGeometry, red);
    end.position.set(x, 0.2, startZ - length - 2);
    scene.add(end);
  }
}

function addTrees(scene, random) {
  const count = 600;
  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.3, 0.4, 3, 6),
    new THREE.MeshStandardMaterial({ color: 0x6b4a2b }),
    count,
  );
  const crowns = new THREE.InstancedMesh(
    new THREE.ConeGeometry(2.6, 7, 7),
    new THREE.MeshStandardMaterial({ color: 0x2f6b2f, roughness: 0.9 }),
    count,
  );
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    let x;
    let z;
    do {
      x = (random() - 0.5) * 6000;
      z = RUNWAY.startZ + 1500 - random() * 7000;
    } while (Math.abs(x) < 120); // keep the runway strip clear
    const scale = 0.7 + random() * 0.9;
    matrix.makeScale(scale, scale, scale).setPosition(x, 1.5 * scale, z);
    trunks.setMatrixAt(i, matrix);
    matrix.makeScale(scale, scale, scale).setPosition(x, 6 * scale, z);
    crowns.setMatrixAt(i, matrix);
  }
  scene.add(trunks, crowns);
}

function addBuildings(scene) {
  const hangarMaterial = new THREE.MeshStandardMaterial({ color: 0xb8bec6, roughness: 0.7 });
  const roofMaterial = new THREE.MeshStandardMaterial({ color: 0x8a2f2f, roughness: 0.7 });
  for (let i = 0; i < 4; i++) {
    const hangar = new THREE.Mesh(new THREE.BoxGeometry(30, 10, 24), hangarMaterial);
    hangar.position.set(-80, 5, -120 - i * 45);
    scene.add(hangar);
    const roof = new THREE.Mesh(
      new THREE.CylinderGeometry(12, 12, 30, 16, 1, false, 0, Math.PI),
      roofMaterial,
    );
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.position.set(-80, 10, -120 - i * 45);
    scene.add(roof);
  }

  const tower = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.5, 22, 10), hangarMaterial);
  shaft.position.y = 11;
  const cab = new THREE.Mesh(
    new THREE.CylinderGeometry(4, 3, 4, 10),
    new THREE.MeshStandardMaterial({ color: 0x5b8fb9, roughness: 0.2, metalness: 0.4 }),
  );
  cab.position.y = 24;
  tower.add(shaft, cab);
  tower.position.set(-75, 0, -340);
  scene.add(tower);

  // Windsock pole for a bit of life.
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 6, 6),
    new THREE.MeshStandardMaterial({ color: 0xdddddd }),
  );
  pole.position.set(30, 3, -60);
  const sock = new THREE.Mesh(
    new THREE.ConeGeometry(0.6, 3, 8, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xff7a1a, side: THREE.DoubleSide }),
  );
  sock.rotation.z = Math.PI / 2;
  sock.position.set(31.5, 5.8, -60);
  scene.add(pole, sock);
}

function addHills(scene, random) {
  const material = new THREE.MeshStandardMaterial({
    color: 0x4f7a3a,
    roughness: 1,
    flatShading: true,
  });
  for (let i = 0; i < 40; i++) {
    const angle = random() * Math.PI * 2;
    const distance = 5000 + random() * 6000;
    const height = 300 + random() * 900;
    const hill = new THREE.Mesh(new THREE.ConeGeometry(height * 2.2, height, 7), material);
    hill.position.set(
      Math.cos(angle) * distance,
      height / 2 - 5,
      Math.sin(angle) * distance - 1000,
    );
    scene.add(hill);
  }
}

function addClouds(scene, random) {
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1,
    transparent: true,
    opacity: 0.9,
  });
  const puff = new THREE.SphereGeometry(1, 10, 8);
  for (let i = 0; i < 40; i++) {
    const cloud = new THREE.Group();
    const parts = 4 + Math.floor(random() * 4);
    for (let p = 0; p < parts; p++) {
      const mesh = new THREE.Mesh(puff, material);
      mesh.scale.set(60 + random() * 60, 20 + random() * 15, 40 + random() * 40);
      mesh.position.set(p * 50 - parts * 25, random() * 15, random() * 40);
      cloud.add(mesh);
    }
    cloud.position.set((random() - 0.5) * 12000, 600 + random() * 500, -random() * 12000 + 2000);
    scene.add(cloud);
  }
}
