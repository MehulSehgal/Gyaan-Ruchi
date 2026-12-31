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

function taperedLimbSegment(
  parent: THREE.Object3D,
  name: string,
  length: number,
  topRadius: number,
  bottomRadius: number,
  material: THREE.Material,
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(topRadius, bottomRadius, length, 24),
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
  baseY: number,
  length: number,
  joints: Map<string, THREE.Object3D>,
): void {
  const isThumb = finger === "Thumb";
  const base = new THREE.Group();
  base.name = `${side}${finger}1`;
  base.position.set(x, baseY, isThumb ? 0.024 : 0.004);
  if (isThumb) {
    base.rotation.z = side === "left" ? 0.58 : -0.58;
    base.rotation.x = 0.24;
    base.rotation.y = side === "left" ? -0.32 : 0.32;
  } else {
    // Gently curved natural rest pose
    base.rotation.x = 0.18;
  }
  hand.add(base);

  // Two visible bone segments for thumb; three for the four fingers
  const visibleSegments = isThumb ? 2 : 3;
  const segRatios = isThumb ? [0.54, 0.46, 0] : [0.44, 0.32, 0.24];
  const segRadii = isThumb
    ? [0.029, 0.025, 0.021]
    : [0.025, 0.022, 0.0185];
  const tipRadii = isThumb
    ? [0.025, 0.021, 0.02]
    : [0.022, 0.0185, 0.016];

  let pivot = base;
  for (let index = 1; index <= 3; index += 1) {
    const name = `${side}${finger}${index}`;
    pivot.name = name;
    joints.set(name, pivot);

    if (index <= visibleSegments) {
      const segmentLength = length * segRatios[index - 1];
      const topR = segRadii[index - 1];
      const botR = tipRadii[index - 1];

      // Matching rounded knuckle cap overlapping smoothly with previous segment
      sphere(pivot, `${name}Cap`, [0, 0, 0], [topR, topR * 0.96, topR], skinMaterial);
      taperedLimbSegment(pivot, `${name}Bone`, segmentLength, topR, botR, skinMaterial);

      if (index < visibleSegments) {
        const child = new THREE.Group();
        child.name = `${side}${finger}${index + 1}`;
        child.position.y = -segmentLength;
        child.rotation.x = index === 1 ? 0.24 : 0.16;
        pivot.add(child);
        pivot = child;
      } else {
        // Rounded fingertip
        sphere(
          pivot,
          `${side}${finger}Tip`,
          [0, -segmentLength, 0],
          [botR, botR * 1.15, botR],
          skinMaterial,
        );
        if (isThumb) {
          // Keep Thumb3 registered for full motion-data compatibility
          const virtualTip = new THREE.Group();
          virtualTip.name = `${side}Thumb3`;
          virtualTip.position.y = -segmentLength;
          pivot.add(virtualTip);
          pivot = virtualTip;
        }
      }
    }
  }
}

const UPPER_ARM_LENGTH = 0.48;
const FOREARM_LENGTH = 0.42;
const SHOULDER_OFFSET_X = 0.4;
const TORSO_CLEAR_RX = 0.41;
const TORSO_CLEAR_RZ = 0.4;

function makeHand(
  wrist: THREE.Group,
  side: Side,
  joints: Map<string, THREE.Object3D>,
): THREE.Group {
  const hand = new THREE.Group();
  hand.name = `${side}Hand`;
  hand.position.set(0, 0.008, 0);
  // Naturally orient palms inward toward torso/signing space at rest
  hand.rotation.y = side === "left" ? Math.PI / 2 : -Math.PI / 2;
  hand.scale.setScalar(0.86);
  wrist.add(hand);

  const s = side === "left" ? 1 : -1;

  // Seamless wrist-to-palm cuff matching the forearm end diameter
  taperedLimbSegment(hand, `${side}WristCuff`, 0.06, 0.052, 0.072, skinMaterial);
  sphere(hand, `${side}WristSmooth`, [0, -0.005, 0], [0.052, 0.048, 0.046], skinMaterial);

  // Sculpted 3D palm with realistic thickness (not a flat paddle)
  sphere(hand, `${side}Palm`, [0, -0.115, 0], [0.112, 0.115, 0.056], skinMaterial);
  // Softly arched knuckle ridge connecting all 4 finger roots cleanly
  sphere(hand, `${side}KnuckleArch`, [0, -0.195, 0.003], [0.106, 0.036, 0.044], skinMaterial);
  // Thenar eminence (thumb muscle pad) blending the thumb smoothly into the palm
  sphere(
    hand,
    `${side}ThumbPad`,
    [s * 0.074, -0.105, 0.024],
    [0.05, 0.068, 0.044],
    skinMaterial,
  );

  // Five distinct, properly spaced fingers scaled accurately to the palm
  makeFinger(hand, side, "Thumb", s * 0.098, -0.112, 0.155, joints);
  makeFinger(hand, side, "Index", s * 0.076, -0.198, 0.18, joints);
  makeFinger(hand, side, "Middle", s * 0.026, -0.205, 0.2, joints);
  makeFinger(hand, side, "Ring", -s * 0.026, -0.199, 0.184, joints);
  makeFinger(hand, side, "Little", -s * 0.076, -0.186, 0.148, joints);
  return hand;
}

