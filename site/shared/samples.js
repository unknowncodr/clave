// Made-up players and items in the exact shape the CatRack Host Agent sends, for the sample
// machine and the tests. Tooltip colours follow the game: names white (aqua when enchanted,
// purple for epic items), enchantments grey, attribute lines dark green or blue.
(() => {
  const W = '#FFFFFF', GRAY = '#AAAAAA', AQUA = '#55FFFF', GREEN = '#00AA00', BLUE = '#5555FF', PURPLE = '#FF55FF', YELLOW = '#FFFF55', DGRAY = '#555555';
  const t = (text, color = W, extra = {}) => ({ text, color, ...extra });
  const L = (...segs) => segs;
  const item = (slot, id, count, tooltip, extra = {}) => ({ slot, id: 'minecraft:' + id, count, glint: false, tooltip, ...extra });
  const hand = (dmg, speed) => [[], L(t('When in Main Hand:', GRAY)), L(t(` ${dmg} Attack Damage`, GREEN)), L(t(` ${speed} Attack Speed`, GREEN))];
  const armor = (where, def, tough) => [[], L(t(`When on ${where}:`, GRAY)), L(t(`+${def} Armor`, BLUE)), ...(tough ? [L(t(`+${tough} Armor Toughness`, BLUE))] : [])];

  const sword = item(0, 'netherite_sword', 1, [L(t('Netherite Sword', AQUA)), L(t('Sharpness V', GRAY)), L(t('Looting III', GRAY)), L(t('Unbreaking III', GRAY)), L(t('Mending', GRAY)), ...hand(10, 1.6)], { glint: true, damage: 412, maxDamage: 2031 });
  const pick = item(1, 'diamond_pickaxe', 1, [L(t('Diamond Pickaxe', AQUA)), L(t('Efficiency V', GRAY)), L(t('Fortune III', GRAY)), L(t('Unbreaking III', GRAY)), ...hand(5, 1.2)], { glint: true, damage: 1180, maxDamage: 1561 });
  const bow = item(2, 'bow', 1, [L(t('Bow', AQUA)), L(t('Power V', GRAY)), L(t('Infinity', GRAY))], { glint: true });
  const steak = item(3, 'cooked_beef', 37, [L(t('Steak'))]);
  const gapple = item(4, 'golden_apple', 6, [L(t('Golden Apple', YELLOW))]);
  const egapple = item(5, 'enchanted_golden_apple', 1, [L(t('Enchanted Golden Apple', PURPLE))], { glint: true });
  const torches = item(6, 'torch', 64, [L(t('Torch'))]);
  const pearls = item(7, 'ender_pearl', 16, [L(t('Ender Pearl'))]);
  const totem = item(8, 'totem_of_undying', 1, [L(t('Totem of Undying', YELLOW))]);
  const shulker = item(9, 'purple_shulker_box', 1, [L(t('Build Kit', W, { italic: true })), L(t('Quartz Block x64')), L(t('Glass x128')), L(t('Oak Log x64')), L(t('Lantern x32')), L(t('and 3 more...', W, { italic: true }))], {
    contents: { kind: 'container', size: 27, items: [
      item(0, 'quartz_block', 64, [L(t('Block of Quartz'))]), item(1, 'glass', 64, [L(t('Glass'))]), item(2, 'glass', 64, [L(t('Glass'))]), item(3, 'oak_log', 64, [L(t('Oak Log'))]),
      item(4, 'lantern', 32, [L(t('Lantern'))]), item(9, 'scaffolding', 64, [L(t('Scaffolding'))]), item(13, 'diamond_axe', 1, [L(t('Diamond Axe', AQUA)), L(t('Efficiency IV', GRAY)), ...hand(9, 1)], { glint: true }),
      item(26, 'white_shulker_box', 1, [L(t('Spare Shulker Box'))], { contents: { kind: 'container', size: 27, items: [item(0, 'redstone', 64, [L(t('Redstone Dust'))])] } })] } });
  const bundle = item(10, 'bundle', 1, [L(t('Bundle'))], { contents: { kind: 'bundle', weight: 40, capacity: 64, items: [item(0, 'emerald', 12, [L(t('Emerald'))]), item(1, 'diamond', 20, [L(t('Diamond'))]), item(2, 'gold_ingot', 8, [L(t('Gold Ingot'))])] } });
  const map = item(11, 'filled_map', 1, [L(t('Map #12')), L(t('Spawn Town', GRAY, { italic: true }))]);
  const rockets = item(17, 'firework_rocket', 64, [L(t('Firework Rocket')), L(t('Flight Duration: 3', GRAY))]);
  const xp = item(18, 'experience_bottle', 23, [L(t("Bottle o' Enchanting", YELLOW))]);
  const cobble = item(27, 'cobblestone', 64, [L(t('Cobblestone'))]);
  const dirt = item(28, 'dirt', 41, [L(t('Dirt'))]);
  const bread = item(29, 'bread', 12, [L(t('Bread'))]);
  const name = item(35, 'name_tag', 1, [L(t('Mr. ', W, { italic: true }), t('???', '#FF55FF', { obfuscated: true, italic: true }))]);
  const helm = item(103, 'netherite_helmet', 1, [L(t('Netherite Helmet', AQUA)), L(t('Protection IV', GRAY)), ...armor('Head', 3, 3)], { glint: true });
  const chest = item(102, 'elytra', 1, [L(t('Elytra', AQUA)), L(t('Unbreaking III', GRAY)), L(t('Mending', GRAY))], { glint: true, damage: 210, maxDamage: 432 });
  const legs = item(101, 'diamond_leggings', 1, [L(t('Diamond Leggings')), ...armor('Legs', 6, 2)]);
  const boots = item(100, 'netherite_boots', 1, [L(t('Netherite Boots', AQUA)), L(t('Feather Falling IV', GRAY)), ...armor('Feet', 3, 3)], { glint: true });
  const shield = item(-106, 'shield', 1, [L(t('Shield'))]);
  const ender = [item(0, 'diamond_block', 12, [L(t('Block of Diamond'))]), item(1, 'netherite_ingot', 3, [L(t('Netherite Ingot'))]), item(4, 'beacon', 1, [L(t('Beacon', AQUA))]),
    item(13, 'elytra', 1, [L(t('Elytra', AQUA))]), item(22, 'blue_shulker_box', 1, [L(t('Blue Shulker Box'))], { contents: { kind: 'container', size: 27, lootTable: true, items: [] } })];

  const players = [
    { name: 'player_007', uuid: '069a79f4-44e9-4726-a5be-fca90e38aaf5' }, { name: 'player_012', uuid: '853c80ef-3c37-49fd-aa49-938b674adae6' },
    { name: 'player_031', uuid: 'f84c6a79-0a4e-45e0-879b-cd49ebd4c4e2' }, { name: 'player_044', uuid: '61699b2e-d327-4a01-9f1e-0ea8c3f06bc6' },
    { name: 'player_058', uuid: '7125ba8b-1c86-4508-b92b-b5c042ccfe2b' }, { name: 'player_063', uuid: 'c06f8906-4c8a-4911-9c29-ea1dbd1aab82' }];
  function player(uuid, i = 0) {
    return { uuid, hasData: true, pos: [128.5 + i * 40, 64, -342.2 - i * 11], dimension: i % 3 === 2 ? 'minecraft:the_nether' : 'minecraft:overworld', death: { dimension: 'minecraft:overworld', pos: [12, 41, -88] },
      health: 20 - (i % 4) * 3.5, food: 20 - (i % 3) * 4, xpLevel: 30 + i * 3, gameMode: 0,
      inventory: [sword, pick, bow, steak, gapple, egapple, torches, pearls, totem, shulker, bundle, map, rockets, xp, cobble, dirt, bread, name, helm, chest, legs, boots, shield].filter((_, k) => (k + i) % 7 !== 6 || k > 17),
      enderchest: ender, stats: { playTimeTicks: 72000 * (40 + i * 13), deaths: 3 + i, mobKills: 410 + i * 90, playerKills: i, jumps: 9200 + i * 700, walkCm: 100000 * (84 + i * 9) },
      flags: { op: i === 0, whitelisted: true, banned: false } };
  }
  window.ClaveSamples = { players, player };
})();
