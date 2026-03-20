// ============================================================
// MUSIC.JS - Procedural Western Chiptune Soundtrack
// ============================================================
var IR = window.IR || {};

IR.Music = (function() {
  var ctx = null;
  var masterGain = null;
  var muted = false;
  var playing = false;
  var currentTrackName = null;
  var timerID = null;
  var nextStepTime = 0;
  var stepIndex = 0;
  var stepDur = 0;

  // Note name to frequency
  function noteFreq(name) {
    var semi = { C:0,'C#':1,D:2,'D#':3,E:4,F:5,'F#':6,G:7,'G#':8,A:9,'A#':10,B:11 };
    var m = name.match(/^([A-G]#?)(\d+)$/);
    if (!m) return 0;
    var midi = semi[m[1]] + (parseInt(m[2]) + 1) * 12;
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  // Play a tonal note with envelope and optional vibrato
  function playTone(f, time, durSteps, type, vol, vibRate, vibDepth) {
    if (!ctx || !f) return;
    var totalT = durSteps * stepDur;
    var osc = ctx.createOscillator();
    var env = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(f, time);

    // Vibrato for that Western whistle feel
    if (vibRate) {
      var vib = ctx.createOscillator();
      var vGain = ctx.createGain();
      vib.frequency.value = vibRate;
      vGain.gain.value = f * (vibDepth || 0.008);
      vib.connect(vGain);
      vGain.connect(osc.frequency);
      vib.start(time);
      vib.stop(time + totalT + 0.05);
    }

    env.gain.setValueAtTime(0, time);
    env.gain.linearRampToValueAtTime(vol, time + 0.015);
    env.gain.setValueAtTime(vol * 0.8, time + totalT * 0.7);
    env.gain.exponentialRampToValueAtTime(0.001, time + totalT);

    osc.connect(env);
    env.connect(masterGain);
    osc.start(time);
    osc.stop(time + totalT + 0.01);
  }

  // Play noise burst for percussion
  function playNoise(time, dur, vol, filterFreq) {
    if (!ctx) return;
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    var src = ctx.createBufferSource();
    src.buffer = buf;
    var env = ctx.createGain();
    env.gain.setValueAtTime(vol, time);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur);

    var filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = filterFreq || 800;
    filt.Q.value = 1;

    src.connect(filt);
    filt.connect(env);
    env.connect(masterGain);
    src.start(time);
    src.stop(time + dur + 0.01);
  }

  // Expand [note, steps] pairs into step-indexed events
  function expand(pairs) {
    var events = [], step = 0;
    for (var i = 0; i < pairs.length; i++) {
      if (pairs[i][0]) events.push({ step: step, note: pairs[i][0], dur: pairs[i][1] });
      step += pairs[i][1];
    }
    return { events: events, length: step };
  }

  // ============================================================
  // TRACK DEFINITIONS
  // D Mixolydian Western theme (D E F# G A B C)
  // 8 bars x 8 eighth-note steps = 64 steps per loop
  // ============================================================
  var trackDefs = {
    explore: {
      bpm: 116,
      melody: [
        // Phrase A (bars 1-4): opening motif
        ['D4',3],[null,1],['F#4',2],['G4',2],
        ['A4',6],[null,2],
        ['A4',2],['G4',2],['F#4',2],['D4',2],
        ['E4',6],[null,2],
        // Phrase B (bars 5-8): answer and resolve
        ['D4',3],[null,1],['F#4',2],['A4',2],
        ['B4',4],['A4',4],
        ['G4',3],['F#4',2],['E4',2],['D4',1],
        ['D4',6],[null,2],
      ],
      harmony: [
        ['F#3',8],
        ['D3',8],
        ['E3',8],
        ['A3',4],['G3',4],
        ['F#3',8],
        ['G3',8],
        ['A3',4],['G3',4],
        ['D3',8],
      ],
      bass: [
        ['D2',4],['D2',4],
        ['G2',4],['G2',4],
        ['A2',4],['A2',4],
        ['D2',4],['D3',2],['D2',2],
        ['D2',4],['D2',4],
        ['G2',4],['G2',4],
        ['A2',4],['C3',4],
        ['D2',6],[null,2],
      ],
    },
    title: {
      bpm: 76,
      melody: [
        ['D4',10],[null,6],
        ['A4',6],['G4',6],[null,4],
        ['F#4',10],[null,6],
        ['E4',6],['D4',6],[null,4],
      ],
      harmony: [
        ['A3',16],
        ['D3',16],
        ['D3',16],
        ['A3',16],
      ],
      bass: [
        ['D2',16],
        ['G2',16],
        ['A2',16],
        ['D2',16],
      ],
    },
  };

  // Build percussion patterns
  function buildPerc(barCount, pattern) {
    var p = [];
    for (var bar = 0; bar < barCount; bar++) {
      var b = bar * 8;
      for (var i = 0; i < pattern.length; i++) {
        p.push({ step: b + pattern[i][0], type: pattern[i][1] });
      }
    }
    return p;
  }

  // Pre-process all tracks
  var tracks = {};
  for (var name in trackDefs) {
    var def = trackDefs[name];
    var mel = expand(def.melody);
    var har = expand(def.harmony);
    var bas = expand(def.bass);
    var len = Math.max(mel.length, har.length, bas.length);
    var perc = [];

    if (name === 'explore') {
      perc = buildPerc(len / 8, [
        [0, 'k'], [2, 'h'], [4, 's'], [6, 'h'],
      ]);
      // Fills on bars 4 and 8
      var bars = len / 8;
      for (var b = 0; b < bars; b++) {
        if (b === 3 || b === (bars - 1)) {
          perc.push({ step: b * 8 + 5, type: 'h' });
          perc.push({ step: b * 8 + 7, type: 's' });
        }
      }
    }

    tracks[name] = {
      bpm: def.bpm,
      melody: mel,
      harmony: har,
      bass: bas,
      perc: perc,
      length: len,
    };
  }

  // ============================================================
  // SCHEDULER
  // ============================================================
  function scheduler() {
    if (!playing || !ctx) return;
    var track = tracks[currentTrackName];
    if (!track) return;

    while (nextStepTime < ctx.currentTime + 0.15) {
      // Melody (square wave with vibrato)
      for (var i = 0; i < track.melody.events.length; i++) {
        var ev = track.melody.events[i];
        if (ev.step === stepIndex) {
          var isTitle = (currentTrackName === 'title');
          playTone(noteFreq(ev.note), nextStepTime, ev.dur,
            isTitle ? 'sine' : 'square',
            isTitle ? 0.06 : 0.055,
            isTitle ? 3 : 5,
            isTitle ? 0.012 : 0.008);
        }
      }
      // Harmony (triangle wave, soft)
      for (var i = 0; i < track.harmony.events.length; i++) {
        var ev = track.harmony.events[i];
        if (ev.step === stepIndex) {
          playTone(noteFreq(ev.note), nextStepTime, ev.dur, 'triangle', 0.035);
        }
      }
      // Bass (triangle wave)
      for (var i = 0; i < track.bass.events.length; i++) {
        var ev = track.bass.events[i];
        if (ev.step === stepIndex) {
          playTone(noteFreq(ev.note), nextStepTime, ev.dur, 'triangle', 0.11);
        }
      }
      // Percussion
      for (var i = 0; i < track.perc.length; i++) {
        var pe = track.perc[i];
        if (pe.step === stepIndex) {
          if (pe.type === 'k') playNoise(nextStepTime, 0.12, 0.045, 200);
          else if (pe.type === 's') playNoise(nextStepTime, 0.08, 0.03, 1200);
          else if (pe.type === 'h') playNoise(nextStepTime, 0.04, 0.018, 4000);
        }
      }

      nextStepTime += stepDur;
      stepIndex = (stepIndex + 1) % track.length;
    }
    timerID = setTimeout(scheduler, 25);
  }

  // ============================================================
  // PUBLIC API
  // ============================================================
  return {
    init: function() {
      if (ctx) return;
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        masterGain = ctx.createGain();
        masterGain.gain.value = 0.4;
        masterGain.connect(ctx.destination);
      } catch(e) {}
    },

    play: function(trackName) {
      if (!ctx) this.init();
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume();
      if (currentTrackName === trackName && playing) return;

      this.stop();
      var track = tracks[trackName];
      if (!track) return;

      currentTrackName = trackName;
      stepDur = 60 / track.bpm / 2;
      stepIndex = 0;
      nextStepTime = ctx.currentTime + 0.05;
      playing = true;
      scheduler();
    },

    stop: function() {
      playing = false;
      currentTrackName = null;
      if (timerID) { clearTimeout(timerID); timerID = null; }
    },

    toggle: function() {
      muted = !muted;
      if (masterGain) masterGain.gain.value = muted ? 0 : 0.4;
      return !muted;
    },

    isMuted: function() { return muted; },
  };
})();
