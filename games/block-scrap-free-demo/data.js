// BLOCK SCRAP: PREMIUM EDITION - tuning tables and pure helpers.
// Everything here is plain data so balance passes never touch game logic.

export const VERSION = '2.0';

// rank = Block Rep rank that unlocks the junk. rarity 'rare' shows up half as often.
export const ITEMS = [
  { id: 'nails', name: 'Nail Jar', desc: '+30% damage', rank: 1 },
  { id: 'battery', name: 'Car Battery', desc: 'Hits chain to 1 more', rank: 1 },
  { id: 'tape', name: 'Duct Tape', desc: '+25 max HP', rank: 1 },
  { id: 'gnomehat', name: 'Gnome Hat', desc: '+20% attack speed', rank: 1 },
  { id: 'magnet', name: 'Fridge Magnet', desc: '+60% pickup range', rank: 1 },
  { id: 'sprinkler', name: 'Sprinkler Head', desc: 'Splash damage', rank: 1 },
  { id: 'jerky', name: 'Expired Jerky', desc: 'Heal on kill', rank: 1 },
  { id: 'scope', name: 'Bird Scope', desc: '+40% range', rank: 1 },
  { id: 'firecracker', name: 'Firecracker', desc: 'Dash explodes', rank: 1 },
  { id: 'skates', name: 'Roller Skates', desc: '+12% crew speed', rank: 1 },
  { id: 'coupon', name: 'Expired Coupon', desc: '+15% scrap value', rank: 1 },
  { id: 'pizza', name: 'Cold Pizza', desc: 'Crew heals over time', rank: 1 },
  { id: 'bell', name: 'Bike Bell', desc: 'Greed lasts +0.8s', rank: 2 },
  { id: 'cone', name: 'Traffic Cone', desc: '-12% damage taken', rank: 2 },
  { id: 'dice', name: 'Fuzzy Dice', desc: '+12% crit chance', rank: 3 },
  { id: 'mower', name: 'Mower Blade', desc: 'Blade orbits the crew', rank: 3, rarity: 'rare' },
  { id: 'airhorn', name: 'Air Horn', desc: 'Dash stuns the crowd', rank: 4 },
  { id: 'lighter', name: 'Trick Lighter', desc: 'Hits start fires', rank: 4 },
  { id: 'thermos', name: 'Dented Thermos', desc: '-15% dash cooldown', rank: 5 },
  { id: 'whistle', name: 'Dog Whistle', desc: 'A stray fetches scrap', rank: 5, rarity: 'rare', max: 3 },
  { id: 'piggy', name: 'Piggy Bank', desc: '+8% haul at the van', rank: 6, rarity: 'rare' },
];

export const SYNERGIES = [
  { id: 'nailbomb', a: 'nails', b: 'firecracker', name: 'NAIL BOMB', desc: 'Dash blast is bigger and meaner' },
  { id: 'wetwire', a: 'battery', b: 'sprinkler', name: 'WET WIRING', desc: 'Splash hits stun' },
  { id: 'firemower', a: 'lighter', b: 'mower', name: 'FLAMING MOWER', desc: 'The blade starts fires' },
  { id: 'goodboy', a: 'magnet', b: 'whistle', name: 'GOOD BOY', desc: 'Strays run twice as fast' },
  { id: 'luckyhat', a: 'dice', b: 'gnomehat', name: 'LUCKY HAT', desc: 'Crits patch up the crew' },
  { id: 'lunchrush', a: 'pizza', b: 'jerky', name: 'LUNCH RUSH', desc: 'Kills make the crew sprint' },
];

