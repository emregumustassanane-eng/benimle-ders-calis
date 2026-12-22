// =========================================================================
// PIXEL ROOM: the whole study room is ONE pixel-art canvas scene — wall,
// floor, window view, furniture, the avatar at the desk, the desk pet and
// the desk clock. Everything is customizable (paint, wallpaper, floor, rug,
// window view, curtains, desk, chair, wall decor, shelf, lights, floor
// items, desk item, desk clock) and purchasable with coins.
//
// Scene is ROOM_W art-pixels wide; height follows the container's aspect so
// it fills portrait phones and landscape tablets alike. Static parts are
// pre-rendered into layer canvases; each tick only composites the layers
// plus the animated bits (rain, avatar pose, pet frame, clock digits).
// =========================================================================
const ROOM_W = 160;
const ROOM_STATE_KEY = 'studyWithMe_room_v1';

// ---------------------------------------------------------------- CATALOG
const WALL_PAINTS = [
  { id: 'plum', name: 'Lo-Fi Mürdüm', price: 0, c: '#5e4b5a' },
  { id: 'mocha', name: 'Sütlü Kahve', price: 0, c: '#7a6352' },
  { id: 'navy', name: 'Gece Laciverti', price: 0, c: '#34405e' },
  { id: 'sage', name: 'Adaçayı', price: 120, c: '#6f8a6a' },
  { id: 'terracotta', name: 'Terakota', price: 120, c: '#a0614a' },
  { id: 'lavender', name: 'Lavanta', price: 150, c: '#7d6b93' },
  { id: 'rose', name: 'Gül Kurusu', price: 150, c: '#a1717a' },
  { id: 'mustard', name: 'Hardal', price: 180, c: '#a8843e' },
  { id: 'teal', name: 'Okyanus', price: 180, c: '#3f6f7a' },
  { id: 'charcoal', name: 'Kömür', price: 200, c: '#3b383f' },
  { id: 'cream', name: 'Kum Beji', price: 200, c: '#b9a283' },
  { id: 'mint', name: 'Nane', price: 220, c: '#6f9a8b' },
  { id: 'peach', name: 'Şeftali', price: 220, c: '#c08a6e' },
  { id: 'forest', name: 'Orman', price: 250, c: '#3f5a44' }
];

const WALLPAPERS = [
  { id: 'plain', name: 'Düz Boya', price: 0 },
  { id: 'stripes', name: 'Geniş Çizgili', price: 150 },
  { id: 'pinstripe', name: 'İnce Çizgili', price: 150 },
  { id: 'dots', name: 'Puantiyeli', price: 180 },
  { id: 'plaid', name: 'Ekose', price: 220 },
  { id: 'brick', name: 'Tuğla Duvar', price: 300 },
  { id: 'wainscot', name: 'Ahşap Lambri', price: 350 },
  { id: 'stars', name: 'Yıldızlı', price: 250 },
  { id: 'hearts', name: 'Kalpli', price: 250 },
  { id: 'flowers', name: 'Çiçekli', price: 280 },
  { id: 'waves', name: 'Dalgalı', price: 280 },
  { id: 'diamond', name: 'Baklava Desen', price: 300 }
];

const FLOORS = [
  { id: 'oak', name: 'Meşe Parke', price: 0, c: '#9a6a43', k: 'planks' },
  { id: 'walnut', name: 'Ceviz Parke', price: 150, c: '#5e3d2a', k: 'planks' },
  { id: 'herring', name: 'Balıksırtı', price: 300, c: '#a87a4d', k: 'herring' },
  { id: 'checker', name: 'Dama Karo', price: 250, c: '#3d3446', c2: '#a89a8a', k: 'checker' },
  { id: 'marble', name: 'Gri Mermer', price: 400, c: '#8f8a86', k: 'marble' },
  { id: 'carpet', name: 'Bej Halıfleks', price: 180, c: '#8c7a66', k: 'carpet' },
  { id: 'bluetile', name: 'Mavi Karo', price: 250, c: '#4a6a8a', c2: '#5d7d9c', k: 'tiles' },
  { id: 'terra', name: 'Terakota Karo', price: 250, c: '#a0573e', c2: '#b06648', k: 'tiles' },
  { id: 'bamboo', name: 'Bambu', price: 300, c: '#b39a5a', k: 'bamboo' },
  { id: 'concrete', name: 'Beton', price: 200, c: '#6a6662', k: 'carpet' }
];

const RUGS = [
  { id: 'none', name: 'Halı Yok', price: 0 },
  { id: 'round_beige', name: 'Yuvarlak Bej', price: 0, c: '#c9b48f', c2: '#a8926c', k: 'oval' },
  { id: 'kilim', name: 'Kilim', price: 300, c: '#a33f3a', c2: '#e0b45a', k: 'kilim' },
  { id: 'striped', name: 'Çizgili', price: 200, c: '#4f6d7a', c2: '#d9c9a8', k: 'striped' },
  { id: 'pink_fluffy', name: 'Pembe Peluş', price: 250, c: '#d991a6', c2: '#efb8c8', k: 'fluffy' },
  { id: 'green_oval', name: 'Yosun Oval', price: 200, c: '#6f8a5a', c2: '#8fa877', k: 'oval' },
  { id: 'blue_wave', name: 'Mavi Dalga', price: 250, c: '#3e5f8a', c2: '#7fa3c8', k: 'striped' },
  { id: 'fur', name: 'Beyaz Post', price: 350, c: '#d8d0c4', c2: '#ece6dc', k: 'fluffy' },
  { id: 'rainbow', name: 'Gökkuşağı', price: 450, c: '#c45a5a', c2: '#e0b45a', k: 'rainbow' }
];

const WINDOW_VIEWS = [
  { id: 'rain_night', name: 'Yağmurlu Gece', price: 0 },
  { id: 'sunny', name: 'Güneşli Gün', price: 0 },
  { id: 'sunset', name: 'Gün Batımı', price: 200 },
  { id: 'snow', name: 'Karlı Gece', price: 250 },
  { id: 'sakura', name: 'Sakura Baharı', price: 300 },
  { id: 'city', name: 'Şehir Işıkları', price: 300 },
  { id: 'stars', name: 'Yıldızlı Gök', price: 250 },
  { id: 'sea', name: 'Deniz Kıyısı', price: 350 },
  { id: 'autumn', name: 'Sonbahar', price: 300 }
];

const CURTAINS = [
  { id: 'none', name: 'Perde Yok', price: 0 },
  { id: 'cream', name: 'Krem', price: 0, c: '#d8c8a8' },
  { id: 'burgundy', name: 'Bordo', price: 150, c: '#7a2e3a' },
  { id: 'sage', name: 'Adaçayı', price: 150, c: '#7f9a72' },
  { id: 'lavender', name: 'Lavanta', price: 150, c: '#9a88b5' },
  { id: 'blue', name: 'Gece Mavisi', price: 150, c: '#3f5a8a' },
  { id: 'mustard', name: 'Hardal', price: 150, c: '#c49a3e' },
  { id: 'pink', name: 'Pudra', price: 180, c: '#d9a0aa' }
];

const DESKS = [
  { id: 'oak', name: 'Klasik Meşe', price: 0, c: '#a06b3f', k: 'table' },
  { id: 'walnut', name: 'Ceviz Çekmeceli', price: 250, c: '#6b4429', k: 'drawers' },
  { id: 'white', name: 'Krem Minimal', price: 200, c: '#d6c8b0', k: 'metal', leg: '#3a3440' },
  { id: 'pink', name: 'Pastel Pembe', price: 250, c: '#d99aa8', k: 'table' },
  { id: 'mint', name: 'Retro Mint', price: 250, c: '#7fb3a0', k: 'drawers' },
  { id: 'gaming', name: 'Oyuncu RGB', price: 600, c: '#2c2833', k: 'gaming' },
  { id: 'bamboo', name: 'Bambu', price: 300, c: '#b8994f', k: 'table' },
  { id: 'antique', name: 'Antika Çekmeceli', price: 700, c: '#7a4528', k: 'antique' },
  { id: 'industrial', name: 'Endüstriyel', price: 400, c: '#8a5f3a', k: 'metal', leg: '#24222a' },
  { id: 'lavender', name: 'Lavanta', price: 250, c: '#9a88b5', k: 'table' },
  { id: 'school', name: 'Okul Sırası', price: 200, c: '#b88a55', k: 'school', leg: '#4a6a8a' },
  { id: 'cherry', name: 'Kiraz Kırmızısı', price: 350, c: '#8e3b36', k: 'drawers' }
];

const CHAIRS = [
  { id: 'wood', name: 'Ahşap Sandalye', price: 0, c: '#8a5a36', k: 'slats' },
  { id: 'office', name: 'Ofis Koltuğu', price: 200, c: '#2f2c36', k: 'mesh' },
  { id: 'gaming', name: 'Oyuncu Koltuğu', price: 600, c: '#2a2630', c2: '#c43a4a', k: 'gaming' },
  { id: 'plush', name: 'Pembe Peluş', price: 350, c: '#d991a6', k: 'plush' },
  { id: 'velvet', name: 'Kadife Berjer', price: 500, c: '#3f6a4f', k: 'tufted' },
  { id: 'rattan', name: 'Hasır Rattan', price: 300, c: '#c49a5e', k: 'rattan' },
  { id: 'modern', name: 'Krem Modern', price: 250, c: '#d8ccb6', k: 'plush' },
  { id: 'cat', name: 'Kedi Kulaklı', price: 450, c: '#7d6b93', k: 'cat' },
  { id: 'blue_office', name: 'Mavi Ofis', price: 250, c: '#3f5a8a', k: 'mesh' },
  { id: 'leather', name: 'Deri Chester', price: 650, c: '#6b3a24', k: 'tufted' }
];

const WALL_DECORS = [
  { id: 'none', name: 'Boş Duvar', price: 0 },
  { id: 'mountain', name: 'Dağ Tablosu', price: 0 },
  { id: 'cat_poster', name: 'Kedi Posteri', price: 150 },
  { id: 'cork', name: 'Mantar Pano', price: 200 },
  { id: 'clock', name: 'Duvar Saati', price: 200 },
  { id: 'vinyl', name: 'Duvar Plağı', price: 250 },
  { id: 'map', name: 'Dünya Haritası', price: 300 },
  { id: 'mirror', name: 'Oval Ayna', price: 300 },
  { id: 'diploma', name: 'Diploma', price: 350 },
  { id: 'macrame', name: 'Makrome Askı', price: 300 },
  { id: 'neon_heart', name: 'Neon Kalp', price: 450 },
  { id: 'calendar', name: 'Takvim', price: 150 },
  { id: 'star_map', name: 'Yıldız Haritası', price: 400 }
];

const SHELVES = [
  { id: 'none', name: 'Raf Yok', price: 0 },
  { id: 'books', name: 'Kitap Rafı', price: 0 },
  { id: 'plants', name: 'Bitki Rafı', price: 200 },
  { id: 'mugs', name: 'Kupa Koleksiyonu', price: 200 },
  { id: 'figures', name: 'Figür & Kristal', price: 300 },
  { id: 'vinyls', name: 'Plak Rafı', price: 300 },
  { id: 'trophies', name: 'Kupa & Madalya', price: 400 }
];

const LIGHTS = [
  { id: 'none', name: 'Işık Yok', price: 0 },
  { id: 'warm', name: 'Sıcak Peri Işıkları', price: 0, cols: ['#ffd27a', '#ffc35a'] },
  { id: 'color', name: 'Renkli Işıklar', price: 200, cols: ['#ff7a7a', '#ffd27a', '#7ad9ff', '#9aff8a', '#d99aff'] },
  { id: 'pink', name: 'Pembe Işıklar', price: 200, cols: ['#ff9ac0', '#ffc2d8'] },
  { id: 'blue', name: 'Buz Mavisi', price: 200, cols: ['#8ad4ff', '#c2ecff'] },
  { id: 'stars', name: 'Yıldız Girlandı', price: 300, cols: ['#ffe27a'], star: true }
];

const FLOOR_LEFT = [
  { id: 'none', name: 'Boş', price: 0 },
  { id: 'monstera', name: 'Monstera', price: 0 },
  { id: 'floor_lamp', name: 'Lambader', price: 250 },
  { id: 'guitar', name: 'Gitar', price: 350 },
  { id: 'bookcase', name: 'Kitaplık', price: 400 },
  { id: 'cactus', name: 'Kaktüs', price: 150 },
  { id: 'palm', name: 'Palmiye', price: 250 },
  { id: 'snake_plant', name: 'Paşa Kılıcı', price: 200 },
  { id: 'easel', name: 'Resim Şövalesi', price: 400 }
];

