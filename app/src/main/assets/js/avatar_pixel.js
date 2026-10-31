// =========================================================================
// PIXEL AVATAR (pet-style): the study buddy is painted on a 48x50 grid with
// the same chunky outline + auto-shading as the pets. Each pose produces two
// layers so the room can sandwich the desk between them:
//   body  -> hair, head, face, torso (drawn BEFORE the desk)
//   front -> arms, hands, notebook, pen, mug (drawn AFTER the desk top)
// Row AV_DESK_ROW of the grid lines up with the desk's top surface.
// =========================================================================
const AV_W = 48;
const AV_H = 50;
const AV_DESK_ROW = 42;
const AV_EYE_DARK = '#1f1a2b';
const AV_STEAM = '#e9e2d6';

function avatarOpt(listName, id) {
  const list = AVATAR_OPTIONS[listName] || [];
  return list.find(o => o.id === id) || list[0] || {};
}

// Thick limb: a round brush stamped along a Bresenham path.
function avLimb(g, x0, y0, x1, y1, col, r = 2) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    g.ell(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, r, col);
  }
}

function avHand(g, x, y, skin) {
  g.ell(x, y, 1.9, 1.7, skin);
}

const AV_HAIR_BACK = {
  long_wave(g, h) {
    g.ell(23.5, 14, 11.6, 10.4, h.c);
    g.rect(12, 14, 5, 21, h.c); g.rect(31, 14, 5, 21, h.c);
    g.dots([[12, 35], [14, 36], [33, 35], [35, 36]], h.c);
    g.dots([[13, 22], [14, 27], [13, 31], [34, 22], [33, 27], [34, 31]], h.s);
  },
  short_neat(g, h) {
    g.ell(23.5, 13, 11, 9.4, h.c);
  },
  ' messy_bun'(g, h) {
    g.ell(23.5, 13.5, 11, 9.6, h.c);
    g.ell(23.5, 3.5, 4.2, 3.4, h.c);
    g.dots([[22, 2], [25, 4]], h.s);
  },
  bob_bangs(g, h) {
    g.ell(23.5, 14.5, 11.8, 10.4, h.c);
    g.rect(12, 15, 24, 10, h.c);
    g.dots([[12, 25], [35, 25]], h.c);
  },
  curly_afro(g, h) {
    g.ell(23.5, 13, 14.5, 12.5, h.c);
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2;
      g.ell(23.5 + Math.cos(a) * 13.6, 13 + Math.sin(a) * 11.6, 1.8, 1.8, h.c);
    }
    g.dots([[13, 6], [18, 3], [27, 2], [33, 6], [37, 12], [10, 13], [12, 20], [35, 20]], h.s);
  },
  spiky_anime(g, h) {
    g.ell(23.5, 12.5, 11.2, 9.6, h.c);
    g.poly([[13, 9], [9, 3], [17, 5]], h.c);
    g.poly([[18, 5], [19, -1], [24, 4]], h.c);
    g.poly([[24, 4], [30, -1], [30, 6]], h.c);
    g.poly([[30, 6], [38, 3], [34, 10]], h.c);
    g.poly([[12, 13], [8, 17], [13, 18]], h.c);
    g.poly([[35, 13], [39, 17], [34, 18]], h.c);
  }
};

const AV_HAIR_FRONT = {
  long_wave(g, h) {
    g.poly([[13, 12], [15, 6], [23, 4.5], [32, 6], [34, 12], [30, 9], [24, 10], [19, 8], [15, 12]], h.c);
    g.rect(13, 11, 2, 11, h.c); g.rect(33, 11, 2, 11, h.c);
    g.dots([[20, 6], [21, 6], [22, 5]], h.h);
  },
  short_neat(g, h) {
    g.poly([[13, 13], [14, 6], [23, 4], [33, 6], [34, 12], [31, 10], [26, 10], [22, 8], [17, 10]], h.c);
    g.rect(13, 11, 2, 5, h.c); g.rect(33, 11, 2, 5, h.c);
    g.dots([[25, 6], [26, 6], [27, 7]], h.h);
  },
  ' messy_bun'(g, h) {
    g.poly([[13, 12], [15, 6], [23, 4.5], [32, 6], [34, 12], [30, 8], [23, 7], [17, 8]], h.c);
    g.dots([[14, 13], [14, 15], [33, 13], [33, 15], [20, 8]], h.c);
    g.dots([[19, 6], [20, 5]], h.h);
    g.line(27, 0, 30, 6, '#f2c94c'); g.set(27, 0, '#f2a3a3');
  },
  bob_bangs(g, h) {
    g.rect(14, 6, 20, 6, h.c);
    g.ell(23.5, 8, 10, 4, h.c);
    g.rect(13, 10, 3, 13, h.c); g.rect(32, 10, 3, 13, h.c);
    g.dots([[16, 11], [20, 11], [24, 11], [28, 11], [31, 11]], h.s);
    g.dots([[18, 7], [19, 7], [20, 6]], h.h);
  },
  curly_afro(g, h) {
    g.ell(23.5, 8, 10.5, 4.6, h.c);
    g.dots([[14, 11], [17, 11], [20, 12], [23, 11], [26, 12], [29, 11], [32, 11]], h.c, 2);
    g.dots([[16, 7], [21, 6], [27, 7], [31, 8]], h.h);
  },
  spiky_anime(g, h) {
    g.ell(23.5, 8, 10.5, 4.2, h.c);
    g.poly([[14, 9], [17, 15], [20, 9]], h.c);
    g.poly([[20, 9], [23, 14], [26, 9]], h.c);
    g.poly([[26, 9], [30, 15], [33, 9]], h.c);
    g.dots([[18, 6], [19, 6], [28, 6]], h.h);
  }
};

