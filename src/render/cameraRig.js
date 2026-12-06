import * as THREE from 'three';

export const CAMERA_MODES = Object.freeze(['chase', 'cockpit', 'tower']);

/** Positions the camera each frame for the selected view. */
export class CameraRig {
  constructor(camera, airplane) {
    this.camera = camera;
    this.airplane = airplane;
    this.modeIndex = 0;
    this.smoothedPosition = new THREE.Vector3();
    this.initialised = false;
    this.tmp = new THREE.Vector3();
    this.lookTarget = new THREE.Vector3();
  }

  get mode() {
    return CAMERA_MODES[this.modeIndex];
  }

  nextMode() {
    this.modeIndex = (this.modeIndex + 1) % CAMERA_MODES.length;
    this.initialised = false;
  }

  update(dt) {
    const { root, cockpitOffset } = this.airplane;
    root.updateMatrixWorld();

    // In the cockpit view the airframe would block the windscreen, so it is hidden.
    root.visible = this.mode !== 'cockpit';

    if (this.mode === 'cockpit') {
      this.camera.position.copy(cockpitOffset).applyMatrix4(root.matrixWorld);
      this.tmp.set(0, cockpitOffset.y - 0.15, cockpitOffset.z - 50).applyMatrix4(root.matrixWorld);
      this.camera.up.set(0, 1, 0).applyQuaternion(root.quaternion);
      this.camera.lookAt(this.tmp);
      return;
    }

    this.camera.up.set(0, 1, 0);
    if (this.mode === 'tower') {
      this.camera.position.set(-70, 30, -340);
      this.camera.lookAt(root.position);
      return;
    }

    // Chase camera: behind and above, following heading only so it stays steady.
    const heading = -root.rotation.y;
    const desired = this.tmp.set(
      root.position.x - Math.sin(heading) * 22,
      root.position.y + 6,
      root.position.z + Math.cos(heading) * 22,
    );
    if (!this.initialised) {
      this.smoothedPosition.copy(desired);
      this.initialised = true;
    } else {
      this.smoothedPosition.lerp(desired, 1 - Math.exp(-dt * 4));
    }
    this.camera.position.copy(this.smoothedPosition);
    this.camera.position.y = Math.max(this.camera.position.y, 1.5);
    this.lookTarget.set(root.position.x, root.position.y + 2, root.position.z);
    this.camera.lookAt(this.lookTarget);
  }
}