const FLOOR_RIGHT = [
  { id: 'none', name: 'Boş', price: 0 },
  { id: 'record_player', name: 'Pikap Sehpası', price: 450 },
  { id: 'globe', name: 'Dünya Küresi', price: 300 },
  { id: 'pouf', name: 'Puf', price: 200 },
  { id: 'paper_bin', name: 'Kağıt Sepeti', price: 0 },
  { id: 'ficus', name: 'Fikus', price: 250 },
  { id: 'book_stack', name: 'Kitap Yığını', price: 150 },
  { id: 'aquarium', name: 'Akvaryum', price: 600 },
  { id: 'backpack', name: 'Okul Çantası', price: 150 }
];

const DESK_ITEMS = [
  { id: 'none', name: 'Boş', price: 0 },
  { id: 'lamp', name: 'Masa Lambası', price: 0, glow: true },
  { id: 'pencil_cup', name: 'Kalemlik', price: 0 },
  { id: 'mini_cactus', name: 'Mini Kaktüs', price: 100 },
  { id: 'books', name: 'Kitap Yığını', price: 120 },
  { id: 'candle', name: 'Mum', price: 150, glow: true },
  { id: 'lava_lamp', name: 'Lav Lambası', price: 350, glow: true },
  { id: 'hourglass', name: 'Kum Saati', price: 200 },
  { id: 'succulent', name: 'Sukulent', price: 120 },
  { id: 'globe_lamp', name: 'Ay Lambası', price: 400, glow: true }
];

const COMPUTERS = [
  { id: 'none', name: 'Boş', price: 0 },
  { id: 'laptop', name: 'Dizüstü Bilgisayar', price: 0, c: '#b9bec8', s: '#8fd3f4' },
  { id: 'laptop_pink', name: 'Pembe Dizüstü', price: 200, c: '#f0a9bf', s: '#ffe3ec' },
  { id: 'retro', name: 'Retro Bilgisayar', price: 300, c: '#d9cba8', s: '#6fe08a' },
  { id: 'gamer', name: 'Oyuncu Bilgisayarı', price: 450, c: '#33303f', s: '#c58aff' }
];

const CEILING_ITEMS = [
  { id: 'none', name: 'Boş Tavan', price: 0 },
  { id: 'pendant', name: 'Sarkıt Lamba', price: 0, glow: true },
  { id: 'paper_lantern', name: 'Kağıt Fener', price: 200, glow: true },
  { id: 'hanging_plant', name: 'Asma Saksı', price: 250 },
  { id: 'disco', name: 'Disko Topu', price: 400 },
  { id: 'paper_stars', name: 'Kağıt Yıldızlar', price: 250 },
  { id: 'moon_mobile', name: 'Ay & Bulut Dönencesi', price: 350 }
];

function deskClockCatalog() {
  if (typeof DESK_CLOCK_STYLES !== 'undefined' && DESK_CLOCK_STYLES.length) {
    return DESK_CLOCK_STYLES.map(c => ({ id: c.id, name: (c.type === 'analog' ? '🕰️ ' : '🔢 ') + c.name, price: c.price, type: c.type }));
  }
  return [{ id: 'basic', name: 'Basit Dijital', price: 0, type: 'digital' }];
}

const ROOM_CATEGORIES = [
  { key: 'wallPaint', label: 'Duvar Boyası', icon: '🎨', items: () => WALL_PAINTS },
  { key: 'wallpaper', label: 'Duvar Deseni', icon: '🧱', items: () => WALLPAPERS },
  { key: 'floor', label: 'Zemin', icon: '🪵', items: () => FLOORS },
  { key: 'rug', label: 'Halı', icon: '🟫', items: () => RUGS },
  { key: 'desk', label: 'Masa', icon: '🪑', items: () => DESKS },
  { key: 'chair', label: 'Sandalye', icon: '💺', items: () => CHAIRS },
  { key: 'clock', label: 'Masa Saati', icon: '⏰', items: deskClockCatalog },
  { key: 'deskItem', label: 'Masa Objesi', icon: '💡', items: () => DESK_ITEMS },
  { key: 'computer', label: 'Bilgisayar', icon: '💻', items: () => COMPUTERS },
  { key: 'window', label: 'Pencere Manzarası', icon: '🪟', items: () => WINDOW_VIEWS },
  { key: 'curtain', label: 'Perde', icon: '🎀', items: () => CURTAINS },
  { key: 'wallDecor', label: 'Duvar Süsü', icon: '🖼️', items: () => WALL_DECORS },
  { key: 'shelf', label: 'Raf', icon: '📚', items: () => SHELVES },
  { key: 'lights', label: 'Işıklar', icon: '✨', items: () => LIGHTS },
  { key: 'ceiling', label: 'Tavan', icon: '🏮', items: () => CEILING_ITEMS },
  { key: 'floorLeft', label: 'Sol Köşe', icon: '🪴', items: () => FLOOR_LEFT },
  { key: 'floorRight', label: 'Sağ Köşe', icon: '🌍', items: () => FLOOR_RIGHT }
];

let roomState = {
  wallPaint: 'plum', wallpaper: 'plain', floor: 'oak', rug: 'round_beige', window: 'rain_night',
  curtain: 'cream', desk: 'oak', chair: 'wood', clock: null, deskItem: 'lamp', computer: 'laptop', wallDecor: 'mountain',
  shelf: 'books', lights: 'warm', ceiling: 'pendant', floorLeft: 'monstera', floorRight: 'paper_bin', owned: []
};

function roomItem(catKey, id) {
  const cat = ROOM_CATEGORIES.find(c => c.key === catKey);
  const list = cat ? cat.items() : [];
  return list.find(i => i.id === id) || list[0];
}

function roomOwns(catKey, item) {
  return !item || item.price === 0 || roomState.owned.includes(catKey + ':' + item.id);
}

function loadRoomState() {
  try {
    const saved = JSON.parse(localStorage.getItem(ROOM_STATE_KEY) || 'null');
    if (saved) roomState = { ...roomState, ...saved };
  } catch (e) {}
  if (!roomState.clock) roomState.clock = deskClockCatalog()[0].id;
}

function saveRoomState() {
  try { localStorage.setItem(ROOM_STATE_KEY, JSON.stringify(roomState)); } catch (e) {}
}

// ---------------------------------------------------------------- HELPERS
function rr(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }

