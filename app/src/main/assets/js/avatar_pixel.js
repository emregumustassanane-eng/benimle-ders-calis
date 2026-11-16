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

// One open eye in the chosen shape; `side` is -1 (left) or 1 (right) so
// asymmetric shapes mirror correctly.
function avEyeShape(g, x, y, side, eye, shape) {
  const D = AV_EYE_DARK, W = '#ffffff';
  const outer = side < 0 ? x - 1 : x + 2; // pixel just outside the eye, toward the ear
  switch (shape) {
    case 'sleepy':
      g.rect(x, y + 1, 2, 1, D); g.rect(x, y + 2, 2, 1, eye);
      break;
    case 'sparkle':
      g.rect(x, y - 1, 2, 1, D); g.set(outer, y - 1, D);
      g.rect(x, y, 2, 3, eye); g.set(x, y, W); g.set(x + 1, y + 2, W);
      break;
    case 'cat':
      g.rect(x, y, 2, 1, D); g.set(outer, y - 1, D);
      g.rect(x, y + 1, 2, 2, eye); g.set(side < 0 ? x + 1 : x, y + 1, D); g.set(side < 0 ? x + 1 : x, y + 2, D);
      break;
    case 'doe': {
      const x0 = side < 0 ? x - 1 : x;
      g.rect(x0, y, 3, 1, D);
      g.rect(x0, y + 1, 3, 2, eye); g.set(x0, y + 1, W); g.set(x0 + 1, y + 1, W);
      g.rect(x0, y + 3, 3, 1, pxShade(eye, -0.35));
      break;
    }
    case 'sharp':
      if (side < 0) { g.dots([[x - 1, y], [x, y], [x + 1, y + 1]], D); g.dots([[x, y + 1], [x, y + 2], [x + 1, y + 2]], eye); g.set(x, y + 1, W); }
      else { g.dots([[x + 2, y], [x + 1, y], [x, y + 1]], D); g.dots([[x + 1, y + 1], [x, y + 2], [x + 1, y + 2]], eye); g.set(x + 1, y + 1, W); }
      break;
    case 'starry': {
      const x0 = side < 0 ? x - 1 : x;
      g.rect(x0, y, 3, 1, D);
      g.rect(x0, y + 1, 3, 3, eye);
      g.dots([[x0 + 1, y + 1], [x0, y + 2], [x0 + 2, y + 2], [x0 + 1, y + 3]], '#ffe27a');
      g.set(x0 + 1, y + 2, W);
      break;
    }
    default:
      g.rect(x, y, 2, 1, D);
      g.rect(x, y + 1, 2, 2, eye);
      g.set(x, y + 1, W);
  }
}

function avEyes(g, eye, o) {
  const lx = 18 + (o.lookX || 0), rx = 28 + (o.lookX || 0), y = 15 + (o.lookY || 0);
  const shape = o.shape || 'round';
  if (o.closed) {
    g.rect(18, 17, 2, 1, AV_EYE_DARK); g.rect(28, 17, 2, 1, AV_EYE_DARK);
  } else if (o.happy || shape === 'happy') {
    g.dots([[18, 17], [19, 16], [28, 16], [29, 17]], AV_EYE_DARK);
  } else if (shape === 'wink') {
    avEyeShape(g, lx, y, -1, eye, 'round');
    g.dots([[28, 16], [29, 17], [28, 18]], AV_EYE_DARK);
  } else {
    avEyeShape(g, lx, y, -1, eye, shape);
    avEyeShape(g, rx, y, 1, eye, shape);
  }
  if (o.lashes && !o.closed && shape !== 'sparkle' && shape !== 'cat') { g.set(17, 15, AV_EYE_DARK); g.set(30, 15, AV_EYE_DARK); }
}