function makeArm(root: THREE.Group, side: Side, joints: Map<string, THREE.Object3D>): void {
  const sign = side === "left" ? -1 : 1;
  const shoulder = new THREE.Group();
  shoulder.name = `${side}Shoulder`;
  shoulder.position.set(sign * SHOULDER_OFFSET_X, 1.56, 0);
  // Idle: arms hang relaxed beside torso, just clear of hips
  shoulder.rotation.z = sign * 0.05;
  shoulder.rotation.x = 0;
  root.add(shoulder);
  joints.set(shoulder.name, shoulder);

  // Grounded shirt shoulder cap & short sleeve attaching arm seamlessly to torso
  sphere(shoulder, `${side}ShoulderCap`, [-sign * 0.02, 0, 0], [0.125, 0.125, 0.125], shirtMaterial);
  taperedLimbSegment(shoulder, `${side}Sleeve`, 0.21, 0.108, 0.096, shirtMaterial);
  sphere(shoulder, `${side}SleeveCuff`, [0, -0.205, 0], [0.096, 0.026, 0.096], shirtMaterial);

  // Continuous tapered upper arm blending smoothly into elbow
  taperedLimbSegment(shoulder, `${side}UpperArm`, UPPER_ARM_LENGTH, 0.082, 0.064, skinMaterial);

  const elbow = new THREE.Group();
  elbow.name = `${side}Elbow`;
  elbow.position.y = -UPPER_ARM_LENGTH;
  // Idle: natural ~12 deg bend (10-15 deg range)
  elbow.rotation.x = -0.21;
  shoulder.add(elbow);
  joints.set(elbow.name, elbow);
  sphere(elbow, `${side}ElbowJoint`, [0, 0, 0], [0.064, 0.064, 0.064], skinMaterial);

  // Continuous tapered forearm blending smoothly into wrist
  taperedLimbSegment(elbow, `${side}Forearm`, FOREARM_LENGTH, 0.064, 0.044, skinMaterial);

  const wrist = new THREE.Group();
  wrist.name = `${side}Wrist`;
  wrist.position.y = -FOREARM_LENGTH;
  elbow.add(wrist);
  joints.set(wrist.name, wrist);
  sphere(wrist, `${side}WristJoint`, [0, 0, 0], [0.044, 0.044, 0.044], skinMaterial);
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
  private readonly faceControls: {
    mouth: THREE.Mesh;
    leftBrow: THREE.Mesh;
    rightBrow: THREE.Mesh;
    mouthScaleY: number;
    leftBrowY: number;
    rightBrowY: number;
  } | null;
  private readonly lastElbowPos: Record<Side, THREE.Vector3 | null> = {
    left: null,
    right: null,
  };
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

  private static readonly LOCKED_STANDING_JOINTS = new Set([
    "leftHip",
    "rightHip",
    "leftKnee",
    "rightKnee",
    "leftAnkle",
    "rightAnkle",
  ]);

  resetPose(): void {
    this.root.position.set(0, 0, 0);
    for (const [name, joint] of this.joints) {
      const neutral = this.neutralRotations.get(name);
      if (neutral) joint.quaternion.copy(neutral);
    }
    this.setFace(undefined);
  }

  setPose(pose: Record<string, QuaternionTuple>): void {
    this.resetPose();
    for (const [name, values] of Object.entries(pose)) {
      // Lock root, hips, knees, and ankles so feet stay flat on the floor
      if (AvatarRig.LOCKED_STANDING_JOINTS.has(name)) continue;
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
    this.solveArmTwoBoneIK("left", -1, pose);
    this.solveArmTwoBoneIK("right", 1, pose);
  }

  private pushOutsideTorso(point: THREE.Vector3, sideSign: number): void {
    if (point.y < 0.85 || point.y > 1.8) return;
    const nx = point.x / TORSO_CLEAR_RX;
    const nz = point.z / TORSO_CLEAR_RZ;
    const distSq = nx * nx + nz * nz;
    if (distSq < 1) {
      if (Math.abs(point.z) < 0.01 && Math.abs(point.x) < 0.01) {
        point.set(sideSign * TORSO_CLEAR_RX, point.y, TORSO_CLEAR_RZ * 0.5);
        return;
      }
      // Push outward and forward so arms stay visible beside or in front of torso
      const zBias = point.z < 0.08 ? 0.14 : point.z;
      const len = Math.sqrt((point.x / TORSO_CLEAR_RX) ** 2 + (zBias / TORSO_CLEAR_RZ) ** 2);
      const scale = len > 1e-4 ? 1.03 / len : 1.03;
      point.x *= scale;
      point.z = zBias * scale;
    }
  }

  private solveArmTwoBoneIK(
    side: Side,
    sign: number,
    pose: Record<string, QuaternionTuple>,
  ): void {
    const shoulder = this.joints.get(`${side}Shoulder`);
    const elbow = this.joints.get(`${side}Elbow`);
    const rawS = pose[`${side}Shoulder`];
    const rawE = pose[`${side}Elbow`];
    if (!shoulder || !elbow || !rawS || !rawE) return;

    const qS = new THREE.Quaternion(rawS[0], rawS[1], rawS[2], rawS[3]).normalize();
    const qE = new THREE.Quaternion(rawE[0], rawE[1], rawE[2], rawE[3]).normalize();
    const shoulderPos = new THREE.Vector3(sign * SHOULDER_OFFSET_X, 1.56, 0);

    // Derive wrist target from landmark-retargeted arm pose (exact rest lengths)
    const upperVec = new THREE.Vector3(0, -UPPER_ARM_LENGTH, 0).applyQuaternion(qS);
    const foreVec = new THREE.Vector3(0, -FOREARM_LENGTH, 0).applyQuaternion(
      qS.clone().multiply(qE),
    );
    const wristTarget = shoulderPos.clone().add(upperVec).add(foreVec);
    // Keep signing space comfortably in front of body, waist to face
    wristTarget.y = THREE.MathUtils.clamp(wristTarget.y, 0.9, 1.98);
    this.pushOutsideTorso(wristTarget, sign);

    const toWrist = wristTarget.clone().sub(shoulderPos);
    const maxReach = UPPER_ARM_LENGTH + FOREARM_LENGTH - 0.045;
    const minReach = Math.abs(UPPER_ARM_LENGTH - FOREARM_LENGTH) + 0.08;
    const d = THREE.MathUtils.clamp(toWrist.length(), minReach, maxReach);
    const dir = toWrist.lengthSq() > 1e-6
      ? toWrist.normalize()
      : new THREE.Vector3(0, -1, 0.2).normalize();

    // Law of cosines for exact two-bone IK elbow position (0-145 deg flexion)
    const minDistFor145 = Math.sqrt(
      UPPER_ARM_LENGTH * UPPER_ARM_LENGTH +
        FOREARM_LENGTH * FOREARM_LENGTH -
        2 * UPPER_ARM_LENGTH * FOREARM_LENGTH * Math.cos((35 * Math.PI) / 180),
    );
    const dClamped = THREE.MathUtils.clamp(d, Math.max(minReach, minDistFor145), maxReach);
    const wristFixed = shoulderPos.clone().addScaledVector(dir, dClamped);

    const cosAngle = THREE.MathUtils.clamp(
      (UPPER_ARM_LENGTH * UPPER_ARM_LENGTH +
        dClamped * dClamped -
        FOREARM_LENGTH * FOREARM_LENGTH) /
        (2 * UPPER_ARM_LENGTH * dClamped),
      -1,
      1,
    );
    const a = UPPER_ARM_LENGTH * cosAngle;
    const h = Math.sqrt(Math.max(0, UPPER_ARM_LENGTH * UPPER_ARM_LENGTH - a * a));
    const midPoint = shoulderPos.clone().addScaledVector(dir, a);

    // Pole target: below, slightly outside, and behind each shoulder
    const pole = new THREE.Vector3(sign * 0.35, -0.88, -0.32).normalize();
    let bendDir = pole.clone().addScaledVector(dir, -pole.dot(dir));
    if (bendDir.lengthSq() < 1e-4) {
      bendDir = new THREE.Vector3(sign * 0.6, -0.6, -0.4).normalize();
    } else {
      bendDir.normalize();
    }

    const elbowPos = midPoint.clone().addScaledVector(bendDir, h);
    const prevElbow = this.lastElbowPos[side];
    const rx = 0.39;
    const rz = 0.36;
    const inTorso = (p: THREE.Vector3) =>
      p.y >= 0.85 && p.y <= 1.78 && (p.x / rx) ** 2 + (p.z / rz) ** 2 < 1.0;

    if (inTorso(elbowPos)) {
      const swivelAxis = dir.clone();
      let bestElbow = elbowPos.clone();
      let bestScore = -Infinity;
      for (let i = 0; i < 36; i += 1) {
        const angle = (i / 36) * Math.PI * 2;
        const candDir = bendDir.clone().applyAxisAngle(swivelAxis, angle);
        const cand = midPoint.clone().addScaledVector(candDir, h);
        if (!inTorso(cand)) {
          const continuity = prevElbow ? -cand.distanceTo(prevElbow) * 1.4 : 0;
          // Prefer down (-y), close outside shoulder, slightly behind/neutral (avoid flaring)
          const flarePenalty = Math.max(0, Math.abs(cand.x) - 0.56) * 2.5;
          const score = -cand.y * 0.9 - flarePenalty - Math.abs(cand.z + 0.08) * 0.7 + continuity;
          if (score > bestScore) {
            bestScore = score;
            bestElbow = cand;
          }
        }
      }
      elbowPos.copy(bestElbow);
    }
    this.lastElbowPos[side] = elbowPos.clone();

    // Apply exact unit-vector rotations (constant bone lengths, never stretches or detaches)
    const down = new THREE.Vector3(0, -1, 0);
    const upperDir = elbowPos.clone().sub(shoulderPos).normalize();
    const foreDir = wristFixed.clone().sub(elbowPos).normalize();
    const shoulderWorldQ = new THREE.Quaternion().setFromUnitVectors(down, upperDir);
    const foreWorldQ = new THREE.Quaternion().setFromUnitVectors(down, foreDir);
    const elbowLocalQ = shoulderWorldQ.clone().invert().multiply(foreWorldQ).normalize();

    shoulder.quaternion.copy(shoulderWorldQ);
    elbow.quaternion.copy(elbowLocalQ);

    // Put forearm rotation (palm up/down) on the forearm, clamp wrist to +/-70° flex, +/-30° side
    const wrist = this.joints.get(`${side}Wrist`);
    if (wrist && pose[`${side}Wrist`]) {
      const rw = pose[`${side}Wrist`];
      const qW = new THREE.Quaternion(rw[0], rw[1], rw[2], rw[3]).normalize();
      const we = new THREE.Euler().setFromQuaternion(qW, "XYZ");
      const forearmTwist = THREE.MathUtils.clamp(we.y, -1.45, 1.45);
      elbow.rotateY(forearmTwist);
      we.y = 0;
      we.x = THREE.MathUtils.clamp(we.x, -1.22, 1.22); // ±70° flexion/extension
      we.z = THREE.MathUtils.clamp(we.z, -0.52, 0.52); // ±30° side bend
      wrist.quaternion.setFromEuler(we).normalize();
    }
  }

  private clampJointAngle(name: string, q: THREE.Quaternion): void {
    const euler = new THREE.Euler().setFromQuaternion(q, "XYZ");
    if (name === "neck" || name === "head") {
      euler.x = THREE.MathUtils.clamp(euler.x, -0.65, 0.65);
      euler.y = THREE.MathUtils.clamp(euler.y, -0.85, 0.85);
      euler.z = THREE.MathUtils.clamp(euler.z, -0.45, 0.45);
    } else if (name.endsWith("Elbow")) {
      // Elbow bends only one way (0 to 145 deg), never hyperextends
      euler.x = THREE.MathUtils.clamp(euler.x, -2.53, 0);
      euler.y = THREE.MathUtils.clamp(euler.y, -1.45, 1.45);
      euler.z = THREE.MathUtils.clamp(euler.z, -0.35, 0.35);
    } else if (name.endsWith("Wrist")) {
      // Wrist: +/-70° flexion/extension, +/-30° side bend (twist stays on forearm)
      euler.x = THREE.MathUtils.clamp(euler.x, -1.22, 1.22);
      euler.y = 0;
      euler.z = THREE.MathUtils.clamp(euler.z, -0.52, 0.52);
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
}
