# Gyaan Ruchi

[![Live Prototype](https://img.shields.io/badge/Prototype-Live%20on%20Vercel-000000?style=for-the-badge&logo=vercel)](https://gyaan-ruchi.vercel.app)
[![Demo Video](https://img.shields.io/badge/Demo-Watch%20Video-4285F4?style=for-the-badge&logo=googledrive)](https://drive.google.com/file/d/17OUvlKFuv68HJCWmpTvm62m9uGorNFa2/view?usp=share_link)
[![Presentation](https://img.shields.io/badge/PPT-View%20Deck-FBBC05?style=for-the-badge&logo=googleslides)](https://drive.google.com/file/d/1g4E4zFGQlc8LyLFL33QRjOqfltWCpXCE/view?usp=sharing)

| Resource | Link |
| :--- | :--- |
| **Prototype** | [gyaan-ruchi.vercel.app](https://gyaan-ruchi.vercel.app) |
| **Demo Video** | [Google Drive Demo](https://drive.google.com/file/d/17OUvlKFuv68HJCWmpTvm62m9uGorNFa2/view?usp=share_link) |
| **Presentation (PPT)** | [Google Drive Deck](https://drive.google.com/file/d/1g4E4zFGQlc8LyLFL33QRjOqfltWCpXCE/view?usp=sharing) |


# Gyaan Ruchi

Class 8 Science lessons with simple captions and a local 3D Indian Sign Language (ISL) avatar prototype.

## How to run

Requires Python 3.11+ and Node.js 20.19+.

```bash
# Terminal 1 — Backend API (127.0.0.1:8001)
cd isl-3d-avatar-generator/backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8001

# Terminal 2 — Frontend (127.0.0.1:8000)
cd isl-3d-avatar-generator/frontend
npm ci
npm run dev
```

Open `http://127.0.0.1:8000`.

## What works

- All 13 Class 8 Science chapters are clickable with short English lessons and captions.
- 10 source-derived, unverified ISL word motions are bundled in `isl-3d-avatar-generator/frontend/public/lesson-motions/`: `AIR`, `BACTERIA`, `BREAD`, `HELP`, `LIVE`, `MICROSCOPE`, `MILK`, `SEE`, `SOIL`, `WATER`.
- Key-word playback highlights the active word, blends smoothly between words, returns gently to rest, prevents hands from clipping into the torso, and supports **Replay sentence**, **Replay word**, **Pause/Resume**, **Previous/Next**, and **0.5×–1× speed**.
- Word motion files load lazily on demand with loading status and a text-card fallback if a file fails to load.
- **Word practice** buttons let learners play any bundled word immediately.
- Mobile layout keeps the 3D avatar and captions visible together.
- Sample preview (`hello how are you`) works when the local ISLVT research motion file is installed in `backend/app/data/research_motions/`.

## Limitations

- All bundled signs are **unverified** key words retargeted via MediaPipe Holistic, not full or Deaf-educator-reviewed ISL translations.
- Sentences without a matching local motion clip display captions only; signs are never invented or substituted.
- Facial expression tracks and fine finger-grammar accuracy require signer-reviewed data and evaluation.

## Dataset credits

- **Bundled word motions** (`AIR`, `BACTERIA`, `BREAD`, `HELP`, `LIVE`, `MICROSCOPE`, `MILK`, `SEE`, `SOIL`, `WATER`): [Indian Sign Language Dictionary (data.gov.in, re-encoded)](https://huggingface.co/datasets/silentone0725/Indian_Sign_Language_Data.gov_Rencoded) — MIT License. Retargeted locally using MediaPipe Holistic (`tools/build_word_motions.py`).
- **Bundled ISL A–Z fingerspelling** (`frontend/public/lesson-motions/letters/`): [kirandevraj/ISL-Fingerspelling](https://huggingface.co/datasets/kirandevraj/ISL-Fingerspelling) — CC BY-NC 4.0. Retargeted locally via MediaPipe Holistic; labeled "Fingerspelled words, unverified".
- **INCLUDE** (AI4Bharat / IIT Madras, Sridhar et al., ACM MM 2020): [zenodo.org/records/4010759](https://zenodo.org/records/4010759) — [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Sample preview** (`hello how are you`): ISLVT v1 (Prachi Waghmare and Ashwini Deshpande, Mendeley Data, 2024) — [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
