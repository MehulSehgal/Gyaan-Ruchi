import * as THREE from "three";
import { JOINT_NAMES } from "./validation";
import type { QuaternionTuple } from "./types";

type Side = "left" | "right";
type Finger = "Thumb" | "Index" | "Middle" | "Ring" | "Little";

const skinMaterial = new THREE.MeshStandardMaterial({
  color: "#b9795b",
  roughness: 0.72,
});
const shirtMaterial = new THREE.MeshStandardMaterial({
  color: "#347b8f",
  roughness: 0.75,
});
const trouserMaterial = new THREE.MeshStandardMaterial({
  color: "#33415e",
  roughness: 0.8,
});
const hairMaterial = new THREE.MeshStandardMaterial({
  color: "#273043",
  roughness: 0.9,
});
const eyeWhiteMaterial = new THREE.MeshStandardMaterial({
  color: "#fffaf0",
  roughness: 0.45,
});
const eyeMaterial = new THREE.MeshStandardMaterial({
  color: "#202938",
  roughness: 0.4,
});
const shirtDetailMaterial = new THREE.MeshStandardMaterial({
  color: "#62a1a4",
  roughness: 0.72,
});
const mouthMaterial = new THREE.MeshStandardMaterial({
  color: "#70483e",
  roughness: 0.75,
});

function sphere(
  parent: THREE.Object3D,
  name: string,
  position: THREE.Vector3Tuple,
  scale: THREE.Vector3Tuple,
  material: THREE.Material,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), material);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function capsuleSegment(
  parent: THREE.Object3D,
  name: string,
  length: number,
  radius: number,
  material: THREE.Material,
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(radius, Math.max(length - radius * 2, 0.01), 5, 16),
    material,
  );
  mesh.name = name;
  mesh.position.y = -length / 2;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeFinger(
  hand: THREE.Group,
  side: Side,
  finger: Finger,
  x: number,
  length: number,
  joints: Map<string, THREE.Object3D>,
): void {
  const base = new THREE.Group();
  base.name = `${side}${finger}1`;
  base.position.set(x, finger === "Thumb" ? -0.17 : -0.255, 0);
  if (finger === "Thumb") {
    base.rotation.z = side === "left" ? 0.62 : -0.62;
    base.rotation.x = -0.12;
  }
  hand.add(base);
  const segmentLength = length / 3;
  let pivot = base;
  for (let index = 1; index <= 3; index += 1) {
    const name = `${side}${finger}${index}`;
    pivot.name = name;
    joints.set(name, pivot);
    sphere(pivot, `${name}Joint`, [0, 0, 0], [0.022, 0.022, 0.022], skinMaterial);
    capsuleSegment(pivot, `${name}Bone`, segmentLength, 0.018, skinMaterial);
    if (index < 3) {
      const child = new THREE.Group();
      child.name = `${side}${finger}${index + 1}`;
      child.position.y = -segmentLength;
      pivot.add(child);
      pivot = child;
    } else {
      sphere(
        pivot,
        `${side}${finger}Tip`,
        [0, -segmentLength, 0],
        [0.02, 0.025, 0.02],
        skinMaterial,
      );
    }
  }
}

function makeHand(
  wrist: THREE.Group,
  side: Side,
  joints: Map<string, THREE.Object3D>,
): THREE.Group {
  const hand = new THREE.Group();
  hand.name = `${side}Hand`;
  wrist.add(hand);
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), skinMaterial);
  palm.name = `${side}Palm`;
  palm.position.set(0, -0.13, 0);
  palm.scale.set(0.105, 0.15, 0.05);
  palm.castShadow = true;
  hand.add(palm);

  makeFinger(hand, side, "Thumb", side === "left" ? 0.115 : -0.115, 0.22, joints);
  makeFinger(hand, side, "Index", side === "left" ? 0.075 : -0.075, 0.21, joints);
  makeFinger(hand, side, "Middle", side === "left" ? 0.025 : -0.025, 0.24, joints);
  makeFinger(hand, side, "Ring", side === "left" ? -0.025 : 0.025, 0.22, joints);
  makeFinger(hand, side, "Little", side === "left" ? -0.075 : 0.075, 0.18, joints);
  return hand;
}

function makeArm(root: THREE.Group, side: Side, joints: Map<string, THREE.Object3D>): void {
  const sign = side === "left" ? -1 : 1;
  const shoulder = new THREE.Group();
  shoulder.name = `${side}Shoulder`;
  shoulder.position.set(sign * 0.39, 1.57, 0);
  root.add(shoulder);
  joints.set(shoulder.name, shoulder);
  sphere(shoulder, `${side}ShoulderJoint`, [0, 0, 0], [0.12, 0.12, 0.12], skinMaterial);
  capsuleSegment(shoulder, `${side}UpperArm`, 0.48, 0.095, skinMaterial);

  const elbow = new THREE.Group();
  elbow.name = `${side}Elbow`;
  elbow.position.y = -0.48;
  shoulder.add(elbow);
  joints.set(elbow.name, elbow);
  sphere(elbow, `${side}ElbowJoint`, [0, 0, 0], [0.075, 0.075, 0.075], skinMaterial);
  capsuleSegment(elbow, `${side}Forearm`, 0.43, 0.073, skinMaterial);

  const wrist = new THREE.Group();
  wrist.name = `${side}Wrist`;
  wrist.position.y = -0.43;
  elbow.add(wrist);
  joints.set(wrist.name, wrist);
  sphere(wrist, `${side}WristJoint`, [0, 0, 0], [0.05, 0.05, 0.05], skinMaterial);
  makeHand(wrist, side, joints);
}