// Deterministic pseudo-random (so patterns don't shimmer between redraws).
function roomRand(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// Rooms taller than ROOM_BASE_MAX don't stretch the wall: the extra height
// becomes a visible ceiling on top and more floor in front of the desk, so
// the room feels cosy (not a tall empty wall) on portrait phones.
const ROOM_BASE_MAX = 184;

function roomLayout(H) {
  const excess = Math.max(0, H - ROOM_BASE_MAX);
  const ceil = Math.min(56, Math.round(excess * 0.5));
  const front = excess - ceil;
  const deskY = H - 32 - front;
  const extra = Math.max(0, Math.min(40, deskY - 74 - 28 - ceil));
  const winTop = Math.max(ceil + 5, deskY - 74 - extra);
  return {
    H, deskY, floorTop: deskY - 8, extra, ceil, front,
    itemBase: deskY + 31,
    rugY: front >= 16 ? deskY + 32 + Math.round((front - 14) / 2) : H - 14,
    win: { x: 6, y: winTop, w: 46, h: deskY - 30 - winTop },
    decorBottom: deskY - 46 - Math.round(extra * 0.45),
    shelfY: deskY - 50 - Math.round(extra * 0.55),
    lightsY: Math.max(ceil + 2, winTop - 12),
    ceilingLen: Math.max(4, winTop - 6 - ceil),
    avatar: { x: 56, y: deskY - AV_DESK_ROW },
    pet: { x: 30, y: deskY - 28 },
    clock: { cx: 128, baseY: deskY + 3 }
  };
}

// ---------------------------------------------------------------- WALL & FLOOR
function drawWall(ctx, L) {
  const paint = roomItem('wallPaint', roomState.wallPaint).c;
  const dk = pxShade(paint, -0.1), lt = pxShade(paint, 0.07), dk2 = pxShade(paint, -0.2);
  const H = L.floorTop;
  rr(ctx, 0, 0, ROOM_W, H, paint);
  switch (roomState.wallpaper) {
    case 'stripes':
      for (let x = 0; x < ROOM_W; x += 10) rr(ctx, x, 0, 5, H, dk);
      break;
    case 'pinstripe':
      for (let x = 3; x < ROOM_W; x += 7) rr(ctx, x, 0, 1, H, dk);
      break;
    case 'dots':
      for (let y = 3; y < H; y += 8) for (let x = (y % 16 ? 6 : 2); x < ROOM_W; x += 8) rr(ctx, x, y, 2, 2, lt);
      break;
    case 'plaid':
      for (let x = 0; x < ROOM_W; x += 16) rr(ctx, x, 0, 4, H, dk);
      for (let y = 0; y < H; y += 16) rr(ctx, 0, y, ROOM_W, 4, dk);
      for (let x = 8; x < ROOM_W; x += 16) rr(ctx, x, 0, 1, H, lt);
      break;
    case 'brick':
      for (let y = 0, row = 0; y < H; y += 6, row++) {
        rr(ctx, 0, y + 5, ROOM_W, 1, dk2);
        for (let x = (row % 2) * 6; x < ROOM_W; x += 12) rr(ctx, x, y, 1, 5, dk2);
        for (let x = (row % 2) * 6 + 2; x < ROOM_W; x += 24) rr(ctx, x, y + 1, 4, 1, lt);
      }
      break;
    case 'wainscot': {
      const top = L.deskY - 22;
      const wood = '#6b4a32';
      rr(ctx, 0, top, ROOM_W, H - top, wood);
      rr(ctx, 0, top, ROOM_W, 2, pxShade(wood, 0.2));
      rr(ctx, 0, top + 2, ROOM_W, 1, pxShade(wood, -0.3));
      for (let x = 4; x < ROOM_W; x += 16) {
        rr(ctx, x, top + 6, 12, H - top - 9, pxShade(wood, -0.12));
        rr(ctx, x, top + 6, 12, 1, pxShade(wood, -0.3));
      }
      break;
    }
    case 'stars':
      for (let i = 0; i < 60; i++) {
        const x = Math.floor(roomRand(i) * ROOM_W), y = Math.floor(roomRand(i + 99) * H);
        rr(ctx, x, y - 1, 1, 3, lt); rr(ctx, x - 1, y, 3, 1, lt);
      }
      break;
    case 'hearts':
      for (let y = 4, r = 0; y < H; y += 12, r++) for (let x = (r % 2) * 8 + 3; x < ROOM_W; x += 16) {
        rr(ctx, x, y, 2, 1, lt); rr(ctx, x + 3, y, 2, 1, lt); rr(ctx, x, y + 1, 5, 1, lt); rr(ctx, x + 1, y + 2, 3, 1, lt); rr(ctx, x + 2, y + 3, 1, 1, lt);
      }
      break;
    case 'flowers':
      for (let y = 5, r = 0; y < H; y += 11, r++) for (let x = (r % 2) * 7 + 3; x < ROOM_W; x += 14) {
        rr(ctx, x, y - 1, 1, 3, lt); rr(ctx, x - 1, y, 3, 1, lt); rr(ctx, x, y, 1, 1, pxShade(paint, 0.35));
        rr(ctx, x + 2, y + 2, 1, 2, dk);
      }
      break;
    case 'waves':
      for (let y = 4; y < H; y += 8) for (let x = 0; x < ROOM_W; x++) rr(ctx, x, y + Math.round(Math.sin(x / 3) * 1.5), 1, 1, dk);
      break;
    case 'diamond':
      for (let y = 0; y < H; y++) for (let x = 0; x < ROOM_W; x++) {
        if ((x + y) % 12 === 0 || (x - y + 1200) % 12 === 0) rr(ctx, x, y, 1, 1, dk);
      }
      break;
  }
  // Soft vertical shading toward the corners for depth
  ctx.globalAlpha = 0.12;
  rr(ctx, 0, 0, 6, H, '#000'); rr(ctx, ROOM_W - 6, 0, 6, H, '#000');
  ctx.globalAlpha = 1;
  // Baseboard
  rr(ctx, 0, H - 3, ROOM_W, 3, pxShade(paint, -0.45));
  rr(ctx, 0, H - 3, ROOM_W, 1, pxShade(paint, -0.25));
}

function drawCeiling(ctx, L) {
  if (!L.ceil) return;
  const paint = roomItem('wallPaint', roomState.wallPaint).c;
  const base = '#3a2c28', beam = '#2c211e', top = L.ceil;
  rr(ctx, 0, 0, ROOM_W, top, base);
  // Wooden boards converging toward the room's vanishing point
  for (let y = 0; y < top; y++) {
    const t = y / top;
    for (let i = -7; i <= 7; i++) {
      const x = Math.round(80 + i * 34 + (i * 18 - i * 34) * t);
      if (x >= 0 && x < ROOM_W) rr(ctx, x, y, 1, 1, beam);
    }
  }
  for (let y = 4, step = 4; y < top - 4; y += step, step += 2) rr(ctx, 0, y, ROOM_W, 1, pxShade(base, -0.12));
  // Crown molding where the ceiling meets the wall
  rr(ctx, 0, top - 4, ROOM_W, 4, pxShade(paint, 0.22));
  rr(ctx, 0, top - 4, ROOM_W, 1, pxShade(paint, 0.35));
  rr(ctx, 0, top - 1, ROOM_W, 1, pxShade(paint, -0.35));
  ctx.globalAlpha = 0.2;
  rr(ctx, 0, top, ROOM_W, 3, '#000');
  ctx.globalAlpha = 1;
}

function drawFloor(ctx, L) {
  const f = roomItem('floor', roomState.floor);
  const top = L.floorTop, H = L.H, c = f.c;
  const dk = pxShade(c, -0.18), lt = pxShade(c, 0.1);
  rr(ctx, 0, top, ROOM_W, H - top, c);
  if (f.k === 'planks' || f.k === 'bamboo') {
    const step = f.k === 'bamboo' ? 3 : 5;
    for (let y = top + step - 1, r = 0; y < H; y += step, r++) {
      rr(ctx, 0, y, ROOM_W, 1, dk);
      if (f.k === 'planks') for (let x = (r * 23) % 40; x < ROOM_W; x += 40) rr(ctx, x, y - step + 1, 1, step - 1, dk);
      rr(ctx, 0, y - step + 1, ROOM_W, 1, lt);
    }
  } else if (f.k === 'herring') {
    for (let y = top; y < H; y++) for (let x = 0; x < ROOM_W; x++) {
      const v = (Math.floor((x + y) / 4) + Math.floor((x - y + 400) / 8)) % 2;
      if (((x + y) % 4 === 0 && v) || ((x - y + 400) % 8 === 0 && !v)) rr(ctx, x, y, 1, 1, dk);
    }
  } else if (f.k === 'checker' || f.k === 'tiles') {
    const s = f.k === 'checker' ? 8 : 6;
    for (let y = top; y < H; y += s) for (let x = 0; x < ROOM_W; x += s) {
      if (f.k === 'checker') { if ((x / s + (y - top) / s) % 2 === 0) rr(ctx, x, y, s, s, f.c2); }
      else { rr(ctx, x, y, s - 1, s - 1, ((x + y) / s) % 3 === 0 ? f.c2 : c); rr(ctx, x + s - 1, y, 1, s, dk); rr(ctx, x, y + s - 1, s, 1, dk); }
    }
  } else if (f.k === 'marble') {
    for (let y = top; y < H; y += 10) rr(ctx, 0, y, ROOM_W, 1, dk);
    for (let x = 0; x < ROOM_W; x += 14) rr(ctx, x, top, 1, H - top, dk);
    for (let i = 0; i < 30; i++) {
      const x = Math.floor(roomRand(i * 3) * ROOM_W), y = top + Math.floor(roomRand(i * 7) * (H - top));
      rr(ctx, x, y, 3, 1, lt); rr(ctx, x + 3, y + 1, 2, 1, lt);
    }
  } else {
    for (let i = 0; i < 260; i++) {
      const x = Math.floor(roomRand(i) * ROOM_W), y = top + Math.floor(roomRand(i + 500) * (H - top));
      rr(ctx, x, y, 1, 1, i % 2 ? dk : lt);
    }
  }
  // Wall shadow onto the floor
  ctx.globalAlpha = 0.25;
  rr(ctx, 0, top, ROOM_W, 2, '#000');
  ctx.globalAlpha = 1;
}

function rugSprite(rug) {
  return pxSprite('rug|' + rug.id, 76, 13, g => {
    if (rug.k === 'oval' || rug.k === 'fluffy') {
      g.ell(38, 6.5, 37, 6, rug.c);
      g.ell(38, 6.5, 31, 4, rug.c2);
      g.ell(38, 6.5, 24, 2.6, rug.c);
      if (rug.k === 'fluffy') for (let x = 4; x < 72; x += 3) g.set(x, x % 2 ? 1 : 11, rug.c2);
    } else if (rug.k === 'rainbow') {
      const cols = ['#c45a5a', '#e0904a', '#e0c45a', '#6fa86a', '#4f7fae', '#8a6aa8'];
      cols.forEach((col, i) => g.rect(2, 1 + i * 2, 72, 2, col));
    } else {
      g.rect(2, 1, 72, 11, rug.c);
      if (rug.k === 'striped') for (let y = 3; y < 11; y += 3) g.rect(4, y, 68, 1, rug.c2);
      else {
        g.rect(4, 3, 68, 7, pxShade(rug.c, -0.15));
        for (let x = 8; x < 70; x += 10) g.poly([[x, 6.5], [x + 4, 3.5], [x + 8, 6.5], [x + 4, 9.5]], rug.c2);
      }
      for (let x = 2; x < 74; x += 2) { g.set(x, 0, rug.c2); g.set(x, 12, rug.c2); }
    }
  }, [rug.c]);
}

// ---------------------------------------------------------------- WINDOW
function drawWindowViewStatic(ctx, r, viewId) {
  const band = (cols) => {
    const h = Math.ceil(r.h / cols.length);
    cols.forEach((c, i) => rr(ctx, r.x, r.y + i * h, r.w, h, c));
  };
  const bottom = r.y + r.h;
  const hills = (col, base, amp, seed) => {
    for (let x = 0; x < r.w; x++) {
      const hgt = Math.round(base + Math.sin((x + seed) / 5) * amp + Math.sin((x + seed) / 2.3) * amp * 0.4);
      rr(ctx, r.x + x, bottom - hgt, 1, hgt, col);
    }
  };
  const buildings = (col, lit, seed) => {
    for (let x = 0, i = seed; x < r.w; i++) {
      const bw = 5 + Math.floor(roomRand(i) * 6), bh = 8 + Math.floor(roomRand(i + 9) * 16);
      rr(ctx, r.x + x, bottom - bh, bw, bh, col);
      if (lit) for (let wy = bottom - bh + 2; wy < bottom - 2; wy += 3) for (let wx = r.x + x + 1; wx < r.x + x + bw - 1; wx += 2) {
        if (roomRand(wx * 7 + wy) > 0.55) rr(ctx, wx, wy, 1, 1, lit);
      }
      x += bw + 1;
    }
  };
  switch (viewId) {
    case 'sunny':
      band(['#7ec0ee', '#8fcbf0', '#a2d5f2', '#b8e0f4']);
      rr(ctx, r.x + r.w - 10, r.y + 4, 5, 5, '#ffe27a');
      hills('#6fa86a', 7, 2, 3); hills('#4f8a4f', 4, 1.5, 11);
      break;
    case 'sunset':
      band(['#4a3a6a', '#8a4a6a', '#d0685a', '#e8945a', '#f2b866']);
      for (let i = -5; i <= 5; i++) rr(ctx, r.x + r.w / 2 + i, bottom - 9 - Math.round(Math.sqrt(25 - i * i)), 1, Math.round(Math.sqrt(25 - i * i)), '#ffd27a');
      hills('#3a2a3a', 6, 2, 5);
      break;
    case 'snow':
      band(['#1e2440', '#26304e', '#2e3a5a']);
      hills('#d8dee8', 6, 1.5, 2);
      buildings('#3a3a52', '#ffd27a', 40);
      hills('#e8eef5', 3, 0.8, 9);
      break;
    case 'sakura':
      band(['#a8c8e8', '#bcd6ee', '#d0e2f2']);
      hills('#8ab87a', 5, 1.5, 4);
      rr(ctx, r.x + 6, r.y + 10, 2, r.h - 10, '#5a3a2e');
      for (let i = 0; i < 40; i++) {
        const x = r.x + Math.floor(roomRand(i) * 22), y = r.y + 2 + Math.floor(roomRand(i + 40) * 16);
        rr(ctx, x, y, 3, 2, i % 3 ? '#f2a8c0' : '#f8c8d8');
      }
      break;
    case 'city':
      band(['#1a1530', '#261c40', '#3a2450']);
      rr(ctx, r.x + 6, r.y + 5, 3, 3, '#e8e0c8');
      buildings('#2a2340', '#6a5a8a', 3);
      buildings('#14101e', '#ffd27a', 17);
      break;
    case 'stars':
      band(['#0e1024', '#141838', '#1c2048']);
      rr(ctx, r.x + r.w - 12, r.y + 5, 4, 5, '#f2ecd0'); rr(ctx, r.x + r.w - 11, r.y + 5, 3, 4, '#141838');
      hills('#0a0a14', 4, 1.2, 7);
      break;
    case 'sea':
      band(['#88c4ea', '#a4d4f0', '#c8e4f4']);
      rr(ctx, r.x, bottom - 12, r.w, 12, '#3a7aa8');
      rr(ctx, r.x, bottom - 12, r.w, 1, '#8ac4e8');
      rr(ctx, r.x, bottom - 3, r.w, 3, '#e8d4a0');
      rr(ctx, r.x + 8, r.y + 6, 6, 2, '#ffffff'); rr(ctx, r.x + 10, r.y + 5, 3, 1, '#ffffff');
      break;
    case 'autumn':
      band(['#c8a878', '#d8b888', '#e4c898']);
      hills('#8a5a2e', 5, 1.5, 2);
      rr(ctx, r.x + r.w - 12, r.y + 12, 2, r.h - 12, '#4a2e1e');
      for (let i = 0; i < 40; i++) {
        const x = r.x + r.w - 22 + Math.floor(roomRand(i + 3) * 22), y = r.y + 2 + Math.floor(roomRand(i + 70) * 16);
        rr(ctx, x, y, 3, 2, ['#c8562e', '#e08a3a', '#b0402a'][i % 3]);
      }
      break;
    default: // rain_night
      band(['#1a2238', '#202a44', '#283450']);
      buildings('#151b2c', '#e8b860', 11);
  }
}

function drawWindowParticles(ctx, r, viewId, tick) {
  ctx.save();
  ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
  if (viewId === 'rain_night') {
    for (let i = 0; i < 16; i++) {
      const x = r.x + (i * 37 + tick * 2) % r.w, y = r.y + (i * 53 + tick * 6) % r.h;
      rr(ctx, x, y, 1, 2, '#7f97c0'); rr(ctx, x - 1, y + 2, 1, 2, '#7f97c0');
    }
  } else if (viewId === 'snow') {
    for (let i = 0; i < 18; i++) {
      const x = r.x + (i * 41 + Math.round(Math.sin((tick + i * 5) / 4) * 2) + 400) % r.w, y = r.y + (i * 29 + tick) % r.h;
      rr(ctx, x, y, 1, 1, '#eef3fa');
    }
  } else if (viewId === 'stars' || viewId === 'city') {
    for (let i = 0; i < 18; i++) {
      const x = r.x + Math.floor(roomRand(i + 300) * r.w), y = r.y + Math.floor(roomRand(i + 600) * r.h * 0.5);
      if ((i + tick) % 6 !== 0) rr(ctx, x, y, 1, 1, (i + tick) % 9 === 0 ? '#ffffff' : '#c8c8e8');
    }
  } else if (viewId === 'sakura' || viewId === 'autumn') {
    const col = viewId === 'sakura' ? '#f8c0d4' : '#d8702e';
    for (let i = 0; i < 7; i++) {
      const x = r.x + (i * 23 + 400 - Math.floor(tick * 0.7)) % r.w, y = r.y + (i * 31 + Math.floor(tick * 0.8)) % r.h;
      rr(ctx, x, y, 2, 1, col);
    }
  } else if (viewId === 'sea') {
    for (let i = 0; i < 8; i++) {
      const x = r.x + (i * 13 + tick) % r.w, y = r.y + r.h - 11 + (i % 3) * 3;
      rr(ctx, x, y, 3, 1, '#a8d8f4');
    }
  } else if (viewId === 'sunny') {
    const off = Math.floor(tick / 3);
    [[4, 6], [26, 3], [44, 9]].forEach(([cx, cy]) => {
      const x = r.x + ((cx + off) % (r.w + 16)) - 8;
      rr(ctx, x, r.y + cy, 9, 2, '#ffffff'); rr(ctx, x + 2, r.y + cy - 1, 5, 1, '#ffffff');
    });
  }
  ctx.restore();
}

function windowFrameSprite(r) {
  return pxSprite('winframe|' + r.w + 'x' + r.h, r.w, r.h, g => {
    const fc = '#e2d3b5';
    g.rect(0, 0, r.w, 3, fc); g.rect(0, r.h - 4, r.w, 4, fc);
    g.rect(0, 0, 3, r.h, fc); g.rect(r.w - 3, 0, 3, r.h, fc);
    g.rect(Math.floor(r.w / 2) - 1, 0, 2, r.h, fc);
    g.rect(0, Math.floor(r.h / 2) - 1, r.w, 2, fc);
    g.rect(-1, r.h - 3, r.w + 2, 3, pxShade(fc, -0.1));
  }, ['#e2d3b5']);
}

function curtainSprite(cur, h) {
  return pxSprite('curtain|' + cur.id + '|' + h, 58, h + 4, g => {
    const c = cur.c, dk = pxShade(c, -0.18);
    g.rect(0, 0, 58, 2, '#5a3a2e');
    g.poly([[1, 2], [12, 2], [9, h * 0.55], [12, h + 2], [2, h + 2]], c);
    g.poly([[57, 2], [46, 2], [49, h * 0.55], [46, h + 2], [56, h + 2]], c);
    [4, 8].forEach(x => g.rect(x, 3, 1, h - 2, dk));
    [50, 54].forEach(x => g.rect(x, 3, 1, h - 2, dk));
    g.rect(7, Math.floor(h * 0.55), 6, 2, pxShade(c, 0.25)); g.rect(45, Math.floor(h * 0.55), 6, 2, pxShade(c, 0.25));
  }, [cur.c]);
}

// ---------------------------------------------------------------- FURNITURE SPRITES
function chairSprite(ch) {
  return pxSprite('chair|' + ch.id, 44, 46, g => {
    const c = ch.c, lt = pxShade(c, 0.15), dk = pxShade(c, -0.2);
    const top = ch.k === 'gaming' ? 0 : 8;
    if (ch.k === 'plush' || ch.k === 'cat') {
      g.ell(22, 18, 19, 12, c); g.rect(3, 18, 38, 28, c);
      g.ell(22, 16, 13, 6, lt);
      if (ch.k === 'cat') { g.poly([[5, 12], [6, 2], [13, 8]], c); g.poly([[39, 12], [38, 2], [31, 8]], c); g.poly([[7, 9], [7, 5], [10, 8]], '#f4a3b4'); g.poly([[37, 9], [37, 5], [34, 8]], '#f4a3b4'); }
    } else if (ch.k === 'gaming') {
      g.poly([[8, 2], [36, 2], [40, 12], [40, 46], [4, 46], [4, 12]], c);
      g.poly([[1, 18], [7, 14], [7, 46], [1, 46]], ch.c2); g.poly([[43, 18], [37, 14], [37, 46], [43, 46]], ch.c2);
      g.rect(14, 2, 4, 44, ch.c2); g.rect(26, 2, 4, 44, ch.c2);
      g.rect(15, 6, 14, 6, pxShade(c, 0.3));
    } else {
      g.ell(22, top + 6, 19, 6, c); g.rect(3, top + 6, 38, 46 - top - 6, c);
      if (ch.k === 'slats') { for (let x = 9; x < 38; x += 7) g.rect(x, top + 6, 2, 38 - top, dk); g.rect(3, top + 4, 38, 2, lt); }
      if (ch.k === 'mesh') for (let y = top + 4; y < 46; y += 3) for (let x = 6 + (y % 2); x < 38; x += 3) g.set(x, y, lt);
      if (ch.k === 'tufted') for (let y = top + 6; y < 44; y += 6) for (let x = 8 + (y % 12 ? 3 : 0); x < 38; x += 6) g.set(x, y, dk);
      if (ch.k === 'rattan') for (let y = top + 3; y < 46; y++) for (let x = 5; x < 40; x++) if ((x + y) % 4 === 0 || (x - y + 400) % 4 === 0) g.set(x, y, dk);
    }
  }, [ch.c]);
}

function deskSprites(desk) {
  // Desk is drawn as a full-width foreground sprite (top + apron + legs).
  const key = 'desk|' + desk.id;
  return pxSprite(key, 124, 34, g => {
    const c = desk.c, lt = pxShade(c, 0.18), dk = pxShade(c, -0.22), leg = desk.leg || dk;
    // Back panel (hides the avatar's legs)
    g.rect(6, 8, 112, 10, pxShade(c, -0.5));
    // Top surface (4px deep) + front edge
    g.rect(0, 0, 124, 4, c); g.rect(0, 0, 124, 1, lt);
    g.rect(0, 4, 124, 2, dk);
    if (desk.k === 'gaming') {
      g.rect(2, 6, 120, 3, '#1e1b24');
      const rgb = ['#ff5a7a', '#ffb45a', '#ffe45a', '#5aff9a', '#5ad4ff', '#a05aff'];
      for (let x = 4; x < 120; x++) g.set(x, 7, rgb[Math.floor(x / 20) % rgb.length]);
      g.poly([[6, 9], [12, 9], [8, 34], [2, 34]], '#1e1b24'); g.poly([[118, 9], [112, 9], [116, 34], [122, 34]], '#1e1b24');
    } else if (desk.k === 'metal' || desk.k === 'school') {
      g.rect(3, 6, 2, 28, leg); g.rect(119, 6, 2, 28, leg);
      g.rect(3, 26, 118, 1, leg);
      if (desk.k === 'school') { g.rect(10, 6, 104, 1, leg); g.rect(30, 12, 64, 5, pxShade(c, -0.35)); g.rect(32, 13, 6, 3, '#c45a5a'); g.rect(40, 13, 5, 3, '#4f7fae'); }
    } else {
      g.rect(2, 6, 120, 4, c); g.rect(2, 9, 120, 1, dk);
      g.rect(2, 10, 5, 24, c); g.rect(117, 10, 5, 24, c);
      if (desk.k === 'antique') {
        for (let x = 10; x < 116; x += 12) g.ell(x + 6, 10, 5, 1.6, c);
        g.ell(4.5, 22, 3.6, 3, c); g.ell(119.5, 22, 3.6, 3, c);
        g.rect(58, 7, 8, 1, '#d4a72c');
      }
      if (desk.k === 'drawers' || desk.k === 'antique') {
        g.rect(92, 10, 28, 24, c);
        [12, 19, 26].forEach(y => { g.rect(93, y + 5, 26, 1, dk); g.rect(104, y + 1, 4, 1, desk.k === 'antique' ? '#d4a72c' : lt); });
      }
    }
  }, [desk.c]);
}

const DECOR_DRAW = {
  mountain(g) {
    g.rect(0, 0, 30, 22, '#8a5a36'); g.rect(2, 2, 26, 18, '#a8c8e0');
    g.poly([[2, 20], [11, 7], [17, 14], [21, 9], [28, 20]], '#5a6a8a');
    g.poly([[9, 10], [11, 7], [13, 10]], '#eef3fa');
    g.rect(2, 17, 26, 3, '#5f8a5a'); g.rect(22, 4, 3, 3, '#ffe27a');
  },
  cat_poster(g) {
    g.rect(0, 0, 22, 28, '#e0b45a');
    g.ell(11, 15, 7, 6, '#3b3048'); g.poly([[4, 12], [5, 5], [9, 10]], '#3b3048'); g.poly([[18, 12], [17, 5], [13, 10]], '#3b3048');
    g.rect(7, 14, 2, 2, '#ffe27a'); g.rect(13, 14, 2, 2, '#ffe27a');
    g.rect(3, 23, 16, 2, '#a33f3a');
    g.dots([[1, 1], [20, 1]], '#c43a4a');
  },
  cork(g) {
    g.rect(0, 0, 34, 22, '#7a5236'); g.rect(2, 2, 30, 18, '#c49a6a');
    [['#f2e27a', 4, 4], ['#f4a3b4', 13, 7], ['#8ad4ff', 22, 4], ['#9aff8a', 7, 12], ['#ffffff', 19, 12]].forEach(([c, x, y]) => {
      g.rect(x, y, 7, 6, c); g.set(x + 3, y, '#c43a4a');
    });
  },
  clock(g) {
    g.ell(12, 12, 11, 11, '#5a3a2e'); g.ell(12, 12, 9, 9, '#efe3cc');
    [[12, 4], [12, 19], [4, 12], [19, 12]].forEach(([x, y]) => g.set(x, y, '#3b3048'));
    g.line(12, 12, 12, 6, '#3b3048'); g.line(12, 12, 16, 12, '#3b3048'); g.set(12, 12, '#c43a4a');
  },
  vinyl(g) {
    g.ell(12, 12, 11, 11, '#1e1b24');
    g.ell(12, 12, 8, 8, '#2c2833'); g.ell(12, 12, 5, 5, '#1e1b24');
    g.ell(12, 12, 3, 3, '#c45a5a'); g.set(12, 12, '#1e1b24');
    g.dots([[6, 6], [7, 5]], '#4a4552');
  },
  map(g) {
    g.rect(0, 0, 36, 22, '#5a3a2e'); g.rect(2, 2, 32, 18, '#5a8ab0');
    g.poly([[5, 5], [12, 4], [13, 9], [9, 13], [6, 10]], '#8ab87a');
    g.poly([[10, 13], [13, 13], [12, 19], [10, 18]], '#8ab87a');
    g.poly([[16, 4], [22, 4], [21, 12], [17, 13]], '#c8b070');
    g.poly([[22, 4], [32, 5], [31, 10], [24, 11]], '#8ab87a');
    g.rect(27, 14, 4, 3, '#c8b070');
  },
  mirror(g) {
    g.ell(10, 13, 10, 13, '#d4a72c'); g.ell(10, 13, 8, 11, '#9ab8c8');
    g.line(6, 8, 9, 5, '#d8e8f0'); g.line(7, 11, 12, 6, '#d8e8f0');
  },
  diploma(g) {
    g.rect(0, 0, 30, 22, '#3b3048'); g.rect(2, 2, 26, 18, '#efe3cc');
    g.rect(6, 5, 18, 1, '#5a4a3a'); g.rect(8, 8, 14, 1, '#a89a8a'); g.rect(8, 10, 14, 1, '#a89a8a'); g.rect(8, 12, 10, 1, '#a89a8a');
    g.ell(22, 16, 2.5, 2.5, '#c43a4a');
  },
  macrame(g) {
    g.rect(4, 0, 20, 2, '#8a5a36');
    for (let i = 0; i < 6; i++) g.line(6 + i * 3, 2, 10 + i * 1.5, 14, '#e2d3b5');
    g.rect(8, 14, 12, 8, '#c2703d'); g.rect(8, 14, 12, 1, '#a85f30');
    g.ell(14, 12, 7, 4, '#5f8a5a'); g.dots([[7, 10], [21, 11], [12, 8], [17, 9]], '#7fae6a', 2);
  },
  neon_heart(g) {
    const n = '#ff6ab0';
    g.ell(8, 8, 6, 6, n); g.ell(18, 8, 6, 6, n); g.poly([[2, 10], [24, 10], [13, 21]], n);
    g.ell(8, 8, 4, 4, '#ffd0e6'); g.ell(18, 8, 4, 4, '#ffd0e6'); g.poly([[4, 10], [22, 10], [13, 18]], '#ffd0e6');
    g.ell(8, 8, 2.5, 2.5, n); g.ell(18, 8, 2.5, 2.5, n); g.poly([[6, 10], [20, 10], [13, 15]], n);
  },
  calendar(g) {
    g.rect(0, 0, 20, 24, '#efe3cc'); g.rect(0, 0, 20, 6, '#a33f3a');
    g.dots([[4, -1], [15, -1]], '#3b3048', 2);
    for (let y = 9; y < 22; y += 3) for (let x = 2; x < 18; x += 3) g.set(x, y, '#8a7a6a');
    g.ell(11.5, 15.5, 2.4, 2.4, '#c43a4a'); g.set(11, 15, '#efe3cc');
  },
  star_map(g) {
    g.rect(0, 0, 26, 26, '#2a2340'); g.rect(2, 2, 22, 22, '#141838');
    const pts = [[5, 6], [9, 9], [14, 7], [18, 11], [16, 16], [10, 18], [6, 14]];
    for (let i = 0; i < pts.length - 1; i++) g.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], '#3a4a7a');
    pts.forEach(([x, y]) => g.set(x, y, '#ffe27a'));
    g.dots([[20, 4], [4, 20], [21, 20]], '#c8c8e8');
  }
};
const DECOR_SIZE = { mountain: [30, 22], cat_poster: [22, 28], cork: [34, 22], clock: [24, 24], vinyl: [24, 24], map: [36, 22], mirror: [20, 26], diploma: [30, 22], macrame: [28, 24], neon_heart: [26, 22], calendar: [20, 26], star_map: [26, 26] };

