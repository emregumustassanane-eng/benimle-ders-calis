// =========================================================================
// UYGULAMA REHBERİ — üst çubuktaki "?" tuşu
//  Animasyonlu, adım adım anlatım. Sahne takımı js/game_help.js'ten gelir.
//  Kartın başındaki "Uygulama içinde tarif et" ilk kullanıcı turunu yeniden
//  oynatır (js/onboarding.js onboardReplay; temizlik altın kazandırmaz).
// =========================================================================
(function () {
  const { C, T, W } = GUIDE_KIT;
  const face = () => (typeof avatarPortraitUrl === 'function' ? '<img src="' + avatarPortraitUrl(avatarConfig) + '" class="pixelated" style="width:100%;height:100%" alt="">' : '🙂');
  const btn = (K, x, y, w, h, txt, bg) => K.box(x, y, w, h, 'border-radius:12px;font-size:12px;color:#fff;background:' + (bg || '#657a56'), txt);

  function startScene(K) {
    K.box(105, 14, 50, 50, 'border-radius:14px;overflow:hidden;background:' + C.cell, face());
    K.box(50, 64, 160, 10, 'border-radius:3px;background:#8a5a33');
    const time = K.box(80, 80, 100, 26, 'font-size:20px;opacity:.35', '25:00');
    const b = btn(K, 45, 118, 170, 38, '▶ ' + T('Tek Tuşla Başla'));
    const hand = K.hand(235, 160);
    K.wait(300);
    K.tap(hand, 130, 140, () => { b.style.background = '#a85f30'; b.textContent = '📚 ' + T('Odak'); time.style.opacity = '1'; });
    K.q(100, () => hand.hide());
    ['24:59', '24:58', '24:57', '12:30', '00:01'].forEach((t, i) => K.q(i < 3 ? 600 : 450, () => { time.textContent = t; }));
    K.q(500, () => { time.textContent = '✅'; K.pop(time); K.floatText(130, 90, '+1 🎟️'); });
    K.wait(900);
  }

  function rewardScene(K) {
    const bar = K.box(30, 26, 200, 14, 'border-radius:9px;background:' + C.cell);
    const fill = K.box(30, 26, 0, 14, 'border-radius:9px;background:' + C.amber + ';transition:width 1.8s linear');
    K.label(0, 44, W, '60 ' + T('dk odak'), 'color:' + C.dim);
    const chest = K.box(100, 72, 60, 60, 'opacity:0', '<img src="chests/' + CHEST_TIERS[1].id + '_0.png" class="pixelated" style="width:60px" alt="">');
    void bar;
    K.q(200, () => { fill.style.width = '200px'; });
    K.q(1900, () => { chest.style.opacity = '1'; K.pop(chest); });
    const hand = K.hand(235, 160);
    K.tap(hand, 130, 105, () => { K.cls(chest, 'gh-shake'); });
    K.q(500, () => { K.floatText(85, 80, '+🪙'); K.floatText(175, 80, '+💎', C.sky); });
    K.wait(1200);
  }

  function gamesScene(K) {
    const icons = ['🐍', '🧩', '♟️', '🔤', '❌', '🏆'].map((e, i) => K.box(34 + (i % 3) * 68, 14 + Math.floor(i / 3) * 62, 56, 52, 'border-radius:13px;font-size:26px;background:' + C.cell, e));
    const t = K.box(105, 140, 50, 24, 'border-radius:9px;font-size:16px;background:#3d2f12;border:1px solid ' + C.amber, '🎟️');
    const hand = K.hand(235, 160);
    K.wait(300);
    K.tap(hand, 62, 42, () => { icons[0].style.background = '#a85f30'; t.style.transform = 'translate(-68px,-112px) scale(.6)'; t.style.opacity = '0'; });
    K.q(700, () => { icons[5].style.background = '#6b4e12'; K.pop(icons[5]); K.floatText(198, 100, '✨'); });
    K.wait(1200);
  }

  function buddyScene(K) {
    const wall = K.box(20, 10, 220, 104, 'border-radius:12px;background:#4e3c52');
    const win = K.box(34, 24, 44, 50, 'border-radius:4px;border:3px solid #7a5236;background:#26375a;font-size:22px', '🌙');
    K.box(104, 40, 52, 52, 'border-radius:12px;overflow:hidden;background:rgba(0,0,0,.2)', face());
    K.box(70, 92, 130, 10, 'border-radius:3px;background:#8a5a33');
    const pet = K.box(166, 64, 30, 30, 'font-size:24px;opacity:0', '🐱');
    const tabs = [T('Avatar'), T('Oda'), T('Evcil Hayvan')].map((l, i) => K.box(16 + i * 78, 126, 72, 30, 'border-radius:10px;font-size:10px;text-align:center;background:' + C.cell, l));
    const on = i => tabs.forEach((e, k) => { e.style.background = k === i ? '#a85f30' : C.cell; });
    const hand = K.hand(235, 165);
    K.wait(200);
    K.tap(hand, 130, 143, () => { on(1); wall.style.background = '#3f6257'; win.textContent = '🌧️'; });
    K.wait(500);
    K.tap(hand, 208, 143, () => { on(2); pet.style.opacity = '1'; K.pop(pet); });
    K.wait(1200);
  }

  function onlineScene(K) {
    const names = ['🦊', '🐼', '🐸'];
    K.box(24, 98, 212, 12, 'border-radius:3px;background:#8a5a33');
    K.box(34, 52, 44, 46, 'border-radius:12px;overflow:hidden;background:' + C.cell, face());
    names.forEach((n, i) => { const e = K.box(84 + i * 50, 52, 44, 46, 'border-radius:12px;font-size:26px;opacity:0;background:' + C.cell, n); K.at(500 + i * 450, () => { e.style.opacity = '1'; K.pop(e); }); });
    const lab = K.label(0, 128, W, '🌐 ' + T('Oda kodu') + ': ABC123', 'color:' + C.sky);
    K.wait(2000);
    K.q(200, () => { lab.innerHTML = '📚 ' + T('Birlikte odak') + ' • 25:00'; K.pop(lab); });
    K.wait(1500);
  }

  function remindScene(K) {
    const row = (y, t) => { K.box(24, y, 212, 36, 'border-radius:12px;background:' + C.panel + ';justify-content:flex-start;padding:0 12px;font-size:11px', t); const s = K.box(194, y + 9, 32, 18, 'border-radius:99px;background:#4a3e34'); const k = K.box(197, y + 12, 12, 12, 'border-radius:50%;background:#fff'); return () => { s.style.background = '#6f8a5c'; k.style.transform = 'translateX(14px)'; }; };
    const a = row(24, '⏰ ' + T('Süre bitince alarm')), b = row(70, '🔔 ' + T('Hatırlatıcılar'));
    const hand = K.hand(235, 165);
    K.wait(200);
    K.tap(hand, 210, 43, a); K.wait(200); K.tap(hand, 210, 89, b);
    const n = K.box(30, 122, 200, 34, 'border-radius:12px;background:' + C.cell + ';border:1px solid ' + C.line + ';font-size:11px;opacity:0', '🔔 ' + T('Çalışma vakti!'));
    K.q(500, () => { n.style.opacity = '1'; K.pop(n); });
    K.wait(1400);
  }

  window.openAppGuide = function () {
    openGuideSheet({
      icon: '📖', sub: 'Uygulama rehberi', name: 'Benimle Çalış',
      top: '👆 Uygulama içinde tarif et',
      onTop: () => onboardReplay(),
      steps: [
        ['<b>Tek Tuşla Başla</b> ile odak süresi başlar. Süre bitince mola gelir.', startScene],
        ['Çalıştıkça altın kazanırsın. Her <b>1 saatlik odakta</b> odana bir sandık düşer.', rewardScene],
        ['Her 25 dakika odak <b>1 oyun bileti</b> verir. Oyunlarda kazandığın kupalar Kupa Odası\'nda durur.', gamesScene],
        ['<b>Arkadaşım</b> menüsünde avatarını giydir, odanı döşe, evcil hayvanını büyüt.', buddyScene],
        ['<b>Çevrimiçi</b> modda arkadaşlarınla aynı odada çalış, sıralamada yarış.', onlineScene],
        ['<b>Ayarlar</b>\'dan alarmı, hatırlatma saatlerini, sesi ve dili değiştirebilirsin.', remindScene]
      ]
    });
  };
})();
