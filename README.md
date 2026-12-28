# Gyaan Ruchi
Class 8 Science lessons with simple captions and Indian Sign Language clips. Team ChillVibes, CodeSolstice.

## Run
    python -m http.server 8000
Open http://localhost:8000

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

## How it works
React (from a CDN, no build step) reads `lessons.json`. The player prefers a sentence-level
video when one is configured, shows its review status, and otherwise falls back to
per-gloss-word clips.
The before and after quizzes give a simple learning measure (scores are not saved after reload).

## Current limits
- Glosses are AI-assisted drafts until an ISL signer checks them; they are not verified ISL translations.
- Sign videos are not included yet. Gloss words are prompts, not sign demonstrations.
- There is no sign-video generation model connected yet; sentence clips must be supplied and reviewed.
- No live AI simplification or camera practice yet.

## Team and roles
TODO

## AI tools used
Claude: pitch deck edits, starter code, draft lesson sentences and glosses.

## Clip credits
TODO