function avGlasses(g, type) {
  if (!type || type === 'none') return;
  if (type === 'sunglasses') {
    const dk = '#1e1b24';
    g.rect(16, 14, 6, 4, dk); g.rect(26, 14, 6, 4, dk); g.rect(17, 18, 4, 1, dk); g.rect(27, 18, 4, 1, dk);
    g.rect(22, 15, 4, 1, dk);
    g.dots([[17, 15], [27, 15]], '#6a6478');
    return;
  }
  if (type === 'heart') {
    const pk = '#ff6ab0', lens = '#ffb3d4';
    [16, 26].forEach(x => {
      g.rect(x, 14, 2, 2, pk); g.rect(x + 3, 14, 2, 2, pk);
      g.rect(x, 15, 5, 2, pk); g.rect(x + 1, 17, 3, 1, pk); g.set(x + 2, 18, pk);
      g.dots([[x + 1, 15], [x + 3, 15], [x + 2, 16]], lens);
    });
    g.rect(21, 15, 5, 1, pk);
    return;
  }
  if (type === 'halfrim') {
    const c = '#2b2230';
    g.rect(16, 13, 6, 2, c); g.rect(26, 13, 6, 2, c); g.rect(22, 14, 4, 1, c);
    g.dots([[16, 15], [31, 15]], c);
    return;
  }
  if (type === 'monocle') {
    const c = '#d9a93a';
    g.rect(27, 13, 4, 1, c); g.rect(27, 19, 4, 1, c); g.rect(26, 14, 1, 5, c); g.rect(31, 14, 1, 5, c);
    g.line(31, 19, 33, 26, c);
    return;
  }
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
  } else if (type === 'bow') {
    const c = '#e0476a';
    g.poly([[29, 4], [24, 0], [24, 8]], c); g.poly([[29, 4], [35, 0], [35, 8]], c);
    g.rect(28, 2, 3, 4, pxShade(c, -0.25));
    g.dots([[25, 2], [34, 2]], pxShade(c, 0.3));
  } else if (type === 'flower_crown') {
    const cols = ['#f4a3b4', '#ffe27a', '#b69ae8', '#ffffff', '#f4a3b4', '#8ad4ff'];
    g.rect(13, 6, 22, 1, '#5f8a5a');
    [14, 18, 22, 26, 30, 34].forEach((x, i) => {
      const y = i === 0 || i === 5 ? 6 : 5;
      g.dots([[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]], cols[i]);
      g.set(x, y, '#e0a030');
    });
    g.dots([[16, 7], [24, 7], [32, 7]], '#4f8a4f');
  } else if (type === 'cap') {
    const c = accent;
    g.ell(23.5, 7, 11, 5.5, c);
    g.rect(12, 8, 24, 3, c);
    g.ell(23.5, 11, 14, 1.8, pxShade(c, -0.3));
    g.rect(22, 2, 3, 1, pxShade(c, 0.3));
    g.rect(21, 5, 6, 3, '#f1ece4');
  } else if (type === 'beret') {
    const c = '#a33f3a';
    g.ell(21.5, 6, 12.5, 4.2, c);
    g.rect(21, 0, 2, 2, c);
    g.rect(11, 8, 22, 1, pxShade(c, -0.3));
    g.dots([[15, 4], [19, 3]], pxShade(c, 0.25));
  } else if (type === 'bunny_ears') {
    const c = '#f1ece4';
    g.ell(18, 3, 2.4, 6, c); g.ell(30, 3, 2.4, 6, c);
    g.ell(18, 3.5, 1, 4.5, '#f4a3b4'); g.ell(30, 3.5, 1, 4.5, '#f4a3b4');
    g.rect(13, 7, 22, 1, '#3b3048');
  } else if (type === 'witch_hat') {
    const c = '#3b2a5a';
    g.poly([[15, 8], [26, -2], [30, 1], [32, 8]], c);
    g.ell(23.5, 8.5, 15.5, 2.4, c);
    g.rect(15, 6, 17, 2, '#c49a3e');
    g.set(27, 1, pxShade(c, 0.3));
  } else if (type === 'hair_clips') {
    g.rect(13, 7, 5, 2, '#ffe27a'); g.rect(14, 10, 5, 2, '#8ad4ff'); g.rect(30, 7, 5, 2, '#f4a3b4');
    g.dots([[14, 7], [15, 10], [31, 7]], '#ffffff');
  } else if (type === 'bandana') {
    const c = '#c43a4a';
    g.rect(13, 7, 22, 3, c);
    g.dots([[15, 8], [19, 8], [23, 8], [27, 8], [31, 8]], '#f1ece4');
    g.poly([[34, 8], [39, 6], [38, 10]], c); g.poly([[34, 9], [38, 13], [35, 13]], c);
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
  } else if (style === 'overalls') {
    g.ell(23.5, 33, 12.5, 7.5, oa); g.rect(11, 33, 26, 13, oa);
    g.rect(16, 32, 16, 14, oc);
    g.line(15, 26, 17, 32, oc); g.line(16, 26, 18, 32, oc);
    g.line(32, 26, 30, 32, oc); g.line(31, 26, 29, 32, oc);
    g.dots([[17, 33], [30, 33]], '#e0b45a');
    g.rect(20, 36, 8, 4, shade);
  } else if (style === 'blazer') {
    g.poly([[19, 25], [23.5, 38], [28, 25]], '#f1ece4');
    g.rect(23, 27, 2, 9, oa); g.rect(22, 26, 4, 2, oa);
    g.line(19, 25, 22, 37, shade); g.line(28, 25, 25, 37, shade);
    g.rect(14, 37, 4, 1, shade);
    g.dots([[24, 40], [24, 43]], '#d9a93a');
  } else if (style === 'sailor') {
    const top = '#f1ece4';
    g.ell(23.5, 33, 12.5, 7.5, top); g.rect(11, 33, 26, 13, top);
    g.poly([[13, 27], [34, 27], [30, 32], [23.5, 36], [17, 32]], oc);
    g.poly([[19, 25], [23.5, 33], [28, 25]], top);
    g.line(15, 28, 18, 32, '#f1ece4'); g.line(32, 28, 29, 32, '#f1ece4');
    g.rect(21, 33, 6, 3, '#c43a4a'); g.poly([[22, 35], [20, 40], [23, 37]], '#c43a4a'); g.poly([[26, 35], [28, 40], [25, 37]], '#c43a4a');
  } else if (style === 'flannel') {
    for (let x = 13; x < 36; x += 5) g.rect(x, 27, 2, 19, shade);
    for (let y = 30; y < 46; y += 5) g.rect(11, y, 26, 1, oa);
    g.poly([[20, 25], [23.5, 29], [27, 25]], skinC);
    g.dots([[23, 31], [23, 35], [23, 39]], '#f1ece4');
  } else if (style === 'turtleneck') {
    g.rect(19, 21, 10, 5, oc);
    g.rect(19, 22, 10, 1, shade); g.rect(19, 24, 10, 1, shade);
    for (let x = 14; x < 34; x += 3) g.rect(x, 30, 1, 14, shade);
  } else if (style === 'cardigan') {
    const shirt = '#efe3cc';
    g.poly([[19, 25], [21, 46], [26, 46], [28, 25]], shirt);
    g.rect(20, 25, 8, 1, pxShade(shirt, -0.15));
    g.line(20, 26, 21, 45, shade); g.line(27, 26, 26, 45, shade);
    g.dots([[19, 31], [19, 35], [19, 39], [28, 31], [28, 35], [28, 39]], oa);
    g.rect(13, 38, 4, 3, shade);
  } else if (style === 'raincoat') {
    g.ell(23.5, 26.5, 9, 3, shade);
    g.rect(20, 25, 8, 2, skinC);
    g.rect(23, 28, 2, 18, shade);
    g.dots([[21, 31], [21, 36], [21, 41], [26, 31], [26, 36], [26, 41]], '#3b3048');
    g.rect(13, 30, 1, 8, pxShade(oc, 0.3)); g.rect(33, 30, 1, 6, pxShade(oc, 0.3));
  } else if (style === 'jersey') {
    g.poly([[20, 25], [23.5, 30], [27, 25]], skinC);
    g.line(20, 25, 23, 30, oa); g.line(27, 25, 24, 30, oa);
    g.rect(11, 30, 4, 2, oa); g.rect(33, 30, 4, 2, oa);
    // "7"
    g.rect(21, 33, 6, 1, oa); g.line(26, 34, 23, 41, oa); g.line(25, 34, 22, 41, oa);
  } else if (style === 'kimono') {
    g.poly([[19, 25], [23.5, 31], [28, 25]], skinC);
    g.line(19, 25, 29, 39, oa); g.line(20, 25, 30, 39, oa);
    g.line(28, 25, 24, 31, oa);
    g.rect(11, 39, 26, 4, oa); g.rect(11, 40, 26, 1, pxShade(oa, -0.25));
    g.rect(22, 39, 4, 4, pxShade(oa, -0.35));
  } else if (style === 'pinafore') {
    const blouse = '#f1ece4';
    g.ell(23.5, 33, 12.5, 7.5, blouse); g.rect(11, 33, 26, 13, blouse);
    g.rect(16, 33, 16, 13, oc); g.rect(17, 31, 14, 2, oc);
    g.line(17, 26, 18, 31, oc); g.line(30, 26, 29, 31, oc);
    g.dots([[19, 25], [23, 26], [24, 26], [28, 25]], pxShade(blouse, -0.15));
    g.dots([[19, 37], [23, 39], [27, 37], [21, 42], [26, 42]], oa);
  } else {
    g.rect(20, 25, 8, 1, shade);
    g.dots([[23, 31], [22, 32], [24, 32], [23, 33], [23, 30]], oa);
  }
}

