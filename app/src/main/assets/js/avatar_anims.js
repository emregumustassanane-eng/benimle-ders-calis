// =========================================================================
// AVATAR ANIMATIONS: named clips of avatar poses (js/avatar_pixel.js) plus a
// small frame-time player. The room scene asks avatarAnimFrame(now) which
// pose to draw and how far to shift it.
//   frame = { pose, ms, dy, by }
//     dy -> vertical px offset of body + front layers (whole avatar)
//     by -> extra px offset of the body layer only (breathing, slumping)
// Loops: setAvatarAnimMode(mode). One-shots: playAvatarAnim(name, opts).
// =========================================================================
const AV_F = (pose, ms, dy, by) => ({ pose, ms, dy: dy || 0, by: by || 0 });

const AVATAR_ANIMS = {
  writing: [
    AV_F('write_a', 400), AV_F('write_b', 400), AV_F('write_a', 400), AV_F('write_b', 400),
    AV_F('write_c', 500), AV_F('write_a', 400), AV_F('write_b', 400), AV_F('write_a', 400), AV_F('write_b', 500)
  ],
  pageflip: [
    AV_F('write_c', 400), AV_F('flip_a', 400), AV_F('flip_b', 400), AV_F('write_c', 300),
    AV_F('write_a', 400), AV_F('write_b', 400), AV_F('write_a', 400), AV_F('write_b', 400)
  ],
  coffee: [
    AV_F('write_c', 300), AV_F('coffee_a', 500), AV_F('sip_hold', 400), AV_F('coffee_b', 900),
    AV_F('sip_hold', 600), AV_F('coffee_b', 800), AV_F('sip_hold', 400), AV_F('coffee_a', 500), AV_F('write_a', 800)
  ],
  thinking: [
    AV_F('think', 1600), AV_F('write_c', 400), AV_F('think_b', 1800), AV_F('write_c', 400)
  ],
  break: [
    AV_F('rest', 400), AV_F('stretch_a', 300), AV_F('stretch', 1400, 0, -1), AV_F('stretch_a', 300),
    AV_F('rest', 900), AV_F('look_l', 700), AV_F('look_r', 700), AV_F('rest', 500)
  ],
  reading: [
    AV_F('read_a', 900), AV_F('read_b', 900), AV_F('read_a', 900), AV_F('read_b', 900),
    AV_F('read_a', 700), AV_F('read_b', 1100)
  ],
  wave: [
    AV_F('wave_a', 300), AV_F('wave_b', 300), AV_F('wave_a', 300), AV_F('wave_b', 300), AV_F('wave_a', 300), AV_F('wave_b', 400)
  ],
  talk: [
    AV_F('talk_a', 200), AV_F('talk_b', 200), AV_F('talk_a', 300), AV_F('talk_b', 200),
    AV_F('talk_a', 200), AV_F('talk_b', 300), AV_F('talk_a', 200), AV_F('talk_b', 400)
  ],
  celebrate: [
    AV_F('celebrate_a', 200), AV_F('celebrate_b', 300, 0, -1), AV_F('celebrate_a', 200), AV_F('celebrate_b', 300, 0, -1)
  ],
  yawn: [
    AV_F('rest', 300), AV_F('stretch_a', 300), AV_F('yawn', 1500, 0, -1), AV_F('stretch_a', 300), AV_F('rest', 500)
  ],
  doze: [
    AV_F('doze_a', 1300), AV_F('doze_b', 1300, 0, 1), AV_F('doze_a', 1300), AV_F('doze_b', 1500, 0, 1)
  ],
  nod: [
    AV_F('nod_a', 300), AV_F('nod_b', 300), AV_F('nod_a', 300), AV_F('nod_b', 500)
  ],
  headbob: [
    AV_F('headbob_a', 400), AV_F('headbob_b', 400), AV_F('headbob_a', 400), AV_F('headbob_b', 400),
    AV_F('headbob_a', 400), AV_F('headbob_b', 400)
  ]
};

