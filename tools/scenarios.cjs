const startNew = async ({ press, wait, ev }) => {
  await wait(500);
  await ev(() => { window.__game.ui.fast = true; });
  await press('Enter');
  await wait(1800);
  for (let i = 0; i < 4; i++) { await press('Enter'); await wait(150); }
};
module.exports = {
  title: async ({ shot, wait }) => { await wait(1200); await shot('title'); },
  start: async (c) => {
    await startNew(c);
    await c.wait(600);
    await c.shot('start');
    console.log(await c.ev(() => ({ mode: window.__game.game.mode, x: window.__game.game.player.x, z: window.__game.game.player.z, roamers: window.__game.overworld.roamers.length, frames: window.__game.game.frames })));
  },
};
module.exports.startNew = startNew;
const tp = (c, x, z) => c.ev(([x, z]) => window.__game.overworld.teleportPlayer(x, z), [x, z]);
const spam = async (c, key, n, ms = 120) => { for (let i = 0; i < n; i++) { await c.press(key); await c.wait(ms); } };
const state = (c) => c.ev(() => { const g = window.__game.game; return { mode: g.mode, busy: window.__game.ui.busy, flags: g.state.flags, quests: g.state.quests, party: g.state.party.map((m) => m.species + ':' + m.level + ':' + m.hp), items: g.state.items, x: +g.player.x.toFixed(1), z: +g.player.z.toFixed(1) }; });
module.exports.tp = tp; module.exports.spam = spam; module.exports.state = state;
module.exports.maren = async (c) => {
  await startNew(c);
  await tp(c, 22.5, 78.9);
  await c.wait(300);
  await c.press('KeyW', 80);
  await c.wait(200);
  await c.shot('maren0');
  await c.press('KeyE');
  await spam(c, 'Enter', 6);
  await c.wait(400);
  await c.shot('starter');
  await c.press('ArrowLeft');
  await c.press('Enter');
  await c.wait(300);
  await c.press('Enter'); // Ja
  await spam(c, 'Enter', 14);
  await c.wait(500);
  await c.shot('maren1');
  console.log(await state(c));
};
module.exports.aim = async (c) => {
  await startNew(c);
  await c.ev(() => { window.__game.debugStart('zuendel', 5); window.__game.game.state.defeatedTrainers.push('t_mia', 't_tomte'); });
  // nächstes wildes Wesen in den Wiesen suchen und 5 Felder südlich davon hinstellen
  const r = await c.ev(() => {
    const ow = window.__game.overworld; const g = window.__game.game;
    const rs = ow.roamers.filter((r) => r.zone === 2 && !r.special && r.actor.z < 82 && r.actor.z > 68 && r.actor.x > 44 && r.actor.x < 64);
    const r = rs[0];
    r.state = 'idle'; r.timer = 999; r.cooldown = 999; r.actor.facing = -Math.PI / 2;
    const [x, z] = g.world.findFree(r.actor.x, r.actor.z + 4);
    ow.teleportPlayer(x, z);
    g.player.facing = -Math.PI / 2;
    return { sp: r.mon.species, lv: r.mon.level, rx: r.actor.x, rz: r.actor.z, x, z };
  });
  console.log(r);
  await c.wait(500);
  await c.shot('meadow');
  await c.press('KeyF');
  await c.wait(900);
  await c.shot('aim1');
  await c.page.keyboard.down('Space');
  for (let i = 0; i < 40; i++) { await c.wait(25); if (await c.ev(() => document.querySelector('#aim .ret').classList.contains('lock'))) break; }
  await c.page.keyboard.up('Space');
  await c.shot('aim2');
  await c.wait(600);
  await c.shot('aim3');
  await c.wait(1300);
  await c.shot('aim4');
  await c.wait(2500);
  await c.shot('aim5');
  await spam(c, 'Enter', 3, 300);
  console.log(await state(c));
};
module.exports.pond = async (c) => {
  await startNew(c);
  await c.ev(() => { window.__game.debugStart('zuendel', 5); window.__game.game.state.defeatedTrainers.push('t_mia', 't_tomte'); });
  await tp(c, 56.5, 80.5);
  await c.wait(600);
  await c.shot('pond');
};
module.exports.battle = async (c) => {
  await startNew(c);
  await c.ev(() => { window.__game.debugStart('zuendel', 7); window.__game.game.state.defeatedTrainers.push('t_mia', 't_tomte'); });
  await c.ev(() => {
    const ow = window.__game.overworld; const g = window.__game.game;
    const rs = ow.roamers.filter((r) => r.zone === 2 && !r.special && r.actor.z < 82 && r.actor.z > 68 && r.actor.x > 44 && r.actor.x < 64);
    const r = rs[0];
    const [x, z] = g.world.findFree(r.actor.x - 5, r.actor.z + 1);
    ow.teleportPlayer(x, z);
    g.run(() => ow.wildBattle(r, false));
  });
  await c.wait(3500);
  await c.shot('battle1');
  await c.press('Enter'); // Angriff
  await c.wait(300);
  await c.press('ArrowRight'); await c.wait(100); await c.press('ArrowDown'); await c.wait(150);
  await c.shot('battle2');
  // Funkenflug wählen (3. Attacke bei St. 7: kratzhieb, bruellen, funkenflug)
  await c.ev(() => { window.__game.ui.fast = false; });
  await c.press('ArrowUp'); await c.wait(100); await c.press('ArrowLeft'); await c.wait(100); await c.press('ArrowDown'); await c.wait(100);
  await c.press('Enter');
  await c.wait(1500);
  await c.shot('battle3');
  await c.wait(900);
  await c.shot('battle4');
  await c.wait(2500);
  await c.shot('battle5');
  await c.ev(() => { window.__game.ui.fast = true; });
  await c.wait(4000);
  await c.shot('battle6');
  console.log(await c.ev(() => { const g = window.__game.game; return { mode: g.mode, party: g.state.party.map((m) => m.species + ':' + m.level + ':' + m.hp) }; }));
};
module.exports.pond2 = async (c) => {
  await startNew(c);
  await c.ev(() => { window.__game.debugStart('zuendel', 5); });
  await tp(c, 56.5, 80.5);
  await c.ev(() => { window.__game.game.view.group.traverse((o) => { if (o.isMesh && o.material && o.material.transparent && o.material.opacity < 1) o.visible = false; }); });
  await c.wait(600);
  await c.shot('pond2');
};
module.exports.pond3 = async (c) => {
  await startNew(c);
  await c.ev(() => { window.__game.debugStart('zuendel', 5); });
  await tp(c, 56.5, 80.5);
  await c.wait(400);
  const info = await c.ev(() => {
    const g = window.__game.game; let w;
    g.view.group.traverse((o) => { if (o.isMesh && o.material && o.material.transparent && o.material.opacity < 1) w = o; });
    const m = w.material;
    return { off: [m.map.offset.x, m.map.offset.y], rep: [m.map.repeat.x, m.map.repeat.y], wrap: [m.map.wrapS, m.map.wrapT], ver: m.map.version, mag: m.map.magFilter, min: m.map.minFilter, cs: m.map.colorSpace, flipY: m.map.flipY, pos: Array.from(w.geometry.attributes.position.array.slice(0, 9)), imgData: Array.from(m.map.image.getContext('2d').getImageData(0, 0, 4, 1).data) };
  });
  console.log(JSON.stringify(info));
};
module.exports.pond4 = async (c) => {
  await startNew(c);
  await c.ev(() => { window.__game.debugStart('zuendel', 5); });
  await tp(c, 56.5, 81.5);
  await c.wait(400);
  const px = async (label) => {
    await c.wait(250);
    const buf = await c.page.screenshot({ clip: { x: 600, y: 640, width: 2, height: 2 } });
    require('fs').writeFileSync(`tools/out/px_${label}.png`, buf);
    const col = await c.ev(() => { const g = window.__game.game; const gl = g.renderer.getContext(); g.renderer.render(g.scene, g.camera); const p = new Uint8Array(4); gl.readPixels(300, 40, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); return Array.from(p); });
    console.log(label, col);
  };
  await px('default');
  await c.ev(() => { const g = window.__game.game; g.view.group.traverse((o) => { if (o.isMesh && o.material && o.material.transparent && o.material.opacity < 1) window.__w = o; }); window.__w.material.color.set(0xff0000); });
  await px('red');
  await c.ev(() => { window.__w.material.color.set(0xffffff); window.__w.material.fog = false; window.__w.material.needsUpdate = true; });
  await px('nofog');
  await c.ev(() => { console.log('fog', JSON.stringify({ near: window.__game.game.scene.fog.near, far: window.__game.game.scene.fog.far, c: window.__game.game.scene.fog.color.getHexString() })); });
};
module.exports.pond5 = async (c) => {
  await startNew(c);
  await c.ev(() => { window.__game.debugStart('zuendel', 5); });
  await tp(c, 56.5, 81.5);
  await c.wait(400);
  const crop = async (label) => { await c.wait(300); await c.page.screenshot({ path: `tools/out/pond_${label}.png`, clip: { x: 300, y: 380, width: 640, height: 300 } }); };
  await c.ev(() => { const g = window.__game.game; g.view.group.traverse((o) => { if (o.isMesh && o.material && o.material.transparent && o.material.opacity < 1) window.__w = o; }); window.__w.material.color.set(0xff0000); });
  await crop('red');
  await c.ev(() => { window.__w.material.color.set(0xffffff); window.__w.material.transparent = false; window.__w.material.opacity = 1; window.__w.material.needsUpdate = true; });
  await crop('opaque');
};
module.exports.pond6 = async (c) => {
  await startNew(c);
  await c.ev(() => { window.__game.debugStart('zuendel', 5); });
  await tp(c, 56.5, 81.5);
  await c.wait(400);
  for (let i = 0; i < 6; i++) {
    await c.wait(130);
    await c.page.screenshot({ path: `tools/out/pw_${i}.png`, clip: { x: 600, y: 600, width: 8, height: 8 } });
    const info = await c.ev(() => { const g = window.__game.game; let w; g.view.group.traverse((o) => { if (o.isMesh && o.material && o.material.transparent && o.material.opacity < 1) w = o; }); const im = w.material.map.image; return { t: +(g.time * 1.6 % 2).toFixed(2), px: Array.from(im.getContext('2d').getImageData(5, 5, 1, 1).data), tint: getComputedStyle(document.getElementById('tint')).backgroundColor, flash: getComputedStyle(document.getElementById('flash')).opacity }; });
    console.log(i, JSON.stringify(info));
  }
};
module.exports.pond7 = async (c) => {
  await startNew(c);
  await c.ev(() => { window.__game.debugStart('zuendel', 5); });
  await tp(c, 56.5, 81.5);
  await c.wait(400);
  const probe = async (label, fn) => {
    await c.ev(fn);
    await c.wait(200);
    await c.page.screenshot({ path: `tools/out/pw_${label}.png`, clip: { x: 600, y: 600, width: 8, height: 8 } });
  };
  const pre = () => { const g = window.__game.game; g.view.group.traverse((o) => { if (o.isMesh && o.material && o.material.transparent && o.material.opacity < 1) window.__w = o; }); };
  await c.ev(pre);
  await probe('a_default', () => {});
  await probe('b_grey', () => { window.__w.material.color.set(0x808080); });
  await probe('c_white', () => { window.__w.material.color.set(0xffffff); });
  await probe('d_op1', () => { window.__w.material.opacity = 0.999; });
  await probe('e_op05', () => { window.__w.material.opacity = 0.5; });
  await probe('f_order0', () => { window.__w.material.opacity = 0.86; window.__w.renderOrder = 0; });
  await probe('g_notint', () => { document.getElementById('tint').style.display = 'none'; });
  await probe('h_noui', () => { document.getElementById('ui').style.display = 'none'; });
};
module.exports.pond8 = async (c) => {
  await startNew(c);
  await c.ev(() => { window.__game.debugStart('zuendel', 5); });
  await tp(c, 56.5, 81.5);
  await c.wait(400);
  const probe = async (label, fn) => {
    await c.ev(fn);
    await c.wait(200);
    await c.page.screenshot({ path: `tools/out/pw_${label}.png`, clip: { x: 600, y: 600, width: 8, height: 8 } });
  };
  await c.ev(() => { const g = window.__game.game; g.view.group.traverse((o) => { if (o.isMesh && o.material && o.material.transparent && o.material.opacity < 1) window.__w = o; }); });
  await probe('a_default', () => {});
  await probe('b_needsUpdate', () => { window.__w.material.needsUpdate = true; });
  await probe('c_depthWriteOff', () => { window.__w.material.depthWrite = false; });
  await probe('d_fogoff', () => { window.__w.material.fog = false; window.__w.material.needsUpdate = true; });
  console.log(await c.ev(() => { const g = window.__game.game; const f = g.scene.fog; return { fogColor: f.color.getHexString(), near: f.near, far: f.far, bg: g.scene.background.getHexString(), camPos: g.camera.position.toArray(), wpos: window.__w.position.toArray(), bs: window.__w.geometry.boundingSphere && window.__w.geometry.boundingSphere.radius }; }));
};
const drive = async (c, cond, timeout = 60000, label = '') => {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await c.ev(cond)) return true;
    await c.press('Enter', 30);
    await c.wait(30);
  }
  console.log('TIMEOUT', label, JSON.stringify(await state(c)));
  return false;
};
const idle = () => window.__game.game.mode === 'explore' && !window.__game.ui.busy;
module.exports.drive = drive; module.exports.idle = idle;
module.exports.story = async (c) => {
  await startNew(c);
  await c.ev(() => {
    const G = window.__game; const g = G.game;
    G.debugStart('zuendel', 46);
    G.addMon(g.state, G.makeMon('wuschel', 40));
    G.addMon(g.state, G.makeMon('tropfel', 40));
    g.state.defeatedTrainers.push('t_mia', 't_tomte', 't_ole', 't_spaeher1', 't_runa', 't_spaeher2', 't_nele', 't_ylva');
    g.state.quests.q1 = 2;
    for (const m of g.state.party) m.moves = ['wuchtschlag'];
    g.timeScale = 3;
  });
  const talk = async (x, z, label, until) => {
    await tp(c, x, z);
    await c.wait(200);
    await c.press('KeyW', 60);
    await c.wait(150);
    await c.press('KeyE');
    await c.wait(200);
    const ok = await drive(c, until || idle, 90000, label);
    console.log(label, ok ? 'ok' : 'FAILED');
  };
  // Kapitel 1 abschließen
  await talk(22.5, 78.9, 'maren', () => !!window.__game.game.state.flags.main1_done && window.__game.game.mode === 'explore' && !window.__game.ui.busy);
  // Kapitel 2: Handlanger im Wald
  await tp(c, 92.5, 66.5);
  await c.wait(400);
  await c.shot('story_forest');
  await c.ev(() => window.__game.input.press('up'));
  await c.wait(900);
  await c.ev(() => window.__game.input.release('up'));
  console.log('grunt1', await drive(c, () => !!window.__game.game.state.flags.grunt1_done && window.__game.game.mode === 'explore' && !window.__game.ui.busy, 120000, 'grunt1'));
  // Talfurt: Ilva
  await talk(96.5, 40.9, 'ilva1', () => !!window.__game.game.state.flags.main2_done && window.__game.game.mode === 'explore' && !window.__game.ui.busy);
  await c.shot('story_talfurt');
  await talk(96.5, 40.9, 'ilva2', () => !!window.__game.game.state.flags.has_siegel && window.__game.game.mode === 'explore' && !window.__game.ui.busy);
  // Glutkamm: Varn
  await tp(c, 62.5, 40.5);
  await c.wait(500);
  await c.shot('story_glut');
  await tp(c, 58.5, 33.6);
  await c.wait(300);
  console.log('varn', await drive(c, () => !!window.__game.game.state.flags.main4_done && window.__game.game.mode === 'explore' && !window.__game.ui.busy, 150000, 'varn'));
  // Frostkuppe
  await tp(c, 48.5, 15.5);
  await c.wait(500);
  await c.shot('story_frost');
  await tp(c, 29.5, 14.5);
  await c.wait(300);
  console.log('guard2', await drive(c, () => !!window.__game.game.state.flags.guard2 && window.__game.game.mode === 'explore' && !window.__game.ui.busy, 150000, 'guard2'));
  // Sternwarte
  await tp(c, 19.5, 14.5);
  await c.wait(500);
  await c.shot('story_sternwarte');
  await tp(c, 14.5, 16.2);
  await c.wait(300);
  await drive(c, () => !!window.__game.game.state.flags.selvar_done, 200000, 'selvar');
  await c.wait(1500);
  await c.shot('story_aethyr');
  console.log('ende', await drive(c, () => !!window.__game.game.state.flags.game_complete && document.getElementById('credits'), 200000, 'aethyr'));
  await c.wait(500);
  await c.shot('story_credits');
  await drive(c, idle, 20000, 'credits');
  await c.wait(500);
  await c.shot('story_end');
  const s = await state(c);
  console.log(JSON.stringify({ flags: s.flags, quests: s.quests, party: s.party }));
};
module.exports.ending = async (c) => {
  await startNew(c);
  await c.ev(() => {
    const G = window.__game; const g = G.game;
    G.debugStart('brandur', 55, ['hasStarter', 'main1_done', 'grunt1_done', 'main2_done', 'has_siegel', 'main4_done', 'guard2', 'selvar_done']);
    g.state.quests = { q1: 'done', q2: 'done', q3: 'done', q4: 'done', q5: 2 };
    for (const m of g.state.party) m.moves = ['glutwalze'];
    g.timeScale = 3;
  });
  await tp(c, 14.5, 16.2);
  await c.wait(1200);
  await c.shot('end_aethyr');
  await drive(c, () => window.__game.game.mode === 'battle', 30000, 'aethyr-battle');
  await c.wait(1500);
  await c.shot('end_battle');
  console.log('ende', await drive(c, () => !!window.__game.game.state.flags.game_complete && !!document.getElementById('credits'), 120000, 'aethyr'));
  await c.wait(600);
  await c.shot('end_credits');
  await drive(c, idle, 20000, 'credits');
  await c.wait(600);
  await c.shot('end_after');
  const s = await state(c);
  console.log(JSON.stringify({ flags: s.flags, quests: s.quests, party: s.party, items: s.items }));
};
module.exports.menus = async (c) => {
  await startNew(c);
  await c.ev(() => {
    const G = window.__game; const g = G.game;
    G.debugStart('zuendel', 12, ['hasStarter', 'main1_done', 'grunt1_done', 'main2_done']);
    for (const sp of ['wuschel', 'pieplo', 'fuenkchen', 'kieselkroete_glut', 'schemel', 'lichtel', 'quellux']) G.addMon(g.state, G.makeMon(sp, 10));
    g.state.party[1].hp = 5; g.state.party[2].status = 'brand';
    g.state.quests = { q1: 'done', q2: 'done', q3: 0, sq_herde: 0, sq_kodex: 0 };
    g.state.money = 1500;
    g.state.defeatedTrainers.push('t_mia', 't_tomte');
  });
  await c.wait(300);
  await c.press('Tab'); await c.wait(300); await c.shot('menu_pause');
  await c.press('Enter'); await c.wait(300); await c.press('ArrowDown'); await c.wait(200); await c.shot('menu_party');
  await c.press('Enter'); await c.wait(200); await c.shot('menu_party2'); await c.press('Escape'); await c.wait(150); await c.press('Escape'); await c.wait(200);
  await c.press('ArrowDown'); await c.press('Enter'); await c.wait(300); await c.shot('menu_box'); await c.press('Escape'); await c.wait(200);
  await c.press('ArrowDown'); await c.press('Enter'); await c.wait(300); await c.shot('menu_bag'); await c.press('Escape'); await c.wait(200);
  await c.press('ArrowDown'); await c.press('Enter'); await c.wait(300); await c.press('ArrowRight'); await c.press('ArrowDown'); await c.wait(200); await c.shot('menu_dex'); await c.press('Escape'); await c.wait(200);
  await c.press('ArrowDown'); await c.press('Enter'); await c.wait(300); await c.shot('menu_quests'); await c.press('Escape'); await c.wait(200);
  await c.press('ArrowDown'); await c.press('ArrowDown'); await c.press('ArrowDown'); await c.press('Enter'); await c.wait(300); await c.shot('menu_help'); await c.press('Escape'); await c.wait(200);
  await c.press('Escape'); await c.wait(300);
  // Laden in Talfurt
  await tp(c, 101, 47.9); await c.wait(300); await c.press('KeyW', 80); await c.wait(200); await c.shot('talfurt_stall');
  await c.press('KeyE'); await spam(c, 'Enter', 5, 200); await c.wait(300); await c.shot('menu_shop');
  await c.press('Enter'); await c.wait(200); await c.shot('menu_shop2'); await c.press('Enter'); await c.wait(200); await c.press('Escape'); await c.wait(300);
  console.log(await state(c));
};
module.exports.fire = async (c) => {
  await startNew(c);
  await c.ev(() => {
    const G = window.__game; const g = G.game;
    G.debugStart('zuendel', 9);
    g.state.party[0].moves = ['funkenflug', 'flammenstoss', 'kratzhieb', 'bruellen'];
    g.state.defeatedTrainers.push('t_mia', 't_tomte');
    const ow = G.overworld;
    // Gegner im hohen Gras
    const r = ow.roamers.find((r) => r.zone === 2 && !r.special);
    const spot = [52.5, 67.5];
    const [x, z] = g.world.findFree(spot[0], spot[1]);
    r.actor.setPos(x, z); r.mon.level = 9; r.mon.hp = 200; r.mon.species = 'wuschel';
    ow.teleportPlayer(x - 5, z + 0.5);
    window.__r = r;
    window.__game.ui.fast = false;
    g.run(() => ow.wildBattle(r, false));
  });
  await c.wait(5500);
  await c.press('Enter'); await c.wait(300); await c.press('ArrowRight'); await c.wait(120); await c.shot('fire0');
  await c.press('Enter'); // Flammenstoß
  await c.wait(1300); await c.shot('fire1');
  await c.wait(1200); await c.shot('fire2');
  await c.wait(2500); await c.shot('fire3');
  await c.ev(() => { window.__game.ui.fast = true; });
  await c.wait(5000);
  await c.shot('fire4');
  console.log(await c.ev(() => { const g = window.__game.game; return { mode: g.mode, hp: window.__r.mon.hp }; }));
};
module.exports.catchbattle = async (c) => {
  await startNew(c);
  await c.ev(() => {
    const G = window.__game; const g = G.game;
    G.debugStart('zuendel', 9);
    g.state.defeatedTrainers.push('t_mia', 't_tomte');
    const ow = G.overworld;
    const r = ow.roamers.find((r) => r.zone === 2 && !r.special && r.actor.z < 82 && r.actor.z > 68 && r.actor.x > 44 && r.actor.x < 64);
    r.mon.hp = 1; window.__r = r;
    const [x, z] = g.world.findFree(r.actor.x - 5, r.actor.z + 1);
    ow.teleportPlayer(x, z);
    g.run(() => ow.wildBattle(r, false));
  });
  await c.wait(4000);
  await c.press('ArrowRight'); await c.wait(150); await c.press('Enter'); // Siegelstein
  await c.wait(1200);
  await c.shot('cb_aim');
  await c.page.keyboard.down('Space');
  for (let i = 0; i < 120; i++) { await c.wait(20); if (await c.ev(() => document.querySelector('#aim .ret').classList.contains('lock'))) break; }
  await c.page.keyboard.up('Space');
  await c.wait(900); await c.shot('cb_1');
  await c.wait(1500); await c.shot('cb_2');
  await c.wait(3000); await c.shot('cb_3');
  await drive(c, idle, 40000, 'catch-end');
  console.log(await state(c));
};

