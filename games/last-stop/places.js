export const RECRUITS = {
  archer: { name: 'Mira', role: 'RANGER', maxHp: 25, atk: 8, critChance: 0.18, skill: 'volley', modelKey: 'archer', icon: '🏹', color: 0x6c9948 },
  cleric: { name: 'Sister Elowen', role: 'CLERIC', maxHp: 28, atk: 4, heal: 12, maxCharges: 3, charges: 3, modelKey: 'cleric', icon: '✧', color: 0xe6d6a7 },
  guardian: { name: 'Bram', role: 'GUARDIAN', maxHp: 42, atk: 9, guard: true, skill: 'bulwark', modelKey: 'brute', icon: '🛡', color: 0xb56648 },
  sage: { name: 'Ilyra', role: 'SAGE', maxHp: 24, atk: 10, heal: 8, maxCharges: 2, charges: 2, skill: 'starfall', modelKey: 'cleric', icon: '✦', color: 0x8e77bd },
};

const foe = (name, maxHp, atk, gold, modelKey = 'goblin', tint = 0xffffff, xp = 14, height = modelKey === 'dragon' ? 3.35 : 1.78) => ({
  name, maxHp, hp: maxHp, atk, gold, modelKey, tint, xp, height,
  heavyEvery: maxHp >= 180 ? 2 : maxHp >= 90 ? 3 : 0,
});
const fight = (...enemies) => ({ type: 'fight', enemies });
const recruit = (who, cost) => ({ type: 'recruit', who, cost });
const rest = () => ({ type: 'rest' });
const upgrade = (cost) => ({ type: 'upgrade', cost });
const treasure = (min = 18, max = 30) => ({ type: 'treasure', min, max });