// Representative long loops (used as-is when the mode is set explicitly;
// 'auto' builds an ever-changing version via avatarIdleAuto()).
AVATAR_ANIMS.idle_work = [].concat(
  AVATAR_ANIMS.writing, AVATAR_ANIMS.writing, AVATAR_ANIMS.pageflip, AVATAR_ANIMS.writing,
  AVATAR_ANIMS.thinking, AVATAR_ANIMS.writing, AVATAR_ANIMS.coffee, AVATAR_ANIMS.reading, AVATAR_ANIMS.writing
);
AVATAR_ANIMS.idle_break = [].concat(
  AVATAR_ANIMS.break, AVATAR_ANIMS.yawn, AVATAR_ANIMS.coffee.slice(1, 8), AVATAR_ANIMS.doze, AVATAR_ANIMS.break
);

// Loop mode -> clip. Unknown modes fall back to 'auto'.
const AVATAR_MODE_CLIPS = {
  writing: 'writing', pageflip: 'pageflip', coffee: 'coffee', thinking: 'thinking', break: 'break',
  reading: 'reading', wave: 'wave', talk: 'talk', celebrate: 'celebrate', yawn: 'yawn', doze: 'doze',
  nod: 'nod', headbob: 'headbob', idle_work: 'idle_work', idle_break: 'idle_break'
};

const avatarAnimState = {
  mode: 'auto',
  frames: null, idx: 0, start: 0,  // current loop clip
  autoPhase: null,                  // 'work' | 'break' while in auto
  oneShot: null,                    // { frames, idx, start, loopsLeft, onDone }
  lastKey: ''
};

function avatarHasHeadphones() {
  return typeof avatarConfig !== 'undefined' && String(avatarConfig.headwear || '').includes('headphone');
}

function avatarAutoPhase() {
  return (typeof timerState !== 'undefined' && timerState.phase === 'break') ? 'break' : 'work';
}

// Next sub-clip for 'auto': weighted random pick, never the same pick twice
// in a row, writing segments of random length so it never feels looped.
let avatarAutoLastPick = '';
function avatarIdleAuto(forcePhase) {
  const phase = forcePhase || avatarAutoPhase();
  avatarAnimState.autoPhase = phase;
  const pool = phase === 'break'
    ? [['break', 3], ['yawn', 2], ['coffee', 2], ['doze', 2], ['look', 2]]
    : [['writing', 6], ['pageflip', 2], ['thinking', 2], ['coffee', 2], ['reading', 2], ['nod', 1]]
        .concat(avatarHasHeadphones() ? [['headbob', 2]] : []);
  const cands = pool.filter(p => p[0] !== avatarAutoLastPick);
  let r = Math.random() * cands.reduce((s, p) => s + p[1], 0), pick = cands[0][0];
  for (const [name, w] of cands) { r -= w; if (r <= 0) { pick = name; break; } }
  avatarAutoLastPick = pick;

  if (pick === 'look') {
    const seq = [AV_F('rest', 600 + Math.random() * 600)];
    for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) seq.push(AV_F(Math.random() < 0.5 ? 'look_l' : 'look_r', 500 + Math.random() * 700));
    seq.push(AV_F('rest', 500));
    return seq;
  }
  if (pick === 'writing') {
    const seq = [];
    const n = 4 + Math.floor(Math.random() * 8);
    for (let i = 0; i < n; i++) {
      seq.push(AV_F('write_a', 350 + Math.random() * 150), AV_F('write_b', 350 + Math.random() * 150));
      if (Math.random() < 0.18) seq.push(AV_F('write_c', 400 + Math.random() * 500));
    }
    return seq;
  }
  if (pick === 'doze') { // a short nap: doze a couple of breaths, then wake
    const d = AVATAR_ANIMS.doze;
    return d.concat(Math.random() < 0.5 ? d : [], [AV_F('rest', 500), AV_F('look_l', 400), AV_F('look_r', 400)]);
  }
  if (pick === 'coffee' && phase === 'break') return AVATAR_ANIMS.coffee.slice(1, 8).concat([AV_F('rest', 800)]);
  const clip = AVATAR_ANIMS[pick];
  // A few clips read better repeated once or twice
  if (pick === 'thinking' || pick === 'reading' || pick === 'headbob') return Math.random() < 0.5 ? clip.concat(clip) : clip;
  return clip;
}

function avatarLoopFrames() {
  const st = avatarAnimState;
  if (st.mode === 'auto') return avatarIdleAuto();
  if (st.mode === 'break') return avatarIdleAuto('break'); // varied break loop
  return AVATAR_ANIMS[AVATAR_MODE_CLIPS[st.mode]] || AVATAR_ANIMS.writing;
}