function decorSprite(id) {
  const [w, h] = DECOR_SIZE[id];
  return pxSprite('decor|' + id, w + 2, h + 2, g => { g.ox = 1; g.oy = 1; DECOR_DRAW[id](g); }, [], id === 'neon_heart' ? { outline: false } : {});
}

function shelfSprite(id) {
  return pxSprite('shelf|' + id, 46, 24, g => {
    const wood = '#7a5236';
    g.rect(1, 20, 44, 3, wood); g.rect(1, 20, 44, 1, pxShade(wood, 0.2));
    g.rect(4, 23, 2, 1, wood); g.rect(40, 23, 2, 1, wood);
    const by = 20;
    if (id === 'books') {
      const cols = ['#a33f3a', '#4f7fae', '#e0b45a', '#6f8a5a', '#8a6aa8', '#c2703d', '#3b3048', '#d991a6'];
      let x = 3;
      cols.forEach((c, i) => { const h = 10 + (i * 5) % 6; g.rect(x, by - h, 3 + (i % 2), h, c); g.rect(x, by - h + 2, 3, 1, pxShade(c, 0.3)); x += 4 + (i % 2); });
      g.poly([[x + 1, by], [x + 9, by - 8], [x + 11, by - 7], [x + 4, by]], '#4f7fae');
      g.ell(39, by - 4, 3.5, 4, '#5f8a5a'); g.rect(37, by - 3, 5, 3, '#c2703d');
    } else if (id === 'plants') {
      [[7, '#c2703d'], [22, '#4f7fae'], [37, '#efe3cc']].forEach(([x, pot], i) => {
        g.rect(x - 3, by - 5, 7, 5, pot);
        if (i === 1) { g.rect(x - 3, by - 5, 1, 9, '#5f8a5a'); g.rect(x + 3, by - 5, 1, 7, '#5f8a5a'); }
        g.ell(x + 0.5, by - 8, 4.5, 4, i === 2 ? '#7fae6a' : '#5f8a5a');
        if (i === 2) g.dots([[x - 1, by - 13], [x + 1, by - 14]], '#7fae6a');
      });
    } else if (id === 'mugs') {
      ['#c2703d', '#4f7fae', '#e0b45a', '#d991a6', '#6f8a5a'].forEach((c, i) => {
        const x = 3 + i * 8; g.rect(x, by - 6, 5, 6, c); g.rect(x + 5, by - 5, 2, 3, c);
      });
    } else if (id === 'figures') {
      g.poly([[6, by], [9, by - 12], [12, by]], '#8ad4ff'); g.poly([[9, by - 12], [11, by - 7], [12, by]], '#c2ecff');
      g.rect(18, by - 9, 7, 9, '#8a8a9a'); g.rect(19, by - 7, 2, 2, '#5ad4ff'); g.rect(22, by - 7, 2, 2, '#5ad4ff'); g.rect(21, by - 11, 1, 2, '#8a8a9a');
      g.ell(34, by - 4, 4, 4, '#e0904a'); g.poly([[30, by - 6], [31, by - 10], [33, by - 7]], '#e0904a'); g.poly([[38, by - 6], [37, by - 10], [35, by - 7]], '#e0904a');
      g.dots([[32, by - 5], [36, by - 5]], '#1f1a2b');
    } else if (id === 'vinyls') {
      for (let i = 0; i < 6; i++) g.rect(3 + i * 3, by - 14, 2, 14, ['#1e1b24', '#a33f3a', '#1e1b24', '#4f7fae', '#e0b45a', '#1e1b24'][i]);
      g.ell(32, by - 8, 8, 8, '#1e1b24'); g.ell(32, by - 8, 3, 3, '#e0b45a');
    } else if (id === 'trophies') {
      g.rect(5, by - 3, 8, 3, '#5a3a2e'); g.poly([[4, by - 13], [14, by - 13], [11, by - 6], [7, by - 6]], '#e0b45a'); g.rect(8, by - 6, 2, 3, '#e0b45a');
      g.ell(24, by - 6, 4, 4, '#c8c8d8'); g.rect(23, by - 13, 2, 4, '#4f7fae');
      g.ell(36, by - 6, 4, 4, '#c87a4a'); g.rect(35, by - 13, 2, 4, '#a33f3a');
    }
  }, []);
}

