import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type * as THREE from "three";

export class AvatarLoader {
  static async loadFromFile(file: File): Promise<THREE.Group> {
    if (!file.name.toLowerCase().endsWith(".glb")) {
      throw new Error("Choose a binary .glb avatar file.");
    }
    const objectUrl = URL.createObjectURL(file);
    try {
      const gltf = await new GLTFLoader().loadAsync(objectUrl);
      return gltf.scene;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }
}