export const PLACES = [
  {
    name: 'Briarhaven', region: 'THE GREENMARCH', kind: 'HOMETOWN', icon: '⌂', landmark: 'village', npc: 'archer',
    text: 'The village bell rings in the amber dusk. Mira the ranger is ready to leave home and join your quest. Tap a choice to recruit her or search for gold; your journey saves as you travel.',
    actions: [recruit('archer', 12), treasure(20, 28)],
  },
  {
    name: "Miller's Ford", region: 'THE GREENMARCH', kind: 'FIRST CLASH', icon: '⚔', landmark: 'millFord',
    text: 'A goblin scout has overturned the miller’s cart and barred the ford. There is no safe way through but to fight.',
    enemies: [foe('Goblin Scout', 34, 5, 24)], actions: [fight(foe('Goblin Scout', 34, 5, 24))],
  },
  {
    name: 'The Old Orchard', region: 'THE GREENMARCH', kind: 'A QUIET MOMENT', icon: '✿', landmark: 'orchard',
    text: 'The abandoned orchard is heavy with late fruit. You can gather a little gold, or follow a lantern trail to a hidden cache.',
    actions: [treasure(24, 34), { type: 'scout', gold: 18, focus: 2 }],
  },
  {
    name: 'Temple of Roots', region: 'THE GREENMARCH', kind: 'SACRED GROUND', icon: '✧', landmark: 'rootsTemple', npc: 'cleric',
    text: 'Beneath a canopy of ancient roots, Sister Elowen offers her healing light. The shrine can also restore a weary party.',
    actions: [recruit('cleric', 27), rest()],
  },
  {
    name: 'Bramble Pass', region: 'THE GREENMARCH', kind: 'WILD COUNTRY', icon: '⚔', landmark: 'thorns',
    text: 'Red eyes glint between the thorns. Two lean dusk-wolves spring from the brush!',
    enemies: [foe('Dusk Wolf', 24, 6, 13, 'goblin', 0x73874c, 12), foe('Dusk Wolf', 26, 6, 13, 'goblin', 0x87995a, 12)],
    actions: [fight(foe('Dusk Wolf', 24, 6, 13, 'goblin', 0x73874c, 12), foe('Dusk Wolf', 26, 6, 13, 'goblin', 0x87995a, 12))],
  },
  {
    name: 'Wayfarer’s Cart', region: 'THE GREENMARCH', kind: 'TRAVELING COMPANY', icon: '✦', landmark: 'wagon', npc: 'guardian',
    text: 'A weather-beaten caravan is parked beneath the pines. Bram, its broad-shouldered guard, wants to see what lies beyond the pass.',
    actions: [recruit('guardian', 38), upgrade(24)],
  },
  {
    name: 'Stonebridge', region: 'THE OLD KINGDOM', kind: 'TOLL BRIDGE', icon: '⚔', landmark: 'stonebridge',
    text: 'A bandit captain has claimed the old stone bridge. His crew watches your every move.',
    enemies: [foe('Bandit Captain', 69, 8, 35, 'goblin', 0x985e43, 18)],
    actions: [fight(foe('Bandit Captain', 69, 8, 35, 'goblin', 0x985e43, 18))],
  },
  {
    name: 'Foxfire Camp', region: 'THE OLD KINGDOM', kind: 'SAFE HAVEN', icon: '♨', landmark: 'foxfireCamp',
    text: 'A sheltered clearing glows with foxfire. Rest here to heal the wounded and refill your healer’s reserves, or upgrade the party’s gear.',
    actions: [rest(), upgrade(30)],
  },
  {
    name: 'The Hollow Ruins', region: 'THE OLD KINGDOM', kind: 'FORGOTTEN PLACE', icon: '⚔', landmark: 'hollowRuins',
    text: 'A cracked stone arch exhales cold mist. Two bone-watchers stir from the rubble and raise their rusted blades.',
    enemies: [foe('Bone Watcher', 42, 7, 17, 'goblin', 0x9c9b9e, 14), foe('Bone Watcher', 48, 7, 18, 'goblin', 0xb1a596, 14)],
    actions: [fight(foe('Bone Watcher', 42, 7, 17, 'goblin', 0x9c9b9e, 14), foe('Bone Watcher', 48, 7, 18, 'goblin', 0xb1a596, 14))],
  },
  {
    name: 'Moonwell Glade', region: 'THE OLD KINGDOM', kind: 'MOONLIT SANCTUARY', icon: '☾', landmark: 'moonwell', npc: 'sage',
    text: 'Silver water sings in a hidden glade. Ilyra the sage can turn its old magic into a weapon—or share it with your party.',
    actions: [recruit('sage', 42), { type: 'blessing' }],
  },
  {
    name: 'Ashen Ridge', region: 'THE ASHEN MARCH', kind: 'CINDER ROAD', icon: '⚔', landmark: 'ashRidge',
    text: 'The air grows hot as a cinder raider steps out of the smoke. This one is no scout; steel yourself for a hard fight.',
    enemies: [foe('Cinder Raider', 91, 10, 48, 'goblin', 0x9b5040, 22)],
    actions: [fight(foe('Cinder Raider', 91, 10, 48, 'goblin', 0x9b5040, 22))],
  },
  {
    name: 'Lantern Market', region: 'THE ASHEN MARCH', kind: 'LAST TRADING POST', icon: '✦', landmark: 'ashMarket',
    text: 'Travelers from every corner of the realm gather under the lanterns. The smith offers a final upgrade; the old mapmaker will trade for a little coin.',
    actions: [upgrade(38), treasure(28, 42)],
  },
  {
    name: 'The Watcher Gate', region: 'THE ASHEN MARCH', kind: 'GATE OF ASH', icon: '⚔', landmark: 'watcherGate',
    text: 'The ancient gate is guarded by a towering ember-knight. Beyond it, the dragon’s mountain blazes against the night.',
    enemies: [foe('Ember Warden', 126, 12, 66, 'goblin', 0x704653, 30)],
    actions: [fight(foe('Ember Warden', 126, 12, 66, 'goblin', 0x704653, 30))],
  },
  {
    name: 'The Last Hearth', region: 'THE DRAGON’S CROWN', kind: 'FINAL PREPARATION', icon: '♨', landmark: 'lastHearth',
    text: 'The last warm fire before the summit. Take a breath, restore your companions, and spend any gold you have left on one final improvement.',
    actions: [rest(), upgrade(45), treasure(34, 48)],
  },
  {
    name: 'Dragon’s Reach', region: 'THE DRAGON’S CROWN', kind: 'DRAGONSLAYER', icon: '♛', landmark: 'dragonLair', boss: true,
    text: 'At the summit, the Red Dragon unfolds its wings. When it falls, a wound of living fire tears open beneath the mountain. The realm is not safe until the Heartfire is sealed.',
    enemies: [foe('The Red Dragon', 198, 14, 0, 'dragon', 0xffffff, 80)],
    actions: [fight(foe('The Red Dragon', 198, 14, 0, 'dragon', 0xffffff, 80))],
  },
  {
    name: 'Cinderfall Refuge', region: 'THE DRAGON’S CROWN', kind: 'SURVIVORS’ HAVEN', icon: '♨', landmark: 'cinderfall',
    text: 'With the Red Dragon gone, families leave their shelters beneath the blackened pines. Help them recover, or search the abandoned supply wagons for gold.',
    actions: [rest(), treasure(32, 44)],
  },
  {
    name: 'Glassfall Pass', region: 'THE DRAGON’S CROWN', kind: 'SHATTERED ESCARPMENT', icon: '⚔', landmark: 'glassfall',
    text: 'A cinderwing drake circles the glassy ravine. You can drive it from the pass for a reward, or follow a safer trail of old lanterns to a small cache.',
    actions: [fight(foe('Cinderwing Drake', 112, 12, 52, 'goblin', 0xb76b63, 32, 2.15)), { type: 'scout', gold: 26, focus: 2 }],
  },
  {
    name: 'Dawnroot Sanctuary', region: 'THE DRAGON’S CROWN', kind: 'A PLACE OF HEALING', icon: '✧', landmark: 'dawnroot',
    text: 'A spring beneath ancient roots still runs clear. Accept its blessing to mend the party and gather Focus, or spend your gold on warded gear for the road ahead.',
    actions: [{ type: 'blessing' }, upgrade(54)],
  },
  {
    name: 'The Wyrm’s Vault', region: 'THE DRAGON’S CROWN', kind: 'DRAGON’S TREASURY', icon: '◈', landmark: 'wyrmVault',
    text: 'The hoard is yours now, but every coin weighs against the final climb. Take a rich handful of gold, or invest in one last improvement for the whole party.',
    actions: [treasure(52, 70), upgrade(58)],
  },
  {
    name: 'Heartfire Beacon', region: 'THE DRAGON’S CROWN', kind: 'THE LAST BATTLE', icon: '✦', landmark: 'heartfireBeacon', boss: true,
    text: 'The Heartfire Warden rises from the mountain’s wound, feeding on the Dragon’s last flame. Defeat it and seal the beacon—the dawn depends on you.',
    enemies: [foe('Heartfire Warden', 232, 16, 0, 'warden', 0xffffff, 62, 2.65), foe('Ashen Echo', 88, 12, 0, 'goblin', 0x8c79a0, 30, 1.95)],
    actions: [fight(foe('Heartfire Warden', 232, 16, 0, 'warden', 0xffffff, 62, 2.65), foe('Ashen Echo', 88, 12, 0, 'goblin', 0x8c79a0, 30, 1.95))],
  },
];
