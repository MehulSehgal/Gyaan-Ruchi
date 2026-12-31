# ISL 3D Avatar Generator

A local-first prototype for rendering structured motion on an articulated Three.js avatar.
The current project contains a procedural neutral avatar, a technical-only arm-wave animation,
motion validation/playback, browser WebM recording, a local FastAPI API, and a MediaPipe Tasks
landmark extraction scaffold. One exact ISLVT research sample can play when its locally generated
retargeted motion is installed; it is explicitly unverified.

**It does not currently translate arbitrary English into ISL or generate verified ISL motion.**
No signer-reviewed examples or trained gloss-to-motion model is included. The technical arm wave
exists only to exercise the rig and player; it is not an ISL sign.

## Requirements

- Python 3.11+
- Node.js 20.19+ and npm 10+
- A browser with WebGL and MediaRecorder for 3D preview and WebM recording

## Run locally

Backend (binds only to loopback):

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8001
```

Frontend, in another terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open http://127.0.0.1:8000. The Vite development server proxies `/api` requests to
`127.0.0.1:8001`. No text, camera frames, or generated videos are sent to a hosted AI service.

To run checks:

```bash
cd frontend && npm test && npm run build
cd ../backend && .venv/bin/python -m unittest discover -s tests -v
```

## Using the prototype

1. Start with **Crop Production and Management** or **Microorganisms: Friend and Foe**. The Crop
   Production chapter includes a short explanation, crop-cycle visual, and quiz.
2. Follow **Learn**, **See it**, **Watch it**, **Sign it**, and **Check it**. In **Sign it**, enter
   English text to check the local API and see the procedural 3D avatar with an English caption.
   The avatar moves only when an exact signer-reviewed translation and verified motion are installed,
   or for the single exact ISLVT research sample **“hello how are you”**. That sample is
   source-derived, not reviewed by a Deaf ISL educator, may be inaccurate, and is not for teaching.
   No signer-reviewed Crop Production motion is bundled. Unsupported text leaves the avatar neutral;
   the technical arm-wave is never used as a sign.
3. The lesson is a prototype draft. No signer-reviewed clip or validated translation is bundled;
   add an appropriately licensed local clip in **Watch it** to preview the player. The video stays
   in the browser and is not uploaded.
4. The lesson includes a simplified explanation, an original visual, camera-free practice, and a
   short knowledge check with explanations. Use **Prototype lab: 3D avatar and motion tools** to
   test technical playback, local WebM recording, and avatar rig controls.
5. The technical arm-wave is not an ISL sign. A compatible user GLB may be imported if it contains
   the joint names listed in
   [MOTION_FORMAT.md](docs/MOTION_FORMAT.md).

## Add verified ISL data

Only add a translation when an ISL signer has reviewed the exact English sentence, gloss sequence,
and corresponding motion. Put the motion JSON in `backend/app/data/verified_motions/` and add an
exact-match entry to `backend/app/data/verified_examples.json`. Record reviewer attribution only
with their permission. See [DATASET_GUIDE.md](docs/DATASET_GUIDE.md).

The optional training architecture is under `backend/training/`. It intentionally has no fabricated
examples, pretrained weights, or reported accuracy. Training requires a properly licensed,
signer-annotated ISL dataset and the optional PyTorch dependency. See
[DATASET_GUIDE.md](docs/DATASET_GUIDE.md) for the manifest format and train/validation commands.
MediaPipe extraction requires user-supplied official Tasks model files; the script does not download
them.

## Security and privacy

- FastAPI defaults to `127.0.0.1`; it is not exposed to the network.
- CORS is limited to the local Vite origin.
- There is no external inference endpoint or telemetry.
- Camera capture is not used; WebM export records the avatar canvas locally.
- Uploaded motion JSON is size-limited, schema-validated, and stored under a generated UUID.
- Model files and sign datasets are not downloaded automatically.

## Status

The procedural avatar, rig, JSON motion engine, local API, unsupported-input handling, and WebM
export are prototype features. General English-to-ISL translation, validated motion, realistic signing,
individual-finger sign data, facial grammar, and trained AI generation need licensed data and
ISL-expert review before they can be claimed as supported.
