/**
 * Esquemas de viga y diagramas V / M
 */

const BEAM_PAD = { l: 56, r: 28, t: 44, b: 48 };

function drawSupportByType(ctx, px, beamY, type) {
  if (type === 'fixed') drawFixedSupport(ctx, px, beamY);
  else if (type === 'roller') drawRollerSupport(ctx, px, beamY);
  else drawPinSupport(ctx, px, beamY);
}

export function drawBeamSketch(canvas, opts, labels = {}) {
  const { L, loads, supportType = 'simply', supports, overhangHint } = opts;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const beamY = h * 0.42;
  const x0 = BEAM_PAD.l;
  const x1 = w - BEAM_PAD.r;
  const scale = (x1 - x0) / L;

  ctx.fillStyle = '#0f1419';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x0, beamY);
  ctx.lineTo(x1, beamY);
  ctx.stroke();

  const supportList = supports?.length
    ? [...supports].sort((a, b) => a.at - b.at)
    : supportType === 'fixed'
      ? [{ at: 0, type: 'fixed' }]
      : [
          { at: 0, type: 'pin' },
          { at: L, type: 'roller' },
        ];

  if (supportList.length >= 2 && supportList[1].at < L - 1e-9) {
    const xB = supportList[1].at * scale;
    ctx.fillStyle = 'rgba(234, 179, 8, 0.12)';
    ctx.fillRect(x0 + xB, beamY - 10, x1 - x0 - xB, 20);
    ctx.fillStyle = '#eab308';
    ctx.font = '10px system-ui,sans-serif';
    ctx.textAlign = 'center';
    const midVol = x0 + xB + (x1 - x0 - xB) / 2;
    ctx.fillText(labels.overhangHint || overhangHint || 'Tramo en voladizo', midVol, beamY - 24);
  }

  for (const sp of supportList) {
    const px = x0 + sp.at * scale;
    drawSupportByType(ctx, px, beamY, sp.type);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px, beamY + 6);
    ctx.lineTo(px, beamY + 20);
    ctx.stroke();
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '11px system-ui,sans-serif';
    ctx.textAlign = 'center';
    const name = sp.name || (sp.at < 1e-9 ? 'A' : 'B');
    const xTxt = sp.label ? `x = ${sp.label}` : `x = ${sp.at}`;
    ctx.fillText(`Apoyo ${name}: ${xTxt}`, px, beamY + 34);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '12px system-ui,sans-serif';
    ctx.fillText(name, px, beamY + 50);
  }

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '12px system-ui,sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('A', x0 - 4, beamY + 50);
  ctx.textAlign = 'right';
  ctx.fillText('C', x1 + 4, beamY + 50);

  if (labels.RA) drawArrow(ctx, x0, beamY - 12, x0, beamY - 48, '#22c55e', labels.RA, 10);
  if (labels.RB) {
    const xRb = supportList.length > 1 ? x0 + supportList[1].at * scale : x1;
    drawArrow(ctx, xRb, beamY - 12, xRb, beamY - 48, '#22c55e', labels.RB, 10);
  }
  if (labels.MA) drawCouple(ctx, x0 + 24, beamY - 36, '#22c55e', 'Mₐ');

  for (const load of loads || []) drawLoad(ctx, load, x0, x1, beamY, scale);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '13px system-ui,sans-serif';
  ctx.textAlign = 'center';
  if (labels.L) ctx.fillText(`L = ${labels.L}`, (x0 + x1) / 2, h - 14);
}