function floorItemSprite(id) {
  return pxSprite('floor|' + id, 22, 56, g => {
    const B = 55; // bottom row
    switch (id) {
      case 'monstera':
        g.rect(5, B - 9, 12, 9, '#c2703d'); g.rect(4, B - 10, 14, 2, '#a85f30');
        [[4, B - 26, 6, 5], [15, B - 30, 6, 5], [9, B - 38, 5, 6], [17, B - 18, 5, 4], [3, B - 16, 5, 4]].forEach(([x, y, rx, ry]) => { g.ell(x, y, rx, ry, '#4f8a4f'); g.set(x, y, '#3a6a3a'); });
        g.line(11, B - 10, 9, B - 36, '#3a6a3a'); g.line(11, B - 10, 4, B - 24, '#3a6a3a'); g.line(11, B - 10, 15, B - 28, '#3a6a3a');
        break;
      case 'floor_lamp':
        g.rect(6, B - 2, 10, 2, '#3b3048'); g.rect(10, B - 44, 2, 42, '#3b3048');
        g.poly([[4, B - 44], [18, B - 44], [15, B - 54], [7, B - 54]], '#e8c88a');
        g.rect(7, B - 52, 8, 1, '#f8e0aa');
        break;
      case 'guitar':
        g.rect(10, B - 50, 2, 26, '#5a3a2e'); g.rect(9, B - 54, 4, 5, '#3b3048');
        g.ell(11, B - 20, 7, 7, '#c2703d'); g.ell(11, B - 10, 9, 9, '#c2703d');
        g.ell(11, B - 16, 2.5, 2.5, '#3b3048'); g.rect(8, B - 8, 6, 2, '#5a3a2e');
        g.rect(4, B - 1, 14, 1, '#3b3048');
        break;
      case 'bookcase': {
        g.rect(1, B - 54, 20, 54, '#6b4429');
        [B - 52, B - 39, B - 26, B - 13].forEach((y, r) => {
          g.rect(3, y, 16, 11, '#3a2418');
          for (let x = 3; x < 19; x += 3) g.rect(x, y + 2 + ((x + r) % 3), 2, 9 - ((x + r) % 3), ['#a33f3a', '#4f7fae', '#e0b45a', '#6f8a5a', '#8a6aa8'][(x + r) % 5]);
        });
        break;
      }
      case 'cactus':
        g.rect(5, B - 8, 12, 8, '#c49a6a');
        g.ell(11, B - 20, 3.5, 12, '#5f8a5a'); g.rect(4, B - 24, 3, 8, '#5f8a5a'); g.rect(4, B - 18, 5, 2, '#5f8a5a');
        g.rect(15, B - 28, 3, 8, '#5f8a5a'); g.rect(13, B - 22, 5, 2, '#5f8a5a');
        g.set(11, B - 33, '#f4a3b4'); g.dots([[10, B - 25], [12, B - 18], [11, B - 12]], '#8fb87a');
        break;
      case 'palm':
        g.rect(5, B - 8, 12, 8, '#efe3cc'); g.rect(10, B - 30, 2, 22, '#7a5236');
        [[[11, B - 30], [1, B - 26], [3, B - 34]], [[11, B - 30], [21, B - 26], [19, B - 34]], [[11, B - 30], [6, B - 40], [11, B - 42]], [[11, B - 30], [16, B - 40], [11, B - 42]]].forEach(p => g.poly(p, '#5f8a5a'));
        break;
      case 'snake_plant':
        g.rect(4, B - 10, 14, 10, '#3b3048'); g.rect(4, B - 10, 14, 1, '#5a4a6a');
        [[6, 22], [9, 30], [12, 34], [15, 26], [17, 18]].forEach(([x, h]) => { g.poly([[x - 1.5, B - 10], [x + 1.5, B - 10], [x, B - 10 - h]], '#4f7a4a'); g.set(x, B - 14, '#d4c86a'); });
        break;
      case 'easel':
        g.line(4, B, 9, B - 40, '#8a5a36'); g.line(18, B, 13, B - 40, '#8a5a36'); g.line(11, B - 38, 11, B, '#6b4429');
        g.rect(2, B - 38, 18, 16, '#efe3cc'); g.rect(4, B - 36, 14, 12, '#a8c8e0'); g.poly([[4, B - 24], [9, B - 31], [13, B - 27], [18, B - 24]], '#6f8a5a'); g.rect(14, B - 35, 2, 2, '#ffe27a');
        g.rect(2, B - 21, 18, 2, '#8a5a36');
        break;
      case 'record_player':
        g.rect(1, B - 24, 20, 24, '#6b4429'); g.rect(3, B - 18, 16, 14, '#4a2e1e');
        for (let i = 0; i < 4; i++) g.rect(4 + i * 4, B - 16, 2, 11, ['#1e1b24', '#a33f3a', '#4f7fae', '#e0b45a'][i]);
        g.rect(0, B - 29, 22, 5, '#2c2833'); g.ell(9, B - 28, 6, 1.6, '#1e1b24'); g.rect(16, B - 31, 1, 3, '#c8c8d8');
        break;
      case 'globe':
        g.rect(6, B - 2, 10, 2, '#5a3a2e'); g.rect(10, B - 20, 2, 18, '#d4a72c');
        g.ell(11, B - 28, 8, 8, '#4f7fae'); g.poly([[6, B - 32], [11, B - 33], [12, B - 28], [8, B - 25]], '#8ab87a'); g.rect(13, B - 26, 3, 3, '#8ab87a');
        g.line(3, B - 28, 11, B - 37, '#d4a72c');
        break;
      case 'pouf':
        g.ell(11, B - 6, 10, 6, '#c2703d'); g.ell(11, B - 9, 9, 3, '#d88a5a');
        for (let x = 4; x < 19; x += 3) g.rect(x, B - 7, 1, 6, '#a85f30');
        break;
      case 'paper_bin':
        g.poly([[4, B - 12], [18, B - 12], [16, B], [6, B]], '#8a8a9a');
        for (let x = 6; x < 17; x += 3) g.rect(x, B - 11, 1, 10, '#6a6a7a');
        g.ell(9, B - 13, 3, 2, '#efe3cc'); g.ell(14, B - 14, 2.5, 2, '#e8dcc6');
        break;
      case 'ficus':
        g.rect(5, B - 9, 12, 9, '#efe3cc'); g.rect(10, B - 26, 2, 17, '#7a5236');
        g.ell(11, B - 32, 9, 9, '#4f8a4f'); g.ell(8, B - 36, 5, 4, '#6fa86a'); g.ell(15, B - 28, 4, 3, '#3a6a3a');
        break;
      case 'book_stack':
        ['#a33f3a', '#4f7fae', '#e0b45a', '#6f8a5a', '#8a6aa8'].forEach((c, i) => { g.rect(3 + (i % 2) * 2, B - 4 - i * 4, 15, 4, c); g.rect(4 + (i % 2) * 2, B - 3 - i * 4, 13, 1, '#efe3cc'); });
        break;
      case 'aquarium':
        g.rect(1, B - 14, 20, 14, '#3b3048');
        g.rect(1, B - 32, 20, 18, '#4f9ac8'); g.rect(1, B - 32, 20, 1, '#a8d8f4');
        g.rect(1, B - 16, 20, 2, '#e0c890');
        g.ell(7, B - 24, 2.5, 1.5, '#ff9a4a'); g.set(4, B - 24, '#ff9a4a'); g.ell(15, B - 20, 2, 1.2, '#ffe27a');
        g.rect(17, B - 22, 1, 6, '#5f8a5a'); g.rect(4, B - 20, 1, 4, '#5f8a5a');
        break;
      case 'backpack':
        g.ell(11, B - 10, 8, 10, '#c45a5a'); g.rect(3, B - 10, 16, 10, '#c45a5a');
        g.rect(6, B - 9, 10, 7, '#a33f3a'); g.rect(10, B - 7, 2, 1, '#e0b45a'); g.rect(8, B - 21, 6, 2, '#3b3048');
        break;
    }
  }, ['#c2703d', '#5f8a5a', '#4f8a4f']);
}