function avEyes(g, eye, o) {
  const lx = 18 + (o.lookX || 0), rx = 28 + (o.lookX || 0), y = 15 + (o.lookY || 0);
  if (o.closed) {
    g.rect(18, 17, 2, 1, AV_EYE_DARK); g.rect(28, 17, 2, 1, AV_EYE_DARK);
  } else if (o.happy) {
    g.dots([[18, 17], [19, 16], [28, 16], [29, 17]], AV_EYE_DARK);
  } else {
    [lx, rx].forEach(x => {
      g.rect(x, y, 2, 1, AV_EYE_DARK);
      g.rect(x, y + 1, 2, 2, eye);
      g.set(x, y + 1, '#ffffff');
    });
  }
  if (o.lashes && !o.closed) { g.set(17, 15, AV_EYE_DARK); g.set(30, 15, AV_EYE_DARK); }
}

function avGlasses(g, type) {
  if (type === 'none') return;
  const col = type === 'round' ? '#d9a93a' : (type === 'thick' ? '#2b2230' : '#5fa8d3');
  const frame = (x) => {
    if (type === 'round') {
      g.rect(x, 13, 4, 1, col); g.rect(x, 19, 4, 1, col);
      g.rect(x - 1, 14, 1, 5, col); g.rect(x + 4, 14, 1, 5, col);
    } else {
      g.rect(x - 1, 13, 6, type === 'thick' ? 2 : 1, col); g.rect(x - 1, 19, 6, 1, col);
      g.rect(x - 1, 13, 1, 7, col); g.rect(x + 4, 13, 1, 7, col);
    }
  };
  frame(17); frame(27);
  g.rect(22, 15, 4, 1, col);
  if (type === 'bluelight') g.dots([[17, 14], [20, 14], [27, 14], [30, 14]], '#bfe3f5');
}

function avHeadwear(g, type, accent, hairC) {
  if (type === 'headphones') {
    const band = '#3b3048';
    g.rect(14, 3, 20, 2, band);
    g.dots([[12, 5], [13, 4], [34, 4], [35, 5]], band, 2);
    g.ell(12, 15.5, 2.6, 4, band); g.ell(35, 15.5, 2.6, 4, band);
    g.rect(11, 14, 2, 3, accent); g.rect(35, 14, 2, 3, accent);
  } else if (type === 'cat_ears') {
    const band = '#3b3048';
    g.poly([[13, 9], [14, 0], [21, 5]], hairC); g.poly([[34, 9], [33, 0], [26, 5]], hairC);
    g.poly([[15, 6], [15, 2], [18, 5]], '#f4a3b4'); g.poly([[32, 6], [32, 2], [29, 5]], '#f4a3b4');
    g.rect(14, 5, 20, 1, band);
  } else if (type === 'beanie') {
    const knit = pxShade(accent, -0.3);
    g.ell(23.5, 8.5, 11.6, 7, knit);
    g.rect(12, 8, 24, 4, pxShade(knit, -0.2));
    g.dots([[14, 9], [17, 9], [20, 9], [23, 9], [26, 9], [29, 9], [32, 9]], pxShade(knit, -0.4));
    g.dots([[18, 4], [23, 3], [28, 4]], pxShade(knit, 0.2));
    g.ell(23.5, 1.5, 2.6, 2.2, '#f1ece4');
  }
}