function drawLoad(ctx, load, x0, x1, beamY, scale) {
  if (load.type === 'uniform') {
    drawDistributedRect(ctx, x0, x1, beamY, '#f97316', 'q', load.direction || 'down');
  } else if (load.type === 'uniformPartial') {
    drawDistributedRect(
      ctx,
      x0 + load.a1 * scale,
      x0 + load.a2 * scale,
      beamY,
      load.direction === 'up' ? '#22c55e' : '#fb923c',
      load.label || 'q',
      load.direction || 'down'
    );
  } else if (load.type === 'triangular') {
    drawDistributedTriangular(ctx, x0, x1, beamY, '#f97316', load.q0 ?? 0, load.q1 ?? 1);
  } else if (load.type === 'concentrated') {
    const px = x0 + (load.a ?? 0) * scale;
    drawArrow(ctx, px, beamY - 52, px, beamY + 2, '#ef4444', load.label || 'P', 11);
    if (load.inclined) drawSlopeTriangle(ctx, px + 28, beamY - 40, load.run || 3, load.rise || 4);
  } else if (load.type === 'inclined') {
    const px = x0 + load.a * scale;
    const len = 48;
    const ang = load.angleRad ?? Math.atan2(load.Py || 1, load.Px || 0);
    drawArrow(
      ctx,
      px - len * Math.cos(ang),
      beamY - 8 - len * Math.sin(ang),
      px,
      beamY + 2,
      '#ef4444',
      'P',
      11
    );
    if (load.run && load.rise) drawSlopeTriangle(ctx, px + 22, beamY - 50, load.run, load.rise);
  } else if (load.type === 'couple') {
    drawCouple(ctx, x0 + load.a * scale, beamY - 28, '#eab308', 'M₀');
  }
}

/** Icono pequeño para filas del sistema mixto */
export function drawLoadIcon(canvas, loadType) {
  const ctx = canvas.getContext('2d');
  canvas.width = 64;
  canvas.height = 40;
  ctx.fillStyle = '#1a2332';
  ctx.fillRect(0, 0, 64, 40);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(8, 22);
  ctx.lineTo(56, 22);
  ctx.stroke();
  const fake = { type: loadType, a: 0.5, q0: 0, q1: 1 };
  if (loadType === 'uniformPartial') fake.type = 'uniformPartial', fake.a1 = 0.2, fake.a2 = 0.8;
  if (loadType === 'triangular') drawDistributedTriangular(ctx, 8, 56, 22, '#f97316', 0, 1);
  else if (loadType === 'uniform' || loadType === 'uniformPartial') drawDistributedRect(ctx, 8, 56, 22, '#f97316', 'q');
  else if (loadType === 'concentrated') drawArrow(ctx, 32, 6, 32, 20, '#ef4444', 'P', 8);
  else if (loadType === 'couple') drawCouple(ctx, 32, 10, '#eab308', '');
  else if (loadType === 'inclined') drawArrow(ctx, 18, 8, 32, 20, '#ef4444', '', 8);
}