// cost(level) = round(base * growth^level / 5) * 5
export const UPGRADES = [
  { key: 'door', name: 'Reinforced Door', max: 5, base: 150, growth: 3.2, desc: 'Crew takes 8% less damage' },
  { key: 'gym', name: 'Garage Gym', max: 5, base: 200, growth: 3.2, desc: 'Crew hits 7% harder' },
  { key: 'coffee', name: 'Coffee Pot', max: 3, base: 180, growth: 4, desc: 'Dash comes back faster' },
  { key: 'bench', name: 'Workbench', max: 3, base: 300, growth: 5, levels: ['+1 junk choice in every draft', '+1 reroll every block', '+1 starting junk'] },
  { key: 'medkit', name: 'Van First Aid', max: 3, base: 250, growth: 4, desc: 'Heal 15% more between blocks' },
  { key: 'engine', name: 'Idling Engine', max: 3, base: 280, growth: 4, desc: 'Van waits 2 seconds longer' },
  { key: 'ledger', name: 'Greed Ledger', max: 3, base: 500, growth: 4.5, desc: 'Greed chain cap +1' },
  { key: 'lockbox', name: 'Glovebox Safe', max: 4, base: 400, growth: 3.6, desc: 'Keep 8% more of a wiped haul' },
  { key: 'goldgnome', name: 'Golden Gnome', max: 99, base: 6000, growth: 1.3, endless: true, desc: '+2% scrap forever, per gnome' },
  { key: 'antenna', name: 'Scanner Antenna', max: 2, base: 220, growth: 10, levels: ['Reveals the gnome patrol route', 'Finds a hidden cache every block'] },
];

export function upgradeCost(up, level) {
  return Math.round((up.base * up.growth ** level) / 5) * 5;
}

// mult = bonus added to the block's scrap multiplier for taking the risk.
export const MODIFIERS = [
  { id: 'plain', name: 'QUIET STREET', desc: 'Nothing special. Suspicious.', mult: 0, rank: 1 },
  { id: 'rich', name: 'RICH CORNERS', desc: 'Corner loot is doubled. So is the welcome.', mult: 0.25, rank: 1 },
  { id: 'swarm', name: 'FLANKER SEASON', desc: 'Mostly the fast ones tonight.', mult: 0.5, rank: 1 },
  { id: 'yardsale', name: 'YARD SALE', desc: 'Two alley stashes on this block.', mult: 0.25, rank: 2 },
  { id: 'rush', name: 'SHORT FUSE', desc: 'Only 40 seconds before the van.', mult: 0.5, rank: 2 },
  { id: 'trash', name: 'TRASH DAY', desc: 'Bloaters everywhere. They pop.', mult: 0.5, rank: 3 },
  { id: 'blackout', name: 'BLACKOUT', desc: 'The streetlights are out.', mult: 0.75, rank: 4 },
  { id: 'gnomes', name: 'GNOME CONVENTION', desc: 'Two gnomes on patrol.', mult: 0.75, rank: 5 },
];

export const STREETS = ['Maple Ct', 'Dead End Dr', 'Gutter Ln', 'Possum Way', 'Sprinkler Ave', 'Cul-de-Sack', 'Mildew Terrace', 'Coupon Blvd', 'Flamingo Rd', 'Pigeon Tax Pl', 'Wet Match St', 'Beige Soda Loop', 'Spare Key Ct', 'Leaf Blower Ln', 'Porch Goose Way'];

export const RANKS = [
  { rep: 0, title: 'Porch Pirate' },
  { rep: 100, title: 'Curb Creeper' },
  { rep: 350, title: 'Alley Regular' },
  { rep: 800, title: 'Cul-de-Sac Menace' },
  { rep: 1500, title: 'HOA Nightmare' },
  { rep: 2600, title: 'Block Legend' },
  { rep: 4200, title: 'Zoning Violation' },
  { rep: 7000, title: 'Neighborhood Watchlist' },
  { rep: 12000, title: 'Suburban Myth' },
  { rep: 20000, title: 'The Reason For The Meeting' },
];

