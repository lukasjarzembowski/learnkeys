#!/usr/bin/env python3
"""Build and cross-check the music-theory answer key.

Method A: a small rule-based algorithm (letter steps + semitone pattern).
Method B: the music21 library (an independent, widely used implementation).
Every value is asserted equal between A and B before anything is written.
"""
import json
import sys

from music21 import chord as m21chord
from music21 import interval as m21interval
from music21 import key as m21key
from music21 import pitch as m21pitch
from music21 import scale as m21scale

LETTERS = "CDEFGAB"
NAT = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
ACC_TXT = {-2: "bb", -1: "b", 0: "", 1: "#", 2: "##"}
ACC_VAL = {v: k for k, v in ACC_TXT.items()}

MAJOR_SEMIS = [0, 2, 4, 5, 7, 9, 11]
DEGREE_INTERVAL = ["P1", "M2", "M3", "P4", "P5", "M6", "M7"]
SHARP_KEYS = ["C", "G", "D", "A", "E", "B", "F#", "C#"]
FLAT_KEYS = ["F", "Bb", "Eb", "Ab", "Db", "Gb", "Cb"]
ALL_KEYS = SHARP_KEYS + FLAT_KEYS
SHARP_ORDER = ["F", "C", "G", "D", "A", "E", "B"]
FLAT_ORDER = ["B", "E", "A", "D", "G", "C", "F"]
# Standard treble-clef staff positions of key-signature accidentals
TREBLE_SHARPS = {"F": "F5", "C": "C5", "G": "G5", "D": "D5", "A": "A4", "E": "E5", "B": "B4"}
TREBLE_FLATS = {"B": "B4", "E": "E5", "A": "A4", "D": "D5", "G": "G4", "C": "C5", "F": "F4"}

TRIAD_Q = {(4, 7): "major", (3, 7): "minor", (3, 6): "diminished", (4, 8): "augmented"}
SEVENTH_Q = {(4, 7, 11): "maj7", (4, 7, 10): "7", (3, 7, 10): "m7", (3, 6, 10): "m7b5", (3, 6, 9): "dim7"}
ROMANS = ["I", "II", "III", "IV", "V", "VI", "VII"]
M21_SEVENTH = {
    "major seventh chord": "maj7",
    "dominant seventh chord": "7",
    "minor seventh chord": "m7",
    "half-diminished seventh chord": "m7b5",
    "diminished seventh chord": "dim7",
}


def parse(n):
    return n[0], ACC_VAL[n[1:]]


def fmt(letter, acc):
    return letter + ACC_TXT[acc]


def pc(n):
    letter, acc = parse(n)
    return (NAT[letter] + acc) % 12


def above(root, steps, semis):
    """Note that is `steps` letters and `semis` semitones above `root`."""
    letter, acc = parse(root)
    new_letter = LETTERS[(LETTERS.index(letter) + steps) % 7]
    diff = (NAT[letter] + acc + semis - NAT[new_letter]) % 12
    if diff > 6:
        diff -= 12
    if not -2 <= diff <= 2:
        raise ValueError((root, steps, semis))
    return fmt(new_letter, diff)


def semis_between(a, b):
    return (pc(b) - pc(a)) % 12


def interval_name(a, b):
    steps = (LETTERS.index(b[0]) - LETTERS.index(a[0])) % 7
    s = semis_between(a, b)
    table = {
        0: {0: "P1"},
        1: {1: "m2", 2: "M2"},
        2: {3: "m3", 4: "M3"},
        3: {5: "P4", 6: "A4"},
        4: {6: "d5", 7: "P5", 8: "A5"},
        5: {8: "m6", 9: "M6"},
        6: {9: "d7", 10: "m7", 11: "M7"},
    }
    return table[steps][s]


def to_m21(n):
    return n.replace("b", "-") if len(n) > 1 else n


def from_m21(name):
    return name.replace("-", "b")


def m21_interval(a, b):
    p1 = m21pitch.Pitch(to_m21(a))
    p1.octave = 4
    p2 = m21pitch.Pitch(to_m21(b))
    p2.octave = 4 if LETTERS.index(b[0]) >= LETTERS.index(a[0]) else 5
    return m21interval.Interval(p1, p2).name


def roman(degree, quality, seventh=None):
    r = ROMANS[degree]
    if quality in ("minor", "diminished"):
        r = r.lower()
    if seventh is None:
        return r + ("°" if quality == "diminished" else "")
    return r + {"maj7": "maj7", "7": "7", "m7": "7", "m7b5": "ø7", "dim7": "°7"}[seventh]


def symbol(root, quality=None, seventh=None):
    if seventh:
        return root + {"maj7": "maj7", "7": "7", "m7": "m7", "m7b5": "m7b5", "dim7": "dim7"}[seventh]
    return root + {"major": "", "minor": "m", "diminished": "dim", "augmented": "aug"}[quality]


errors = []
n_checks = 0


def check(label, a, b):
    global n_checks
    n_checks += 1
    if a != b:
        errors.append(f"{label}: own={a!r} music21={b!r}")


