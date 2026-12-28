# Gyaan Ruchi
Class 8 Science lessons with simple captions and Indian Sign Language clips. Team ChillVibes, CodeSolstice.

## Run
    python -m http.server 8000
Open http://localhost:8000

## Sign clips
Put one MP4 per gloss word in `clips/`, named exactly like the word, e.g. `clips/MILK.mp4`.
Use your own recordings or clips you have permission to use, and credit them below.

## How it works
React (from a CDN, no build step) reads `lessons.json`. The player plays one clip per gloss word.
The before and after quizzes give a simple learning measure (scores are not saved after reload).

## Current limits
- Glosses are AI-assisted drafts until an ISL signer checks them; they are not verified ISL translations.
- Sign videos are not included yet. Gloss words are prompts, not sign demonstrations.
- No live AI simplification or camera practice yet.

## Team and roles
TODO

## AI tools used
Claude: pitch deck edits, starter code, draft lesson sentences and glosses.

## Clip credits
TODO