// mode 'sum' adds up across nights; 'best' needs it in a single night.
export const CONTRACTS = [
  { id: 'kills', text: (n) => `Evict ${n} neighbors`, base: 50, step: 30, stat: 'kills', mode: 'sum' },
  { id: 'bank', text: (n) => `Bank ${n} scrap`, base: 2000, step: 2000, stat: 'banked', mode: 'sum' },
  { id: 'depth', text: (n) => `Clear ${n} blocks in one night`, base: 3, step: 1, max: 8, stat: 'depth', mode: 'best' },
  { id: 'cashout', text: (n) => `Cash out ${n}+ in one night`, base: 1200, step: 900, stat: 'cashout', mode: 'best' },
  { id: 'greed', text: (n) => `Hit a x${n} greed chain`, base: 3, step: 1, max: 8, stat: 'greed', mode: 'best' },
  { id: 'boss', text: (n) => `Drop ${n} gnome${n > 1 ? 's' : ''}`, base: 1, step: 1, max: 5, stat: 'bossKills', mode: 'sum' },
  { id: 'stash', text: (n) => `Pry open ${n} alley stashes`, base: 2, step: 1, max: 6, stat: 'stashes', mode: 'sum' },
  { id: 'clean', text: (n) => `${n} clean getaways`, base: 2, step: 1, max: 6, stat: 'cleans', mode: 'sum' },
  { id: 'dodge', text: (n) => `Dodge ${n} gnome charges`, base: 2, step: 1, max: 6, stat: 'dodges', mode: 'sum' },
  { id: 'surge', text: (n) => `Draft ${n} junk mid-raid`, base: 5, step: 3, stat: 'surges', mode: 'sum' },
  { id: 'elite', text: (n) => `Break ${n} gold-ring neighbors`, base: 2, step: 1, stat: 'elites', mode: 'sum' },
];

export const STAMPS = [
  { id: 'first', name: 'FIRST HAUL', desc: 'Cash out a night' },
  { id: 'allnighter', name: 'ALL-NIGHTER', desc: 'Clear 5 blocks in one night' },
  { id: 'sunrise', name: 'SUNRISE SHIFT', desc: 'Clear 8 blocks in one night' },
  { id: 'gnome', name: 'GNOME ALONE', desc: 'Drop the gnome' },
  { id: 'lockdown', name: 'LOCKPICKED', desc: 'Survive a Lockdown block' },
  { id: 'greed5', name: 'GREEDY', desc: 'Reach a x5 greed chain' },
  { id: 'k1', name: 'BIG NIGHT', desc: 'Cash out 5,000+ in one night' },
  { id: 'k5', name: 'RETIREMENT FUND', desc: 'Cash out 25,000+ in one night' },
  { id: 'clean3', name: 'GHOSTS', desc: '3 clean getaways in one night' },
  { id: 'synergy', name: 'JUNK SCIENCE', desc: 'Trigger a junk synergy' },
  { id: 'hoard', name: 'HOARDER', desc: 'Carry 12 junk at once' },
  { id: 'heat3', name: 'REPEAT OFFENDER', desc: 'Cash out on Heat 3' },
  { id: 'heat6', name: 'ZONING VIOLATION', desc: 'Cash out on Heat 6' },
  { id: 'daily3', name: 'REGULAR', desc: '3-day Daily Night streak' },
  { id: 'catalog', name: 'JUNK CATALOG', desc: 'Find every junk item' },
  { id: 'maxed', name: 'HOME IMPROVEMENT', desc: 'Max out a safe-house upgrade' },
];

export const TIPS = [
  'Chain pickups fast. Greed multiplies every piece.',
  'Getting hit breaks the greed chain. Dash first.',
  'Every block you stay out pays more. So does every mistake.',
  'Cashing out is not cowardice. It is accounting.',
  'Junk stacks. Three Nail Jars is a lifestyle.',
  'Bloaters hurt everyone nearby. Pop them in a crowd.',
  'Gold-ring neighbors drop a junk crate.',
  'A crew member who goes down keeps a scar. Clean nights heal one.',
  'The fuse box stuns. Save it for the van run.',
  'Lockdown gnomes stomp. Leave the ring before it closes.',
];

// ---------- Seeded randomness for the Daily Night ----------
export function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function dayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
export function previousDayKey(date = new Date()) {
  const prior = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
  return dayKey(prior);
}
