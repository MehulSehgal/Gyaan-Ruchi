# Gyaan Ruchi
Class 8 Science lessons with simple captions and Indian Sign Language clips. Team ChillVibes, CodeSolstice.

## Run
The main demo is the 3D avatar prototype. It requires Python 3.11+ and Node.js 20.19+.

Start the local API in one terminal:

    cd isl-3d-avatar-generator/backend
    python3 -m venv .venv
    source .venv/bin/activate
    pip install -r requirements.txt
    uvicorn app.main:app --host 127.0.0.1 --port 8001

Start the frontend in a second terminal:

    cd isl-3d-avatar-generator/frontend
    npm ci
    npm run dev

Open http://127.0.0.1:8000. The avatar animates only for exact supported motion data. The bundled
“hello how are you” research sample is unverified and is not a chapter translation; other unsupported
text leaves the avatar neutral. The chapter library includes a Crop Production lesson, but no
signer-reviewed Crop Production motion is bundled yet.

The older lightweight lesson page can still be served without the 3D avatar:

    python3 -m http.server 8000

To enable its separate local draft gloss generator, use `python server.py` after installing
`requirements-model.txt`. Gemma model weights (about 8 GB) download on the first generation request.
The model runs locally; no sentence text is sent to an inference API.

## Sign clips
Put one MP4 per gloss word in `clips/`, named exactly like the word, e.g. `clips/MILK.mp4`.
Use your own recordings or clips you have permission to use, and credit them below.

For a complete sentence, prefer a signer-recorded clip in `clips/sentences/`, such as
`clips/sentences/sentence-1.mp4`. Set that sentence's metadata in `lessons.json`,
for example:

    "signVideo": {
      "src": "clips/sentences/sentence-1.mp4",
      "status": "draft",
      "reviewer": null
    }

Change the status to `"approved"` only after an ISL signer reviews it; include a
reviewer credit only with their permission. Leave `src` as `null` and the status
as `"not-created"` when no clip exists.

To import selected word clips from locally downloaded BridgeConn WebDataset tar
shards:

    python scripts/import_bridgeconn.py --glosses MILK,CURD path/to/shard_00001-train.tar

The importer copies only requested glosses to `clips/`, does not overwrite
existing clips unless `--overwrite` is passed, and writes dataset attribution.
The dataset is about 7.2 GB across its shards; importing a gloss requires
scanning the shard files you provide.

## How it works
React (from a CDN, no build step) reads `lessons.json`. The player prefers a sentence-level
video when one is configured, shows its review status, and otherwise falls back to
per-gloss-word clips. **Generate sign sequence** asks the local Gemma adapter for
a draft gloss; the player then plays matching clips in order. Choose **local ISL
clips** to use signer-recorded MP4 or WebM files named after each gloss (for
example, `MILK.mp4`); selected files stay in the current browser session and are
not uploaded. **Create downloadable sign video** records the available clips
into one browser-generated video file. Every gloss needs a matching clip.

If you do not have clips, use **Record this sentence in ISL** to record an ISL
signer performing the full sentence with your camera. The browser asks permission
only after you turn on the camera; video and recording stay in the tab and are
never uploaded. Download a take before reloading or closing the tab. Camera
recording needs `localhost` or HTTPS.

The page's Content Security Policy limits app connections to this origin and
local `blob:` videos. React and Babel are version-pinned with Subresource
Integrity, but their script files are fetched from jsDelivr; the app does not
send camera recordings to that CDN. A deployment requiring zero third-party
requests should serve those libraries locally.

The export sequences existing recordings; it does not translate text into ISL,
invent signs, or synthesize continuous signing motion. Camera recording captures
the signer; it does not create signing automatically from text. Review glosses
and recordings with an ISL signer before using them for instruction. The export
format depends on browser support (usually WebM).
The before and after quizzes give a simple learning measure (scores are not saved after reload).

## Build word motion locally

For the React/Three.js lesson prototype, place one consented, single-word signer
video per file in `/sign_videos`, named after the gloss (for example,
`MICROBE.mp4`). With the optional vision requirements and a locally supplied
MediaPipe Holistic Landmarker `.task` model installed, run:

    cd isl-3d-avatar-generator
    backend/.venv/bin/python tools/build_word_motions.py --model /path/to/holistic_landmarker.task

The tool smooths Holistic pose, hand, and face landmarks, reuses the existing
calibration/retargeting code, and writes `WORD.json` clips to
`frontend/public/lesson-motions/`. Outputs are source-derived and unverified;
qualified ISL review is required before any motion is presented as verified.
Videos and generated motions stay local and are not committed. The tool refuses
to overwrite existing clips unless `--overwrite` is passed.

## Current limits
- Glosses are AI-assisted drafts until an ISL signer checks them; they are not verified ISL translations.
- No sample sign videos are included. Gloss words are prompts, not sign demonstrations.
- Unknown or unavailable gloss clips are not invented; those words show a missing-video fallback.
- The Gemma adapter is licensed under the [Gemma Terms](https://ai.google.dev/gemma/terms).
- Imported BridgeConn clips are licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); preserve attribution and share-alike terms when redistributing them.
- No automatic ISL video synthesis or live AI simplification.

## Team and roles
TODO

## AI tools used
Claude: pitch deck edits, starter code, draft lesson sentences and glosses.

## Clip credits
- Word motions (`AIR`, `BACTERIA`, `BREAD`, `HELP`, `LIVE`, `MICROSCOPE`, `MILK`, `SEE`, `SOIL`, `WATER`): [Indian Sign Language Dictionary (data.gov.in, re-encoded)](https://huggingface.co/datasets/silentone0725/Indian_Sign_Language_Data.gov_Rencoded), licensed under the MIT License. Retargeted locally via MediaPipe Holistic; marked **unverified** until reviewed by a Deaf ISL educator.
- [INCLUDE: A Large Scale Dataset for Indian Sign Language Recognition](https://zenodo.org/records/4010759) — AI4Bharat / IIT Madras (Sridhar et al., ACM MM 2020), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Any word motions derived from INCLUDE remain marked **unverified** until reviewed by a Deaf ISL educator.
- Sample preview (`hello how are you`): ISLVT v1 (Prachi Waghmare and Ashwini Deshpande, Mendeley Data, 2024), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Unverified research preview.