export function drawDiagram(canvas, opts) {
  const {
    xs,
    values,
    label,
    color,
    unit,
    fillToZero = false,
    shapeHint = '',
    annotations = [],
    zoom = 1,
  } = opts;

  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const pad = { l: 64, r: 24, t: 50, b: 44 };
  const plotW = (w - pad.l - pad.r) * zoom;
  const plotH = (h - pad.t - pad.b) * zoom;
  const ox = pad.l;
  const oy = pad.t + plotH / 2;

  const maxVal = Math.max(...values.map(Math.abs), 1e-9);
  const yScale = (plotH * 0.38) / maxVal;
  const L = xs[xs.length - 1] || 1;
  const xScale = plotW / L;

  ctx.fillStyle = '#0f1419';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#334155';
  ctx.beginPath();
  ctx.moveTo(ox, pad.t);
  ctx.lineTo(ox, pad.t + plotH);
  ctx.lineTo(ox + plotW, pad.t + plotH);
  ctx.stroke();

  ctx.strokeStyle = '#94a3b8';
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.lineTo(ox + plotW, oy);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#64748b';
  ctx.font = '11px system-ui,sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${label} = 0`, ox - 8, oy + 4);

  if (fillToZero) fillSegmentsToZero(ctx, xs, values, ox, oy, xScale, yScale);

  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i < xs.length; i++) {
    const px = ox + xs[i] * xScale;
    const py = oy - values[i] * yScale;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  for (const ann of annotations) {
    const px = ox + ann.x * xScale;
    const py = oy - ann.value * yScale;
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 11px system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ann.text, px, py + (ann.value >= 0 ? -10 : 16));
  }

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 14px system-ui,sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${label} (${unit})`, pad.l, 20);
  if (shapeHint) {
    ctx.fillStyle = '#06b6d4';
    ctx.font = '11px system-ui,sans-serif';
    ctx.fillText(shapeHint, pad.l, 36);
  }
  ctx.fillStyle = '#22c55e';
  ctx.fillText('(+)', ox + plotW - 40, oy - 12);
  ctx.fillStyle = '#ef4444';
  ctx.fillText('(−)', ox + plotW - 40, oy + 16);
}

function fillSegmentsToZero(ctx, xs, values, ox, oy, xScale, yScale) {
  for (let i = 0; i < xs.length - 1; i++) {
    const v0 = values[i];
    const v1 = values[i + 1];
    const avg = (v0 + v1) / 2;
    ctx.fillStyle = avg >= 0 ? 'rgba(34,197,94,0.32)' : 'rgba(239,68,68,0.28)';
    ctx.beginPath();
    ctx.moveTo(ox + xs[i] * xScale, oy);
    ctx.lineTo(ox + xs[i] * xScale, oy - v0 * yScale);
    ctx.lineTo(ox + xs[i + 1] * xScale, oy - v1 * yScale);
    ctx.lineTo(ox + xs[i + 1] * xScale, oy);
    ctx.closePath();
    ctx.fill();
  }
}

function drawDistributedRect(ctx, xStart, xEnd, beamY, color, text, direction = 'down') {
  const n = Math.max(6, Math.floor((xEnd - xStart) / 12));
  const h = 32;
  const up = direction === 'up';
  for (let i = 0; i <= n; i++) {
    const x = xStart + ((xEnd - xStart) * i) / n;
    if (up) drawArrow(ctx, x, beamY + h, x, beamY - 2, '#22c55e', null, 9);
    else drawArrow(ctx, x, beamY - h, x, beamY + 2, color, null, 9);
  }
  ctx.fillStyle = color;
  ctx.font = '12px system-ui,sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, (xStart + xEnd) / 2, beamY - h - 8);
}

/** q0..q1 factor 0..1 along span */
function drawDistributedTriangular(ctx, xStart, xEnd, beamY, color, q0, q1) {
  const n = 14;
  const maxH = 44;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = xStart + (xEnd - xStart) * t;
    const factor = q0 + (q1 - q0) * t;
    const h = 8 + maxH * factor;
    drawArrow(ctx, x, beamY - h, x, beamY + 2, color, null, 9);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(xStart, beamY - 8 - maxH * q0);
  ctx.lineTo(xEnd, beamY - 8 - maxH * q1);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = color;
  ctx.font = '12px system-ui,sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('q triangular', (xStart + xEnd) / 2, beamY - maxH - 14);
}

function drawSlopeTriangle(ctx, x, y, run, rise) {
  ctx.strokeStyle = '#94a3b8';
  ctx.fillStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + run * 5, y);
  ctx.lineTo(x + run * 5, y - rise * 5);
  ctx.closePath();
  ctx.stroke();
  ctx.font = '10px system-ui,sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(run), x + (run * 5) / 2, y + 12);
  ctx.textAlign = 'left';
  ctx.fillText(String(rise), x + run * 5 + 4, y - (rise * 5) / 2);
}

function drawPinSupport(ctx, x, y) {
  ctx.fillStyle = '#64748b';
  ctx.beginPath();
  ctx.moveTo(x, y + 4);
  ctx.lineTo(x - 16, y + 24);
  ctx.lineTo(x + 16, y + 24);
  ctx.closePath();
  ctx.fill();
}

/** Rodillo móvil (Gere & Goodno) */
function drawRollerSupport(ctx, x, y) {
  const cy = y + 30;
  const r = 13;
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(x, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#991b1b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 22, cy + r);
  ctx.lineTo(x + 22, cy + r);
  ctx.stroke();
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * 8, cy + r);
    ctx.lineTo(x + i * 8 - 5, cy + r + 7);
    ctx.stroke();
  }
}

function drawFixedSupport(ctx, x, y) {
  ctx.fillStyle = '#475569';
  ctx.fillRect(x - 8, y - 6, 10, 52);
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = '#64748b';
    ctx.beginPath();
    ctx.moveTo(x - 8, y + i * 10);
    ctx.lineTo(x - 20, y + 4 + i * 10);
    ctx.stroke();
  }
}

function drawArrow(ctx, x1, y1, x2, y2, color, text, head = 8) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  const ang = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(ang - 0.45), y2 - head * Math.sin(ang - 0.45));
  ctx.lineTo(x2 - head * Math.cos(ang + 0.45), y2 - head * Math.sin(ang + 0.45));
  ctx.closePath();
  ctx.fill();
  if (text) {
    ctx.font = '10px system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, (x1 + x2) / 2, Math.min(y1, y2) - 6);
  }
}

function drawCouple(ctx, x, y, color, text) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 16, 0.25 * Math.PI, 1.75 * Math.PI);
  ctx.stroke();
  if (text) {
    ctx.fillStyle = color;
    ctx.font = '11px system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y - 22);
  }
}

export function drawMiniBeam(canvas, opts) {
  canvas.width = 300;
  canvas.height = 88;
  drawBeamSketch(canvas, opts, {});
}

/** Esquema didáctico de forma de V y M en el catálogo */
export function drawCatalogVmPreview(canvas, shape) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#0f1419';
  ctx.fillRect(0, 0, w, h);

  const ox = 28;
  const oy = h / 2;
  const pw = w - 40;
  const ph = h * 0.35;

  ctx.strokeStyle = '#64748b';
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.lineTo(ox + pw, oy);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.lineWidth = 2;
  const n = 40;
  const xs = [];
  const vVals = [];
  const mVals = [];

  for (let i = 0; i <= n; i++) {
    const t = i / n;
    xs.push(t);
    const { v, m } = sampleVmShape(shape, t);
    vVals.push(v);
    mVals.push(m);
  }

  const maxV = Math.max(...vVals.map(Math.abs), 0.5);
  const maxM = Math.max(...mVals.map(Math.abs), 0.5);

  ctx.strokeStyle = '#3b82f6';
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const px = ox + xs[i] * pw;
    const py = oy - (vVals[i] / maxV) * ph;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  ctx.strokeStyle = '#a855f7';
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const px = ox + xs[i] * pw;
    const py = oy + 14 - (mVals[i] / maxM) * (ph * 0.85);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '9px system-ui,sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('V', 4, oy - 4);
  ctx.fillText('M', 4, oy + 18);
}

function sampleVmShape(shape, t) {
  switch (shape) {
    case 'point':
      return { v: t < 0.5 ? 1 : -1, m: t < 0.5 ? t * 2 : (1 - t) * 2 };
    case 'uniform':
      return { v: 1 - 2 * t, m: 4 * t * (1 - t) };
    case 'triangular':
      return { v: 1 - 3 * t * t, m: t * t * (3 - 2 * t) };
    case 'couple':
      return { v: 1, m: t < 0.5 ? t * 2 : 2 - t * 2 - 0.8 };
    case 'cantileverP':
      return { v: 1, m: -1 + t };
    case 'cantileverQ':
      return { v: 1 - t, m: -(1 - t) * (1 - t) };
    default:
      return { v: 0, m: 0 };
  }
}

/** Diagrama de reacciones R_A, R_B, H_A con cargas visibles */
export function drawReactionsFBD(canvas, opts) {
  const { L, loads, supportType, supports, reactions, RA, RB, HA, labels = {} } = opts;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#0f1419';
  ctx.fillRect(0, 0, w, h);

  const beamY = h * 0.55;
  const x0 = 44;
  const x1 = w - 28;
  const scale = (x1 - x0) / L;

  if (supports?.length) {
    for (const sp of supports) drawSupportByType(ctx, x0 + sp.at * scale, beamY, sp.type);
  } else if (supportType === 'fixed') drawFixedSupport(ctx, x0, beamY);
  else {
    drawPinSupport(ctx, x0, beamY);
    drawRollerSupport(ctx, x1, beamY);
  }

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x0, beamY);
  ctx.lineTo(x1, beamY);
  ctx.stroke();

  for (const load of loads || []) drawLoad(ctx, load, x0, x1, beamY, scale);

  const rA = labels.RA ?? 'R_A';
  const rB = labels.RB ?? 'R_B';
  const hA = labels.HA ?? 'H_A';

  const rList = reactions?.length
    ? reactions
    : [
        { at: 0, Ry: RA, Rx: HA ?? 0 },
        { at: L, Ry: RB, Rx: 0 },
      ];
  for (const r of rList) {
    const px = x0 + r.at * scale;
    if (r.Ry != null && Math.abs(r.Ry) > 1e-9) {
      drawArrow(ctx, px, beamY - 10, px, beamY - 50, '#22c55e', r.labelRy ?? (r.at < 1e-6 ? rA : rB), 10);
    }
    if (r.Rx != null && Math.abs(r.Rx) > 1e-9) {
      const hx = r.Rx >= 0 ? 1 : -1;
      drawArrow(ctx, px - 6, beamY - 18, px + hx * 42, beamY - 18, '#38bdf8', r.labelRx ?? hA, 9);
    }
  }

  ctx.fillStyle = '#94a3b8';
  ctx.font = '11px system-ui,sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Reacciones en apoyos (verde ↑ = R_A, R_B · azul → = H_A)', w / 2, 18);
}

/** Corte en x: plano de corte, V(x) y M(x) */
export function drawSectionCut(canvas, opts) {
  const { L, x, V, M, loads, supportType, supports, labels = {} } = opts;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#0f1419';
  ctx.fillRect(0, 0, w, h);

  const beamY = h * 0.5;
  const x0 = 40;
  const x1 = w - 24;
  const scale = (x1 - x0) / L;
  const xCut = x0 + x * scale;

  if (supports?.length) {
    for (const sp of supports) drawSupportByType(ctx, x0 + sp.at * scale, beamY, sp.type);
  } else if (supportType === 'fixed') drawFixedSupport(ctx, x0, beamY);
  else {
    drawPinSupport(ctx, x0, beamY);
    drawRollerSupport(ctx, x1, beamY);
  }

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x0, beamY);
  ctx.lineTo(x1, beamY);
  ctx.stroke();

  for (const load of loads || []) drawLoad(ctx, load, x0, x1, beamY, scale);

  ctx.strokeStyle = '#fbbf24';
  ctx.setLineDash([6, 4]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(xCut, beamY - 56);
  ctx.lineTo(xCut, beamY + 28);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 11px system-ui,sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`x = ${labels.xPos ?? ''}`, xCut, beamY + 44);

  const vLbl = labels.V ?? 'V(x)';
  const mLbl = labels.M ?? 'M(x)';
  const vUp = V >= 0;
  drawArrow(
    ctx,
    xCut + 14,
    beamY - 20,
    xCut + 14,
    beamY - 20 + (vUp ? -32 : 32),
    '#3b82f6',
    vLbl,
    9
  );
  ctx.fillStyle = '#a855f7';
  ctx.font = '11px system-ui,sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(mLbl, xCut + 28, beamY - 8);

  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(xCut + 36, beamY - 4, 14, 0.15 * Math.PI, 1.85 * Math.PI);
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '10px system-ui,sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Línea amarilla = sección · Azul = cortante · Morado = momento', w / 2, 14);
}
