# Key Trainer

Practise music theory for 10–15 minutes a day until you know it instantly:
scale degrees and intervals, chord notes, the chords of each key, and key signatures on the treble clef,
for all 15 major keys.

**Open the app:** https://lukasjarzembowski.github.io/learnkeys/

## Using the app

1. Open the link and press **Start session**.
2. Each new key starts with a short **lesson**: the key signature, the scale on a staff and on a piano,
   the degrees with their interval names, the 7 chords of the key, memory aids and the circle of fifths.
3. Then answer questions by **tapping notes** in the grid (♭ row, natural row, ♯ row) or buttons.
   Multi-note answers (a scale, a chord, a key signature) are entered in order. Wrong notes are shown in red.
4. After each answer you see the correct answer and why. The app rates you by speed:
   wrong → Again, slow → Hard, normal → Good, fast → Easy (limits per note, editable in Settings).
   You can change the rating, for example if you were interrupted.
5. A session stops at the time limit (default 12 minutes) or when nothing is due.
   The next key (C, G, F, D, B♭, A, …) is introduced once you have seen every card of the current key
   and got at least 80% of the last 20 answers right.

**Keyboard shortcuts on a computer:** type a letter for a natural note; `=` before the letter for ♯, `-` for ♭
(twice for 𝄪 / 𝄫); Backspace removes a note; 1–7 pick a button; Enter goes to the next question;
q / w / e / r change the rating.

**Install it on your phone:** open the link in the browser, then
*iPhone (Safari):* Share button → **Add to Home Screen**;
*Android (Chrome):* menu ⋮ → **Install app** (or **Add to Home screen**).
After the first visit the app also works **offline**.

**Check page:** add `#/check` to the address to see all 15 keys with staves, staff positions, scales and chords,
for comparing once against a textbook.

## Switching on seventh chords and minor scales

Open **Settings → Extra topics and display** and tick:

- **Seventh chords**: Imaj7, ii7, iii7, IVmaj7, V7, vi7, viiø7 (e.g. G7 = G B D F).
- **Relative minor scales**: natural and harmonic minor. This also adds the 𝄫 / 𝄪 row to the note grid
  (needed for e.g. F𝄪 in G♯ harmonic minor).

Also in Settings: spell out chord names (“half-diminished seventh” instead of m7♭5), ask for chord roots,
session length, new cards per day, speed limits and the unlock accuracy.

## Adding a device (sync)

Progress is always saved on the device after every answer. To share it between your phone and computer,
the app keeps one file in a **private** GitHub repository that only you can see.

1. On github.com create a new repository called `learnkeys-progress` and choose **Private**.
2. Create a token: profile picture → **Settings** → **Developer settings** → **Personal access tokens** →
   **Fine-grained tokens** → **Generate new token**.
   - Name: e.g. “Key Trainer – phone”. Expiration: a date, e.g. 90 days.
   - Repository access: **Only select repositories** → `learnkeys-progress`.
   - Permissions → Repository permissions → **Contents: Read and write**. Nothing else.
3. In the app: **Settings → Sync between devices**: enter `yourname/learnkeys-progress`, paste the token, press **Save**.
4. On the next device, do step 3 again (ideally with its own token from step 2).

The app syncs when it opens, after each session, when the connection comes back, and with **Sync now**.
Two devices never overwrite each other: each card keeps its newest state, the answer history of both is combined,
and the newest settings win. The token stays on the device; it is never uploaded or exported.
**Export / Import progress** in Settings makes or loads a backup file.

Someone else can use the app too: they open the same link (their progress stays in their own browser)
and, for sync, use their own GitHub account and their own private repository.

## For developers

```bash
npm ci          # install the exact versions from package-lock.json
npm run dev     # run locally, then open the address it prints
npm test        # run all tests (Vitest)
npm run build   # build into dist/
```

- `src/theory/`: the theory engine. Pure functions that compute every note, scale, chord and key signature from
  the rules (a note = letter + accidental; one letter per scale degree; chords stacked in thirds).
- `src/cards/`: question cards with stable IDs (`degree:D:5`, `chord-notes:Em`, …), answer checking, explanations.
- `src/srs/`: FSRS scheduling (ts-fsrs), speed-based rating, unlocking keys, sessions, stats, streaks.
- `src/sync/`: device storage (IndexedDB) with schema versions and migration, merging, GitHub sync.
- `src/ui/`: the screens (Preact). Staves are drawn with VexFlow's built-in key-signature drawing.
- `pwa.ts`: generates the offline service worker at build time. `public/`: manifest and icons.
- `tests/reference/answer-key.json`: the reference answer key. **Never edit it.**
- `tools/build_answer_key.py`: rebuilds the answer key and cross-checks it against music21.

CI (`.github/workflows/ci.yml`) runs on every push: type check, tests and build; the Python/music21 cross-check
(fails if the rebuilt key differs from the committed one); and, on `main` only and only if both pass,
the deploy to GitHub Pages. Repository setting needed once: **Settings → Pages → Build and deployment → Source:
GitHub Actions**.

To rebuild the answer key yourself:

```bash
python -m venv .venv && .venv/bin/pip install -r tools/requirements.txt
.venv/bin/python tools/build_answer_key.py /tmp/key.json
cmp /tmp/key.json tests/reference/answer-key.json && echo identical
```
