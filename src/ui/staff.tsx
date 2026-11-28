/**
 * Treble staves drawn with VexFlow. Key signatures use VexFlow's built-in
 * key-signature drawing (Stave.addKeySignature): we never position accidentals by hand.
 *
 * "vexflow/bravura" bundles the music font inside the app, so staves also work offline.
 * It is loaded only when the first staff is shown, so the app starts faster.
 */
import { useEffect, useRef } from 'preact/hooks';
import { type Note, toAscii } from '../theory';

/** VexFlow key-signature spec for a major key: "C", "F#", "Bb", "Cb". */
export function vexKeySpec(tonic: Note): string {
  return toAscii(tonic);
}

type VF = typeof import('vexflow/bravura');
let loading: Promise<VF> | null = null;
function loadVexFlow(): Promise<VF> {
  loading ??= import('vexflow/bravura').then(async (vf) => {
    if (document.fonts) await document.fonts.load('30px Bravura');
    return vf;
  });
  return loading;
}

function draw(vf: VF, el: HTMLDivElement, tonic: Note, notes: readonly Note[] | undefined, width: number) {
  const { Formatter, Renderer, Stave, StaveNote, Voice } = vf;
  el.innerHTML = '';
  const height = 110;
  const renderer = new Renderer(el, Renderer.Backends.SVG);
  renderer.resize(width, height);
  const ctx = renderer.getContext();
  ctx.setFillStyle('currentColor');
  ctx.setStrokeStyle('currentColor');
  const stave = new Stave(4, 0, width - 8);
  stave.addClef('treble').addKeySignature(vexKeySpec(tonic));
  stave.setContext(ctx).draw();
  if (notes && notes.length) {
    // Write the notes ascending from octave 4. Accidentals come from the key signature,
    // so no accidental signs are written next to the notes.
    let octave = 4;
    const staveNotes = notes.map((n, i) => {
      if (i > 0 && 'CDEFGAB'.indexOf(n.letter) <= 'CDEFGAB'.indexOf(notes[i - 1].letter)) octave++;
      return new StaveNote({ keys: [`${n.letter.toLowerCase()}/${octave}`], duration: 'q' });
    });
    const voice = new Voice({ numBeats: staveNotes.length, beatValue: 4 }).addTickables(staveNotes);
    new Formatter().joinVoices([voice]).format([voice], width - stave.getNoteStartX() - 40);
    voice.draw(ctx, stave);
  }
  const svg = el.querySelector('svg');
  svg?.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg?.removeAttribute('width');
  svg?.removeAttribute('height');
  if (svg) {
    // VexFlow sets a fixed pixel size; let the staff shrink to fit a phone screen instead.
    svg.style.width = '100%';
    svg.style.height = 'auto';
  }
}

/** A treble staff with the key signature of a major key, optionally with notes. */
export function TrebleStaff(props: { tonic: Note; notes?: readonly Note[]; width?: number; label?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const width = props.width ?? (props.notes ? 420 : 200);
  const key = toAscii(props.tonic) + (props.notes ?? []).map(toAscii).join(',');
  useEffect(() => {
    let cancelled = false;
    void loadVexFlow().then((vf) => {
      if (!cancelled && ref.current) draw(vf, ref.current, props.tonic, props.notes, width);
    });
    return () => {
      cancelled = true;
    };
  }, [key, width]);
  return <div class={`staff ${props.notes ? 'wide' : ''}`} ref={ref} role="img" aria-label={props.label ?? 'Treble staff with a key signature'} />;
}
