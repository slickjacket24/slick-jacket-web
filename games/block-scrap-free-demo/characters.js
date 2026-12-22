const INK = '#08090e';

function shape(ctx, draw, fill, width = 5, stroke = INK) {
  ctx.beginPath();
  draw();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

function limb(ctx, x1, y1, cx, cy, x2, y2, color, width = 12) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(cx, cy, x2, y2);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = width + 7;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
  // A small contrasting seam keeps every limb readable at game scale.
  ctx.strokeStyle = 'rgba(225,218,190,0.24)';
  ctx.lineWidth = Math.max(1.5, width * 0.14);
  ctx.beginPath();
  ctx.moveTo(x1 + 1, y1 - 1);
  ctx.quadraticCurveTo(cx, cy - 2, x2 - 1, y2 - 1);
  ctx.stroke();
}

function boot(ctx, x, y, flip = 1, color = '#29292d') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip, 1);
  shape(ctx, () => {
    ctx.moveTo(-9, -7); ctx.quadraticCurveTo(-5, -14, 5, -11);
    ctx.lineTo(12, 1); ctx.quadraticCurveTo(21, 4, 18, 12);
    ctx.quadraticCurveTo(4, 17, -13, 11); ctx.quadraticCurveTo(-17, 4, -9, -7);
  }, color, 5);
  ctx.strokeStyle = '#a8a398'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-8, 8); ctx.quadraticCurveTo(2, 12, 15, 9); ctx.stroke();
  ctx.restore();
}

