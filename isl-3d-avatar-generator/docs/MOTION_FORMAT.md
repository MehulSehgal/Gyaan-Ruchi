# Motion format, version 1

One clip contains local joint quaternions at timestamped frames. Quaternions are
ordered `[x, y, z, w]`; the neutral pose is the rig's default local rotation.
The viewer normalizes valid quaternion values before applying them.

```json
{
  "schema_version": 1,
  "gloss": "TECHNICAL_DEMO_ARM_WAVE",
  "classification": "technical-demo",
  "fps": 30,
  "duration": 1.8,
  "reviewed_by": null,
  "frames": [
    { "time": 0.0, "joints": {} },
    {
      "time": 0.5,
      "joints": { "rightShoulder": [0, 0, 0.4, 0.916515], "head": [0, 0, 0, 1] },
      "face": { "mouth_open": 0.2, "left_brow_raise": 0.1, "right_brow_raise": 0.1 }
    },
    { "time": 1.8, "joints": {} }
  ]
}
```

The optional `face` values are normalized from 0 to 1. Older clips may omit them.
They animate the procedural avatar's mouth and eyebrows; they are not a substitute
for signer-reviewed facial grammar.

The API bounds clips to 60 seconds, 1–120 fps, 1–1800 frames, and the named rig joints.
Frame timestamps must be nondecreasing and within the clip duration. Unknown joints,
non-finite values, malformed quaternions, and unreviewed `verified-isl` clips are rejected.

## Named joints

Body: `neck`, `head`.

Arms: `leftShoulder`, `leftElbow`, `leftWrist`, `rightShoulder`, `rightElbow`, `rightWrist`.

Hands: for each side (`left`, `right`) and finger (`Thumb`, `Index`, `Middle`, `Ring`,
`Little`), joints are named `<side><finger>1`, `2`, and `3`, for example `rightIndex2`.

Legs: `leftHip`, `leftKnee`, `leftAnkle`, `rightHip`, `rightKnee`, `rightAnkle`.

Missing joint values in a frame use the rig's neutral quaternion. The interpolator
uses SLERP between adjacent frames, including joints present in only one endpoint.

`classification` is either `technical-demo` or `verified-isl`. The latter requires
`reviewed_by` and must only be used after qualified signer review. A syntactically
valid clip is not evidence of linguistically correct ISL.