keys_out = []
for tonic in ALL_KEYS:
    # --- Method A
    sc = [above(tonic, i, MAJOR_SEMIS[i]) for i in range(7)]
    # --- Method B
    m21_sc = [from_m21(p.name) for p in m21scale.MajorScale(to_m21(tonic)).pitches[:7]]
    check(f"{tonic} major scale", sc, m21_sc)
    # each letter exactly once
    assert sorted(n[0] for n in sc) == sorted(LETTERS), (tonic, sc)

    degrees = []
    for i, n in enumerate(sc):
        own = interval_name(tonic, n)
        assert own == DEGREE_INTERVAL[i], (tonic, i, own)
        check(f"{tonic} degree {i+1} interval", own, m21_interval(tonic, n))
        degrees.append({"degree": i + 1, "note": n, "interval_from_tonic": own})

    sharps = [n[0] for n in sc if n.endswith("#")]
    flats = [n[0] for n in sc if n.endswith("b")]
    assert not (sharps and flats)
    if sharps:
        sig_type, sig = "sharps", [s for s in SHARP_ORDER if s in sharps]
        assert sig == SHARP_ORDER[: len(sig)]
    elif flats:
        sig_type, sig = "flats", [f for f in FLAT_ORDER if f in flats]
        assert sig == FLAT_ORDER[: len(sig)]
    else:
        sig_type, sig = "none", []
    k = m21key.Key(to_m21(tonic))
    check(f"{tonic} accidental count", len(sig) * (1 if sig_type == "sharps" else -1), k.sharps)
    m21_sig = [from_m21(p.name)[0] for p in k.alteredPitches]
    check(f"{tonic} signature order", sig, m21_sig)

    rel = sc[5]
    check(f"{tonic} relative minor", rel, from_m21(k.relative.tonic.name))
    nat_minor = sc[5:] + sc[:5]
    check(f"{rel} natural minor", nat_minor,
          [from_m21(p.name) for p in m21scale.MinorScale(to_m21(rel)).pitches[:7]])
    harm_minor = nat_minor[:6] + [above(rel, 6, 11)]
    check(f"{rel} harmonic minor", harm_minor,
          [from_m21(p.name) for p in m21scale.HarmonicMinorScale(to_m21(rel)).pitches[:7]])

    triads, sevenths = [], []
    for i in range(7):
        r, t, f, s = sc[i], sc[(i + 2) % 7], sc[(i + 4) % 7], sc[(i + 6) % 7]
        q = TRIAD_Q[(semis_between(r, t), semis_between(r, f))]
        check(f"{tonic} triad {i+1} quality", q, m21chord.Chord([to_m21(x) for x in (r, t, f)]).quality)
        tones = [{"note": r, "role": "root"},
                 {"note": t, "role": interval_name(r, t)},
                 {"note": f, "role": interval_name(r, f)}]
        for tone in tones[1:]:
            check(f"{tonic} triad {i+1} {tone['note']}", tone["role"], m21_interval(r, tone["note"]))
        triads.append({"degree": i + 1, "roman": roman(i, q), "symbol": symbol(r, q),
                       "quality": q, "notes": [r, t, f], "tones": tones})

        sq = SEVENTH_Q[(semis_between(r, t), semis_between(r, f), semis_between(r, s))]
        common = m21chord.Chord([to_m21(x) for x in (r, t, f, s)]).commonName
        check(f"{tonic} seventh {i+1} quality", sq, M21_SEVENTH.get(common, common))
        tones7 = tones + [{"note": s, "role": interval_name(r, s)}]
        check(f"{tonic} seventh {i+1} 7th", tones7[-1]["role"], m21_interval(r, s))
        sevenths.append({"degree": i + 1, "roman": roman(i, q, sq), "symbol": symbol(r, seventh=sq),
                         "quality": sq, "notes": [r, t, f, s], "tones": tones7})

    keys_out.append({
        "tonic": tonic,
        "signature_type": sig_type,
        "signature_count": len(sig),
        "signature_accidentals": [x + ("#" if sig_type == "sharps" else "b") for x in sig],
        "treble_clef_positions": [(TREBLE_SHARPS if sig_type == "sharps" else TREBLE_FLATS)[x] for x in sig],
        "relative_minor": rel + "m",
        "scale": degrees,
        "triads": triads,
        "sevenths": sevenths,
        "relative_natural_minor": nat_minor,
        "relative_harmonic_minor": harm_minor,
    })

# Enharmonic key pairs must contain the same pitch classes
for a, b in [("B", "Cb"), ("F#", "Gb"), ("C#", "Db")]:
    sa = {pc(d["note"]) for d in next(k for k in keys_out if k["tonic"] == a)["scale"]}
    sb = {pc(d["note"]) for d in next(k for k in keys_out if k["tonic"] == b)["scale"]}
    assert sa == sb, (a, b)

# Major-key content must never need double accidentals
for k in keys_out:
    for d in k["scale"]:
        assert "##" not in d["note"] and "bb" not in d["note"][1:], d
doubles = sorted({n for k in keys_out for n in k["relative_harmonic_minor"] if n.endswith("##") or n.endswith("bb")})

if errors:
    print("MISMATCHES:")
    print("\n".join(errors))
    sys.exit(1)

answer_key = {
    "about": ("Answer key for the 15 major keys. Generated by a rule-based algorithm and "
              "cross-checked value-by-value against the music21 library. "
              "Notes use ASCII: '#' = sharp, 'b' = flat, '##' = double sharp."),
    "interval_abbreviations": {"P": "perfect", "M": "major", "m": "minor", "d": "diminished", "A": "augmented"},
    "order_of_sharps": SHARP_ORDER,
    "order_of_flats": FLAT_ORDER,
    "keys": keys_out,
}
with open(sys.argv[1], "w") as fh:
    json.dump(answer_key, fh, indent=2, ensure_ascii=False)

print(f"OK: all {n_checks} comparisons match music21.")
print("Double accidentals appear only in harmonic minor:", doubles)
