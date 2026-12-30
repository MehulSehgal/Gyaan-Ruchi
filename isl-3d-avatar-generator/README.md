# ISL 3D Avatar Generator

A local-first prototype for rendering structured motion on an articulated Three.js avatar.
The current project contains a procedural neutral avatar, a technical-only arm-wave animation,
motion validation/playback, browser WebM recording, a local FastAPI API, and a MediaPipe Tasks
landmark extraction scaffold.

**It does not currently translate English into verified ISL or generate ISL motion.** No licensed
ISL motion dataset, verified sign examples, or trained gloss-to-motion model is included. The
technical arm wave exists only to exercise the rig and player; it is not an ISL sign.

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
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Frontend, in another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite. The Vite development server proxies `/api` requests to
`127.0.0.1:8000`. No text, camera frames, or generated videos are sent to a hosted AI service.

To run checks:

```bash
cd frontend && npm test && npm run build
cd ../backend && .venv/bin/python -m unittest discover -s tests -v
```

## Using the prototype

1. The avatar opens in a neutral standing pose. Drag to orbit and scroll to zoom.
2. **Technical demo (not ISL)** plays a labelled arm movement so the rig, interpolation, playback
   speed, pause, reset, and video recording can be tested without claiming a sign translation.
3. Entering text calls the local `/api/generate` endpoint. Since no verified examples are installed,
   unsupported text receives an explicit “no verified translation” response.
4. Record the visible avatar as WebM with the browser's MediaRecorder. The output contains the
   current avatar animation, not a generated sign.
5. To view a signer recording, choose a licensed MP4/WebM/MOV file in **Play a licensed sign
   reference**. The video is played from a browser-local object URL and is not uploaded. Add the
   source/license attribution in the form. This displays the recording only; it does not translate
   the typed sentence or animate the 3D avatar.
6. A compatible user GLB may be imported if it contains the joint names listed in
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
export are prototype features. English-to-ISL translation, validated motion, realistic signing,
individual-finger sign data, facial grammar, and trained AI generation need licensed data and
ISL-expert review before they can be claimed as supported.
