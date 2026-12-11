import * as THREE from 'three';

/**
 * Builds a simple low-poly high-wing trainer from primitives. The model faces -z,
 * with its origin at the bottom of the wheels so it sits on the ground at y = 0.
 */
export function createAirplaneModel() {
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';

  const white = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.5 });
  const accent = new THREE.MeshStandardMaterial({ color: 0x1f6feb, roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x22272e, roughness: 0.8 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x7fb3d5,
    roughness: 0.1,
    metalness: 0.3,
  });

  const body = new THREE.Group();
  body.position.y = 1.25; // height of the fuselage centre above the wheels
  root.add(body);

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.3, 7.2, 12), white);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.z = 0.6;
  body.add(fuselage);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.0, 12), accent);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -3.4;
  body.add(nose);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.6, 1.6), glass);
  cabin.position.set(0, 0.6, -0.9);
  body.add(cabin);

  const wing = new THREE.Mesh(new THREE.BoxGeometry(11, 0.14, 1.5), white);
  wing.position.set(0, 0.95, -0.6);
  body.add(wing);

  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.16, 1.52), accent);
    tip.position.set(side * 5.2, 0.95, -0.6);
    body.add(tip);

    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), dark);
    strut.position.set(side * 1.4, 0.35, -0.5);
    strut.rotation.z = side * 1.05;
    body.add(strut);
  }

  // Flaps hinge at the trailing edge of the wing, inboard of the wingtips.
  const flaps = [];
  for (const side of [-1, 1]) {
    const hinge = new THREE.Group();
    hinge.position.set(side * 2.6, 0.95, 0.15);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.08, 0.45), accent);
    flap.position.z = 0.22;
    hinge.add(flap);
    body.add(hinge);
    flaps.push(hinge);
  }

  const stabiliser = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 0.9), white);
  stabiliser.position.set(0, 0.1, 3.9);
  body.add(stabiliser);

  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.4, 1.1), accent);
  fin.position.set(0, 0.8, 3.9);
  body.add(fin);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.12, 5.0), accent);
  stripe.position.set(0, -0.05, 0.8);
  body.add(stripe);

  // Landing gear: nose wheel and two mains.
  const wheelGeometry = new THREE.CylinderGeometry(0.3, 0.3, 0.18, 14);
  const wheelPositions = [
    [0, -2.4],
    [-1.1, 0.0],
    [1.1, 0.0],
  ];
  for (const [x, z] of wheelPositions) {
    const wheel = new THREE.Mesh(wheelGeometry, dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, 0.3, z);
    root.add(wheel);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 6), dark);
    leg.position.set(x, 0.75, z);
    root.add(leg);
  }

  const propeller = new THREE.Group();
  propeller.position.set(0, 0, -3.95);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.0, 0.05), dark);
  propeller.add(blade);
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.35, 10), accent);
  spinner.rotation.x = -Math.PI / 2;
  spinner.position.z = -0.12;
  propeller.add(spinner);
  body.add(propeller);

  root.traverse((child) => {
    if (child.isMesh) child.castShadow = true;
  });

  /** Deflects the flap meshes to an angle in degrees. */
  const setFlapAngle = (degrees) => {
    for (const hinge of flaps) hinge.rotation.x = THREE.MathUtils.degToRad(degrees);
  };

  return { root, propeller, setFlapAngle, cockpitOffset: new THREE.Vector3(0, 2.05, -0.9) };
}