function avTorso(g, style, oc, oa, skinC) {
  const shade = pxShade(oc, -0.22);
  g.ell(23.5, 33, 12.5, 7.5, oc);
  g.rect(11, 33, 26, 13, oc);
  if (style === 'hoodie') {
    g.ell(23.5, 26.5, 8.5, 3, shade);
    g.rect(20, 25, 8, 2, skinC);
    g.dots([[21, 28], [21, 29], [21, 30], [26, 28], [26, 29], [26, 30]], '#f1ece4');
    g.rect(16, 39, 16, 1, shade);
  } else if (style === 'sweater') {
    g.rect(19, 25, 10, 2, oa);
    for (let y = 30; y < 42; y += 4) for (let x = 13 + (y % 8 ? 2 : 0); x < 35; x += 4) g.set(x, y, oa);
  } else if (style === 'shirt_vest') {
    const shirt = '#f1ece4';
    g.poly([[17, 26], [23.5, 36], [30, 26]], shirt);
    g.poly([[18, 25], [23, 28], [20, 29]], shirt); g.poly([[29, 25], [24, 28], [27, 29]], shirt);
    g.rect(23, 28, 2, 9, '#b23a48'); g.rect(22, 27, 4, 2, '#b23a48');
    g.dots([[20, 36], [20, 39], [27, 36], [27, 39]], oa);
  } else if (style === 'varsity') {
    g.poly([[19, 25], [23.5, 33], [28, 25]], '#efe3cc');
    g.rect(23, 33, 2, 12, shade);
    g.rect(14, 31, 4, 4, oa); g.rect(15, 32, 2, 2, '#efe3cc');
    g.rect(11, 43, 26, 2, '#efe3cc');
  } else {
    g.rect(20, 25, 8, 1, shade);
    g.dots([[23, 31], [22, 32], [24, 32], [23, 33], [23, 30]], oa);
  }
}

function avBook(g, writing) {
  const page = '#f4efe6', cover = '#7a4a2a';
  g.rect(13, 45, 22, 1, cover);
  g.rect(14, 42, 20, 3, page);
  g.rect(23, 42, 2, 3, '#ddd3c2');
  g.rect(15, 43, 6, 1, '#a9a2b8');
  if (writing > 0) g.rect(26, 43, 2 + writing * 2, 1, '#a9a2b8');
}

function avPen(g, x, y) {
  g.line(x + 2, y - 4, x, y, '#3b3b52');
  g.set(x + 2, y - 4, '#e86f5a');
}

function avMug(g, x, y, steam) {
  const mug = '#c2703d';
  g.rect(x, y, 5, 5, mug);
  g.rect(x + 5, y + 1, 2, 3, mug);
  g.rect(x + 1, y, 3, 1, '#5a3420');
  if (steam) g.dots([[x + 1, y - 2], [x + 2, y - 3], [x + 3, y - 2], [x + 2, y - 5]], AV_STEAM);
}

// One pose -> { body, front } canvases (cached by config + pose + blink).
const avatarLayerCache = new Map();