// Sleeve color for the arms (front layer) per outfit style.
function avSleeveColor(style, oc, oa) {
  switch (style) {
    case 'varsity': case 'pinafore': case 'sailor': return style === 'varsity' ? '#efe3cc' : '#f1ece4';
    case 'shirt_vest': return '#f1ece4';
    case 'overalls': return oa;
    default: return oc;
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

// ---------------------------------------------------------------- POSE FACES
// Face per pose: eyes (closed/happy/lookX/lookY), mouth, brow lift, head
// offset (hx/hy, used for nods, dozing and music bobbing).
const AV_ZZZ = '#cfe3ff';
const AV_NOTE = '#ffd34d';
const AV_CONFETTI = ['#ffe27a', '#8ad4ff', '#f4a3b4', '#b5e48c'];
const AV_NO_DESK_BOOK = new Set(['read_a', 'read_b', 'stretch']);
const AV_POSE_FACE = {
  write_a: {}, write_b: { lookX: 1 }, write_c: { lookY: 1 },
  flip_a: {}, flip_b: { lookX: -1 },
  coffee_a: {}, coffee_b: { happy: true, mouth: 'none' },
  think: { lookY: -1, mouth: 'side' },
  stretch: { happy: true, mouth: 'open' },
  rest: {}, look_l: { lookX: -1 }, look_r: { lookX: 1 },
  read_a: { lookX: -1, lookY: 1 }, read_b: { lookX: 1, lookY: 1 },
  wave_a: { mouth: 'grin', brow: -1 }, wave_b: { mouth: 'grin', brow: -1 },
  talk_a: { mouth: 'talk', brow: -1 }, talk_b: { mouth: 'smile' },
  celebrate_a: { happy: true, mouth: 'grin', blush: true }, celebrate_b: { happy: true, mouth: 'grin', blush: true, hy: -1 },
  yawn: { closed: true, mouth: 'yawn', brow: -1 },
  doze_a: { closed: true, mouth: 'o', hy: 2 }, doze_b: { closed: true, mouth: 'o', hy: 3 },
  stretch_a: { happy: true, mouth: 'open' },
  sip_hold: { mouth: 'none' },
  think_b: { lookX: 1, lookY: -1, mouth: 'side' },
  headbob_a: { happy: true, mouth: 'wide', hx: -1 }, headbob_b: { happy: true, mouth: 'wide', hx: 1, hy: 1 },
  nod_a: { happy: true, mouth: 'wide', hy: 1 }, nod_b: { mouth: 'wide' }
};
// Every pose name buildAvatarLayers understands (handy for previews/tests).
const AVATAR_POSES = Object.keys(AV_POSE_FACE);

function avMouth(g, type) {
  const lip = '#b8545f', dark = '#7a3b45', tongue = '#e0707e';
  switch (type) {
    case 'none': break;
    case 'open': g.rect(23, 20, 2, 2, dark); break;
    case 'talk': g.rect(22, 20, 3, 2, dark); g.set(23, 21, tongue); break;
    case 'grin': g.rect(21, 20, 6, 1, dark); g.rect(22, 21, 4, 1, dark); g.rect(23, 21, 2, 1, tongue); break;
    case 'yawn': g.rect(23, 19, 2, 1, dark); g.rect(22, 20, 4, 2, dark); g.rect(23, 22, 2, 1, tongue); break;
    case 'o': g.rect(23, 21, 2, 1, dark); break;
    case 'side': g.rect(24, 21, 2, 1, lip); break;
    case 'wide': g.dots([[21, 20], [22, 21], [23, 21], [24, 21], [25, 21], [26, 20]], lip); break;
    default: g.rect(23, 21, 2, 1, lip);
  }
}

// One pose -> { body, front } canvases (cached by config + pose + blink).
const avatarLayerCache = new Map();

function buildAvatarLayers(cfg, pose, blink) {
  const eyeShape = cfg.eyeShape || 'round';
  const key = [cfg.gender, cfg.skin, cfg.eye, eyeShape, cfg.hairStyle, cfg.hairColor, cfg.outfitStyle, cfg.outfitColor, cfg.glasses, cfg.headwear, pose, blink ? 1 : 0].join('|');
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
  const face = AV_POSE_FACE[pose] || AV_POSE_FACE.write_a;
  const hx = face.hx || 0, hy = face.hy || 0; // head offset (nod, doze, music bob)
  const b = makePixelGrid(AV_W, AV_H);
  b.ox = hx; b.oy = hy;
  AV_HAIR_BACK[style](b, hair);
  b.ox = 0; b.oy = 0;
  avTorso(b, cfg.outfitStyle, oc, oa, skinC);
  b.rect(21, 23, 6, 3, pxShade(skinC, -0.12));
  b.ox = hx; b.oy = hy;
  b.ell(13, 16.5, 1.6, 2.2, skinC); b.ell(34, 16.5, 1.6, 2.2, skinC);
  b.ell(23.5, 15.5, 10, 9, skinC);

  const ownEyes = !!(face.closed || face.happy);
  avEyes(b, eye, {
    closed: face.closed || (blink && !ownEyes),
    happy: face.happy && !face.closed,
    lookX: face.lookX || 0, lookY: face.lookY || 0,
    shape: eyeShape,
    lashes: cfg.gender === 'female'
  });
  const brow = cfg.gender === 'male' ? hair.s : pxShade(hair.c, 0.1);
  const browY = 12 + (face.brow || 0);
  if (cfg.gender === 'male') { b.rect(17, browY, 4, 1, brow); b.rect(27, browY, 4, 1, brow); }
  else { b.rect(18, browY, 3, 1, brow); b.rect(27, browY, 3, 1, brow); }
  b.rect(15, 19, 2, 1, face.blush ? '#f27a8e' : '#f59aa8'); b.rect(31, 19, 2, 1, face.blush ? '#f27a8e' : '#f59aa8');
  b.set(24, 18, pxShade(skinC, -0.15));
  avMouth(b, face.mouth || 'smile');

  AV_HAIR_FRONT[style](b, hair);
  avHeadwear(b, cfg.headwear, oa, hair.c);
  avGlasses(b, cfg.glasses);
  b.ox = 0; b.oy = 0;
  finishPixelGrid(b, [skinC, hair.c, oc]);

  // ---------- FRONT LAYER (arms + desk props) ----------
  const f = makePixelGrid(AV_W, AV_H);
  const sleeve = avSleeveColor(cfg.outfitStyle, oc, oa);
  const L = [13, 31], R = [34, 31];
  const restLeft = () => { avLimb(f, L[0], L[1], 17, 40, sleeve); avHand(f, 17, 41, skinC); };

  const restRight = () => { avLimb(f, R[0], R[1], 30, 39, sleeve); avHand(f, 30, 40.5, skinC); };
  // Two-segment arm (shoulder -> elbow -> hand).
  const arm2 = (s, ex, ey, hx2, hy2) => { avLimb(f, s[0], s[1], ex, ey, sleeve); avLimb(f, ex, ey, hx2, hy2, sleeve); };

  if (!AV_NO_DESK_BOOK.has(pose)) avBook(f, pose === 'write_a' ? 1 : (pose === 'write_b' || pose === 'write_c' ? 2 : 0));

  switch (pose) {
    case 'write_c': // pen lifted between words
      restLeft();
      avLimb(f, R[0], R[1], 30, 37, sleeve);
      avHand(f, 30, 38, skinC);
      avPen(f, 29, 39);
      break;
    case 'rest':
    case 'look_l':
    case 'look_r':
    case 'nod_a':
    case 'nod_b':
      restLeft(); restRight();
      break;
    case 'read_a':
    case 'read_b': { // book held up in front of the chest
      const cover = '#7a4a2a', page = '#f4efe6';
      const tilt = pose === 'read_b' ? 1 : 0;
      avLimb(f, L[0], L[1], 15, 37, sleeve);
      avLimb(f, R[0], R[1], 32, 37, sleeve);
      f.rect(16, 27 + tilt, 7, 1, page); f.rect(25, 27, 7, 1, page);
      f.rect(15, 28, 18, 11, cover);
      f.rect(23, 28, 2, 11, pxShade(cover, -0.3));
      f.rect(17, 31, 4, 2, '#e8c98a'); f.rect(17, 34, 4, 1, pxShade(cover, 0.25));
      avHand(f, 15, 35, skinC); avHand(f, 32, 35, skinC);
      break;
    }
    case 'wave_a':
    case 'wave_b': { // greeting: right hand up, swinging
      restLeft();
      const a = pose === 'wave_a';
      arm2(R, 38, 26, a ? 42 : 38, a ? 18 : 16);
      const wx = a ? 42 : 38, wy = a ? 16 : 14;
      f.ell(wx, wy, 2.2, 2.4, skinC);
      f.set(a ? wx - 2 : wx - 3, wy + 1, skinC); // thumb
      f.dots(a ? [[wx + 3, wy - 2], [wx + 4, wy]] : [[wx - 3, wy - 3], [wx - 4, wy - 1]], AV_STEAM);
      break;
    }
    case 'talk_a':
    case 'talk_b': { // explaining: open palm gesture
      restLeft();
      const up = pose === 'talk_a' ? 0 : 2;
      arm2(R, 36, 37, 32, 34 - up);
      f.ell(31, 33 - up, 2.3, 1.6, skinC);
      f.set(29, 32 - up, skinC);
      break;
    }
    case 'celebrate_a':
    case 'celebrate_b': { // both arms up
      const hi = pose === 'celebrate_b';
      arm2(L, 9, 26, hi ? 8 : 6, hi ? 9 : 14);
      arm2(R, 38, 26, hi ? 39 : 41, hi ? 9 : 14);
      avHand(f, hi ? 8 : 6, hi ? 7 : 12, skinC); avHand(f, hi ? 39 : 41, hi ? 7 : 12, skinC);
      const conf = hi
        ? [[4, 2, 0], [14, 1, 1], [33, 1, 2], [44, 3, 3], [2, 15, 1], [45, 13, 0], [20, 0, 3], [28, 2, 0]]
        : [[3, 5, 1], [12, 3, 2], [36, 4, 0], [43, 7, 1], [1, 20, 3], [46, 19, 2], [24, 1, 1]];
      conf.forEach(([x, y, c]) => f.set(x, y, AV_CONFETTI[c]));
      break;
    }
    case 'yawn': // hand politely near the mouth
      restLeft();
      arm2(R, 33, 31, 29, 24);
      avHand(f, 28, 22.5, skinC);
      break;
    case 'doze_a':
    case 'doze_b': { // arms folded on the desk, z-z-z
      avLimb(f, L[0], L[1], 18, 40, sleeve); avLimb(f, 18, 40, 25, 41, sleeve);
      avLimb(f, R[0], R[1], 30, 40, sleeve); avLimb(f, 30, 40, 23, 41, sleeve);
      const z = (x, y) => { f.rect(x, y, 3, 1, AV_ZZZ); f.set(x + 1, y + 1, AV_ZZZ); f.rect(x, y + 2, 3, 1, AV_ZZZ); };
      if (pose === 'doze_a') z(37, 8);
      else { z(38, 6); z(42, 1); }
      break;
    }
    case 'stretch_a': // half way up / down
      avLimb(f, L[0], L[1], 8, 20, sleeve);
      avLimb(f, R[0], R[1], 39, 20, sleeve);
      avHand(f, 7.5, 17.5, skinC); avHand(f, 39.5, 17.5, skinC);
      break;
    case 'sip_hold': // mug resting at the chin
      restLeft();
      avLimb(f, R[0], R[1], 29, 28, sleeve);
      avMug(f, 21, 23, false);
      avHand(f, 28, 26, skinC);
      break;
    case 'think_b': // chin on the left hand, gazing up
      avLimb(f, L[0], L[1], 18, 29, sleeve);
      avHand(f, 20, 26, skinC);
      restRight();
      break;
    case 'headbob_a':
    case 'headbob_b': { // writing while nodding to music
      const a = pose === 'headbob_a';
      restLeft();
      avLimb(f, R[0], R[1], a ? 29 : 31, 39, sleeve);
      avHand(f, a ? 29 : 31, 40.5, skinC);
      avPen(f, (a ? 29 : 31) - 1, 42);
      const note = (x, y) => { f.rect(x, y, 1, 4, AV_NOTE); f.rect(x - 2, y + 3, 2, 2, AV_NOTE); f.set(x + 1, y, AV_NOTE); f.set(x + 2, y + 1, AV_NOTE); };
      if (a) note(42, 6); else note(5, 4);
      break;
    }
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
  finishPixelGrid(f, [sleeve, skinC], { noOutline: [AV_STEAM, AV_ZZZ, ...AV_CONFETTI] });

  const layers = { body: pixelGridToCanvas(b), front: pixelGridToCanvas(f) };
  if (avatarLayerCache.size > 200) avatarLayerCache.clear();
  avatarLayerCache.set(key, layers);
  return layers;
}

// ---------------------------------------------------------------- EXTRA HAIR STYLES
Object.assign(AV_HAIR_BACK, {
  long_straight(g, h) {
    g.ell(23.5, 14, 11.6, 10.4, h.c);
    g.rect(12, 14, 24, 23, h.c);
    g.dots([[14, 26], [14, 32], [33, 26], [33, 32]], h.s);
  },
  hime_cut(g, h) {
    g.ell(23.5, 14, 11.6, 10.4, h.c);
    g.rect(12, 14, 24, 23, h.c);
    g.rect(12, 36, 24, 1, h.s);
  },
  twin_tails(g, h) {
    g.ell(23.5, 13.5, 11, 9.6, h.c);
    g.ell(8.5, 22, 3.6, 9.5, h.c); g.ell(38.5, 22, 3.6, 9.5, h.c);
    g.dots([[8, 18], [9, 25], [38, 18], [39, 25]], h.s);
    g.rect(9, 11, 3, 2, '#f4a3b4'); g.rect(36, 11, 3, 2, '#f4a3b4');
  },
  high_ponytail(g, h) {
    g.ell(23.5, 13.5, 11, 9.6, h.c);
    g.ell(32, 3, 3, 2.5, h.c);
    g.ell(37, 10, 3.2, 6.5, h.c); g.ell(38.5, 18, 2.4, 4, h.c);
    g.rect(31, 2, 2, 2, '#f4a3b4');
    g.dots([[37, 9], [38, 16]], h.s);
  },
  side_braid(g, h) {
    g.ell(23.5, 13.5, 11.2, 9.8, h.c);
    for (let i = 0; i < 6; i++) { g.ell(12.5 - (i % 2) * 0.5, 19 + i * 3.5, 2.6, 2, h.c); g.rect(11, 20 + i * 3.5, 3, 1, h.s); }
    g.rect(11, 40, 3, 1, '#f4a3b4');
  },
  buzz_cut(g, h) {
    g.ell(23.5, 12.5, 10.4, 8.4, h.c);
  },
  wolf_cut(g, h) {
    g.ell(23.5, 13.5, 11.8, 10, h.c);
    g.rect(12, 14, 24, 11, h.c);
    g.poly([[12, 24], [14, 29], [16, 25], [18, 28], [20, 25]], h.c);
    g.poly([[36, 24], [34, 29], [32, 25], [30, 28], [28, 25]], h.c);
  },
  undercut(g, h) {
    g.ell(23.5, 12.5, 10.6, 8.6, h.s);
  },
  space_buns(g, h) {
    g.ell(23.5, 13.5, 11, 9.6, h.c);
    g.ell(14, 4, 4, 3.6, h.c); g.ell(33, 4, 4, 3.6, h.c);
    g.dots([[13, 3], [15, 5], [32, 3], [34, 5]], h.s);
  },
  mohawk(g, h) {
    g.ell(23.5, 12.5, 10.4, 8.4, h.s);
  },
  short_curly(g, h) {
    g.ell(23.5, 12.5, 12, 10, h.c);
    for (let i = 0; i < 16; i++) {
      const a = Math.PI + i / 15 * Math.PI;
      g.ell(23.5 + Math.cos(a) * 11.2, 12.5 + Math.sin(a) * 9.2, 1.7, 1.7, h.c);
    }
    g.dots([[16, 5], [22, 3], [29, 4], [33, 9]], h.s);
  },
  shaved(g, h) {}
});

Object.assign(AV_HAIR_FRONT, {
  long_straight(g, h) {
    g.poly([[13, 13], [15, 6], [23.5, 4.5], [32, 6], [34, 13], [30, 8], [24, 7], [23, 7], [17, 8]], h.c);
    g.rect(13, 11, 2, 13, h.c); g.rect(33, 11, 2, 13, h.c);
    g.dots([[18, 6], [19, 6], [28, 6]], h.h);
  },
  hime_cut(g, h) {
    g.rect(14, 6, 20, 6, h.c);
    g.ell(23.5, 8, 10, 4, h.c);
    g.rect(13, 10, 3, 14, h.c); g.rect(32, 10, 3, 14, h.c);
    g.rect(15, 11, 18, 1, h.s);
    g.dots([[18, 7], [19, 7], [28, 7]], h.h);
  },
  twin_tails(g, h) {
    g.poly([[13, 12], [15, 6], [23, 4.5], [32, 6], [34, 12], [30, 9], [25, 10], [20, 8], [16, 11]], h.c);
    g.dots([[20, 6], [21, 6]], h.h);
  },
  high_ponytail(g, h) {
    g.poly([[13, 12], [15, 6], [23, 4.5], [32, 6], [34, 12], [31, 8], [24, 7], [17, 8]], h.c);
    g.dots([[14, 13], [33, 13]], h.c);
    g.dots([[19, 6], [20, 5]], h.h);
  },
  side_braid(g, h) {
    g.poly([[13, 12], [15, 6], [23, 4.5], [32, 6], [34, 12], [30, 9], [24, 10], [19, 8], [15, 12]], h.c);
    g.rect(13, 11, 2, 7, h.c);
    g.dots([[20, 6], [21, 6], [22, 5]], h.h);
  },
  buzz_cut(g, h) {
    g.ell(23.5, 8, 10, 3.6, h.c);
    g.rect(14, 8, 20, 2, h.c);
    g.dots([[16, 7], [20, 6], [24, 7], [28, 6], [31, 8], [18, 9], [26, 9]], h.s);
  },
  wolf_cut(g, h) {
    g.ell(23.5, 8, 10.5, 4.2, h.c);
    g.poly([[14, 9], [16, 14], [18, 10], [21, 13], [23, 10], [26, 13], [28, 10], [31, 14], [33, 9]], h.c);
    g.rect(13, 10, 2, 12, h.c); g.rect(33, 10, 2, 12, h.c);
    g.dots([[18, 6], [19, 6], [27, 6]], h.h);
  },
  undercut(g, h) {
    g.poly([[13, 9], [16, 3], [24, 1.5], [33, 3], [37, 8], [34, 11], [28, 9], [21, 9], [16, 11]], h.c);
    g.rect(13, 10, 2, 5, h.s); g.rect(33, 10, 2, 5, h.s);
    g.dots([[20, 3], [22, 3], [24, 2]], h.h);
  },
  space_buns(g, h) {
    g.rect(15, 6, 18, 5, h.c);
    g.ell(23.5, 7.5, 9.6, 3.6, h.c);
    g.dots([[17, 11], [21, 11], [25, 11], [29, 11]], h.s);
    g.rect(13, 10, 2, 8, h.c); g.rect(33, 10, 2, 8, h.c);
  },
  mohawk(g, h) {
    g.poly([[20, 10], [20, 4], [21, 0], [23, 3], [24, 0], [26, 3], [27, 1], [28, 4], [28, 10]], h.c);
    g.dots([[22, 4], [25, 4]], h.h);
    g.dots([[15, 9], [17, 8], [31, 8], [33, 9], [16, 11], [32, 11]], h.s);
  },
  short_curly(g, h) {
    g.ell(23.5, 8, 10.5, 4.4, h.c);
    g.dots([[14, 10], [17, 11], [20, 10], [23, 11], [26, 10], [29, 11], [32, 10]], h.c, 2);
    g.dots([[17, 7], [22, 6], [27, 7]], h.h);
  },
  shaved(g, h) {
    g.dots([[17, 8], [20, 7], [23, 7], [26, 7], [29, 8], [19, 9], [24, 9], [28, 9]], h.s);
  }
});

// ---------------------------------------------------------------- MORE OPTIONS
// Appends the extra choices to AVATAR_OPTIONS (idempotent; existing ids kept).
function extendAvatarOptions(opts) {
  const add = (list, items) => {
    if (!opts[list]) opts[list] = [];
    items.forEach(it => { if (!opts[list].some(o => o.id === it.id)) opts[list].push(it); });
  };
  add('eyeShapes', [
    { id: 'round', label: 'Yuvarlak', icon: '👀' },
    { id: 'doe', label: 'İri Ceylan', icon: '🥺' },
    { id: 'sparkle', label: 'Parıltılı Anime', icon: '✨' },
    { id: 'starry', label: 'Yıldızlı', icon: '🤩' },
    { id: 'sleepy', label: 'Uykulu', icon: '😪' },
    { id: 'cat', label: 'Kedi Gözü', icon: '🐱' },
    { id: 'sharp', label: 'Kararlı', icon: '😤' },
    { id: 'wink', label: 'Göz Kırpan', icon: '😉' },
    { id: 'happy', label: 'Mutlu Kapalı', icon: '😊' }
  ]);
  add('eyes', [
    { id: 'gray', label: 'Fırtına Grisi', hex: '#64748B' },
    { id: 'teal', label: 'Turkuaz', hex: '#0D9488' },
    { id: 'ruby', label: 'Yakut Kırmızı', hex: '#B91C1C' },
    { id: 'pink', label: 'Pembe Kuvars', hex: '#DB2777' },
    { id: 'gold', label: 'Altın', hex: '#CA8A04' },
    { id: 'ice', label: 'Buz Mavisi', hex: '#38BDF8' },
    { id: 'onyx', label: 'Oniks Siyah', hex: '#2A2433' }
  ]);
  add('hairStyles', [
    { id: 'long_straight', label: 'Uzun Düz' },
    { id: 'hime_cut', label: 'Hime Kesim' },
    { id: 'twin_tails', label: 'Çift Kuyruk' },
    { id: 'high_ponytail', label: 'Yüksek At Kuyruğu' },
    { id: 'side_braid', label: 'Yan Örgü' },
    { id: 'space_buns', label: 'Çift Topuz' },
    { id: 'wolf_cut', label: 'Kurt Kesim' },
    { id: 'short_curly', label: 'Kısa Kıvırcık' },
    { id: 'undercut', label: 'Undercut' },
    { id: 'buzz_cut', label: 'Asker Tıraşı' },
    { id: 'mohawk', label: 'Mohikan' },
    { id: 'shaved', label: 'Kazınmış' }
  ]);
  add('hairColors', [
    { id: 'honey', label: 'Bal Kahve', hex: '#B07A3A', shade: '#7A4E1E', hi: '#E0B070' },
    { id: 'copper', label: 'Bakır', hex: '#C25B2A', shade: '#7E3415', hi: '#F0915A' },
    { id: 'lavender', label: 'Lavanta', hex: '#9A7BD0', shade: '#5E4690', hi: '#CDB8F2' },
    { id: 'mint', label: 'Nane Yeşili', hex: '#5FB89A', shade: '#2F7A62', hi: '#A8E6CF' },
    { id: 'teal', label: 'Okyanus', hex: '#1F7A7A', shade: '#0E4545', hi: '#4FB8B8' },
    { id: 'wine', label: 'Şarap', hex: '#6E1E3A', shade: '#3A0A1C', hi: '#A8456A' },
    { id: 'ash', label: 'Kül Grisi', hex: '#6B6F7A', shade: '#3E4048', hi: '#A4A8B4' }
  ]);
  add('outfitStyles', [
    { id: 'overalls', label: 'Salopet' },
    { id: 'blazer', label: 'Okul Blazer' },
    { id: 'sailor', label: 'Denizci Yaka' },
    { id: 'flannel', label: 'Oduncu Gömlek' },
    { id: 'turtleneck', label: 'Balıkçı Yaka' },
    { id: 'cardigan', label: 'Hırka' },
    { id: 'raincoat', label: 'Yağmurluk' },
    { id: 'jersey', label: 'Forma' },
    { id: 'kimono', label: 'Kimono' },
    { id: 'pinafore', label: 'Jile Elbise' }
  ]);
  add('outfitColors', [
    { id: 'navy', label: 'Lacivert', hex: '#1E3A8A', accent: '#60A5FA' },
    { id: 'sky', label: 'Gök Mavisi', hex: '#0EA5E9', accent: '#BAE6FD' },
    { id: 'sun', label: 'Güneş Sarısı', hex: '#EAB308', accent: '#FEF08A' },
    { id: 'mint', label: 'Nane', hex: '#3FA88A', accent: '#A7F3D0' },
    { id: 'coral', label: 'Mercan', hex: '#F06A55', accent: '#FDBA9B' },
    { id: 'cocoa', label: 'Kakao', hex: '#7C4A2D', accent: '#D6A87A' },
    { id: 'black', label: 'Gece Siyahı', hex: '#2A2630', accent: '#8A8496' },
    { id: 'cream', label: 'Krem', hex: '#CDBB98', accent: '#8A6A44' }
  ]);
  add('glasses', [
    { id: 'sunglasses', label: 'Güneş Gözlüğü' },
    { id: 'heart', label: 'Kalp Gözlük' },
    { id: 'halfrim', label: 'Yarım Çerçeve' },
    { id: 'monocle', label: 'Monokl' }
  ]);
  add('headwear', [
    { id: 'bow', label: 'Fiyonk' },
    { id: 'flower_crown', label: 'Çiçek Taç' },
    { id: 'cap', label: 'Şapka (Kep)' },
    { id: 'beret', label: 'Bere (Ressam)' },
    { id: 'bunny_ears', label: 'Tavşan Kulaklı' },
    { id: 'witch_hat', label: 'Cadı Şapkası' },
    { id: 'hair_clips', label: 'Renkli Tokalar' },
    { id: 'bandana', label: 'Bandana' }
  ]);
  add('skins', [
    { id: 'porcelain_rose', label: 'Pembe Porselen', hex: '#F7D0C4', shadow: '#DDA898', outline: '#B07868' },
    { id: 'honey_tan', label: 'Bal Esmer', hex: '#D9A066', shadow: '#B57B44', outline: '#86542A' },
    { id: 'umber', label: 'Koyu Toprak', hex: '#7A4A32', shadow: '#5A3220', outline: '#3A1E10' }
  ]);
  return opts;
}
