/**
 * Short lesson shown when a new key is introduced. Everything comes from the engine.
 */
import { chordNotes, findKey, intervalName, minorKeyName, toDisplay, type Note } from '../theory';
import { orderOfFlatsText, orderOfSharpsText, signatureAid } from '../cards/aids';
import { chordName, romanLabel, scaleName } from '../cards/names';
import { CircleOfFifths, PianoKeyboard } from './diagrams';
import { TrebleStaff } from './staff';

export function Lesson(props: { tonic: Note; longNames: boolean; onDone: () => void }) {
  const key = findKey(props.tonic);
  const opts = { longNames: props.longNames };
  const sig = key.signature;
  const aid = signatureAid(key);
  return (
    <section class="lesson">
      <h2>New key: {toDisplay(key.tonic)} major</h2>
      <h3>Key signature</h3>
      <TrebleStaff tonic={key.tonic} label={`Key signature of ${toDisplay(key.tonic)} major`} />
      <p>
        {sig.type === 'none'
          ? 'No sharps or flats.'
          : `${sig.accidentals.length} ${sig.type}: ${sig.accidentals.map(toDisplay).join(' ')}`}
      </p>
      {sig.type === 'sharps' && <p class="aid">{orderOfSharpsText()}</p>}
      {sig.type === 'flats' && <p class="aid">{orderOfFlatsText()}</p>}
      {aid && <p class="aid">{aid}</p>}
      <p>Relative minor: the key of {minorKeyName(key.relativeMinor)} (it starts on the 6th degree).</p>

      <h3>The {scaleName(key.tonic)}</h3>
      <TrebleStaff tonic={key.tonic} notes={[...key.scale, key.tonic]} label={`The ${scaleName(key.tonic)} on a staff`} />
      <PianoKeyboard scale={key.scale} />
      <table>
        <thead>
          <tr>
            <th>Degree</th>
            <th>Note</th>
            <th>Interval from {toDisplay(key.tonic)}</th>
          </tr>
        </thead>
        <tbody>
          {key.degrees.map((d) => (
            <tr>
              <td>{d.degree}</td>
              <td class="note-cell">{toDisplay(d.note)}</td>
              <td>{intervalName(d.intervalFromTonic)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>The 7 chords of the key</h3>
      <table>
        <tbody>
          {key.triads.map((c) => (
            <tr>
              <td>{romanLabel(c, opts)}</td>
              <td>{chordName(c.chord, opts)}</td>
              <td class="note-cell">{chordNotes(c.chord).map(toDisplay).join(' ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>Circle of fifths</h3>
      <CircleOfFifths highlight={key.tonic} />
      <p class="muted center">Major keys outside, their relative minor keys inside.</p>
      <button type="button" class="button primary large" onClick={props.onDone}>
        Start practising
      </button>
    </section>
  );
}