let groundShadowCanvas = null;
function getGroundShadowCanvas() {
  if (groundShadowCanvas) return groundShadowCanvas;
  groundShadowCanvas = document.createElement('canvas');
  groundShadowCanvas.width = 128;
  groundShadowCanvas.height = 48;
  const shadowCtx = groundShadowCanvas.getContext('2d');
  const gradient = shadowCtx.createRadialGradient(64, 24, 2, 64, 24, 64);
  gradient.addColorStop(0, 'rgba(0,0,0,0.86)');
  gradient.addColorStop(0.55, 'rgba(0,0,0,0.42)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  shadowCtx.fillStyle = gradient;
  shadowCtx.beginPath();
  shadowCtx.ellipse(64, 24, 64, 24, 0, 0, Math.PI * 2);
  shadowCtx.fill();
  return groundShadowCanvas;
}

function drawCharacter(ctx, type, x, y, size, state = {}) {
  const unit = size / 100;
  const t = state.time || 0;
  const moving = !!state.moving;
  const attacking = !!state.attacking;
  const down = !!state.down;
  const stride = moving ? Math.sin(t * 13 + (state.seed || 0)) : Math.sin(t * 3 + (state.seed || 0)) * 0.11;
  const squashX = (attacking ? 1.12 : 1 + Math.abs(stride) * 0.025) * (type === 'bloater' ? 1.16 : 1);
  const squashY = attacking ? 0.88 : 1 - Math.abs(stride) * 0.035;
  const bob = moving ? Math.abs(Math.sin(t * 13 + (state.seed || 0))) * -3.2 : Math.sin(t * 3.5 + (state.seed || 0)) * 1.3;
  const alpha = down ? 0.46 : state.alpha ?? 1;
  const hero = ['tank', 'scrapper', 'tinker', 'sling'].includes(type);
  const boss = type === 'boss';
  const enforcer = type === 'enforcer';
  const bloater = type === 'bloater';
  const spitter = type === 'spitter';
  const flanker = type === 'flanker' || spitter;
  const shambler = type === 'shambler' || bloater;
  const baseScale = unit * (boss ? 1.04 : 1);

  // A pre-rendered contact shadow avoids rebuilding a radial gradient for every actor.
  ctx.save();
  ctx.globalAlpha = down ? 0.27 : 0.6;
  ctx.drawImage(getGroundShadowCanvas(), x - size * 0.53, y + size * 0.16, size * 1.06, size * 0.36);
  ctx.restore();

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate((state.angle || 0) + (down ? 1.15 : 0));
  ctx.scale(baseScale * squashX, baseScale * squashY);
  ctx.globalAlpha = alpha;

  const coat = type === 'tank' ? '#425255' : type === 'scrapper' ? '#252a35' : type === 'tinker' ? '#53493b' : type === 'sling' ? '#8a352a' : boss ? '#31505a' : enforcer ? '#38505a' : flanker ? '#39413a' : '#49515b';
  const darkCoat = type === 'tank' ? '#253438' : type === 'scrapper' ? '#151922' : type === 'tinker' ? '#302a24' : type === 'sling' ? '#58241f' : boss ? '#1c353d' : enforcer ? '#1b2b33' : '#222932';
  const skin = boss ? '#b79565' : bloater ? '#a9c37a' : spitter ? '#b7a6c9' : (shambler || flanker) ? '#b0b9a1' : type === 'tinker' ? '#c6a77e' : '#ce9c72';
  const accent = type === 'tank' ? '#c27d38' : type === 'scrapper' ? '#d24748' : type === 'tinker' ? '#7aff74' : type === 'sling' ? '#f2c74c' : boss ? '#ff624a' : enforcer ? '#62eaff' : '#d35250';
  const armSwing = attacking ? -0.65 : moving ? stride * 0.46 : Math.sin(t * 2.4 + (state.seed || 0)) * 0.08;

  // Rear equipment silhouette: each recruit has a different recognizable profile.
  if (type === 'tinker') {
    shape(ctx, () => {
      ctx.moveTo(-28, -29); ctx.lineTo(-43, -24); ctx.quadraticCurveTo(-51, -9, -42, 9);
      ctx.lineTo(-28, 10); ctx.lineTo(-22, -17); ctx.closePath();
    }, '#38423d', 5);
    shape(ctx, () => {
      ctx.moveTo(-39, -14); ctx.lineTo(-51, -18); ctx.lineTo(-49, -29); ctx.lineTo(-37, -27); ctx.closePath();
    }, '#7aff74', 3);
    ctx.strokeStyle = '#a4ff80'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-45, -28); ctx.lineTo(-41, -23); ctx.lineTo(-46, -19); ctx.stroke();
  } else if (type === 'scrapper') {
    shape(ctx, () => {
      ctx.moveTo(-23, -50); ctx.quadraticCurveTo(-46, -48, -48, -25);
      ctx.lineTo(-39, 5); ctx.lineTo(-29, -4); ctx.lineTo(-30, -26); ctx.closePath();
    }, '#171b23', 6);
  } else if (enforcer) {
    shape(ctx, () => {
      ctx.moveTo(27, -17); ctx.lineTo(48, -21); ctx.lineTo(59, -8); ctx.lineTo(57, 24);
      ctx.lineTo(44, 39); ctx.lineTo(27, 31); ctx.closePath();
    }, '#263d47', 6);
    ctx.strokeStyle = '#68eaff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(34, -7); ctx.lineTo(51, -8); ctx.moveTo(34, 2); ctx.lineTo(52, 1); ctx.stroke();
  } else if (boss) {
    shape(ctx, () => {
      ctx.moveTo(-29, -23); ctx.quadraticCurveTo(-53, -41, -45, -5);
      ctx.lineTo(-33, 14); ctx.lineTo(-21, 4); ctx.closePath();
    }, '#567078', 6);
    shape(ctx, () => {
      ctx.moveTo(28, -23); ctx.quadraticCurveTo(53, -41, 45, -5);
      ctx.lineTo(33, 14); ctx.lineTo(21, 4); ctx.closePath();
    }, '#567078', 6);
  }

  // Boots, shins and knees are separate inked layers, with a responsive gait.
  const legColor = shambler || flanker ? '#34363a' : darkCoat;
  limb(ctx, -15, 17, -19 - stride * 5, 31, -22 - stride * 5, 39, legColor, 13);
  limb(ctx, 15, 17, 19 + stride * 5, 31, 22 + stride * 5, 39, legColor, 13);
  shape(ctx, () => { ctx.moveTo(-23, 29); ctx.lineTo(-12, 27); ctx.lineTo(-10, 34); ctx.lineTo(-24, 36); ctx.closePath(); }, '#606060', 3);
  shape(ctx, () => { ctx.moveTo(12, 28); ctx.lineTo(23, 28); ctx.lineTo(25, 35); ctx.lineTo(11, 35); ctx.closePath(); }, '#606060', 3);
  boot(ctx, -22 - stride * 5, 42, 1, type === 'sling' ? '#34343a' : '#28282d');
  boot(ctx, 22 + stride * 5, 42, -1, type === 'sling' ? '#34343a' : '#28282d');

  // Arms swing independently behind the torso; chunky hands remain visible at small scale.
  const armColor = shambler || flanker || boss ? skin : darkCoat;
  limb(ctx, -25, -22, -39, -9 + armSwing * 12, -35, 4 + armSwing * 9, armColor, 13);
  limb(ctx, 25, -22, 39, -9 - armSwing * 12, 35, 4 - armSwing * 9, armColor, 13);
  shape(ctx, () => { ctx.moveTo(-42, 0); ctx.lineTo(-32, -5); ctx.lineTo(-27, 2); ctx.lineTo(-34, 11); ctx.lineTo(-44, 8); ctx.closePath(); }, skin, 4);
  shape(ctx, () => { ctx.moveTo(42, 0); ctx.lineTo(32, -5); ctx.lineTo(27, 2); ctx.lineTo(34, 11); ctx.lineTo(44, 8); ctx.closePath(); }, skin, 4);
  ctx.strokeStyle = 'rgba(30,16,13,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-39, 4); ctx.lineTo(-33, 5); ctx.moveTo(39, 4); ctx.lineTo(33, 5); ctx.stroke();

  // Torso: broad shoulders, tapering waist, layered plates and scuffed seams.
  shape(ctx, () => {
    ctx.moveTo(-28, -27); ctx.quadraticCurveTo(-19, -35, -8, -30);
    ctx.lineTo(8, -30); ctx.quadraticCurveTo(22, -35, 29, -25);
    ctx.lineTo(25, 11); ctx.quadraticCurveTo(18, 24, 0, 23);
    ctx.quadraticCurveTo(-19, 23, -26, 11); ctx.closePath();
  }, coat, 6);
  shape(ctx, () => {
    ctx.moveTo(-18, -19); ctx.quadraticCurveTo(0, -25, 18, -18);
    ctx.lineTo(15, 2); ctx.quadraticCurveTo(0, 8, -16, 2); ctx.closePath();
  }, darkCoat, 3);
  ctx.strokeStyle = accent; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-15, 5); ctx.quadraticCurveTo(0, 12, 16, 5); ctx.stroke();
  ctx.strokeStyle = 'rgba(224,205,161,0.42)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-18, -13); ctx.lineTo(-9, -4); ctx.moveTo(14, -11); ctx.lineTo(9, -3); ctx.stroke();
  shape(ctx, () => { ctx.moveTo(-6, -17); ctx.lineTo(5, -17); ctx.lineTo(7, -10); ctx.lineTo(-7, -10); ctx.closePath(); }, accent, 2);

  // Hunched undead silhouettes lean forward and show torn robe panels.
  if (shambler || flanker) {
    shape(ctx, () => {
      ctx.moveTo(-28, -21); ctx.lineTo(-20, -31); ctx.lineTo(-11, -21); ctx.lineTo(-2, -28);
      ctx.lineTo(8, -19); ctx.lineTo(18, -27); ctx.lineTo(29, -18); ctx.lineTo(24, 14);
      ctx.lineTo(13, 20); ctx.lineTo(7, 10); ctx.lineTo(-2, 23); ctx.lineTo(-13, 15); ctx.lineTo(-25, 21); ctx.closePath();
    }, bloater ? '#5d6b3a' : spitter ? '#3f3350' : type === 'flanker' ? '#373d36' : '#525960', 5);
    ctx.strokeStyle = '#252a29'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-18, -12); ctx.lineTo(-9, 10); ctx.moveTo(12, -8); ctx.lineTo(19, 11); ctx.stroke();
  }

  if (bloater) {
    // A swollen, sickly gut that reads as "do not stand next to this".
    shape(ctx, () => { ctx.ellipse(0, 2, 31, 27, 0, 0, Math.PI * 2); }, '#8fae4e', 5);
    ctx.fillStyle = '#d6f08a';
    for (const [bx, by, br] of [[-12, -6, 5], [10, 4, 6], [-3, 14, 4], [14, -10, 3]]) { ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = '#4c6126'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-20, 8); ctx.quadraticCurveTo(0, 22, 20, 8); ctx.stroke();
  } else if (spitter) {
    // Glowing throat sac.
    shape(ctx, () => { ctx.ellipse(0, -21, 11, 9, 0, 0, Math.PI * 2); }, '#b06cff', 4);
    ctx.fillStyle = '#e6ccff'; ctx.beginPath(); ctx.arc(-3, -24, 3, 0, Math.PI * 2); ctx.fill();
  }

  // Head and jaw have an angular, hand-inked silhouette rather than a circular token.
  shape(ctx, () => {
    ctx.moveTo(-16, -48); ctx.quadraticCurveTo(-14, -62, -3, -63);
    ctx.quadraticCurveTo(13, -64, 18, -49); ctx.lineTo(15, -37);
    ctx.quadraticCurveTo(12, -27, 1, -26); ctx.quadraticCurveTo(-12, -27, -17, -39); ctx.closePath();
  }, skin, 5);
  shape(ctx, () => {
    ctx.moveTo(-15, -48); ctx.quadraticCurveTo(-3, -54, 13, -47);
    ctx.lineTo(11, -42); ctx.lineTo(-13, -42); ctx.closePath();
  }, type === 'tinker' ? '#d0c4a2' : '#32251f', 3);
  // Nose, brow and mouth marks are high contrast and readable in motion.
  ctx.strokeStyle = '#211814'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-9, -43); ctx.lineTo(-3, -45); ctx.moveTo(5, -44); ctx.lineTo(11, -42);
  ctx.moveTo(-4, -38); ctx.lineTo(0, -35); ctx.lineTo(4, -38); ctx.moveTo(-7, -31); ctx.lineTo(6, -31); ctx.stroke();
  ctx.fillStyle = type === 'sling' ? '#f6c746' : '#d9e0cd';
  ctx.beginPath(); ctx.moveTo(-8, -42); ctx.lineTo(-4, -43); ctx.lineTo(-5, -40); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(4, -42); ctx.lineTo(8, -42); ctx.lineTo(6, -39); ctx.closePath(); ctx.fill();

  // Recruit-specific headwear, scavenged weapons and unusual gear.
  if (type === 'tank') {
    shape(ctx, () => {
      ctx.moveTo(-21, -47); ctx.lineTo(-20, -58); ctx.quadraticCurveTo(-15, -70, 1, -70);
      ctx.quadraticCurveTo(17, -68, 21, -56); ctx.lineTo(18, -46); ctx.lineTo(-20, -45); ctx.closePath();
    }, '#56696b', 6);
    ctx.strokeStyle = '#a9a393'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-18, -49); ctx.quadraticCurveTo(0, -44, 19, -49); ctx.stroke();
    for (const bx of [-11, 0, 11]) { ctx.fillStyle = '#d4a34d'; ctx.beginPath(); ctx.moveTo(bx, -60); ctx.lineTo(bx + 2, -58); ctx.lineTo(bx, -56); ctx.lineTo(bx - 2, -58); ctx.closePath(); ctx.fill(); }
    shape(ctx, () => {
      ctx.moveTo(26, -13); ctx.lineTo(39, -19); ctx.lineTo(52, -12); ctx.lineTo(55, 7);
      ctx.lineTo(47, 21); ctx.lineTo(30, 18); ctx.lineTo(24, 5); ctx.closePath();
    }, '#526267', 6);
    ctx.strokeStyle = '#bd9651'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(32, -9); ctx.quadraticCurveTo(43, -13, 49, -4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(32, 7); ctx.lineTo(47, 10); ctx.stroke();
  } else if (type === 'scrapper') {
    shape(ctx, () => {
      ctx.moveTo(-23, -48); ctx.quadraticCurveTo(-30, -70, -8, -73);
      ctx.quadraticCurveTo(16, -75, 23, -49); ctx.lineTo(14, -45); ctx.lineTo(-15, -44); ctx.closePath();
    }, '#1c2029', 6);
    ctx.strokeStyle = '#b33e48'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-18, -48); ctx.lineTo(17, -48); ctx.stroke();
    // Crowbar: a hooked end, iron shaft and wrapped grip.
    ctx.strokeStyle = '#08090e'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(29, 5); ctx.quadraticCurveTo(44, -9, 50, -28); ctx.quadraticCurveTo(53, -34, 59, -29); ctx.moveTo(50, -28); ctx.lineTo(43, -35); ctx.stroke();
    ctx.strokeStyle = '#a84d3d'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(29, 5); ctx.quadraticCurveTo(44, -9, 50, -28); ctx.stroke();
    ctx.strokeStyle = '#c7b28d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(34, -1); ctx.lineTo(39, -8); ctx.stroke();
  } else if (type === 'tinker') {
    shape(ctx, () => {
      ctx.moveTo(-19, -46); ctx.lineTo(-14, -56); ctx.quadraticCurveTo(0, -62, 17, -54); ctx.lineTo(20, -45); ctx.closePath();
    }, '#d6c79f', 4);
    for (const gx of [-8, 8]) {
      shape(ctx, () => { ctx.moveTo(gx - 8, -43); ctx.lineTo(gx - 5, -49); ctx.lineTo(gx + 5, -49); ctx.lineTo(gx + 9, -42); ctx.lineTo(gx + 5, -35); ctx.lineTo(gx - 5, -35); ctx.closePath(); }, '#121d1e', 4, '#090d10');
      ctx.fillStyle = '#77ff88'; ctx.beginPath(); ctx.moveTo(gx - 4, -43); ctx.lineTo(gx + 3, -43); ctx.lineTo(gx + 1, -39); ctx.lineTo(gx - 3, -39); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = '#d4ae54'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-15, -43); ctx.lineTo(-22, -45); ctx.moveTo(15, -43); ctx.lineTo(22, -45); ctx.stroke();
    // Handheld improvised zapper with a branching green arc.
    shape(ctx, () => { ctx.moveTo(34, -3); ctx.lineTo(47, -9); ctx.lineTo(54, -1); ctx.lineTo(51, 9); ctx.lineTo(36, 8); ctx.closePath(); }, '#26383a', 4);
    ctx.strokeStyle = '#7aff74'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(48, -4); ctx.lineTo(54, -14); ctx.lineTo(60, -10); ctx.lineTo(57, -19); ctx.stroke();
    ctx.fillStyle = '#baff96'; ctx.beginPath(); ctx.moveTo(51, -3); ctx.lineTo(56, -7); ctx.lineTo(54, 0); ctx.closePath(); ctx.fill();
  } else if (type === 'sling') {
    shape(ctx, () => {
      ctx.moveTo(-21, -48); ctx.lineTo(-18, -60); ctx.quadraticCurveTo(-1, -76, 18, -60); ctx.lineTo(21, -47); ctx.lineTo(15, -44); ctx.lineTo(-16, -44); ctx.closePath();
    }, '#385f86', 6);
    ctx.strokeStyle = '#d6e3d6'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-3, -68); ctx.lineTo(0, -48); ctx.stroke();
    ctx.strokeStyle = '#141820'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-37, -4); ctx.lineTo(-44, -23); ctx.lineTo(-41, -33); ctx.moveTo(-44, -23); ctx.lineTo(-34, -34); ctx.stroke();
    ctx.strokeStyle = '#d2b975'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-41, -32); ctx.lineTo(-34, -9); ctx.lineTo(-37, -4); ctx.stroke();
  } else if (shambler) {
    // Bathrobe collar, dangling belt and a ragged scalp silhouette.
    shape(ctx, () => { ctx.moveTo(-18, -44); ctx.lineTo(-12, -56); ctx.lineTo(-2, -50); ctx.lineTo(9, -58); ctx.lineTo(19, -43); ctx.lineTo(13, -35); ctx.lineTo(-13, -35); ctx.closePath(); }, '#b9b7a5', 4);
    ctx.strokeStyle = '#612f36'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-17, 3); ctx.quadraticCurveTo(-2, 11, 17, 3); ctx.stroke();
    ctx.strokeStyle = '#8c3337'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(4, 7); ctx.lineTo(12, 16); ctx.stroke();
    ctx.fillStyle = '#f3c247'; ctx.beginPath(); ctx.moveTo(-8, -42); ctx.lineTo(-3, -44); ctx.lineTo(-4, -39); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(4, -43); ctx.lineTo(10, -42); ctx.lineTo(7, -38); ctx.closePath(); ctx.fill();
  } else if (flanker) {
    // Long claw fingers make this silhouette visually faster and lower to the ground.
    for (const side of [-1, 1]) {
      ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(side * 39, 4); ctx.lineTo(side * 48, 13); ctx.lineTo(side * 53, 22); ctx.moveTo(side * 47, 13); ctx.lineTo(side * 58, 15); ctx.moveTo(side * 50, 17); ctx.lineTo(side * 55, 27); ctx.stroke();
      ctx.strokeStyle = '#cbd2b1'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(side * 53, 22); ctx.lineTo(side * 58, 15); ctx.stroke();
    }
  } else if (enforcer) {
    shape(ctx, () => {
      ctx.moveTo(-21, -48); ctx.lineTo(-18, -63); ctx.quadraticCurveTo(0, -77, 19, -62); ctx.lineTo(22, -47); ctx.lineTo(15, -43); ctx.lineTo(-16, -43); ctx.closePath();
    }, '#243b47', 6);
    ctx.fillStyle = '#54e6ff'; ctx.fillRect(-15, -53, 30, 5);
    shape(ctx, () => { ctx.moveTo(-7, -19); ctx.lineTo(7, -19); ctx.lineTo(9, -8); ctx.lineTo(-8, -8); ctx.closePath(); }, '#47d9ed', 3);
    ctx.fillStyle = '#e7fcff'; ctx.fillRect(-2, -17, 4, 7);
  } else if (boss) {
    shape(ctx, () => {
      ctx.moveTo(-24, -47); ctx.lineTo(-10, -68); ctx.lineTo(0, -99); ctx.lineTo(11, -69); ctx.lineTo(25, -46); ctx.lineTo(18, -42); ctx.lineTo(-18, -42); ctx.closePath();
    }, '#e45b25', 7);
    ctx.strokeStyle = '#ffac54'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -92); ctx.lineTo(2, -52); ctx.stroke();
    shape(ctx, () => {
      ctx.moveTo(-14, -35); ctx.lineTo(14, -35); ctx.lineTo(18, -20); ctx.lineTo(9, -7); ctx.lineTo(2, 1); ctx.lineTo(-7, -10); ctx.lineTo(-18, -21); ctx.closePath();
    }, '#d3c6aa', 5);
    ctx.fillStyle = '#b8ed58';
    for (const gx of [-8, 8]) { ctx.beginPath(); ctx.moveTo(gx - 4, -43); ctx.lineTo(gx + 4, -43); ctx.lineTo(gx + 2, -37); ctx.lineTo(gx - 3, -37); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle = '#12100f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-11, -45); ctx.lineTo(-4, -47); ctx.moveTo(5, -47); ctx.lineTo(12, -45); ctx.stroke();
    ctx.fillStyle = '#211414'; ctx.beginPath(); ctx.moveTo(-8, -24); ctx.lineTo(9, -24); ctx.lineTo(5, -17); ctx.lineTo(-5, -17); ctx.closePath(); ctx.fill();
  }

  // Ink scuffs, stitching, armor rivets and a small reflected edge light.
  ctx.strokeStyle = 'rgba(230,216,178,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-21, -7); ctx.lineTo(-14, -4); ctx.moveTo(15, -10); ctx.lineTo(20, -5); ctx.stroke();
  ctx.fillStyle = accent;
  for (const [rx, ry] of [[-21, -21], [21, -17], [-16, 13], [17, 13]]) {
    ctx.beginPath(); ctx.moveTo(rx, ry - 2); ctx.lineTo(rx + 2, ry); ctx.lineTo(rx, ry + 2); ctx.lineTo(rx - 2, ry); ctx.closePath(); ctx.fill();
  }
  if (state.flash) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#fff2c4'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-30, -8); ctx.lineTo(-42, -14); ctx.moveTo(30, -6); ctx.lineTo(42, -12); ctx.stroke();
  }
  ctx.restore();
}

export { drawCharacter };
