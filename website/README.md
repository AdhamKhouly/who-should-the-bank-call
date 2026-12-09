# Who should the bank call?

Website for the BA810 Supervised Machine Learning team project (Team B1-09, Boston University Questrom
School of Business, Fall 2026). Production: https://who-should-the-bank-call.vercel.app

| Page | Path | What it is |
|---|---|---|
| Home | `/` | "Inside the campaign": a scroll-driven 3D walk from a night call centre to the 8,236 test calls, the model's ranking, the 0.09 cut and a campaign you control |
| Explore | `/explore` | "The data space": 8,236 points that re-form through 13 chapters of the research, with every chart behind "Open the evidence" |
| Learn | `/learn` | A lab of eight stations (four on real results, four labelled illustrations incl. a 3D decision tree), seven decisions, glossary, 30 questions, quiz |
| Presentation | `/present` | **The team's original PowerPoint**, 18 slides, with optional narration on every slide |
| Credits | `/credits` | Sources, asset licences |

## The presentation is the original deck

`public/deck/` is a standalone page (plain HTML/CSS/JS, no framework, no WebGL). Its slides are images
exported **by PowerPoint itself** from `Phase 2/BA810_Phase2_Presentation_FINAL.pptx` at 2560x1440:
18 slides in the original order, plus one image per click-build (34 builds, 52 images in all). The
original file is never modified; build states are made from a temporary copy with later shapes removed
(`tools/deck/make_build_states.py`). All 274 text runs of the deck were checked against the exported pages.

Not reproduced: the wipe/fade entrance motion inside a slide and the three Morph transitions (1-2, 6-7,
11-12). Each state change is a cross-fade instead. Nothing else is altered or drawn over the slides;
controls and captions sit below them.

### Using it in the group presentation

Manual mode is the default and is also the "hybrid" mode. Slides are silent. On any slide, press
**Space** (or **P**, or the green Play narration button) to play that slide's narration; press again to
pause. **R** replays, **S** stops. When the narration ends the slide stays put. Changing slide stops the
narration at once and the next slide is silent. Right arrow or a clicker steps through builds and slides.
Other keys: F full screen, C captions, N transcript, O all slides, H hide controls, ? help, a slide
number then Enter to jump. "Automatic" (opt-in) plays slides 1-17 in order for rehearsal.

Direct links: `/present#12` or `/present/12`.

### Narration (measured)

Scripts start from the deck's own speaker notes (`tools/deck/narration.source.json`). Audio is generated
locally with Kokoro v1.0 (open source, no API) by `tools/tts/generate.py`, one mp3 per slide, each
measured with ffprobe. Captions use the exact per-sentence timings.

| Slide | Title | Seconds | Click-builds |
|---|---|---|---|
| 1 | Who should the bank call? | 11.7 | 0 |
| 2 | The problem | 26.2 | 3 |
| 3 | The data | 36.4 | 1 |
| 4 | A few groups say yes far more often, but they are small | 34.4 | 2 |
| 5 | The strongest pattern is the calendar, not the client | 30.0 | 2 |
| 6 | One pipeline from raw rows to a call decision | 31.3 | 1 |
| 7 | Accuracy would have fooled us | 28.6 | 2 |
| 8 | Tuning rescued the models that overfit | 35.3 | 3 |
| 9 | Four ideas from class that did not improve the ranking | 30.9 | 3 |
| 10 | Call when P(yes) is above 0.09, not 0.50 | 35.3 | 2 |
| 11 | 0.802 ROC AUC on the held-out test set | 33.0 | 2 |
| 12 | A quarter of the calls, two thirds of the subscribers | 41.1 | 3 |
| 13 | The model matters most when calls are expensive | 32.5 | 2 |
| 14 | The model learned when to call more than whom to call | 31.3 | 2 |
| 15 | Train on the past, score the future: the ranking flips | 38.3 | 3 |
| 16 | What we would tell the bank | 31.8 | 3 |
| 17 | Call fewer people. Reach most of the yeses. | 13.0 | 0 |
| 18 | Appendix: methods from class | 9.0 | 0 |

Slides 1-17 with 2.0 s transitions: **9:13** (520.97 s narration + 32.0 s).
All 18 slides back to back: 9:24.

### Offline copy

`sh tools/deck/make_offline.sh` writes `offline-presentation/` (and `BA810_offline_presentation.zip`):
the same player, slides, audio and captions, about 11 MB. Open `index.html` by double-click; no network
is needed. Copy the whole folder to a USB stick.

## Where the numbers come from

`src/data/project.ts` holds every figure the site shows; `src/data/results.json` holds aggregate curves
computed by `tools/extract_data.py` from the team's saved test predictions. Nothing was refitted. Known
differences between the deck, the notebook and the saved results are in `docs/DISCREPANCIES.md`.
Demonstrations marked "Illustration, not project data" use invented points.

## Develop and deploy

```bash
npm install
npm run dev
npm run build
vercel --prod          # project: who-should-the-bank-call
```

Stack: Vite, React, TypeScript, three.js with React Three Fiber and postprocessing, GSAP ScrollTrigger,
hand-written SVG/canvas charts. 3D is lazy-loaded and every 3D page has a 2D fallback (no WebGL, reduced
motion, small screens). `backup/present-v1/` keeps the earlier web-built deck; it is not served.

## Not published

Instructor feedback, grades, the team agreement and the raw dataset. Asset licences: `ASSET_CREDITS.md`.