function deskItemSprite(id) {
  return pxSprite('deskitem|' + id, 18, 34, g => {
    const B = 33;
    switch (id) {
      case 'lamp':
        g.rect(1, B - 2, 8, 2, '#3b3048'); g.line(5, B - 2, 3, B - 18, '#3b3048'); g.line(3, B - 18, 9, B - 26, '#3b3048');
        g.poly([[6, B - 30], [14, B - 30], [16, B - 23], [5, B - 23]], '#c45a5a'); g.rect(7, B - 23, 6, 1, '#ffe8a8');
        break;
      case 'pencil_cup':
        g.rect(3, B - 9, 8, 9, '#4f7fae'); g.rect(3, B - 9, 8, 1, '#6f9fce');
        g.rect(4, B - 15, 1, 6, '#e0b45a'); g.rect(6, B - 13, 1, 4, '#c45a5a'); g.rect(8, B - 16, 1, 7, '#6f8a5a'); g.set(4, B - 16, '#f4a3b4');
        break;
      case 'mini_cactus':
        g.rect(3, B - 5, 8, 5, '#c2703d'); g.ell(7, B - 9, 2.5, 4.5, '#5f8a5a'); g.rect(3, B - 10, 2, 4, '#5f8a5a'); g.set(7, B - 14, '#f4a3b4');
        break;
      case 'books':
        ['#a33f3a', '#4f7fae', '#e0b45a'].forEach((c, i) => { g.rect(1 + i, B - 4 - i * 4, 14 - i, 4, c); g.rect(2 + i, B - 3 - i * 4, 12 - i, 1, '#efe3cc'); });
        g.rect(4, B - 15, 6, 3, '#6f8a5a');
        break;
      case 'candle':
        g.rect(4, B - 2, 10, 2, '#d4a72c'); g.rect(6, B - 12, 6, 10, '#efe3cc'); g.rect(8, B - 14, 1, 2, '#3b3048');
        break;
      case 'lava_lamp':
        g.poly([[3, B], [13, B], [10, B - 6], [6, B - 6]], '#3b3048');
        g.poly([[6, B - 6], [10, B - 6], [12, B - 20], [4, B - 20]], '#8a3a6a');
        g.ell(8, B - 10, 2, 2, '#ff8a3a'); g.ell(7, B - 16, 1.5, 2, '#ff8a3a');
        g.poly([[4, B - 20], [12, B - 20], [10, B - 24], [6, B - 24]], '#3b3048');
        break;
      case 'hourglass':
        g.rect(2, B - 2, 12, 2, '#6b4429'); g.rect(2, B - 18, 12, 2, '#6b4429');
        g.poly([[4, B - 16], [12, B - 16], [8, B - 9]], '#c8e4f4'); g.poly([[4, B - 2], [12, B - 2], [8, B - 9]], '#c8e4f4');
        g.poly([[5, B - 2], [11, B - 2], [8, B - 6]], '#e0c890'); g.poly([[6, B - 15], [10, B - 15], [8, B - 12]], '#e0c890');
        g.rect(2, B - 16, 1, 14, '#6b4429'); g.rect(13, B - 16, 1, 14, '#6b4429');
        break;
      case 'succulent':
        g.rect(2, B - 5, 10, 5, '#efe3cc');
        g.ell(7, B - 7, 5, 2.5, '#7fae8a'); g.ell(7, B - 9, 3, 2, '#9ac8a0'); g.dots([[3, B - 7], [11, B - 7]], '#5f8a6a');
        break;
      case 'globe_lamp':
        g.rect(3, B - 2, 10, 2, '#5a3a2e'); g.ell(8, B - 9, 6, 6, '#efe0b8'); g.dots([[6, B - 11], [10, B - 8], [7, B - 7]], '#d8c898');
        break;
    }
  }, []);
}

// Bilgisayar avatarın yanında, ekranı hafifçe ona dönük durur.
function computerSprite(item) {
  return pxSprite('computer|' + item.id, 22, 22, g => {
    const c = item.c, dk = pxShade(c, -0.28), lt = pxShade(c, 0.25), s = item.s, B = 21;
    if (item.id === 'retro') {
      g.rect(3, 2, 17, 13, c); g.rect(3, 2, 17, 1, lt); g.rect(19, 3, 1, 12, dk); g.rect(5, 4, 12, 8, '#1d2b22');
      g.rect(6, 5, 6, 1, s); g.rect(6, 7, 9, 1, s); g.rect(6, 9, 4, 1, s); g.rect(16, 13, 2, 1, '#c45a5a');
      g.rect(8, 15, 7, 2, dk); g.rect(1, 18, 19, 3, c); g.rect(1, 20, 19, 1, dk);
      for (let x = 3; x < 18; x += 2) g.set(x, 18, dk);
      return;
    }
    g.poly([[5, 3], [20, 1], [20, 15], [5, 17]], dk);
    g.poly([[6, 4], [19, 2], [19, 14], [6, 16]], '#1b2230');
    g.poly([[7, 5], [18, 4], [18, 13], [7, 14]], pxShade(s, -0.45));
    g.rect(8, 6, 6, 1, s); g.rect(8, 8, 9, 1, s); g.rect(8, 10, 4, 1, s); g.rect(13, 10, 3, 1, lt); g.rect(8, 12, 7, 1, s);
    g.poly([[1, B - 1], [5, 17], [20, 15], [19, B - 2]], c);
    g.poly([[4, B - 2], [7, 17], [18, 16], [17, B - 3]], dk);
    g.rect(1, B - 1, 18, 1, pxShade(c, -0.4));
    if (item.id === 'gamer') { g.rect(2, B - 1, 5, 1, '#ff5d8f'); g.rect(7, B - 1, 5, 1, '#5dd6ff'); g.rect(12, B - 1, 5, 1, '#8dff7a'); }
  }, []);
}

// Hanging ceiling item: cord length adapts to the room height.
function ceilingSprite(id, len) {
  return pxSprite('ceil|' + id + '|' + len, 30, len + 22, g => {
    const y = len;
    if (id !== 'paper_stars') g.rect(14, 0, 1, y, '#2a1f24');
    switch (id) {
      case 'pendant':
        g.poly([[7, y + 9], [22, y + 9], [18, y + 1], [11, y + 1]], '#3f5a44'); g.rect(12, y, 6, 2, '#3f5a44');
        g.rect(11, y + 9, 8, 2, '#ffe8a8');
        break;
      case 'paper_lantern':
        g.ell(14.5, y + 9, 8, 8, '#efe0c0');
        [y + 4, y + 8, y + 12].forEach(yy => g.rect(7, yy, 16, 1, '#d8c498'));
        g.rect(11, y, 8, 2, '#3b3048'); g.rect(11, y + 16, 8, 2, '#3b3048');
        break;
      case 'hanging_plant':
        g.line(14, y, 8, y + 6, '#e2d3b5'); g.line(14, y, 21, y + 6, '#e2d3b5');
        g.rect(8, y + 6, 14, 6, '#c2703d');
        g.ell(15, y + 6, 9, 3, '#5f8a5a');
        [[6, y + 9, 6], [23, y + 9, 8], [10, y + 12, 4], [19, y + 12, 7]].forEach(([x, yy, l]) => g.rect(x, yy, 2, l, '#4f8a4f'));
        break;
      case 'disco':
        g.ell(14.5, y + 7, 7, 7, '#a8a8b8');
        for (let yy = y + 1; yy < y + 14; yy += 2) for (let x = 8 + (yy % 4 ? 1 : 0); x < 22; x += 2) g.set(x, yy, '#e8e8f0');
        g.dots([[11, y + 4], [17, y + 9]], '#8ad4ff');
        break;
      case 'paper_stars':
        [[4, Math.max(2, y - 6)], [14, y], [24, Math.max(2, y - 3)]].forEach(([x, yy], i) => {
          g.rect(x, 0, 1, yy, '#2a1f24');
          const c = ['#ffe27a', '#f4a3b4', '#8ad4ff'][i];
          g.poly([[x, yy], [x + 2, yy + 3], [x + 5, yy + 3], [x + 3, yy + 5], [x + 4, yy + 8], [x, yy + 6], [x - 4, yy + 8], [x - 3, yy + 5], [x - 5, yy + 3], [x - 2, yy + 3]], c);
        });
        break;
      case 'moon_mobile':
        g.rect(3, y, 24, 1, '#8a5a36');
        g.rect(4, y, 1, 6, '#2a1f24'); g.rect(25, y, 1, 8, '#2a1f24');
        g.ell(4.5, y + 9, 3.5, 3.5, '#f2e2a0'); g.ell(6, y + 8, 2.5, 3, null);
        g.ell(25.5, y + 11, 4, 2.5, '#efe8f0'); g.ell(23, y + 10, 2.5, 2, '#efe8f0');
        g.poly([[14, y + 3], [16, y + 7], [14, y + 11], [12, y + 7]], '#ffe27a');
        break;
    }
  }, ['#3f5a44', '#c2703d']);
}

// ---------------------------------------------------------------- LIGHTS / GLOW
function drawLights(ctx, L, tick) {
  const lt = roomItem('lights', roomState.lights);
  if (!lt || !lt.cols) return;
  const y0 = L.lightsY;
  rr(ctx, 0, y0, 1, 1, '#2a1f24');
  let n = 0;
  for (let x = 0; x < ROOM_W; x++) {
    const sag = Math.round(Math.sin((x % 40) / 40 * Math.PI) * 5);
    rr(ctx, x, y0 + sag, 1, 1, '#3b3048');
    if (x % 8 === 4) {
      const on = (n + Math.floor(tick / 3)) % 4 !== 0;
      const c = lt.cols[n % lt.cols.length];
      if (lt.star) {
        rr(ctx, x - 1, y0 + sag + 2, 3, 1, c); rr(ctx, x, y0 + sag + 1, 1, 3, c);
      } else {
        rr(ctx, x, y0 + sag + 1, 2, 2, on ? c : pxShade(c, -0.35));
      }
      if (on) { ctx.globalAlpha = 0.18; rr(ctx, x - 1, y0 + sag, 4, 4, c); ctx.globalAlpha = 1; }
      n++;
    }
  }
}

function glowCanvas(cx, cy, radius, color) {
  const key = 'glow|' + cx + '|' + cy + '|' + radius + '|' + color;
  if (pxSpriteCache.has(key)) return pxSpriteCache.get(key);
  const cv = document.createElement('canvas');
  cv.width = radius * 2; cv.height = radius * 2;
  const ctx = cv.getContext('2d');
  // Stepped (posterized) radial glow so it stays pixel-art
  for (let y = 0; y < radius * 2; y++) for (let x = 0; x < radius * 2; x++) {
    const d = Math.hypot(x - radius + 0.5, y - radius + 0.5) / radius;
    if (d >= 1) continue;
    const step = Math.ceil((1 - d) * 4) / 4;
    ctx.globalAlpha = 0.07 * step;
    ctx.fillStyle = color; ctx.fillRect(x, y, 1, 1);
  }
  pxSpriteCache.set(key, cv);
  return cv;
}

// ---------------------------------------------------------------- SCENE
const roomScene = {
  canvas: null, ctx: null, H: 120, layers: null, tick: 0, hearts: [], dirty: true
};

