// Decisions run on the fixed combat tick; movement interpolates every render frame.
export const ZONES = Object.freeze({ INNER: 2, ACTIVE: 6, DANGER: 12 });
export const STATES = Object.freeze({
    IDLE: 'IDLE',
    COMBAT_RING_ENGAGE: 'COMBAT_RING_ENGAGE',
    LOOT_MAGNET: 'LOOT_MAGNET',
    RETREAT: 'RETREAT',
    EXTRACTING: 'EXTRACTING'
});

const rangeTo = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function chooseFollowerState(member, leader, enemies, pickups, calling) {
    const position = member.root.position;
    const threats = enemies.filter(enemy => enemy.hp > 0 && enemy.engaged > 0 && rangeTo(position, enemy) < ZONES.DANGER);
    threats.sort((a, b) => rangeTo(position, a) - rangeTo(position, b));
    if (member.hp < member.maxHp * 0.32 && threats.length) {
        return { state: STATES.RETREAT, target: threats[0] };
    }
    if (calling && rangeTo(position, calling.beacon) < 14) {
        return { state: STATES.EXTRACTING, target: calling.beacon };
    }
    const target = threats.find(enemy => rangeTo(position, enemy) < member.range + 4);
    if (target) {
        return { state: STATES.COMBAT_RING_ENGAGE, target };
    }
    const available = pickups.filter(pickup => rangeTo(position, pickup) < 8 && rangeTo(leader, pickup) < 9);
    available.sort((a, b) => rangeTo(position, a) - rangeTo(position, b));
    if (available.length && !threats.length) {
        return { state: STATES.LOOT_MAGNET, target: available[0] };
    }
    return { state: STATES.IDLE, target: null };
}
