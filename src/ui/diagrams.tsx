/**
 * Piano keyboard and circle of fifths, drawn as SVG from engine data.
 */
import {
  FLAT_KEY_TONICS,
  type Note,
  SHARP_KEY_TONICS,
  findKey,
  pitchClass,
  sameNote,
  semitonesUp,
  toDisplay,
} from '../theory';

const WHITE = [0, 2, 4, 5, 7, 9, 11];
const BLACK = [1, 3, 6, 8, 10];

/** Two octaves of piano keys starting at C, with the scale (tonic to tonic) marked and named. */
export function PianoKeyboard(props: { scale: readonly Note[] }) {
  const tonic = props.scale[0];
  const start = pitchClass(tonic); // tonic's key in the first octave
  const marked = new Map<number, string>();
  for (const n of props.scale) marked.set(start + semitonesUp(tonic, n), toDisplay(n));
  marked.set(start + 12, toDisplay(tonic));

  const ww = 24;
  const wh = 96;
  const whites: number[] = [];
  const blacks: number[] = [];
  for (let o = 0; o < 2; o++) {
    for (const s of WHITE) whites.push(o * 12 + s);
    for (const s of BLACK) blacks.push(o * 12 + s);
  }
  const xOfWhite = (semi: number) => whites.indexOf(semi) * ww;
  const xOfBlack = (semi: number) => xOfWhite(semi - 1) + ww * 0.65;
  const width = whites.length * ww;
  return (
    <svg class="piano" viewBox={`0 0 ${width + 1} ${wh + 22}`} role="img" aria-label="Piano keyboard with the scale marked">
      {whites.map((s) => (
        <g>
          <rect x={xOfWhite(s)} y={0} width={ww} height={wh} class={`white ${marked.has(s) ? 'on' : ''}`} />
          {marked.has(s) && (
            <text x={xOfWhite(s) + ww / 2} y={wh + 16} text-anchor="middle" class="label">
              {marked.get(s)}
            </text>
          )}
        </g>
      ))}
      {blacks.map((s) => (
        <g>
          <rect x={xOfBlack(s)} y={0} width={ww * 0.7} height={wh * 0.6} class={`black ${marked.has(s) ? 'on' : ''}`} />
          {marked.has(s) && (
            <text x={xOfBlack(s) + ww * 0.35} y={wh * 0.6 - 6} text-anchor="middle" class="label on-black">
              {marked.get(s)}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

/**
 * Circle of fifths: position = number of sharps (clockwise from C at the top),
 * or 12 − number of flats. Three positions hold two keys (B/C♭, F♯/G♭, C♯/D♭).
 */
export function CircleOfFifths(props: { highlight?: Note }) {
  const slots: Note[][] = Array.from({ length: 12 }, () => []);
  SHARP_KEY_TONICS.forEach((t, i) => slots[i % 12].push(t));
  FLAT_KEY_TONICS.forEach((t, i) => slots[(12 - (i + 1)) % 12].push(t));
  const size = 260;
  const c = size / 2;
  return (
    <svg class="circle" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Circle of fifths">
      <circle cx={c} cy={c} r={c - 4} class="ring" />
      {slots.map((tonics, i) => {
        const angle = (i / 12) * 2 * Math.PI - Math.PI / 2;
        const on = props.highlight && tonics.some((t) => sameNote(t, props.highlight!));
        const x = c + Math.cos(angle) * (c - 30);
        const y = c + Math.sin(angle) * (c - 30);
        const xi = c + Math.cos(angle) * (c - 70);
        const yi = c + Math.sin(angle) * (c - 70);
        return (
          <g>
            {on && <circle cx={x} cy={y} r={22} class="hl" />}
            <text x={x} y={y + 5} text-anchor="middle" class={`major ${on ? 'on' : ''}`}>
              {tonics.map(toDisplay).join('/')}
            </text>
            <text x={xi} y={yi + 4} text-anchor="middle" class="minor">
              {tonics.map((t) => toDisplay(findKey(t).relativeMinor).toLowerCase()).join('/')}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