function makeLeg(root: THREE.Group, side: Side, joints: Map<string, THREE.Object3D>): void {
  const sign = side === "left" ? -1 : 1;
  const hip = new THREE.Group();
  hip.name = `${side}Hip`;
  hip.position.set(sign * 0.16, 0.94, 0);
  root.add(hip);
  joints.set(hip.name, hip);
  capsuleSegment(hip, `${side}Thigh`, 0.46, 0.13, trouserMaterial);

  const knee = new THREE.Group();
  knee.name = `${side}Knee`;
  knee.position.y = -0.46;
  hip.add(knee);
  joints.set(knee.name, knee);
  sphere(knee, `${side}KneeJoint`, [0, 0, 0], [0.105, 0.105, 0.11], trouserMaterial);
  capsuleSegment(knee, `${side}Shin`, 0.46, 0.09, trouserMaterial);

  const ankle = new THREE.Group();
  ankle.name = `${side}Ankle`;
  ankle.position.y = -0.46;
  knee.add(ankle);
  joints.set(ankle.name, ankle);
  sphere(ankle, `${side}Foot`, [0, 0, 0.1], [0.105, 0.06, 0.21], hairMaterial);
}

export class AvatarRig {
  readonly root: THREE.Object3D;
  readonly joints: ReadonlyMap<string, THREE.Object3D>;
  private readonly neutralRotations = new Map<string, THREE.Quaternion>();

  private constructor(root: THREE.Object3D, joints: Map<string, THREE.Object3D>) {
    this.root = root;
    this.joints = joints;
    for (const [name, joint] of joints) {
      this.neutralRotations.set(name, joint.quaternion.clone());
    }
  }

  static createProcedural(): AvatarRig {
    const root = new THREE.Group();
    root.name = "islAvatarRoot";
    const joints = new Map<string, THREE.Object3D>();

    const pelvis = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.31, 0.34, 20),
      trouserMaterial,
    );
    pelvis.name = "pelvis";
    pelvis.position.y = 0.91;
    pelvis.castShadow = true;
    root.add(pelvis);

    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.37, 0.76, 32),
      shirtMaterial,
    );
    torso.name = "torso";
    torso.position.y = 1.38;
    torso.castShadow = true;
    torso.receiveShadow = true;
    root.add(torso);
    sphere(root, "shirtCollar", [0, 1.72, 0.18], [0.13, 0.035, 0.065], shirtDetailMaterial);
    sphere(root, "shirtPocket", [0.2, 1.49, 0.305], [0.065, 0.075, 0.018], shirtDetailMaterial);
    sphere(root, "neckMesh", [0, 1.81, 0], [0.095, 0.15, 0.09], skinMaterial);

    const neck = new THREE.Group();
    neck.name = "neck";
    neck.position.set(0, 1.84, 0);
    root.add(neck);
    joints.set(neck.name, neck);
    const head = new THREE.Group();
    head.name = "head";
    head.position.y = 0.2;
    neck.add(head);
    joints.set(head.name, head);
    sphere(head, "headShape", [0, 0.05, 0], [0.23, 0.29, 0.21], skinMaterial);
    sphere(head, "hairCap", [0, 0.21, -0.005], [0.235, 0.17, 0.22], hairMaterial);
    sphere(head, "leftEar", [-0.225, 0.035, -0.005], [0.052, 0.075, 0.045], skinMaterial);
    sphere(head, "rightEar", [0.225, 0.035, -0.005], [0.052, 0.075, 0.045], skinMaterial);
    sphere(head, "leftEyeWhite", [-0.082, 0.08, 0.19], [0.028, 0.033, 0.018], eyeWhiteMaterial);
    sphere(head, "rightEyeWhite", [0.082, 0.08, 0.19], [0.028, 0.033, 0.018], eyeWhiteMaterial);
    sphere(head, "leftEye", [-0.082, 0.08, 0.207], [0.014, 0.02, 0.009], eyeMaterial);
    sphere(head, "rightEye", [0.082, 0.08, 0.207], [0.014, 0.02, 0.009], eyeMaterial);
    sphere(head, "leftEyebrow", [-0.082, 0.128, 0.196], [0.036, 0.009, 0.012], hairMaterial);
    sphere(head, "rightEyebrow", [0.082, 0.128, 0.196], [0.036, 0.009, 0.012], hairMaterial);
    sphere(head, "nose", [0, 0.025, 0.208], [0.026, 0.045, 0.035], skinMaterial);
    sphere(head, "mouth", [0, -0.068, 0.203], [0.042, 0.009, 0.01], mouthMaterial);

    makeArm(root, "left", joints);
    makeArm(root, "right", joints);
    makeLeg(root, "left", joints);
    makeLeg(root, "right", joints);
    return new AvatarRig(root, joints);
  }

  static fromObject(root: THREE.Object3D): AvatarRig {
    const joints = new Map<string, THREE.Object3D>();
    const missing: string[] = [];
    for (const name of JOINT_NAMES) {
      const joint = root.getObjectByName(name);
      if (joint) joints.set(name, joint);
      else missing.push(name);
    }
    if (missing.length > 0) {
      throw new Error(`GLB does not contain the required rig joints: ${missing.join(", ")}`);
    }
    return new AvatarRig(root, joints);
  }

  resetPose(): void {
    for (const [name, joint] of this.joints) {
      const neutral = this.neutralRotations.get(name);
      if (neutral) joint.quaternion.copy(neutral);
    }
  }

  setPose(pose: Record<string, QuaternionTuple>): void {
    this.resetPose();
    for (const [name, values] of Object.entries(pose)) {
      const joint = this.joints.get(name);
      if (!joint) continue;
      joint.quaternion.set(values[0], values[1], values[2], values[3]).normalize();
    }
  }
}
