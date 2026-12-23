import { NOTE_BY_ID } from '../data/fingerings.js';

/**
 * Generates standard MusicXML 3.1 from our song data so teachers can 1-click import
 * any Grade 4 textbook piece directly into their own Noteflight account via Noteflight Launch API.
 */

const STEP_MAP = {
  C4: ['C', 0, 4], D4: ['D', 0, 4], E4: ['E', 0, 4], F4: ['F', 0, 4], 'F#4': ['F', 1, 4],
  G4: ['G', 0, 4], A4: ['A', 0, 4], Bb4: ['B', -1, 4], B4: ['B', 0, 4],
  C5: ['C', 0, 5], D5: ['D', 0, 5], E5: ['E', 0, 5], F5: ['F', 0, 5], G5: ['G', 0, 5], A5: ['A', 0, 5],
};

function beatsToType(beats) {
  if (beats <= 0.5) return { type: 'eighth', dots: 0 };
  if (beats <= 1.0) return { type: 'quarter', dots: 0 };
  if (beats <= 1.5) return { type: 'quarter', dots: 1 };
  if (beats <= 2.0) return { type: 'half', dots: 0 };
  if (beats <= 3.0) return { type: 'half', dots: 1 };
  return { type: 'whole', dots: 0 };
}

export function songToMusicXML(song) {
  const divisions = 2; // 2 divisions per quarter note -> eighth = 1, quarter = 2, half = 4
  const fifths = song.keySignature === 'G' ? 1 : 0;
  const [beatsPerBar, beatType] = song.timeSig || [4, 4];

  // Group notes into measures
  const measures = [];
  let curMeasure = [];
  let curBeats = 0;
  let barLimit = song.pickupBeats > 0 ? song.pickupBeats : beatsPerBar;

  const pushNote = (ev, beatsOverride = null, tieStart = false, tieStop = false) => {
    const b = beatsOverride ?? ev.beats;
    curMeasure.push({ ...ev, beats: b, tieStart, tieStop });
    curBeats += b;
    if (curBeats >= barLimit - 0.001) {
      measures.push(curMeasure);
      curMeasure = [];
      curBeats = 0;
      barLimit = beatsPerBar;
    }
  };

  for (const ev of song.notes) {
    if (ev.tieSplit && ev.tieSplit.length === 2) {
      pushNote(ev, ev.tieSplit[0], true, false);
      pushNote(ev, ev.tieSplit[1], false, true);
    } else {
      pushNote(ev);
    }
  }
  if (curMeasure.length) measures.push(curMeasure);

  const measureXml = measures.map((mNotes, mIdx) => {
    const num = song.pickupBeats > 0 ? mIdx : mIdx + 1;
    const implicitAttr = (mIdx === 0 && song.pickupBeats > 0) ? ' implicit="yes"' : '';
    const attrs = mIdx === 0
      ? `      <attributes>
        <divisions>${divisions}</divisions>
        <key><fifths>${fifths}</fifths></key>
        <time><beats>${beatsPerBar}</beats><beat-type>${beatType}</beat-type></time>
        <clef><sign>G</sign><line>2</line></clef>
      </attributes>
      <direction placement="above">
        <direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${song.defaultBpm}</per-minute></metronome></direction-type>
        <sound tempo="${song.defaultBpm}"/>
      </direction>\n`
      : '';

    const notesXml = mNotes.map((ev) => {
      const pitch = STEP_MAP[ev.note] || ['G', 0, 4];
      const dur = Math.max(1, Math.round(ev.beats * divisions));
      const { type, dots } = beatsToType(ev.beats);
      const alterXml = pitch[1] !== 0 ? `<alter>${pitch[1]}</alter>` : '';
      const dotXml = dots ? '\n        <dot/>' : '';
      const tieXml = [
        ev.tieStop ? '<tie type="stop"/>' : '',
        ev.tieStart ? '<tie type="start"/>' : '',
      ].filter(Boolean).join('');

      const notations = [];
      if (ev.tieStop) notations.push('<tied type="stop"/>');
      if (ev.tieStart) notations.push('<tied type="start"/>');
      if (ev.slurStart) notations.push('<slur type="start" number="1"/>');
      if (ev.slurEnd) notations.push('<slur type="stop" number="1"/>');
      if (ev.breathAfter) notations.push('<articulations><breath-mark/></articulations>');
      const notationsXml = notations.length ? `\n        <notations>${notations.join('')}</notations>` : '';

      const noteMeta = NOTE_BY_ID[ev.note];
      const lyricXml = noteMeta
        ? `\n        <lyric number="1"><text>${noteMeta.name}</text></lyric>`
        : '';

      return `      <note>
        <pitch><step>${pitch[0]}</step>${alterXml}<octave>${pitch[2]}</octave></pitch>
        <duration>${dur}</duration>${tieXml}
        <type>${type}</type>${dotXml}${notationsXml}${lyricXml}
      </note>`;
    }).join('\n');

    return `    <measure number="${num}"${implicitAttr}>\n${attrs}${notesXml}\n    </measure>`;
  }).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="3.1">
  <work><work-title>${escapeXml(song.title)}</work-title></work>
  <part-list>
    <score-part id="P1">
      <part-name>Soprano Recorder</part-name>
      <score-instrument id="P1-I1"><instrument-name>Soprano Recorder</instrument-name></score-instrument>
      <midi-instrument id="P1-I1"><midi-channel>1</midi-channel><midi-program>75</midi-program></midi-instrument>
    </score-part>
  </part-list>
  <part id="P1">
${measureXml}
  </part>
</score-partwise>
`;
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