function buildAvatarLayers(cfg, pose, blink) {
  const key = [cfg.gender, cfg.skin, cfg.eye, cfg.hairStyle, cfg.hairColor, cfg.outfitStyle, cfg.outfitColor, cfg.glasses, cfg.headwear, pose, blink ? 1 : 0].join('|');
  if (avatarLayerCache.has(key)) return avatarLayerCache.get(key);

  const skin = avatarOpt('skins', cfg.skin);
  const eye = avatarOpt('eyes', cfg.eye).hex || '#451A03';
  const hc = avatarOpt('hairColors', cfg.hairColor);
  const out = avatarOpt('outfitColors', cfg.outfitColor);
  const hair = { c: hc.hex || '#23120B', s: hc.shade || '#100602', h: hc.hi || '#5C3422' };
  const style = cfg.hairStyle in AV_HAIR_BACK ? cfg.hairStyle : 'long_wave';
  const skinC = skin.hex || '#FBD2B6';
  const oc = out.hex || '#4F46E5', oa = out.accent || '#818CF8';

  // ---------- BODY LAYER ----------
  const b = makePixelGrid(AV_W, AV_H);
  AV_HAIR_BACK[style](b, hair);
  avTorso(b, cfg.outfitStyle, oc, oa, skinC);
  b.rect(21, 23, 6, 3, pxShade(skinC, -0.12));
  b.ell(13, 16.5, 1.6, 2.2, skinC); b.ell(34, 16.5, 1.6, 2.2, skinC);
  b.ell(23.5, 15.5, 10, 9, skinC);

  const closedPose = pose === 'coffee_b' || pose === 'stretch';
  const lookY = pose === 'think' ? -1 : (pose === 'write_a' || pose === 'write_b' ? 0 : 0);
  const lookX = pose === 'write_b' ? 1 : (pose === 'flip_b' ? -1 : 0);
  avEyes(b, eye, {
    closed: blink && !closedPose,
    happy: closedPose,
    lookX, lookY,
    lashes: cfg.gender === 'female'
  });
  const brow = cfg.gender === 'male' ? hair.s : pxShade(hair.c, 0.1);
  if (cfg.gender === 'male') { b.rect(17, 12, 4, 1, brow); b.rect(27, 12, 4, 1, brow); }
  else { b.rect(18, 12, 3, 1, brow); b.rect(27, 12, 3, 1, brow); }
  b.rect(15, 19, 2, 1, '#f59aa8'); b.rect(31, 19, 2, 1, '#f59aa8');
  b.set(24, 18, pxShade(skinC, -0.15));
  if (pose === 'stretch') b.rect(23, 20, 2, 2, '#7a3b45');
  else if (pose !== 'coffee_b') { b.rect(23, 21, 2, 1, '#b8545f'); }

  AV_HAIR_FRONT[style](b, hair);
  avHeadwear(b, cfg.headwear, oa, hair.c);
  avGlasses(b, cfg.glasses);
  finishPixelGrid(b, [skinC, hair.c, oc]);

  // ---------- FRONT LAYER (arms + desk props) ----------
  const f = makePixelGrid(AV_W, AV_H);
  const sleeve = cfg.outfitStyle === 'varsity' ? '#efe3cc' : (cfg.outfitStyle === 'shirt_vest' ? '#f1ece4' : oc);
  const L = [13, 31], R = [34, 31];
  const restLeft = () => { avLimb(f, L[0], L[1], 17, 40, sleeve); avHand(f, 17, 41, skinC); };

  if (pose !== 'stretch') avBook(f, pose === 'write_a' ? 1 : (pose === 'write_b' ? 2 : 0));

  switch (pose) {
    case 'write_a':
    case 'write_b': {
      const hx = pose === 'write_a' ? 29 : 31;
      restLeft();
      avLimb(f, R[0], R[1], hx, 39, sleeve);
      avHand(f, hx, 40.5, skinC);
      avPen(f, hx - 1, 42);
      break;
    }
    case 'flip_a':
      restLeft();
      f.poly([[24, 44], [25, 44], [32, 36], [30, 35]], '#f4efe6');
      avLimb(f, R[0], R[1], 31, 36, sleeve);
      avHand(f, 31.5, 35.5, skinC);
      break;
    case 'flip_b':
      restLeft();
      f.poly([[23, 44], [24, 44], [17, 35], [15, 36]], '#f4efe6');
      avLimb(f, R[0], R[1], 22, 37, sleeve);
      avHand(f, 20, 36.5, skinC);
      break;
    case 'coffee_a':
      restLeft();
      avMug(f, 30, 38, true);
      avLimb(f, R[0], R[1], 32, 38, sleeve);
      avHand(f, 32, 40, skinC);
      break;
    case 'coffee_b':
      restLeft();
      avLimb(f, R[0], R[1], 28, 24, sleeve);
      avMug(f, 21, 19, true);
      avHand(f, 27.5, 22, skinC);
      break;
    case 'think':
      restLeft();
      avLimb(f, R[0], R[1], 28, 27, sleeve);
      avHand(f, 26, 25, skinC);
      avPen(f, 27, 24);
      break;
    case 'stretch':
      avBook(f, 0);
      avLimb(f, L[0], L[1], 9, 7, sleeve);
      avLimb(f, R[0], R[1], 38, 7, sleeve);
      avHand(f, 9, 4.5, skinC); avHand(f, 38, 4.5, skinC);
      break;
    default:
      restLeft();
      avLimb(f, R[0], R[1], 30, 39, sleeve);
      avHand(f, 30, 40.5, skinC);
  }
  finishPixelGrid(f, [sleeve, skinC], { noOutline: [AV_STEAM] });

  const layers = { body: pixelGridToCanvas(b), front: pixelGridToCanvas(f) };
  if (avatarLayerCache.size > 200) avatarLayerCache.clear();
  avatarLayerCache.set(key, layers);
  return layers;
}