function buildRoomLayers(H) {
  const L = roomLayout(H);
  const mk = () => { const c = document.createElement('canvas'); c.width = ROOM_W; c.height = H; return c; };
  const back = mk(), mid = mk(), front = mk();
  const b = back.getContext('2d'), m = mid.getContext('2d'), f = front.getContext('2d');

  // BACK: wall, window view, floor, rug
  drawWall(b, L);
  const win = L.win;
  const inner = { x: win.x + 3, y: win.y + 3, w: win.w - 6, h: win.h - 7 };
  drawWindowViewStatic(b, inner, roomState.window);
  drawFloor(b, L);
  drawCeiling(b, L);
  const hits = [];
  const rug = roomItem('rug', roomState.rug);
  if (rug && rug.k) {
    const sp = rugSprite(rug);
    b.drawImage(sp, 80 - 38, L.rugY);
    hits.push({ cat: 'rug', sprite: sp, x: 80 - 38, y: L.rugY });
  }

  // MID (drawn after window particles): frame, curtain, decor, shelf, floor items, chair
  // Every placed sprite is remembered as a tap target (pixel-accurate) so
  // tapping anything in the room opens its category in the room editor.
  const put = (ctx, cat, sp, x, y) => { ctx.drawImage(sp, x, y); hits.push({ cat, sprite: sp, x, y }); };
  hits.push({ cat: 'window', rect: [win.x, win.y, win.w, win.h] });
  put(m, 'window', windowFrameSprite(win), win.x, win.y);
  const cur = roomItem('curtain', roomState.curtain);
  if (cur && cur.c) put(m, 'curtain', curtainSprite(cur, win.h + 2), win.x - 6, win.y - 4);
  const dec = roomState.wallDecor;
  if (DECOR_DRAW[dec]) {
    const sp = decorSprite(dec);
    put(m, 'wallDecor', sp, 80 - Math.floor(sp.width / 2), L.decorBottom - sp.height);
  }
  if (roomState.shelf !== 'none') put(m, 'shelf', shelfSprite(roomState.shelf), 108, L.shelfY - 20);
  if (roomState.floorLeft !== 'none') put(m, 'floorLeft', floorItemSprite(roomState.floorLeft), -1, L.itemBase - 56);
  if (roomState.floorRight !== 'none') put(m, 'floorRight', floorItemSprite(roomState.floorRight), ROOM_W - 21, L.itemBase - 56);
  put(m, 'chair', chairSprite(roomItem('chair', roomState.chair)), 58, L.deskY - 38);
  if (roomState.ceiling && roomState.ceiling !== 'none') put(m, 'ceiling', ceilingSprite(roomState.ceiling, L.ceilingLen), 80 - 15, L.ceil);
  if (roomState.lights !== 'none') hits.push({ cat: 'lights', rect: [0, L.lightsY - 1, ROOM_W, 9] });

  // FRONT: desk + desk item
  put(f, 'desk', deskSprites(roomItem('desk', roomState.desk)), 18, L.deskY);
  if (roomState.deskItem !== 'none') put(f, 'deskItem', deskItemSprite(roomState.deskItem), 20, L.deskY + 3 - 34);
  const pc = roomItem('computer', roomState.computer);
  const pcAt = { x: 95, y: L.deskY + 5 - 22 };
  if (pc && pc.c) hits.push({ cat: 'computer', sprite: computerSprite(pc), x: pcAt.x, y: pcAt.y });
  // Broad surfaces are only fallbacks, checked after every item
  const fallback = [];
  if (L.ceil) fallback.push({ cat: 'ceiling', rect: [0, 0, ROOM_W, L.ceil] });
  fallback.push({ cat: 'floor', rect: [0, L.floorTop, ROOM_W, H - L.floorTop] });
  fallback.push({ cat: 'wallPaint', rect: [0, 0, ROOM_W, L.floorTop] });

  const di = roomItem('deskItem', roomState.deskItem);
  const glow = di && di.glow ? glowCanvas(28, 0, 34, roomState.deskItem === 'lava_lamp' ? '#ff9ac0' : '#ffcf7a') : null;
  const ci = roomItem('ceiling', roomState.ceiling);
  const ceilGlow = ci && ci.glow ? glowCanvas(80, 1, 40, '#ffd890') : null;
  roomScene.layers = { pc: pc && pc.c ? computerSprite(pc) : null, pcAt, L, back, mid, front, inner, glow, ceilGlow, hits: hits.reverse().concat(fallback) };
}

// Pose + offsets for this instant: js/avatar_anims.js player when loaded,
// otherwise the legacy FRAME_METADATA index.
function currentAvatarAnim() {
  if (typeof avatarAnimFrame === 'function') return avatarAnimFrame(performance.now());
  const meta = (typeof FRAME_METADATA !== 'undefined' && FRAME_METADATA[currentFrameIdx]) || { pose: 'write_a' };
  return { pose: meta.pose, dy: 0, by: 0 };
}

function currentAvatarPose() {
  return currentAvatarAnim().pose;
}

function drawRoomScene() {
  const sc = roomScene;
  if (!sc.ctx) return;
  if (sc.dirty || !sc.layers || sc.layers.L.H !== sc.H) { buildRoomLayers(sc.H); sc.dirty = false; }
  const { L, back, mid, front, inner, glow, ceilGlow } = sc.layers;
  const ctx = sc.ctx, t = sc.tick;
  ctx.drawImage(back, 0, 0);
  drawWindowParticles(ctx, inner, roomState.window, t);
  ctx.drawImage(mid, 0, 0);
  drawLights(ctx, L, t);

  const blink = (t % 23) === 0;
  const anim = currentAvatarAnim();
  const layers = buildAvatarLayers(avatarConfig, anim.pose, blink);
  const avY = L.avatar.y + (anim.dy || 0);
  ctx.drawImage(layers.body, L.avatar.x, avY + (anim.by || 0));
  ctx.drawImage(front, 0, 0);
  ctx.drawImage(layers.front, L.avatar.x, avY);

  // Bilgisayar: avatarın kolunun önünde; imleç yanıp söner
  if (sc.layers.pc) {
    const { x, y } = sc.layers.pcAt;
    ctx.drawImage(sc.layers.pc, x, y);
    if (t % 6 < 3) rr(ctx, x + 15, y + 12, 1, 1, '#fff');
  }

  // Desk pet (none yet for a brand-new user until the tutorial gifts one)
  if (typeof renderPetPixelCanvas === 'function' && !(typeof roomHasNoPet === 'function' && roomHasNoPet())) {
    const sp = PET_PIXEL_SPECIES[petState.activeSpecies] || PET_PIXEL_SPECIES.cat;
    const frame = sp.seq[petIdleAnimFrame % sp.seq.length];
    const pData = petState.petsData[petState.activeSpecies];
    const mood = typeof petMoodNow === 'function' ? petMoodNow() : 'normal';
    const scale = typeof petGrowthScale === 'function' ? petGrowthScale(pData.level) : 1;
    ctx.drawImage(renderPetPixelCanvas(petState.activeSpecies, pData.activeSkin, frame, mood, scale), L.pet.x, L.pet.y);
    // A happy pet (focus session running) sends a little heart now and then
    if (mood === 'happy' && sc.tick % 45 === 0) sc.hearts.push({ x: L.pet.x + 14, y: L.pet.y + 8, life: 12 });
  }

  // Desk clock (live timer)
  if (typeof drawDeskClock === 'function' && typeof timerState !== 'undefined') {
    drawDeskClock(ctx, L.clock.cx, L.clock.baseY, roomState.clock, {
      remainingSec: timerState.remainingSec, totalSec: timerState.totalPhaseSec,
      phase: timerState.phase, running: timerState.running,
      blink: Math.floor(Date.now() / 500) % 2 === 0, now: new Date()
    });
  }

  if (glow) ctx.drawImage(glow, 28 - 34, L.deskY - 24 - 34);
  if (ceilGlow) ctx.drawImage(ceilGlow, 80 - 40, L.ceil + L.ceilingLen + 10 - 40);

  // Floating hearts after petting
  sc.hearts = sc.hearts.filter(h => h.life > 0);
  sc.hearts.forEach(h => {
    const y = Math.round(h.y - (12 - h.life));
    rr(ctx, h.x, y, 2, 1, '#ff6a8a'); rr(ctx, h.x + 3, y, 2, 1, '#ff6a8a'); rr(ctx, h.x, y + 1, 5, 1, '#ff6a8a'); rr(ctx, h.x + 1, y + 2, 3, 1, '#ff6a8a'); rr(ctx, h.x + 2, y + 3, 1, 1, '#ff6a8a');
    h.life--;
  });
}

function resizeRoomScene() {
  const sc = roomScene;
  if (!sc.canvas) return;
  const host = sc.canvas.parentElement;
  const w = host.clientWidth, h = host.clientHeight;
  if (!w || !h) return;
  const H = Math.max(112, Math.min(320, Math.round(ROOM_W * h / w)));
  if (H !== sc.H || sc.canvas.height !== H) {
    sc.H = H;
    sc.canvas.width = ROOM_W; sc.canvas.height = H;
    sc.ctx = sc.canvas.getContext('2d');
    sc.ctx.imageSmoothingEnabled = false;
    sc.dirty = true;
  }
  drawRoomScene();
}

function roomSceneVisible() {
  const c = roomScene.canvas;
  return c && !document.hidden && c.offsetParent !== null;
}

function initRoomScene(canvasId) {
  loadRoomState();
  const cv = document.getElementById(canvasId);
  if (!cv) return;
  roomScene.canvas = cv;
  roomScene.ctx = cv.getContext('2d');
  if (window.ResizeObserver) new ResizeObserver(() => resizeRoomScene()).observe(cv.parentElement);
  window.addEventListener('resize', resizeRoomScene);
  cv.addEventListener('click', onRoomSceneTap);
  resizeRoomScene();
  setInterval(() => {
    roomScene.tick++;
    if (roomSceneVisible()) drawRoomScene();
  }, 200);
}

function invalidateRoomScene() {
  roomScene.dirty = true;
  if (roomScene.ctx) drawRoomScene();
  if (typeof roomEditorPreviewDraw === 'function') roomEditorPreviewDraw();
}

function spriteHit(sp, x, y) {
  const px = Math.floor(x), py = Math.floor(y);
  if (px < 0 || py < 0 || px >= sp.width || py >= sp.height) return false;
  return sp.getContext('2d').getImageData(px, py, 1, 1).data[3] > 0;
}

const ROOM_CAT_LABELS = { wallPaint: 'Duvar', floor: 'Zemin', rug: 'Halı', window: 'Pencere', curtain: 'Perde', wallDecor: 'Duvar Süsü', shelf: 'Raf', lights: 'Işıklar', ceiling: 'Tavan', floorLeft: 'Sol Köşe', floorRight: 'Sağ Köşe', chair: 'Sandalye', desk: 'Masa', deskItem: 'Masa Objesi', computer: 'Bilgisayar', clock: 'Masa Saati' };

// The canvas already matches the host's aspect, so CSS px -> art px is a plain ratio.
function onRoomSceneTap(e) {
  const cv = roomScene.canvas, rect = cv.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width * ROOM_W;
  const y = (e.clientY - rect.top) / rect.height * roomScene.H;
  const ly = roomScene.layers;
  if (!ly) return;
  const L = ly.L;
  if (!(typeof roomHasNoPet === 'function' && roomHasNoPet()) && x >= L.pet.x + 4 && x <= L.pet.x + 28 && y >= L.pet.y + 4 && y <= L.pet.y + 31) {
    roomScene.hearts.push({ x: Math.round(L.pet.x + 14), y: L.pet.y + 4, life: 12 });
    if (typeof petDeskCat === 'function') petDeskCat();
    return;
  }
  const av = buildAvatarLayers(avatarConfig, currentAvatarPose(), false);
  if (spriteHit(av.front, x - L.avatar.x, y - L.avatar.y) || spriteHit(av.body, x - L.avatar.x, y - L.avatar.y)) {
    if (typeof openBuddy === 'function') openBuddy('avatar');
    else if (typeof openModal === 'function') openModal('avatar');
    return;
  }
}

// ---------------------------------------------------------------- THUMBNAILS
const roomThumbCache = new Map();

