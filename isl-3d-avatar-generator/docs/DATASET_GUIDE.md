# ISL dataset and signer-review guide

No sign-language dataset, signer video, avatar model, or trained checkpoint is
included in this project. Do not train on or redistribute data unless its license
explicitly permits the intended use.

## Motion annotation

For each candidate sentence, collect:

1. The exact English sentence.
2. Its ISL gloss sequence, reviewed by a qualified ISL signer.
3. A synchronized motion sequence covering body, both hands, fingers, and face.
4. Dataset license, signer consent/provenance, and reviewer attribution permission.

Use the motion format in [MOTION_FORMAT.md](MOTION_FORMAT.md). Keep unreviewed
captures in a separate staging area; they are not usable translations.

## Register a verified example

Store a reviewed motion in `backend/app/data/verified_motions/` and add an entry
to `backend/app/data/verified_examples.json`:

```json
[
  {
    "sentence": "exact reviewed English sentence",
    "gloss": ["VERIFIED", "GLOSS"],
    "motion_file": "example.json",
    "reviewed_by": "reviewer credit with permission"
  }
]
```

The server performs exact, case-insensitive whitespace-normalized sentence
matching. It does not infer ISL grammar from English word order. The referenced
motion must have `classification: "verified-isl"` and the same reviewer credit.

## MediaPipe Tasks models

`tools/extract_landmarks.py` requires user-supplied Pose, Hand, and Face Landmarker
`.task` files. Obtain model files from the official
[MediaPipe Pose Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker),
[Hand Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker),
and [Face Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker)
documentation. Check each model's license and terms. The project does not download
models automatically.

Install optional computer-vision dependencies:

```bash
cd backend
.venv/bin/python -m pip install -r requirements-vision.txt
```

Extract locally:

```bash
python ../tools/extract_landmarks.py \
  --video /path/to/consented-signer-recording.mp4 \
  --pose-model /path/to/pose_landmarker.task \
  --hand-model /path/to/hand_landmarker.task \
  --face-model /path/to/face_landmarker.task \
  --output /path/to/extracted-landmarks.json
```

The tool keeps input video and output landmarks local. Retargeting applies an
image-aspect correction, axis conversion, and neutral-pose shoulder-width
calibration; it does not directly copy image coordinates into bone rotations.
The result is classified as `technical-demo` pending expert review.

## Training

The optional transformer requires a manifest whose rows reference licensed
motion files and include the signer/reviewer and dataset license. No example
training rows or pretrained weights are shipped. Do not report accuracy until
the model is evaluated on a documented, held-out, signer-reviewed test set.

Install the optional training dependency in the backend virtual environment:

```bash
cd backend
.venv/bin/python -m pip install -r requirements-training.txt
```

Create a JSON-list manifest outside the repository. Each row must provide
`split` (`train` or `validation`), `gloss` (a non-empty list of gloss tokens),
`motion_file` (a relative path to a motion JSON within the manifest directory),
`license` (the applicable license identifier), and `reviewed_by` (authorized
reviewer attribution). The referenced motion must use `classification:
"verified-isl"` and carry the same `reviewed_by` value. The loader rejects paths
that escape the manifest directory. Supplying license metadata does not itself
grant permission; confirm the license and signer consent permit model training.

From `backend/`, run:

```bash
python -m training.train \
  --manifest /path/to/manifest.json \
  --output /path/to/model.pt
python -m training.validate \
  --manifest /path/to/manifest.json \
  --checkpoint /path/to/model.pt \
  --split validation
```

The inference adapter is optional and its outputs are still labelled technical
demos until separately reviewed.
