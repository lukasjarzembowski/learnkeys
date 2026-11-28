# Key Trainer

A daily music-theory memorisation app (work in progress).

- `src/theory/`: the theory engine. Pure functions that compute every note, scale, chord and key signature from the rules.
- `src/cards/`: turns engine facts into question cards (stable IDs such as `degree:D:5`, `chord-notes:Em`), checks answers, writes explanations.
- `src/srs/`: FSRS scheduling (ts-fsrs), speed-based rating, unlocking keys, the daily session, stats.
- `src/sync/`: saving progress on the device (IndexedDB), schema version and migration.
- `src/ui/`: the screens (Preact).
- `tests/`: Vitest tests. `tests/reference/answer-key.json` is the reference answer key and must never be edited.
- `tools/build_answer_key.py`: rebuilds the answer key and cross-checks it against music21. CI runs it on every push.

## Run the app locally

```bash
npm ci
npm run dev   # then open the address it prints
```

## Run the tests

```bash
npm ci       # install the exact versions from package-lock.json
npm test     # run all tests once
```

## Rebuild the answer key (optional)

```bash
python -m venv .venv && .venv/bin/pip install -r tools/requirements.txt
.venv/bin/python tools/build_answer_key.py /tmp/key.json
cmp /tmp/key.json tests/reference/answer-key.json && echo identical
```
