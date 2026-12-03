/* Crater Keep — all the game content: shells, enemies, towers, relic cards, weather and waves. */
(function (CK) {
  'use strict';

  /* ------------------------------------------------------------------ shells
     dmg / r = blast damage and radius, crater = how big a hole it digs, cd = cooldown in seconds
     (0 = it only needs the normal reload), windK = how much the wind pushes it. */
  const AMMO = {
    mortar: {
      id: 'mortar', name: 'Mortar', shape: 'mortar', color: '#ffd27a',
      dmg: 34, r: 54, crater: 30, knock: 1, cd: 0, windK: 1,
      desc: 'Your reliable high-explosive shell. Every hit digs a crater.'
    },
    driller: {
      id: 'driller', name: 'Driller', shape: 'driller', color: '#ff9d4a', rarity: 0,
      dmg: 85, r: 62, crater: 44, knock: 1.2, cd: 5, windK: 0.7, drill: 74, pierce: true,
      desc: 'Bores into the ground before it blows, leaving a deep shaft. Ignores shields and armour.'
    },
    mound: {
      id: 'mound', name: 'Earthmover', shape: 'mound', color: '#c2915c', rarity: 0,
      dmg: 10, r: 70, crater: 0, knock: 0, cd: 5.5, windK: 1, mound: { h: 88, w: 64 },
      desc: 'Throws up a wall of dirt and tosses anyone standing there into the air.'
    },
    cluster: {
      id: 'cluster', name: 'Cluster', shape: 'cluster', color: '#ff6d6d', rarity: 0,
      dmg: 17, r: 36, crater: 16, knock: 0.7, cd: 5, windK: 1, split: 6,
      desc: 'Splits into six bomblets that carpet a wide strip of ground.'
    },
    fire: {
      id: 'fire', name: 'Firepot', shape: 'fire', color: '#ff7a2f', rarity: 0,
      dmg: 8, r: 46, crater: 0, knock: 0, cd: 6, windK: 1.1, fire: { t: 6, r: 54, dps: 15 },
      desc: 'Splashes clinging fire that runs downhill and pools in craters.'
    },
    frost: {
      id: 'frost', name: 'Frostbomb', shape: 'frost', color: '#8fe3ff', rarity: 0,
      dmg: 14, r: 120, crater: 0, knock: 0, cd: 6.5, windK: 1, frost: { k: 0.55, t: 5, freeze: 1.6 },
      desc: 'Flash-freezes a wide area. Chilled enemies are slow and take extra blast damage.'
    },
    arc: {
      id: 'arc', name: 'Stormcaller', shape: 'arc', color: '#fff36b', rarity: 1,
      dmg: 20, r: 44, crater: 14, knock: 0.5, cd: 6.5, windK: 0.9, arc: { n: 6, dmg: 34, range: 230 },
      desc: 'Lightning leaps from enemy to enemy. Chilled or soaked targets carry it further.'
    },
    bouncer: {
      id: 'bouncer', name: 'Skipper', shape: 'bouncer', color: '#7dffb0', rarity: 0,
      dmg: 24, r: 44, crater: 18, knock: 0.8, cd: 4, windK: 1, bounces: 3,
      desc: 'Skips across the battlefield, exploding on every bounce.'
    },
    well: {
      id: 'well', name: 'Singularity', shape: 'well', color: '#b58cff', rarity: 2,
      dmg: 70, r: 100, crater: 44, knock: 0.3, cd: 10, windK: 0.6, well: { t: 2.2, r: 230 },
      desc: 'Opens a gravity well that drags enemies into one spot, then implodes.'
    },
    flare: {
      id: 'flare', name: 'Skyfall Flare', shape: 'flare', color: '#ff5fa8', rarity: 2,
      dmg: 0, r: 0, crater: 0, knock: 0, cd: 14, windK: 1, flare: 1.3,
      desc: 'Marks a spot. A moment later something very large arrives from above.'
    },
    /* internal projectiles, never offered as cards */
    bomblet: { id: 'bomblet', internal: true, shape: 'bomblet', color: '#ff6d6d', dmg: 17, r: 36, crater: 16, knock: 0.7, windK: 1, trail: 3, glow: 12 },
    shard: { id: 'shard', internal: true, shape: 'shard', color: '#ffe9a8', dmg: 12, r: 0, crater: 0, knock: 0, windK: 0, trail: 2, glow: 8 },
    meteor: { id: 'meteor', internal: true, shape: 'meteor', color: '#ff8a3c', dmg: 170, r: 124, crater: 72, knock: 1.6, windK: 0, trail: 18, glow: 70 },
    pod: { id: 'pod', internal: true, shape: 'pod', color: '#c9cfe2', dmg: 0, r: 0, crater: 0, knock: 0, windK: 0.8, trail: 5, glow: 20 }
  };
  const AMMO_ORDER = ['driller', 'mound', 'cluster', 'fire', 'frost', 'arc', 'bouncer', 'well', 'flare'];

  /* ------------------------------------------------------------------ enemies */
  const ENEMIES = {
    clanker: {
      id: 'clanker', name: 'Clanker', hp: 30, speed: 42, climb: 27, r: 16, h: 50, mass: 1,
      atk: 2, atkRate: 1.0, reach: 16, scrap: 2, score: 10,
      tip: 'The rank and file. Craters slow them right down.'
    },
    scuttler: {
      id: 'scuttler', name: 'Scuttler', hp: 16, speed: 90, climb: 68, r: 10, h: 20, mass: 0.6,
      atk: 1, atkRate: 0.7, reach: 12, scrap: 1, score: 8, wallCrawler: true,
      tip: 'Fast, and it runs up crater walls as if they were flat.'
    },
    ram: {
      id: 'ram', name: 'Ram', hp: 64, shield: 70, speed: 34, climb: 21, r: 20, h: 58, mass: 2.2,
      atk: 5, atkRate: 1.3, reach: 32, scrap: 4, score: 25,
      tip: 'Its shield eats anything that lands in front of it. Drop shells behind it.'
    },
    sapper: {
      id: 'sapper', name: 'Sapper', hp: 22, speed: 56, climb: 34, r: 13, h: 42, mass: 0.8,
      atk: 12, suicide: true, leap: { every: 1.5, vx: 185, vy: 350 }, reach: 14, scrap: 2, score: 18,
      tip: 'Hops over your craters and blows itself up against the wall.'
    },
    gasbag: {
      id: 'gasbag', name: 'Gasbag', hp: 30, speed: 40, r: 24, h: 60, mass: 1, flying: true,
      bomb: { dmg: 7, rate: 2.8 }, scrap: 3, score: 22,
      tip: 'Floats over every crater and bombs the Keep. Shoot it down or launch a Flak Nest.'
    },
    dart: {
      id: 'dart', name: 'Dart', hp: 10, speed: 150, r: 10, h: 16, mass: 0.5, flying: true,
      kamikaze: 4, scrap: 1, score: 10,
      tip: 'Tiny, fast, and aimed straight at the Keep.'
    },
    crawler: {
      id: 'crawler', name: 'Siege Crawler', hp: 240, armor: 6, speed: 20, climb: 18, r: 30, h: 64, mass: 6, elite: true,
      shot: { dmg: 8, rate: 4.0, range: 560, mag: 9 }, atk: 7, atkRate: 1.5, reach: 40, scrap: 9, score: 60,
      tip: 'Armoured. It parks at long range and shells the Keep, then rolls in to ram the wall.'
    },
    burrower: {
      id: 'burrower', name: 'Burrower', hp: 55, speed: 44, tunnel: 64, climb: 29, r: 16, h: 30, mass: 1.4,
      atk: 3, atkRate: 1.0, reach: 38, burrow: true, scrap: 4, score: 26,
      tip: 'Tunnels under craters and towers, coming up for air now and then. A blast on top digs it up.'
    },
    nester: {
      id: 'nester', name: 'Nester', hp: 95, speed: 30, climb: 21, r: 22, h: 60, mass: 2.5,
      atk: 4, atkRate: 1.3, reach: 22, spawn: { type: 'scuttler', n: 3 }, scrap: 4, score: 30,
      tip: 'Bursts into a litter of Scuttlers when it is destroyed.'
    },
    brute: {
      id: 'brute', name: 'Brute', hp: 500, armor: 4, speed: 24, climb: 34, r: 34, h: 84, mass: 9, elite: true,
      atk: 12, atkRate: 2.1, reach: 40, scrap: 15, score: 120,
      tip: 'Far too heavy to throw, and it wrecks walls. Shell it early. Direct hits stagger its swing.'
    }
  };

  /* ------------------------------------------------------------------ towers (launched as pods) */
  const TOWERS = {
    tesla: {
      id: 'tesla', name: 'Tesla Coil', key: 'Q', cost: 60, color: '#fff36b',
      range: [150, 165, 185], dmg: [10, 14, 19], rate: [1.0, 0.9, 0.8], chain: [0, 1, 2],
      desc: 'Zaps ground enemies that come near it.'
    },
    flak: {
      id: 'flak', name: 'Flak Nest', key: 'W', cost: 50, color: '#ff9d4a',
      range: [300, 335, 375], dmg: [5, 7, 9], rate: [0.2, 0.17, 0.14],
      desc: 'Shreds flyers and shoots down incoming bombs.'
    },
    cryo: {
      id: 'cryo', name: 'Cryo Vent', key: 'E', cost: 55, color: '#8fe3ff',
      range: [125, 142, 162], slow: [0.25, 0.33, 0.4],
      desc: 'Chills everything nearby. Extra cold inside craters.'
    },
    bumper: {
      id: 'bumper', name: 'Kicker', key: 'R', cost: 40, color: '#7dffb0',
      range: [26, 28, 30], cd: [3.6, 3.0, 2.4], maxMass: [2.6, 4, 7], dmg: [5, 10, 16], cap: [2, 3, 4],
      desc: 'A spring plate that boots enemies back the way they came.'
    },
    beacon: {
      id: 'beacon', name: 'Spotter', key: 'T', cost: 65, color: '#ff5fa8',
      range: [170, 200, 235], amp: [0.25, 0.4, 0.55], preview: [0.3, 0.5, 0.7],
      desc: 'Enemies in its light take extra damage. Also lengthens your aim line.'
    }
  };
  const TOWER_ORDER = ['tesla', 'flak', 'cryo', 'bumper', 'beacon'];

  /* ------------------------------------------------------------------ relics
     Passive upgrades. `mod` adjusts the shared stat block; n = how many copies you hold. */
  function baseMods() {
    return {
      dmg: 1, radius: 1, crater: 1, reload: 1, knock: 1, fallDmg: 1, scrap: 1, wind: 1,
      previewT: 1.0, landMarker: false, split: 0, staticArcs: 0, burnCraters: 0, pitDmg: 0, tar: 0,
      shrapnel: 0, directMul: 1.6, directReload: false, flyerDmg: 1, flyerScrap: 1, juggle: 1,
      slots: 3, overGain: 1, overDur: 6, shatter: false, interest: 0, teslaChain: 0, arcDmg: 1,
      horn: 1, aftershock: false, chain: false, twin: false, phoenix: false, magnet: false,
      vulture: false, towerCost: 1, thorns: 0, crane: 0, maxHp: 0
    };
  }

  const RELICS = [
    { id: 'autoloader', name: 'Autoloader', rarity: 0, max: 3, icon: ['reload', '#7fd4ff'], desc: 'Reload 15% faster.', mod: (m, n) => { m.reload *= Math.pow(0.85, n); } },
    { id: 'bertha', name: 'Big Bertha', rarity: 0, max: 3, icon: ['big', '#ffb04a'], desc: 'Blasts and craters are 18% bigger.', mod: (m, n) => { m.radius *= Math.pow(1.18, n); m.crater *= Math.pow(1.15, n); } },
    { id: 'powder', name: 'Hot Powder', rarity: 0, max: 3, icon: ['powder', '#ff6d4a'], desc: '+20% shell damage.', mod: (m, n) => { m.dmg *= Math.pow(1.2, n); } },
    { id: 'bounty', name: 'Bounty Board', rarity: 0, max: 2, icon: ['coin', '#ffcf4d'], desc: '+25% scrap from every wreck.', mod: (m, n) => { m.scrap *= 1 + 0.25 * n; } },
    { id: 'masonry', name: 'Thick Masonry', rarity: 0, max: 3, icon: ['wall', '#b9c2d8'], desc: '+25 maximum integrity, and repair 25 right now.', mod: (m, n) => { m.maxHp += 25 * n; }, onPick: (g) => g.repair(25) },
    { id: 'crane', name: 'Field Crane', rarity: 0, max: 3, icon: ['wrench', '#7dff8a'], desc: 'Repairs 6 integrity after every wave.', mod: (m, n) => { m.crane += 6 * n; } },
    { id: 'tailfins', name: 'Tail Fins', rarity: 0, max: 1, icon: ['fins', '#ffd27a'], desc: 'Wind pushes your shells 60% less.', mod: (m) => { m.wind *= 0.4; } },
    { id: 'scope', name: 'Rangefinder', rarity: 0, max: 1, icon: ['scope', '#ff5fa8'], desc: 'Your aim line reaches much further and marks where the shell will land.', mod: (m) => { m.previewT += 0.9; m.landMarker = true; } },
    { id: 'discount', name: 'Bulk Discount', rarity: 0, max: 2, icon: ['discount', '#7dffb0'], desc: 'Tower pods cost 20% less.', mod: (m, n) => { m.towerCost *= Math.pow(0.8, n); } },
    { id: 'spikes', name: 'Spiked Gate', rarity: 0, max: 2, icon: ['spikes', '#c9cfe2'], desc: 'Enemies attacking the wall take 9 damage a second.', mod: (m, n) => { m.thorns += 9 * n; } },

    { id: 'split', name: 'Split Fuse', rarity: 1, max: 2, icon: ['split', '#ffd27a'], desc: 'Mortar shells break into 3 on the way down (5 with a second copy).', mod: (m, n) => { m.split = 1 + 2 * n; } },
    { id: 'seismic', name: 'Seismic Core', rarity: 1, max: 1, icon: ['quake', '#ffb04a'], desc: 'Blasts throw enemies twice as hard, and falls hurt three times as much.', mod: (m) => { m.knock *= 2.1; m.fallDmg *= 3; } },
    { id: 'static', name: 'Static Jacket', rarity: 1, max: 2, icon: ['bolt', '#fff36b'], desc: 'Every blast arcs lightning to 2 nearby enemies.', mod: (m, n) => { m.staticArcs += 2 * n; } },
    { id: 'scorched', name: 'Scorched Earth', rarity: 1, max: 2, icon: ['flame', '#ff7a2f'], desc: 'Mortar craters burn for 3 seconds.', mod: (m, n) => { m.burnCraters += 3 * n; } },
    { id: 'pitfall', name: 'Pitfall', rarity: 1, max: 2, icon: ['pit', '#b98a5a'], desc: 'Enemies standing in a crater take 35% more damage.', mod: (m, n) => { m.pitDmg += 0.35 * n; } },
    { id: 'tar', name: 'Tar Seep', rarity: 1, max: 2, icon: ['tar', '#5a4a6a'], desc: 'Your craters are sticky: enemies inside move 30% slower.', mod: (m, n) => { m.tar = 1 - Math.pow(0.7, n); } },
    { id: 'shrapnel', name: 'Shrapnel Jacket', rarity: 1, max: 2, icon: ['shards', '#ffe9a8'], desc: 'A direct hit sprays 8 shards in every direction.', mod: (m, n) => { m.shrapnel += 8 * n; } },
    { id: 'marksman', name: "Marksman's Medal", rarity: 1, max: 1, icon: ['medal', '#ffcf4d'], desc: 'Direct hits deal 2.5x damage and reload the cannon instantly.', mod: (m) => { m.directMul = 2.5; m.directReload = true; } },
    { id: 'skeet', name: 'Skeet Club', rarity: 1, max: 1, icon: ['skeet', '#f4ead2'], desc: 'Flyers take 60% more damage and drop double scrap. Juggle bonuses doubled.', mod: (m) => { m.flyerDmg *= 1.6; m.flyerScrap *= 2; m.juggle *= 2; } },
    { id: 'permit', name: 'Field Permit', rarity: 1, max: 3, icon: ['flag', '#7fd4ff'], desc: '+1 tower hardpoint.', mod: (m, n) => { m.slots += n; } },
    { id: 'overclock', name: 'Overclock', rarity: 1, max: 2, icon: ['gauge', '#ff8a3c'], desc: 'Overdrive charges 40% faster and lasts 2 seconds longer.', mod: (m, n) => { m.overGain *= 1 + 0.4 * n; m.overDur += 2 * n; } },
    { id: 'shatter', name: 'Shatter', rarity: 1, max: 1, icon: ['snow', '#8fe3ff'], desc: 'Chilled enemies explode into ice shards when they die.', mod: (m) => { m.shatter = true; } },
    { id: 'bonds', name: 'War Bonds', rarity: 1, max: 1, icon: ['bank', '#ffcf4d'], desc: 'After each wave, earn 10% interest on your banked scrap (up to 30).', mod: (m) => { m.interest = 0.1; } },
    { id: 'copper', name: 'Copper Veins', rarity: 1, max: 1, icon: ['coil', '#e09a4a'], desc: 'Tesla Coils chain to 2 more enemies. All lightning deals 30% more.', mod: (m) => { m.teslaChain += 2; m.arcDmg *= 1.3; } },
    { id: 'horn', name: 'War Horn', rarity: 1, max: 1, icon: ['horn', '#e0b070'], desc: 'Calling a wave early pays double and charges Overdrive by a quarter.', mod: (m) => { m.horn = 2; } },

    { id: 'aftershock', name: 'Aftershock', rarity: 2, max: 1, icon: ['echo', '#ffb04a'], desc: 'Every blast echoes half a second later at half strength.', mod: (m) => { m.aftershock = true; } },
    { id: 'chain', name: 'Chain Reaction', rarity: 2, max: 1, icon: ['chain', '#ff6d4a'], desc: 'Enemies destroyed by a blast explode.', mod: (m) => { m.chain = true; } },
    { id: 'twin', name: 'Twin Barrels', rarity: 2, max: 1, icon: ['twin', '#b9c2d8'], desc: 'Every Mortar shot fires a second shell right behind it.', mod: (m) => { m.twin = true; } },
    { id: 'glass', name: 'Glass Cannon', rarity: 2, max: 1, icon: ['glass', '#8fe3ff'], desc: '+50% shell damage, but 30 less maximum integrity.', mod: (m) => { m.dmg *= 1.5; m.maxHp -= 30; } },
    { id: 'phoenix', name: 'Last Stand', rarity: 2, max: 1, icon: ['phoenix', '#c9cfe2'], desc: 'Once per run, a killing blow instead repairs 40% and blasts everything at the wall.', mod: (m) => { m.phoenix = true; } },
    { id: 'magnet', name: 'Magnetic Shells', rarity: 2, max: 1, icon: ['magnet', '#ef5350'], desc: 'Falling shells curve toward the nearest enemy.', mod: (m) => { m.magnet = true; } },
    { id: 'vulture', name: 'Scavenger Swarm', rarity: 2, max: 1, icon: ['gearplus', '#7dff8a'], desc: 'Every 12 wrecks repairs 3 integrity.', mod: (m) => { m.vulture = true; } }
  ];
  const RELIC_BY_ID = {};
  RELICS.forEach((r) => { RELIC_BY_ID[r.id] = r; });

  /* Upgrades for a special shell you already own. Their numbers are applied where the shell is used. */
  const AMMO_UPS = {
    driller: { name: 'Bunker Buster', desc: 'Driller: +40% damage, drills deeper, cools down 0.8s sooner.' },
    mound: { name: 'Tectonics', desc: 'Earthmover: 30% bigger mound, hits for 40, cools down 1s sooner.' },
    cluster: { name: 'Carpet Bombing', desc: 'Cluster: 3 more bomblets.' },
    fire: { name: 'Wildfire', desc: 'Firepot: burns 50% longer and 35% hotter.' },
    frost: { name: 'Absolute Zero', desc: 'Frostbomb: 20% wider, chills 2.5s longer, freezes solid for longer.' },
    arc: { name: 'Thunderhead', desc: 'Stormcaller: 3 more jumps and 25% more damage.' },
    bouncer: { name: 'Skip Master', desc: 'Skipper: 2 more bounces, each a little bigger.' },
    well: { name: 'Event Horizon', desc: 'Singularity: lasts longer, pulls from further, implodes 40% harder.' },
    flare: { name: 'Double Strike', desc: 'Skyfall Flare: one more meteor, cools down 2s sooner.' }
  };

  const RARITY = ['Common', 'Rare', 'Epic'];

  /* Turn content definitions into uniform "card" objects for the draft screen. */
  function relicCard(r, have) {
    return {
      id: r.id, kind: 'relic', rarity: r.rarity, name: r.name, desc: r.desc,
      icon: { name: r.icon[0], color: r.icon[1] }, tag: 'Relic',
      stack: r.max > 1 ? (have + 1) + '/' + r.max : ''
    };
  }
  function ammoCard(id) {
    const a = AMMO[id];
    return {
      id: 'ammo_' + id, kind: 'ammo', ammo: id, rarity: a.rarity, name: a.name, desc: a.desc,
      icon: { name: 'ammo:' + id, color: a.color }, tag: 'New shell', stack: ''
    };
  }
  function upCard(id, have) {
    const u = AMMO_UPS[id];
    return {
      id: 'up_' + id, kind: 'ammoUp', ammo: id, rarity: 1, name: u.name, desc: u.desc,
      icon: { name: 'ammo:' + id, color: AMMO[id].color }, tag: 'Shell upgrade', stack: (have + 1) + '/2', badge: true
    };
  }
  const SUPPLY = {
    patch: { id: 'patch', kind: 'instant', rarity: 0, name: 'Patch Job', desc: 'Repair 35 integrity right now.', icon: { name: 'repair', color: '#7dff8a' }, tag: 'Supply', stack: '' },
    stash: { id: 'stash', kind: 'instant', rarity: 0, name: 'Scrap Cache', desc: 'Gain 70 scrap right now.', icon: { name: 'cache', color: '#ffcf4d' }, tag: 'Supply', stack: '' }
  };

  /* Everything the player could be offered right now, with a weight for each. */
  function draftPool(game) {
    const pool = [];
    const wave = game.wave;
    const rw = [60, 28 + wave * 2, 5 + wave * 1.7];
    const slots = game.cannon.slots;
    const owned = {};
    slots.forEach((s) => { owned[s.def.id] = true; });

    for (const r of RELICS) {
      const have = game.relics[r.id] || 0;
      if (have >= r.max) continue;
      if (r.id === 'glass' && game.keep.maxHp <= 60) continue;
      if (r.id === 'copper' && !game.towers.some((t) => t.type === 'tesla') && !owned.arc && !(game.relics.static > 0)) continue;
      if (r.id === 'shatter' && !owned.frost && !game.towers.some((t) => t.type === 'cryo')) continue;
      if (r.id === 'discount' && wave > 11) continue;
      pool.push({ card: relicCard(r, have), w: rw[r.rarity] });
    }
    if (slots.length < 5) {
      const boost = slots.length < 3 ? 2.4 : 1.3;
      for (const id of AMMO_ORDER) {
        if (owned[id]) continue;
        pool.push({ card: ammoCard(id), w: rw[AMMO[id].rarity] * boost });
      }
    }
    for (const id of AMMO_ORDER) {
      const have = game.ammoUp[id] || 0;
      if (owned[id] && have < 2) pool.push({ card: upCard(id, have), w: rw[1] * 1.5 });
    }
    const hpFrac = game.keep.hp / game.keep.maxHp;
    if (hpFrac < 0.85) pool.push({ card: SUPPLY.patch, w: hpFrac < 0.5 ? 150 : 45 });
    pool.push({ card: SUPPLY.stash, w: 22 });
    return pool;
  }

  function rollDraft(game, count) {
    const pool = draftPool(game);
    const rng = game.rng;
    const out = [];
    while (out.length < count && pool.length) {
      let total = 0;
      for (const p of pool) total += p.w;
      let r = rng() * total, idx = 0;
      for (let i = 0; i < pool.length; i++) {
        r -= pool[i].w;
        if (r <= 0) {
          idx = i;
          break;
        }
      }
      out.push(pool[idx].card);
      pool.splice(idx, 1);
    }
    /* a badly damaged Keep is always offered a repair */
    if (game.keep.hp / game.keep.maxHp < 0.45 && !out.some((c) => c.id === 'patch') && out.length) {
      out[out.length - 1] = SUPPLY.patch;
    }
    return out;
  }

  /* The very first pick of a run is always a special shell, so every run starts with an identity. */
  function rollOpening(game) {
    const ids = AMMO_ORDER.filter((id) => AMMO[id].rarity < 2);
    const out = [];
    while (out.length < 3 && ids.length) {
      const i = Math.floor(game.rng() * ids.length);
      out.push(ammoCard(ids[i]));
      ids.splice(i, 1);
    }
    return out;
  }

  /* ------------------------------------------------------------------ weather */
  const MODIFIERS = {
    breeze: { id: 'breeze', name: 'Stiff Breeze', icon: 'gale', color: '#bfe9ff', desc: 'A steady wind bends every shot.' },
    gale: { id: 'gale', name: 'Gale', icon: 'gale', color: '#7fd4ff', desc: 'Howling wind that keeps changing direction.' },
    lowgrav: { id: 'lowgrav', name: 'Moon Tide', icon: 'lowgrav', color: '#c9b8ff', desc: 'Low gravity: shells float and enemies fly a long way.' },
    fog: { id: 'fog', name: 'Deep Fog', icon: 'fog', color: '#c9d6ea', desc: 'You only see what your lights and blasts reveal.' },
    meteors: { id: 'meteors', name: 'Meteor Shower', icon: 'meteor', color: '#ff9a5c', desc: 'Rocks fall. On everyone.' },
    rain: { id: 'rain', name: 'Downpour', icon: 'rain', color: '#6fb8ff', desc: 'Craters flood. Wading enemies crawl, lightning bites harder, fire sputters.' },
    frenzy: { id: 'frenzy', name: 'Blood Rush', icon: 'frenzy', color: '#ff5d5d', desc: 'Enemies move 25% faster, but drop 50% more scrap.' }
  };
  const MOD_POOL = ['gale', 'lowgrav', 'fog', 'meteors', 'rain', 'frenzy'];

  /* ------------------------------------------------------------------ waves
     Each group is [enemy, how many, first spawn time, last spawn time]. */
  const WAVES = [
    null,
    { groups: [['clanker', 3, 1, 6], ['clanker', 3, 12, 17], ['clanker', 3, 23, 27]] },
    { groups: [['clanker', 8, 1, 30], ['scuttler', 5, 13, 15.5], ['scuttler', 5, 27, 29.5]] },
    { mod: 'breeze', groups: [['clanker', 10, 1, 32], ['ram', 3, 7, 27], ['scuttler', 6, 20, 23]] },
    { groups: [['clanker', 9, 1, 34], ['gasbag', 3, 5, 27], ['sapper', 5, 10, 24], ['ram', 2, 16, 26], ['scuttler', 6, 30, 33]] },
    { boss: 'grinder', groups: [['clanker', 6, 10, 50], ['scuttler', 6, 24, 44]] },
    { groups: [['crawler', 2, 4, 26], ['clanker', 12, 1, 38], ['ram', 4, 8, 30], ['sapper', 4, 14, 28], ['gasbag', 4, 6, 34]] },
    { groups: [['burrower', 5, 5, 30], ['clanker', 12, 1, 38], ['scuttler', 10, 16, 20], ['crawler', 2, 10, 30], ['gasbag', 3, 12, 32]] },
    { groups: [['nester', 3, 4, 28], ['dart', 8, 10, 12], ['ram', 5, 6, 32], ['sapper', 6, 12, 30], ['clanker', 10, 1, 36], ['burrower', 3, 18, 30], ['dart', 6, 30, 32]] },
    { groups: [['brute', 1, 20, 20], ['crawler', 3, 4, 30], ['gasbag', 5, 6, 36], ['dart', 6, 24, 26], ['scuttler', 14, 8, 34], ['ram', 4, 10, 30], ['nester', 2, 14, 28], ['clanker', 8, 1, 36]] },
    { boss: 'barge', groups: [['gasbag', 4, 14, 50], ['clanker', 10, 6, 50], ['sapper', 4, 20, 44]] },
    { groups: [['brute', 2, 10, 30], ['crawler', 3, 4, 28], ['burrower', 6, 8, 34], ['clanker', 16, 1, 40], ['scuttler', 12, 14, 36], ['dart', 8, 22, 25]] },
    { groups: [['nester', 5, 4, 34], ['ram', 8, 2, 36], ['sapper', 10, 8, 36], ['gasbag', 6, 6, 38], ['crawler', 3, 12, 30], ['clanker', 8, 1, 30]] },
    { groups: [['brute', 3, 6, 44], ['dart', 14, 10, 34], ['burrower', 8, 4, 36], ['scuttler', 20, 8, 38], ['crawler', 3, 6, 32]] },
    { groups: [['brute', 3, 8, 36], ['crawler', 4, 4, 34], ['nester', 4, 6, 32], ['ram', 8, 2, 38], ['sapper', 10, 10, 38], ['gasbag', 6, 8, 38], ['dart', 10, 20, 36], ['burrower', 6, 12, 34], ['clanker', 16, 1, 42]] },
    { boss: 'colossus', groups: [['clanker', 10, 12, 60], ['ram', 4, 20, 56], ['gasbag', 4, 16, 52], ['scuttler', 8, 30, 50]] }
  ];
  const FINAL_WAVE = 15;
  const BOSS_ORDER = ['grinder', 'barge', 'colossus'];
  const THREAT = { clanker: 1, scuttler: 0.7, ram: 2.5, sapper: 1.5, gasbag: 2, dart: 0.8, crawler: 6, burrower: 2.2, nester: 3.5, brute: 10 };

  /* After the final boss the siege keeps coming for as long as you can hold. */
  function endlessWave(n, rng) {
    const groups = [];
    if (n % 5 === 0) {
      const boss = BOSS_ORDER[(n / 5 - 1) % 3];
      groups.push(['clanker', 10 + (n - 15), 10, 55], ['ram', 4 + Math.floor((n - 15) / 3), 18, 52], ['gasbag', 5, 14, 50], ['scuttler', 10, 26, 48]);
      return { boss, groups };
    }
    let budget = 62 + (n - 15) * 15;
    const types = Object.keys(THREAT);
    const chosen = [];
    while (chosen.length < 6) {
      const t = types[Math.floor(rng() * types.length)];
      if (chosen.indexOf(t) < 0) chosen.push(t);
    }
    const share = budget / chosen.length;
    for (const t of chosen) {
      const count = Math.max(1, Math.round(share / THREAT[t]));
      const t0 = 1 + rng() * 12;
      groups.push([t, count, t0, t0 + 14 + rng() * 22]);
    }
    return { groups };
  }

  const DIFFS = {
    easy: { id: 'easy', name: 'Chill', hp: 0.8, count: 0.85, dmg: 0.7, speed: 0.95, scrap: 1.15, keep: 120, desc: 'Fewer, weaker enemies and a sturdier Keep.' },
    normal: { id: 'normal', name: 'Classic', hp: 1, count: 1, dmg: 1, speed: 1, scrap: 1, keep: 100, desc: 'The siege as intended.' },
    hard: { id: 'hard', name: 'Brutal', hp: 1.45, count: 1.25, dmg: 1.5, speed: 1.1, scrap: 0.9, keep: 90, desc: 'More of everything, and it all hits harder.' }
  };

  function buildWave(n, diff, rng, lastMod) {
    const def = n <= FINAL_WAVE ? WAVES[n] : endlessWave(n, rng);
    const spawns = [];
    const crowd = 1 + 0.035 * (n - 1);           // the horde thickens as the siege goes on
    for (const g of def.groups) {
      const count = Math.max(1, Math.round(g[1] * diff.count * (ENEMIES[g[0]].elite ? 1 : crowd)));
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? g[2] : g[2] + (g[3] - g[2]) * (i / (count - 1));
        spawns.push({ t: Math.max(0.4, t + (rng() - 0.5) * 0.7), type: g[0] });
      }
    }
    spawns.sort((a, b) => a.t - b.t);
    let mod = def.mod || null;
    if (!mod && !def.boss && n >= 6 && (n === 6 || rng() < 0.65)) {
      const opts = MOD_POOL.filter((m) => m !== lastMod);
      mod = opts[Math.floor(rng() * opts.length)];
    }
    let hpMul = (1 + 0.17 * (n - 1)) * diff.hp;
    if (n > FINAL_WAVE) hpMul *= Math.pow(1.1, n - FINAL_WAVE);
    const cycle = Math.floor((n - 1) / 15);
    return { n, spawns, boss: def.boss || null, mod, hpMul, bossMul: diff.hp * (1 + 0.6 * cycle) };
  }

  CK.data = {
    AMMO, AMMO_ORDER, ENEMIES, TOWERS, TOWER_ORDER, RELICS, RELIC_BY_ID, AMMO_UPS, RARITY, SUPPLY,
    MODIFIERS, DIFFS, FINAL_WAVE, baseMods, rollDraft, rollOpening, buildWave
  };
})(window.CK = window.CK || {});