// Steps a {frames, idx, start} cursor up to `now`. Returns true when the clip
// wrapped past its last frame.
function avatarAdvance(cur, now) {
  if (now - cur.start > 6000) cur.start = now; // tab was hidden: don't fast-forward
  let wrapped = false;
  while (cur.frames.length && now - cur.start >= cur.frames[cur.idx].ms) {
    cur.start += cur.frames[cur.idx].ms;
    cur.idx++;
    if (cur.idx >= cur.frames.length) { cur.idx = 0; wrapped = true; break; }
  }
  return wrapped;
}

function avatarAnimFrame(nowMs) {
  const now = typeof nowMs === 'number' ? nowMs : performance.now();
  const st = avatarAnimState;
  let fr = null;

  if (st.oneShot) {
    const os = st.oneShot;
    if (avatarAdvance(os, now)) {
      os.loopsLeft--;
      if (os.loopsLeft <= 0) {
        st.oneShot = null;
        st.frames = null; // resume the loop fresh
        if (typeof os.onDone === 'function') setTimeout(os.onDone, 0);
      }
    }
    if (st.oneShot) fr = os.frames[os.idx];
  }

  if (!fr) {
    if (!st.frames) { st.frames = avatarLoopFrames(); st.idx = 0; st.start = now; }
    if (avatarAdvance(st, now)) {
      // End of clip: auto mode picks a fresh sub-clip (also reacts to work/break switches)
      if (st.mode === 'auto' || st.mode === 'break') { st.frames = avatarLoopFrames(); st.idx = 0; st.start = now; }
    } else if (st.mode === 'auto' && st.autoPhase && st.autoPhase !== avatarAutoPhase() && st.idx === 0) {
      st.frames = avatarIdleAuto(); st.start = now;
    }
    fr = st.frames[st.idx] || AV_F('write_a', 500);
  }

  // Subtle breathing: the upper body sinks 1px for a moment every ~3s
  let by = fr.by || 0;
  if (!by && !AVATAR_NO_BREATH.has(fr.pose) && (now % 3200) > 2500) by = 1;
  return { pose: fr.pose, dy: fr.dy || 0, by };
}
const AVATAR_NO_BREATH = new Set(['stretch', 'stretch_a', 'celebrate_a', 'celebrate_b', 'wave_a', 'wave_b', 'yawn', 'coffee_b', 'sip_hold', 'think', 'think_b']);

function setAvatarAnimMode(mode) {
  const st = avatarAnimState;
  st.mode = (mode === 'auto' || AVATAR_MODE_CLIPS[mode]) ? mode : 'auto';
  st.frames = null; st.idx = 0;
  st.oneShot = null;
  avatarAnimRequestDraw();
}

// One-shot clip that temporarily overrides the loop, then returns to it.
function playAvatarAnim(name, opts) {
  const frames = AVATAR_ANIMS[name];
  if (!frames || !frames.length) return false;
  const o = opts || {};
  avatarAnimState.oneShot = {
    frames, idx: 0, start: performance.now(),
    loopsLeft: Math.max(1, o.loops || 1), onDone: o.onDone || null
  };
  avatarAnimRequestDraw();
  return true;
}

function stopAvatarAnim() {
  if (!avatarAnimState.oneShot) return;
  avatarAnimState.oneShot = null;
  avatarAnimState.frames = null;
  avatarAnimRequestDraw();
}

function avatarAnimRequestDraw() {
  if (typeof roomSceneVisible === 'function' && typeof drawRoomScene === 'function' && roomSceneVisible()) drawRoomScene();
}

// The room redraws every 200ms on its own; this light check only repaints in
// between when the avatar's pose/offset actually changed, so short frames
// (talk, wave) land on time without a second full-rate loop.
setInterval(() => {
  if (typeof roomSceneVisible !== 'function' || !roomSceneVisible()) return;
  const fr = avatarAnimFrame(performance.now());
  const key = fr.pose + '|' + fr.dy + '|' + fr.by;
  if (key !== avatarAnimState.lastKey) { avatarAnimState.lastKey = key; drawRoomScene(); }
}, 100);