module.exports.dex = async (c) => {
  await startNew(c);
  const info = await c.ev(() => {
    const G = window.__game; const g = G.game;
    G.debugStart('zuendel', 12);
    const all = [...new Set(G.overworld.roamers.map((r) => r.mon.species))];
    for (const r of G.overworld.roamers.slice(0, 40)) { if (!g.state.seen.includes(r.mon.species)) g.state.seen.push(r.mon.species); }
    for (const sp of g.state.seen.slice(0, 14)) if (!g.state.caught.includes(sp)) g.state.caught.push(sp);
    return { roamers: G.overworld.roamers.length, distinct: all.length };
  });
  console.log(info);
  await tp(c, 50.5, 78.5); await c.wait(600); await c.shot('gen_meadow');
  await c.press('Tab'); await c.wait(200);
  await c.press('ArrowDown'); await c.press('ArrowDown'); await c.press('ArrowDown'); await c.press('Enter'); await c.wait(400);
  for (let i = 0; i < 9; i++) await c.press('ArrowDown', 30);
  await c.wait(300); await c.shot('gen_dex');
};
module.exports.cc0 = async (c) => {
  await startNew(c);
  const info = await c.ev(() => {
    const G = window.__game; const g = G.game;
    G.debugStart('zuendel', 12);
    g.state.defeatedTrainers.push('t_mia', 't_tomte');
    const ids = ['cc_wolf', 'cc_fire_elemental', 'cc_ice_dragon', 'cc_giant_frog', 'cc_hippogriff', 'cc_wandering_mushroom', 'cc_quokka'];
    ids.forEach((id, i) => { const r = G.overworld.addRoamer(G.makeMon(id, 8), 49 + i * 1.8, 80.5, 2); r.state = 'stun'; r.timer = 9999; r.actor.facing = i % 2 ? 0 : Math.PI; });
    for (const id of ids) G.addMon(g.state, G.makeMon(id, 9));
    G.overworld.teleportPlayer(54.5, 84);
    return { total: Object.keys(G.overworld).length, size: ids.map((id) => g.state.party.length) .length };
  });
  await c.wait(900); await c.shot('cc0_world');
  await c.press('Tab'); await c.wait(200); await c.press('Enter'); await c.wait(300); await c.press('ArrowDown'); await c.press('ArrowDown'); await c.wait(200); await c.shot('cc0_party');
};
module.exports.gfx = async (c) => {
  await c.wait(2500); await c.shot('gfx_title');
  await startNew(c);
  await c.ev(() => { const G = window.__game; G.debugStart('zuendel', 12, ['hasStarter','main1_done','grunt1_done','main2_done','has_siegel','main4_done']); G.game.state.defeatedTrainers.push('t_mia','t_tomte','t_ole','t_spaeher1','t_runa','t_spaeher2','t_nele','t_ylva'); });
  const spots = [['village', 20.5, 80.5], ['meadow', 50.5, 80], ['forest', 88.5, 73.5], ['lake', 31.5, 53.5], ['ridge', 62.5, 42.5], ['frost', 50.5, 16.5]];
  for (const [n, x, z] of spots) { await tp(c, x, z); await c.wait(2600); await c.shot('gfx_' + n); }
};
module.exports.gfx2 = async (c) => {
  await startNew(c);
  await c.ev(() => { const G = window.__game; G.debugStart('zuendel', 9); G.game.state.party[0].moves = ['flammenstoss', 'funkenflug', 'kratzhieb', 'bruellen']; G.game.state.defeatedTrainers.push('t_mia', 't_tomte');
    const ow = G.overworld; const g = G.game; const r = ow.roamers.find((r) => r.zone === 2 && !r.special); const [x, z] = g.world.findFree(52.5, 67.5); r.actor.setPos(x, z); r.mon.hp = 300; ow.teleportPlayer(x - 5, z + 0.5); G.ui.fast = false; g.run(() => ow.wildBattle(r, false)); });
  await c.wait(7000); await c.press('Enter'); await c.wait(400); await c.press('Enter'); await c.wait(3200); await c.shot('gfx_battle');
  await c.ev(() => { window.__game.ui.fast = true; window.__game.game.pipe.setQuality('low'); window.__game.game.resize(); });
  await c.wait(1500); await c.shot('gfx_low');
  console.log(await c.ev(() => ({ q: window.__game.game.pipe.quality, h: window.__game.game.pipe.height, calls: window.__game.game.renderer.info.render.calls })));
};
module.exports.gfx3 = async (c) => {
  await startNew(c);
  await spam(c, 'Enter', 4, 200);
  await c.ev(() => { const G = window.__game; G.debugStart('zuendel', 12, ['hasStarter','main1_done','grunt1_done','main2_done','has_siegel','main4_done']); G.game.state.defeatedTrainers.push('t_mia','t_tomte','t_ole','t_spaeher1','t_runa','t_spaeher2','t_nele','t_ylva'); });
  for (const [n, x, z] of [['frost', 50.5, 16.5], ['village', 20.5, 80.5]]) { await tp(c, x, z); await c.wait(3200); await c.shot('gfx3_' + n); }
};
