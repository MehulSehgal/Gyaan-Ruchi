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

`tools/extract_landmarks.py` requires user-supplied Pose and Hand Landmarker
`.task` files. Face Landmarker is optional; omit it when facial expression data is
not needed to avoid extracting facial landmarks and blendshapes. Obtain model files from the official
[MediaPipe Pose Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker),
[Hand Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker),
and [Face Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker)
documentation. The official MediaPipe repository is Apache-2.0; check each downloaded model's
license and terms. The project does not download models automatically.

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
  --output /path/to/extracted-landmarks.json
```

The tool keeps input video and output landmarks local. Facial landmarks are not
extracted unless `--face-model` is explicitly supplied. Retargeting applies an
image-aspect correction, axis conversion, and neutral-pose shoulder-width
calibration; it does not directly copy image coordinates into bone rotations.
The result is classified as `technical-demo` pending expert review.

## Local ISLVT research preview

The prototype includes one exact text/gloss annotation from Waghmare and Deshpande,
[ISLVT v1](https://data.mendeley.com/datasets/98mzk82wbb/1), DOI
[10.17632/98mzk82wbb.1](https://doi.org/10.17632/98mzk82wbb.1), licensed CC BY 4.0:
`hello how are you` → `hello you how?`. The dataset description and annotation terminology
need interpretation by an ISL linguist; this sample is a research prototype, not a verified
translation or teaching resource.

The raw signer video and derived motion are deliberately not committed. To enable this preview,
obtain the corresponding video and official Pose/Hand Landmarker model files under the dataset's
license and applicable signer/privacy permissions. Extract and retarget them locally:

```bash
python ../tools/extract_landmarks.py \
  --video "/path/to/1 hello you how 2 .MOV" \
  --pose-model /path/to/pose_landmarker.task \
  --hand-model /path/to/hand_landmarker.task \
  --output /tmp/islvt-hello-landmarks.json
python ../tools/retarget_landmarks.py \
  --input /tmp/islvt-hello-landmarks.json \
  --output app/data/research_motions/islvt_hello_how_are_you.json \
  --label "HELLO YOU HOW" \
  --classification source-derived-unverified
```

The local motion output is ignored by Git. It is served only for an exact match to the annotated
sentence and is labelled `research-demo`; it must not be relabelled signer-verified without
appropriate review. The retargeted preview does not include facial grammar and may not preserve
the source signer's motion accurately. If the local motion file is absent, the API reports that
it is unavailable rather than returning a neutral pose as successful generation.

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