function roomItemThumb(catKey, item) {
  const key = catKey + ':' + item.id;
  if (roomThumbCache.has(key)) return roomThumbCache.get(key);
  let url = '';
  const cv = document.createElement('canvas');
  const ctx = cv.getContext('2d');
  const square = (w, h) => { cv.width = w; cv.height = h; };
  if (catKey === 'clock') {
    url = typeof renderDeskClockPreview === 'function' ? renderDeskClockPreview(item.id, 3) : '';
  } else {
    const saved = { ...roomState };
    roomState[catKey] = item.id;
    const L = roomLayout(112);
    switch (catKey) {
      case 'wallPaint': case 'wallpaper':
        square(32, 32);
        ctx.save(); drawWall(ctx, { ...L, floorTop: 40, deskY: 52 }); ctx.restore();
        break;
      case 'floor': {
        square(32, 24);
        drawFloor(ctx, { H: 24, floorTop: 0 });
        break;
      }
      case 'rug':
        square(80, 16);
        if (item.k) ctx.drawImage(rugSprite(item), 2, 1);
        break;
      case 'window': {
        square(46, 44);
        drawWindowViewStatic(ctx, { x: 3, y: 3, w: 40, h: 37 }, item.id);
        drawWindowParticles(ctx, { x: 3, y: 3, w: 40, h: 37 }, item.id, 7);
        ctx.drawImage(windowFrameSprite({ w: 46, h: 44 }), 0, 0);
        break;
      }
      case 'curtain':
        square(58, 52);
        rr(ctx, 9, 6, 40, 40, '#283450');
        ctx.drawImage(windowFrameSprite({ w: 46, h: 44 }), 6, 4);
        if (item.c) ctx.drawImage(curtainSprite(item, 46), 0, 0);
        break;
      case 'desk': {
        const sp = deskSprites(item); square(sp.width, sp.height); ctx.drawImage(sp, 0, 0);
        break;
      }
      case 'chair': {
        const sp = chairSprite(item); square(sp.width, sp.height); ctx.drawImage(sp, 0, 0);
        break;
      }
      case 'wallDecor':
        if (DECOR_DRAW[item.id]) { const sp = decorSprite(item.id); square(sp.width, sp.height); ctx.drawImage(sp, 0, 0); }
        break;
      case 'shelf':
        if (item.id !== 'none') { const sp = shelfSprite(item.id); square(sp.width, sp.height); ctx.drawImage(sp, 0, 0); }
        break;
      case 'lights':
        square(48, 12);
        drawLights(ctx, { lightsY: 1 }, 0);
        break;
      case 'floorLeft': case 'floorRight':
        if (item.id !== 'none') { const sp = floorItemSprite(item.id); square(sp.width, sp.height); ctx.drawImage(sp, 0, 0); }
        break;
      case 'deskItem':
        if (item.id !== 'none') { const sp = deskItemSprite(item.id); square(sp.width, sp.height); ctx.drawImage(sp, 0, 0); }
        break;
      case 'computer':
        if (item.c) { const sp = computerSprite(item); square(sp.width, sp.height); ctx.drawImage(sp, 0, 0); }
        break;
      case 'ceiling':
        if (item.id !== 'none') { const sp = ceilingSprite(item.id, 6); square(sp.width, sp.height); ctx.drawImage(sp, 0, 0); }
        break;
    }
    roomState = saved;
    if (cv.width > 0 && cv.height > 0 && cv.width !== 300) url = pxCanvasToDataUrl(cv, 3);
  }
  roomThumbCache.set(key, url);
  return url;
}

// ---------------------------------------------------------------- AVATAR WIZARD PREVIEW
// Mini scene for the avatar wizard: wall, chair, avatar at the desk.
function renderAvatarStudioPreview(cv) {
  const W = 72, H = 58, deskY = 44;
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  rr(ctx, 0, 0, W, H, roomItem('wallPaint', roomState.wallPaint).c);
  rr(ctx, 0, deskY + 6, W, H - deskY - 6, roomItem('floor', roomState.floor).c);
  ctx.drawImage(chairSprite(roomItem('chair', roomState.chair)), 14, deskY - 38);
  const layers = buildAvatarLayers(avatarConfig, 'write_a', false);
  ctx.drawImage(layers.body, 12, deskY - AV_DESK_ROW);
  ctx.drawImage(deskSprites(roomItem('desk', roomState.desk)), -26, deskY);
  ctx.drawImage(layers.front, 12, deskY - AV_DESK_ROW);
}

// ---------------------------------------------------------------- ROOM EDITOR UI
let roomEditorCat = 'wallPaint';
let roomEditorTrial = null; // { cat, prevId, item } while previewing an unowned item
const roomPreviewScene = { canvas: null, ctx: null, H: 112, layers: null, dirty: true };

function openRoomEditor(cat) {
  if (typeof roomTab !== 'undefined') roomTab = 'decor';
  if (cat) roomEditorCat = cat;
  if (typeof openBuddy === 'function') openBuddy('roomUpgrade');
  else openModal('roomUpgrade');
}

function closeRoomEditor() {
  revertRoomTrial();
  if (typeof switchMobileTab === 'function' && typeof currentMobileTab !== 'undefined' && currentMobileTab !== 'room' && currentMobileTab !== 'study') switchMobileTab('room');
  else openModal('none');
}

function revertRoomTrial() {
  if (!roomEditorTrial) return;
  roomState[roomEditorTrial.cat] = roomEditorTrial.prevId;
  roomEditorTrial = null;
  invalidateRoomScene();
}

// Draws the full room into the editor's preview canvas by temporarily pointing
// the scene renderer at it.
function roomEditorPreviewDraw() {
  const ps = roomPreviewScene;
  if (!ps.canvas || ps.canvas.offsetParent === null) return;
  const saved = { canvas: roomScene.canvas, ctx: roomScene.ctx, H: roomScene.H, layers: roomScene.layers, dirty: roomScene.dirty };
  roomScene.canvas = ps.canvas; roomScene.ctx = ps.ctx; roomScene.H = ps.H; roomScene.layers = ps.layers; roomScene.dirty = ps.dirty;
  drawRoomScene();
  ps.layers = roomScene.layers; ps.dirty = false;
  Object.assign(roomScene, saved);
}

const ROOM_PREVIEW_HTML = '<div class="room-prev"><canvas id="roomEditorPreview" width="160" height="112" class="pixelated"></canvas></div>';
function mountRoomPreview() {
  const cv = document.getElementById('roomEditorPreview');
  roomPreviewScene.canvas = cv;
  roomPreviewScene.ctx = cv.getContext('2d');
  roomPreviewScene.ctx.imageSmoothingEnabled = false;
  roomPreviewScene.dirty = true;
  roomEditorPreviewDraw();
}

function renderRoomEditor() {
  revertRoomTrial();
  const body = document.getElementById('roomEditorBody');
  if (!body) return;
  const coinEl = document.getElementById('roomEditorCoins');
  if (coinEl && typeof userCoins !== 'undefined') coinEl.textContent = userCoins.toLocaleString('tr-TR');

  const cat = ROOM_CATEGORIES.find(c => c.key === roomEditorCat) || ROOM_CATEGORIES[0];
  const items = cat.items();
  const chips = ROOM_CATEGORIES.map(c => {
    const active = c.key === cat.key;
    return '<button type="button" onclick="selectRoomEditorCat(\'' + c.key + '\')" data-active="' + active + '" class="room-cat"><b>' + c.icon + '</b><span>' + (ROOM_CAT_LABELS[c.key] || c.label) + '</span></button>';
  }).join('');

  const cards = items.map(it => {
    const owned = roomOwns(cat.key, it);
    const equipped = roomState[cat.key] === it.id;
    const thumb = cat.key === 'wallPaint' ? '' : roomItemThumb(cat.key, it);
    const swatch = cat.key === 'wallPaint'
      ? '<span class="block w-full h-full rounded" style="background:' + it.c + '"></span>'
      : (thumb ? '<img src="' + thumb + '" alt="" class="max-w-full max-h-full pixelated" />' : '<span class="text-warm-500 text-lg">∅</span>');
    const tag = equipped
      ? '<span class="text-[9px] font-extrabold text-sage-300">✓ Yerleşik</span>'
      : (owned ? '' : '<span class="text-[9px] font-extrabold text-yellow-300">🪙 ' + it.price + '</span>');
    return '<button type="button" onclick="pickRoomItem(\'' + cat.key + '\',\'' + it.id + '\')" class="' +
      (equipped ? 'border-sage-400 bg-sage-950/40' : 'border-warm-800 bg-warm-950/70') +
      ' rounded-xl border p-1.5 flex flex-col items-center gap-1 text-center">' +
      '<span class="w-full h-12 flex items-center justify-center overflow-hidden">' + swatch + '</span>' +
      '<span class="text-[10px] font-bold text-warm-100 leading-tight">' + it.name + '</span>' + tag + '</button>';
  }).join('');

  body.innerHTML =
    '<div class="md:w-1/2 shrink-0 flex flex-col gap-1.5">' +
      ROOM_PREVIEW_HTML +
      '<div id="roomEditorTrialBar" class="hidden rounded-xl border border-yellow-500/50 bg-yellow-500/10 px-2 py-1.5 flex items-center justify-between gap-2"></div>' +
    '</div>' +
    '<div class="flex-1 min-h-0 min-w-0 flex flex-col gap-1.5">' +
      '<div id="roomEditorChips" class="flex gap-1 overflow-x-auto pb-1 shrink-0">' + chips + '</div>' +
      '<div class="flex-1 min-h-0 overflow-y-auto grid grid-cols-3 sm:grid-cols-4 gap-1.5 content-start pr-0.5">' + cards + '</div>' +
    '</div>';

  mountRoomPreview();
  const activeChip = body.querySelector('[data-active="true"]');
  const strip = document.getElementById('roomEditorChips');
  if (activeChip && strip) strip.scrollLeft = activeChip.offsetLeft - strip.clientWidth / 2 + activeChip.clientWidth / 2;
}

function selectRoomEditorCat(key) {
  roomEditorCat = key;
  renderRoomEditor();
}

function pickRoomItem(catKey, id) {
  const item = ROOM_CATEGORIES.find(c => c.key === catKey).items().find(i => i.id === id);
  if (!item) return;
  if (roomEditorTrial && roomEditorTrial.cat !== catKey) revertRoomTrial();
  const prevId = roomEditorTrial ? roomEditorTrial.prevId : roomState[catKey];
  roomState[catKey] = id;
  if (roomOwns(catKey, item)) {
    roomEditorTrial = null;
    saveRoomState();
    invalidateRoomScene();
    renderRoomEditor();
    if (typeof updateStudioPreview === 'function') updateStudioPreview();
    if (typeof achTrack === 'function') achTrack('roomEdits');
    return;
  }
  // Not owned yet: try it on in the preview and offer to buy
  roomEditorTrial = { cat: catKey, prevId, item };
  roomPreviewScene.dirty = true;
  roomEditorPreviewDraw();
  const bar = document.getElementById('roomEditorTrialBar');
  if (bar) {
    bar.classList.remove('hidden');
    bar.innerHTML = '<span class="text-[11px] font-bold text-yellow-200 truncate">👀 ' + item.name + ' deneniyor</span>' +
      '<span class="flex gap-1 shrink-0">' +
        '<button type="button" onclick="buyRoomTrialItem()" class="px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-yellow-500 text-warm-950">🪙 ' + item.price + ' Satın Al</button>' +
        '<button type="button" onclick="revertRoomTrial(); renderRoomEditor()" class="px-2 py-1 rounded-lg text-[11px] font-bold bg-warm-800 text-warm-200">Vazgeç</button>' +
      '</span>';
  }
}

function buyRoomTrialItem() {
  const t = roomEditorTrial;
  if (!t) return;
  if (typeof userCoins !== 'undefined') {
    if (userCoins < t.item.price) {
      const bar = document.getElementById('roomEditorTrialBar');
      if (bar) { bar.classList.remove('chest-shake'); void bar.offsetWidth; bar.classList.add('chest-shake'); }
      return;
    }
    userCoins -= t.item.price;
    if (typeof updateCoinDisplays === 'function') updateCoinDisplays();
  }
  roomState.owned.push(t.cat + ':' + t.item.id);
  roomEditorTrial = null;
  if (typeof achTrack === 'function') { achTrack('roomBuys'); achTrack('roomEdits'); }
  saveRoomState();
  invalidateRoomScene();
  if (typeof playSoftChime === 'function') playSoftChime(783.99, 0.18);
  renderRoomEditor();
}
