# Architecture

```text
React + TypeScript + Three.js
  TextInput ── /api/generate ── FastAPI
  AvatarViewer ─ AvatarRig ─ MotionPlayer ─ MotionInterpolator
       │                                  ▲
       └── canvas.captureStream ─ WebM    │ validated JSON motion

User signer video ─ MediaPipe Tasks ─ landmark JSON ─ calibration/retargeting
                                                 └─ unverified motion JSON

Licensed, signer-reviewed dataset ─ future training pipeline
```

## Runtime boundaries

- Vite serves the frontend on loopback and proxies `/api` to FastAPI on loopback.
- FastAPI has no external inference calls. Generation is exact-match lookup of
  manually reviewed examples and returns `unsupported` for all other text.
- User-uploaded motion JSON is validated and assigned a UUID filename; the API
  does not accept filesystem paths or download assets.
- Avatar rendering and MediaRecorder export happen in the browser. Video is not
  uploaded to the backend.
- MediaPipe runs locally on a user-provided video and locally downloaded Tasks
  model files.

## Modules

- `frontend/src/engine/AvatarRig.ts`: procedural humanoid, named joints, GLB rig checks.
- `frontend/src/engine/MotionInterpolator.ts`: timestamp-based quaternion SLERP.
- `frontend/src/engine/MotionPlayer.ts`: playback clock, speed, pause, resume, loop, reset.
- `backend/app/services/translation.py`: exact-match verified translation registry.
- `backend/app/services/motion_generator.py`: loads only motion assets referenced by the registry.
- `backend/app/services/motion_processor.py`: coordinate calibration, hierarchy-aware quaternion retargeting.
- `tools/extract_landmarks.py`: MediaPipe Tasks pose, hand, face and face-blendshape extraction.
- `backend/training/`: optional transformer scaffolding; requires reviewed, licensed training pairs.

## Current model boundary

No trained gloss-to-motion weights are present. The `technical_arm_wave` is
explicitly classified `technical-demo`; it must not be presented as ISL.
Adding a translation requires a signer-reviewed annotation and matching
`verified-isl` motion file. A model prediction remains unverified until reviewed.
