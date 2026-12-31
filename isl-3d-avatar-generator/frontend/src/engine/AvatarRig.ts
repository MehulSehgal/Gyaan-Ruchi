import * as THREE from "three";
import { JOINT_NAMES } from "./validation";
import type { FacialMotion, QuaternionTuple } from "./types";

type Side = "left" | "right";
type Finger = "Thumb" | "Index" | "Middle" | "Ring" | "Little";

const skinMaterial = new THREE.MeshStandardMaterial({
  color: "#e6aa88",
  roughness: 0.62,
});
const shirtMaterial = new THREE.MeshStandardMaterial({
  color: "#1e293b",
  roughness: 0.85,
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
  color: "#1e293b",
  roughness: 0.82,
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
  const isThumb = finger === "Thumb";
  const base = new THREE.Group();
  base.name = `${side}${finger}1`;
  base.position.set(x, isThumb ? -0.11 : -0.235, isThumb ? 0.022 : 0);
  if (isThumb) {
    base.rotation.z = side === "left" ? 0.68 : -0.68;
    base.rotation.x = 0.22;
    base.rotation.y = side === "left" ? -0.28 : 0.28;
  } else {
    // Relaxed natural curl at rest
    base.rotation.x = 0.18;
  }
  hand.add(base);
  const segRatios = isThumb ? [0.38, 0.34, 0.28] : [0.44, 0.32, 0.24];
  const segRadii = isThumb ? [0.02, 0.017, 0.015] : [0.017, 0.015, 0.013];
  let pivot = base;
  for (let index = 1; index <= 3; index += 1) {
    const name = `${side}${finger}${index}`;
    const segmentLength = length * segRatios[index - 1];
    const radius = segRadii[index - 1];
    pivot.name = name;
    joints.set(name, pivot);
    capsuleSegment(pivot, `${name}Bone`, segmentLength, radius, skinMaterial);
    if (index < 3) {
      const child = new THREE.Group();
      child.name = `${side}${finger}${index + 1}`;
      child.position.y = -segmentLength;
      child.rotation.x = index === 1 ? 0.26 : 0.18;
      pivot.add(child);
      pivot = child;
    } else {
      sphere(
        pivot,
        `${side}${finger}Tip`,
        [0, -segmentLength, 0],
        [radius, radius * 1.15, radius],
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
  hand.position.set(0, 0, 0.028);
  hand.scale.setScalar(0.78);
  wrist.add(hand);

  // Flat tapered palm (wider at knuckles, narrower at wrist)
  const palm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.118, 0.082, 0.24, 16),
    skinMaterial,
  );
  palm.name = `${side}Palm`;
  palm.position.set(0, -0.12, 0);
  palm.scale.set(1, 1, 0.34);
  palm.castShadow = true;
  palm.receiveShadow = true;
  hand.add(palm);

  const s = side === "left" ? 1 : -1;
  makeFinger(hand, side, "Thumb", s * 0.105, 0.19, joints);
  makeFinger(hand, side, "Index", s * 0.082, 0.20, joints);
  makeFinger(hand, side, "Middle", s * 0.028, 0.225, joints);
  makeFinger(hand, side, "Ring", -s * 0.028, 0.205, joints);
  makeFinger(hand, side, "Little", -s * 0.082, 0.165, joints);
  return hand;
}

function makeArm(root: THREE.Group, side: Side, joints: Map<string, THREE.Object3D>): void {
  const sign = side === "left" ? -1 : 1;
  const shoulder = new THREE.Group();
  shoulder.name = `${side}Shoulder`;
  shoulder.position.set(sign * 0.39, 1.57, 0);
  shoulder.rotation.z = sign * 0.08;
  shoulder.rotation.x = -0.06;
  root.add(shoulder);
  joints.set(shoulder.name, shoulder);
  sphere(shoulder, `${side}ShoulderJoint`, [0, 0, 0], [0.12, 0.12, 0.12], skinMaterial);
  capsuleSegment(shoulder, `${side}UpperArm`, 0.48, 0.095, skinMaterial);

  const elbow = new THREE.Group();
  elbow.name = `${side}Elbow`;
  elbow.position.y = -0.48;
  elbow.rotation.x = -0.22;
  shoulder.add(elbow);
  joints.set(elbow.name, elbow);
  sphere(elbow, `${side}ElbowJoint`, [0, 0, 0], [0.056, 0.056, 0.056], skinMaterial);
  capsuleSegment(elbow, `${side}Forearm`, 0.36, 0.051, skinMaterial);

  const wrist = new THREE.Group();
  wrist.name = `${side}Wrist`;
  wrist.position.y = -0.36;
  elbow.add(wrist);
  joints.set(wrist.name, wrist);
  sphere(wrist, `${side}WristJoint`, [0, 0, 0], [0.036, 0.036, 0.036], skinMaterial);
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
  private readonly neutralPose: Record<string, QuaternionTuple> = {};
  private readonly handGroups: THREE.Group[] = [];
  private readonly fingertips: THREE.Object3D[] = [];
  private readonly neutralHandPositions = new Map<THREE.Group, THREE.Vector3>();
  private readonly faceControls: {
    mouth: THREE.Mesh;
    leftBrow: THREE.Mesh;
    rightBrow: THREE.Mesh;
    mouthScaleY: number;
    leftBrowY: number;
    rightBrowY: number;
  } | null;
  private facialMotion: FacialMotion = {
    mouth_open: 0,
    left_brow_raise: 0,
    right_brow_raise: 0,
  };

  private constructor(
    root: THREE.Object3D,
    joints: Map<string, THREE.Object3D>,
    faceControls: AvatarRig["faceControls"] = null,
  ) {
    this.root = root;
    this.joints = joints;
    this.faceControls = faceControls;
    for (const [name, joint] of joints) {
      this.neutralRotations.set(name, joint.quaternion.clone());
      this.neutralPose[name] = [
        joint.quaternion.x,
        joint.quaternion.y,
        joint.quaternion.z,
        joint.quaternion.w,
      ];
    }
    for (const side of ["left", "right"] as const) {
      const hand = root.getObjectByName(`${side}Hand`);
      if (!(hand instanceof THREE.Group)) continue;
      this.handGroups.push(hand);
      this.neutralHandPositions.set(hand, hand.position.clone());
      for (const finger of ["Thumb", "Index", "Middle", "Ring", "Little"] as const) {
        const fingertip = hand.getObjectByName(`${side}${finger}Tip`);
        if (fingertip) this.fingertips.push(fingertip);
      }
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
    const leftBrow = sphere(head, "leftEyebrow", [-0.082, 0.128, 0.196], [0.036, 0.009, 0.012], hairMaterial);
    const rightBrow = sphere(head, "rightEyebrow", [0.082, 0.128, 0.196], [0.036, 0.009, 0.012], hairMaterial);
    sphere(head, "nose", [0, 0.025, 0.208], [0.026, 0.045, 0.035], skinMaterial);
    const mouth = sphere(head, "mouth", [0, -0.068, 0.203], [0.042, 0.009, 0.01], mouthMaterial);

    makeArm(root, "left", joints);
    makeArm(root, "right", joints);
    makeLeg(root, "left", joints);
    makeLeg(root, "right", joints);
    return new AvatarRig(root, joints, {
      mouth,
      leftBrow,
      rightBrow,
      mouthScaleY: mouth.scale.y,
      leftBrowY: leftBrow.position.y,
      rightBrowY: rightBrow.position.y,
    });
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
    for (const [hand, position] of this.neutralHandPositions) {
      hand.position.copy(position);
    }
    this.setFace(undefined);
  }

  setPose(pose: Record<string, QuaternionTuple>): void {
    this.resetPose();
    for (const [name, values] of Object.entries(pose)) {
      const joint = this.joints.get(name);
      if (!joint) continue;
      if (
        !Number.isFinite(values[0]) ||
        !Number.isFinite(values[1]) ||
        !Number.isFinite(values[2]) ||
        !Number.isFinite(values[3])
      ) {
        continue;
      }
      const q = new THREE.Quaternion(values[0], values[1], values[2], values[3]);
      if (q.lengthSq() < 1e-6) continue;
      q.normalize();
      this.clampJointAngle(name, q);
      joint.quaternion.copy(q);
    }
    this.keepFingertipsInFrontOfTorso();
    this.preventHandOverlap();
  }

  private preventHandOverlap(): void {
    if (this.handGroups.length < 2) return;
    const left = this.handGroups.find((h) => h.name === "leftHand");
    const right = this.handGroups.find((h) => h.name === "rightHand");
    if (!left || !right || !left.parent || !right.parent) return;
    this.root.updateMatrixWorld(true);
    const lp = left.getWorldPosition(new THREE.Vector3());
    const rp = right.getWorldPosition(new THREE.Vector3());
    const delta = new THREE.Vector3().subVectors(rp, lp);
    const minDistance = 0.095; // allow intended hand contact while preventing pass-through
    const dist = delta.length();
    if (dist > 0.0001 && dist < minDistance) {
      const push = delta.normalize().multiplyScalar((minDistance - dist) * 0.5);
      const leftInv = left.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
      const rightInv = right.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
      left.position.add(push.clone().negate().applyQuaternion(leftInv));
      right.position.add(push.clone().applyQuaternion(rightInv));
      this.root.updateMatrixWorld(true);
    }
  }

  private clampJointAngle(name: string, q: THREE.Quaternion): void {
    const euler = new THREE.Euler().setFromQuaternion(q, "XYZ");
    if (name === "neck" || name === "head") {
      euler.x = THREE.MathUtils.clamp(euler.x, -0.65, 0.65);
      euler.y = THREE.MathUtils.clamp(euler.y, -0.85, 0.85);
      euler.z = THREE.MathUtils.clamp(euler.z, -0.45, 0.45);
    } else if (name.endsWith("Elbow")) {
      // Stop elbow flipping / hyperextension backwards
      euler.x = THREE.MathUtils.clamp(euler.x, -2.4, 0.08);
      euler.y = THREE.MathUtils.clamp(euler.y, -1.35, 1.35);
      euler.z = THREE.MathUtils.clamp(euler.z, -0.45, 0.45);
    } else if (name.endsWith("Wrist")) {
      // Prevent excessive wrist twisting
      euler.x = THREE.MathUtils.clamp(euler.x, -1.15, 1.15);
      euler.y = THREE.MathUtils.clamp(euler.y, -0.95, 0.95);
      euler.z = THREE.MathUtils.clamp(euler.z, -0.85, 0.85);
    } else if (name.endsWith("Shoulder")) {
      euler.x = THREE.MathUtils.clamp(euler.x, -2.9, 1.4);
      euler.y = THREE.MathUtils.clamp(euler.y, -2.0, 2.0);
      euler.z = THREE.MathUtils.clamp(euler.z, -2.4, 2.4);
    } else if (
      name.includes("Thumb") ||
      name.includes("Index") ||
      name.includes("Middle") ||
      name.includes("Ring") ||
      name.includes("Little")
    ) {
      const isThumb = name.includes("Thumb");
      euler.x = THREE.MathUtils.clamp(euler.x, isThumb ? -0.55 : -0.18, 1.65);
      euler.y = THREE.MathUtils.clamp(euler.y, isThumb ? -0.9 : -0.25, isThumb ? 0.9 : 0.25);
      euler.z = THREE.MathUtils.clamp(euler.z, isThumb ? -1.1 : -0.35, isThumb ? 1.1 : 0.35);
    } else {
      return;
    }
    q.setFromEuler(euler).normalize();
  }

  getPose(): Record<string, QuaternionTuple> {
    const pose: Record<string, QuaternionTuple> = {};
    for (const [name, joint] of this.joints) {
      pose[name] = [joint.quaternion.x, joint.quaternion.y, joint.quaternion.z, joint.quaternion.w];
    }
    return pose;
  }

  getNeutralPose(): Record<string, QuaternionTuple> {
    return { ...this.neutralPose };
  }

  getFace(): FacialMotion {
    return { ...this.facialMotion };
  }

  setFace(face: FacialMotion | null | undefined): void {
    this.facialMotion = face
      ? { ...face }
      : { mouth_open: 0, left_brow_raise: 0, right_brow_raise: 0 };
    if (!this.faceControls) return;
    const { mouth, leftBrow, rightBrow, mouthScaleY, leftBrowY, rightBrowY } =
      this.faceControls;
    mouth.scale.y = mouthScaleY * (1 + this.facialMotion.mouth_open * 3);
    leftBrow.position.y = leftBrowY + this.facialMotion.left_brow_raise * 0.045;
    rightBrow.position.y = rightBrowY + this.facialMotion.right_brow_raise * 0.045;
  }

  private keepFingertipsInFrontOfTorso(): void {
    if (this.fingertips.length === 0 || this.handGroups.length === 0) return;
    this.root.updateMatrixWorld(true);
    for (const hand of this.handGroups) {
      const side = hand.name.startsWith("left") ? "left" : "right";
      let forwardOffset = 0;
      const checkPoints = [
        hand,
        ...this.fingertips.filter((tip) => tip.name.startsWith(side)),
      ];
      for (const point of checkPoints) {
        const position = point.getWorldPosition(new THREE.Vector3());
        if (position.y < 0.78 || position.y > 1.82) continue;
        const radiusX = 0.4;
        const radiusZ = 0.37;
        const normalizedX = position.x / radiusX;
        const insideSide = 1 - normalizedX * normalizedX;
        if (insideSide <= 0) continue;
        const frontSurface = radiusZ * Math.sqrt(insideSide);
        forwardOffset = Math.max(forwardOffset, frontSurface + 0.04 - position.z);
      }
      if (forwardOffset <= 0 || !hand.parent) continue;
      const parentRotation = hand.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
      hand.position.add(
        new THREE.Vector3(0, 0, forwardOffset).applyQuaternion(parentRotation),
      );
      this.root.updateMatrixWorld(true);
    }
  }
}
