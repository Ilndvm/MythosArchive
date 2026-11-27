/* ---------- 8. Дошка (canvas): камера, малювання, взаємодія ---------- */
const Board = (() => {
  const cv = $('#board'), ctx = cv.getContext('2d'), mm = $('#mm'), mctx = mm.getContext('2d');
  const cam = prefs.cam;
  let W = 0, Hh = 0, dpr = 1, needs = true, drag = null, space = false, tipEl = $('#tip'), T = {};
  let marquee = null, mmDrag = false, lastMove = null;

  const w2s = (x, y) => ({ x: x * cam.k + cam.x, y: y * cam.k + cam.y });
  const s2w = (x, y) => ({ x: (x - cam.x) / cam.k, y: (y - cam.y) / cam.k });
  const posOf = id => db.pos[id] || (db.pos[id] = { x: 0, y: 0 });
  const dirty = () => { needs = true; };

  function readTheme() {
    const cs = getComputedStyle(document.documentElement), g = n => cs.getPropertyValue(n).trim();
    T = { bg: g('--bg'), fg: g('--fg'), muted: g('--muted'), accent: g('--accent'), accent2: g('--accent2'), line: g('--line'), line2: g('--line2'), panel: g('--panel'), glass: g('--glass') };
    dirty();
  }
  function resize() {
    const r = cv.parentElement.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; Hh = r.height; cv.width = Math.max(1, Math.round(W * dpr)); cv.height = Math.max(1, Math.round(Hh * dpr));
    const mr = mm.getBoundingClientRect(); mm.width = Math.max(1, Math.round(mr.width * dpr)); mm.height = Math.max(1, Math.round(mr.height * dpr)); dirty();
  }

  /* геометрія зв'язків: крива Безьє з прив'язкою до окружності кола */
  function relGeom(r) {
    const a = db.entities[r.a], b = db.entities[r.b], pa = posOf(r.a), pb = posOf(r.b), ra = radiusOf(a), rb = radiusOf(b);
    const id = V.idx.get(r.id) || { i: 0, n: 1 }, lo = r.a < r.b ? pa : pb, hi = r.a < r.b ? pb : pa;
    let dx = hi.x - lo.x, dy = hi.y - lo.y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
    const off = (id.i - (id.n - 1) / 2) * 34, mx = (pa.x + pb.x) / 2 - dy * off * 2, my = (pa.y + pb.y) / 2 + dx * off * 2;
    const dA = Math.hypot(mx - pa.x, my - pa.y) || 1, dB = Math.hypot(mx - pb.x, my - pb.y) || 1;
    return { x0: pa.x + (mx - pa.x) / dA * ra, y0: pa.y + (my - pa.y) / dA * ra, x1: pb.x + (mx - pb.x) / dB * rb, y1: pb.y + (my - pb.y) / dB * rb, cx: mx, cy: my };
  }
  const bez = (g, t) => { const u = 1 - t; return { x: u * u * g.x0 + 2 * u * t * g.cx + t * t * g.x1, y: u * u * g.y0 + 2 * u * t * g.cy + t * t * g.y1 }; };

  function arrow(g, atEnd, size, color) {
    const tx = atEnd ? g.x1 - g.cx : g.x0 - g.cx, ty = atEnd ? g.y1 - g.cy : g.y0 - g.cy, L = Math.hypot(tx, ty) || 1, ux = tx / L, uy = ty / L;
    const px = atEnd ? g.x1 : g.x0, py = atEnd ? g.y1 : g.y0;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - ux * size + uy * size * .45, py - uy * size - ux * size * .45); ctx.lineTo(px - ux * size - uy * size * .45, py - uy * size + ux * size * .45); ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
  }
  function inView(x, y, m) { const s = w2s(x, y); return s.x > -m && s.y > -m && s.x < W + m && s.y < Hh + m; }

  function drawGrid() {
    const step = 40 * cam.k; if (step < 7) return;
    const big = step < 18 ? 5 : 1;
    ctx.lineWidth = 1;
    const x0 = ((cam.x % step) + step) % step, y0 = ((cam.y % step) + step) % step;
    const ix0 = Math.round((x0 - cam.x) / step), iy0 = Math.round((y0 - cam.y) / step);
    ctx.beginPath(); ctx.strokeStyle = T.line; ctx.globalAlpha = .55;
    for (let x = x0, i = ix0; x < W; x += step, i++) { if (i % 5 === 0 && big === 1) continue; if (big === 5 && i % 5) continue; ctx.moveTo(Math.round(x) + .5, 0); ctx.lineTo(Math.round(x) + .5, Hh); }
    for (let y = y0, i = iy0; y < Hh; y += step, i++) { if (i % 5 === 0 && big === 1) continue; if (big === 5 && i % 5) continue; ctx.moveTo(0, Math.round(y) + .5); ctx.lineTo(W, Math.round(y) + .5); }
    ctx.stroke();
    if (big === 1) {
      ctx.beginPath(); ctx.strokeStyle = T.line2; ctx.globalAlpha = .6;
      for (let x = x0, i = ix0; x < W; x += step, i++) if (i % 5 === 0) { ctx.moveTo(Math.round(x) + .5, 0); ctx.lineTo(Math.round(x) + .5, Hh); }
      for (let y = y0, i = iy0; y < Hh; y += step, i++) if (i % 5 === 0) { ctx.moveTo(0, Math.round(y) + .5); ctx.lineTo(W, Math.round(y) + .5); }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function initials(name) { const w = str(name).trim().split(/\s+/).filter(Boolean); return ((w[0] || '?')[0] + (w.length > 1 ? w[1][0] : '')).toUpperCase(); }
  function ellip(s, n) { return s.length > n ? s.slice(0, n - 1) + '…' : s; }

  function draw() {
    needs = false;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = T.bg; ctx.fillRect(0, 0, W, Hh);
    if (prefs.grid) drawGrid();
    ctx.save(); ctx.translate(cam.x, cam.y); ctx.scale(cam.k, cam.k);
    const k = cam.k, F = S.focus, FI = S.filterIds, dimAlpha = .13;
    const nodeDim = id => (F && !F.nodes.has(id)) || (FI && !FI.has(id));

    /* зв'язки */
    for (const r of V.rels) {
      const pa = posOf(r.a), pb = posOf(r.b);
      if (!inView(pa.x, pa.y, 2000 * k) && !inView(pb.x, pb.y, 2000 * k)) continue;
      const g = relGeom(r), col = relColor(r), sel = S.selRel === r.id, hov = S.hoverRel === r.id;
      let alpha = .62, wd = relWidth(r);
      if (F) alpha = F.rels.has(r.id) ? .95 : .06; else if (FI && !(FI.has(r.a) && FI.has(r.b))) alpha = .08;
      if (sel || hov) { alpha = 1; wd += 1; }
      ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.lineWidth = Math.max(wd, .9 / k);
      const st = relStyle(r); ctx.setLineDash(st === 'dashed' ? [9, 6] : st === 'dotted' ? [2, 5] : []);
      ctx.lineCap = st === 'dotted' ? 'round' : 'butt';
      if (sel) { ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 10; }
      ctx.beginPath(); ctx.moveTo(g.x0, g.y0); ctx.quadraticCurveTo(g.cx, g.cy, g.x1, g.y1); ctx.stroke();
      if (sel) ctx.restore();
      ctx.setLineDash([]);
      if (r.arrows !== false && r.dir !== 'none') { const sz = 7 + wd * 1.6; if (r.dir === 'ab' || r.dir === 'both') arrow(g, true, sz, col); if (r.dir === 'ba' || r.dir === 'both') arrow(g, false, sz, col); }
      const showL = prefs.relLabels === 'always' ? k > .55 : false;
      if ((showL || sel || hov || (F && F.rels.has(r.id) && prefs.relLabels === 'always')) && prefs.relLabels !== 'never') {
        const m = bez(g, .5); const txt = relName(r); const fs = 11 / Math.max(k, .5);
        ctx.globalAlpha = Math.max(alpha, .9) * (F && !F.rels.has(r.id) ? .2 : 1); ctx.font = `600 ${fs}px Inter,system-ui,sans-serif`;
        const tw = ctx.measureText(txt).width; ctx.fillStyle = T.panel; ctx.strokeStyle = col; ctx.lineWidth = 1 / k;
        const bw = tw + 10 / k, bh = fs + 6 / k; ctx.beginPath(); ctx.roundRect(m.x - bw / 2, m.y - bh / 2, bw, bh, 5 / k); ctx.fill(); ctx.stroke();
        ctx.fillStyle = T.fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, m.x, m.y + .5 / k);
      }
    }
    ctx.globalAlpha = 1;

    /* тимчасова лінія створення зв'язку */
    if (drag && drag.type === 'connect') {
      const p = posOf(drag.id), m = s2w(drag.sx, drag.sy), tgt = drag.target ? posOf(drag.target) : null, ex = tgt ? tgt.x : m.x, ey = tgt ? tgt.y : m.y;
      ctx.strokeStyle = T.accent2; ctx.lineWidth = 2 / k; ctx.setLineDash([8 / k, 6 / k]); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]);
    }
    if (S.connectFrom && lastMove) {
      const p = posOf(S.connectFrom), m = s2w(lastMove.x, lastMove.y);
      ctx.strokeStyle = T.accent2; ctx.lineWidth = 2 / k; ctx.setLineDash([8 / k, 6 / k]); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(m.x, m.y); ctx.stroke(); ctx.setLineDash([]);
    }

    /* вузли: спочатку звичайні, потім вибрані */
    const ordered = V.ents.slice().sort((a, b) => (S.sel.has(a.id) ? 1 : 0) - (S.sel.has(b.id) ? 1 : 0));
    for (const e of ordered) {
      const p = posOf(e.id), r = radiusOf(e);
      if (!inView(p.x, p.y, (r + 120) * k + 60)) continue;
      const col = colorOf(e), sel = S.sel.has(e.id), hov = S.hover === e.id, dim = nodeDim(e.id), inF = F && F.nodes.has(e.id);
      ctx.globalAlpha = dim ? dimAlpha : 1;
      if ((sel || hov || (inF && !sel)) && !dim) { ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = (sel ? 24 : hov ? 18 : 12); ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.2832); ctx.fillStyle = rgba(col, .3); ctx.fill(); ctx.restore(); }
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.2832); ctx.fillStyle = T.panel; ctx.fill(); ctx.fillStyle = rgba(col, .26); ctx.fill();
      const iid = mainImageId(e), im = iid ? canvasImage(iid) : null;
      if (im) {
        ctx.save(); ctx.beginPath(); ctx.arc(p.x, p.y, r - 1, 0, 6.2832); ctx.clip();
        const s = Math.max((2 * r) / im.naturalWidth, (2 * r) / im.naturalHeight), dw = im.naturalWidth * s, dh = im.naturalHeight * s;
        ctx.drawImage(im, p.x - dw / 2, p.y - dh / 2, dw, dh); ctx.restore();
      } else {
        ctx.fillStyle = col; ctx.font = `600 ${Math.max(9, r * .62)}px Spectral,Georgia,serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(initials(e.name), p.x, p.y + r * .04);
      }
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.2832); ctx.lineWidth = (sel ? 3 : hov ? 2.4 : 1.7) / Math.min(1, Math.max(k, .5)) * (k < .5 ? .6 : 1); ctx.strokeStyle = sel ? T.accent2 : col; ctx.stroke();
      if (sel) { ctx.beginPath(); ctx.arc(p.x, p.y, r + 4 / k, 0, 6.2832); ctx.lineWidth = 1 / k; ctx.strokeStyle = rgba(HEX.test(T.accent) ? T.accent : '#b8935a', .6); ctx.stroke(); }
      if (!isPlayer() && !e.visible) { ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.2832); ctx.setLineDash([3 / k, 4 / k]); ctx.lineWidth = 1.2 / k; ctx.strokeStyle = T.muted; ctx.stroke(); ctx.setLineDash([]); }
      /* підпис */
      if (k > .32 || sel || hov) {
        const fs = clamp(12 / k, 12, 30 / Math.max(k, .01) * .4 + 12);
        ctx.font = `500 ${12 / k}px Inter,system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        const txt = ellip(e.name || 'Без назви', 26), ty = p.y + r + 5 / k;
        ctx.lineWidth = 4 / k; ctx.lineJoin = 'round'; ctx.strokeStyle = T.bg; ctx.strokeText(txt, p.x, ty); ctx.fillStyle = sel || hov ? T.fg : T.muted; if (!dim) ctx.fillStyle = sel || hov ? T.fg : T.fg; ctx.fillText(txt, p.x, ty);
      }
    }
    ctx.globalAlpha = 1; ctx.restore();

    if (marquee) {
      const x = Math.min(marquee.x0, marquee.x1), y = Math.min(marquee.y0, marquee.y1), w = Math.abs(marquee.x1 - marquee.x0), hh = Math.abs(marquee.y1 - marquee.y0);
      ctx.fillStyle = rgba(HEX.test(T.accent) ? T.accent : '#b8935a', .12); ctx.strokeStyle = T.accent; ctx.lineWidth = 1; ctx.fillRect(x, y, w, hh); ctx.strokeRect(x + .5, y + .5, w, hh);
    }
    drawMini();
    const zv = $('#zoomval'); const z = Math.round(cam.k * 100) + '%'; if (zv.textContent !== z) zv.textContent = z;
  }

  /* мінікарта */
  function worldBounds() {
    if (!V.ents.length) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const e of V.ents) { const p = posOf(e.id), r = radiusOf(e); x0 = Math.min(x0, p.x - r); y0 = Math.min(y0, p.y - r); x1 = Math.max(x1, p.x + r); y1 = Math.max(y1, p.y + r); }
    return { x0, y0, x1, y1 };
  }
  let mmMap = null;
  function drawMini() {
    if (!prefs.mini) return;
    const mw = mm.width / dpr, mh = mm.height / dpr; mctx.setTransform(dpr, 0, 0, dpr, 0, 0); mctx.clearRect(0, 0, mw, mh);
    const vw0 = s2w(0, 0), vw1 = s2w(W, Hh); let b = worldBounds() || { x0: vw0.x, y0: vw0.y, x1: vw1.x, y1: vw1.y };
    const x0 = Math.min(b.x0, vw0.x), y0 = Math.min(b.y0, vw0.y), x1 = Math.max(b.x1, vw1.x), y1 = Math.max(b.y1, vw1.y);
    const pad = 20, sc = Math.min((mw - pad) / (x1 - x0 || 1), (mh - pad) / (y1 - y0 || 1)), ox = (mw - (x1 - x0) * sc) / 2 - x0 * sc, oy = (mh - (y1 - y0) * sc) / 2 - y0 * sc;
    mmMap = { sc, ox, oy };
    mctx.globalAlpha = .35; mctx.strokeStyle = T.muted; mctx.lineWidth = 1; mctx.beginPath();
    for (const r of V.rels) { const a = posOf(r.a), c = posOf(r.b); mctx.moveTo(a.x * sc + ox, a.y * sc + oy); mctx.lineTo(c.x * sc + ox, c.y * sc + oy); }
    mctx.stroke(); mctx.globalAlpha = 1;
    for (const e of V.ents) {
      const p = posOf(e.id), dim = (S.focus && !S.focus.nodes.has(e.id)); mctx.globalAlpha = dim ? .2 : 1;
      mctx.beginPath(); mctx.arc(p.x * sc + ox, p.y * sc + oy, Math.max(2, radiusOf(e) * sc * .8), 0, 6.2832); mctx.fillStyle = colorOf(e); mctx.fill();
      if (S.sel.has(e.id)) { mctx.strokeStyle = T.accent2; mctx.lineWidth = 1.5; mctx.stroke(); }
    }
    mctx.globalAlpha = 1; mctx.strokeStyle = T.accent2; mctx.lineWidth = 1.5; mctx.fillStyle = rgba(HEX.test(T.accent) ? T.accent : '#b8935a', .12);
    const rx = vw0.x * sc + ox, ry = vw0.y * sc + oy, rw = (vw1.x - vw0.x) * sc, rh = (vw1.y - vw0.y) * sc; mctx.fillRect(rx, ry, rw, rh); mctx.strokeRect(rx, ry, rw, rh);
  }
  function mmPointer(e) {
    if (!mmMap) return; const r = mm.getBoundingClientRect(), x = (e.clientX - r.left - mmMap.ox) / mmMap.sc, y = (e.clientY - r.top - mmMap.oy) / mmMap.sc;
    cam.x = W / 2 - x * cam.k; cam.y = Hh / 2 - y * cam.k; dirty(); savePrefsSoon();
  }

  /* перевірка влучання */
  function hitNode(sx, sy) {
    const w = s2w(sx, sy);
    const arr = V.ents; let best = null;
    for (let i = arr.length - 1; i >= 0; i--) {
      const e = arr[i], p = posOf(e.id), r = radiusOf(e), d = Math.hypot(w.x - p.x, w.y - p.y);
      if (d <= r + 2 / cam.k) { const sel = S.sel.has(e.id); if (!best || (sel && !best.sel)) best = { e, d, r, sel }; if (sel) break; }
    }
    return best;
  }
  function hitRel(sx, sy) {
    const w = s2w(sx, sy), tol = 7 / cam.k; let best = null, bd = tol;
    for (const r of V.rels) {
      const g = relGeom(r); let prev = bez(g, 0);
      for (let i = 1; i <= 16; i++) {
        const q = bez(g, i / 16), dx = q.x - prev.x, dy = q.y - prev.y, L2 = dx * dx + dy * dy; let t = L2 ? ((w.x - prev.x) * dx + (w.y - prev.y) * dy) / L2 : 0; t = clamp(t, 0, 1);
        const d = Math.hypot(w.x - (prev.x + dx * t), w.y - (prev.y + dy * t)); if (d < bd) { bd = d; best = r; } prev = q;
      }
    }
    return best;
  }
  const inCenter = (hit, sx, sy) => { const p = posOf(hit.e.id), s = w2s(p.x, p.y), d = Math.hypot(sx - s.x, sy - s.y); return d <= Math.max(hit.r * cam.k * .42, 8); };

  /* камера */
  function zoomAt(sx, sy, nk) {
    nk = clamp(nk, .05, 4); const w = s2w(sx, sy); cam.k = nk; cam.x = sx - w.x * nk; cam.y = sy - w.y * nk; dirty(); savePrefsSoon();
  }
  let anim = null;
  function animateTo(tx, ty, tk, ms = 320) {
    cancelAnimationFrame(anim); const s = { x: cam.x, y: cam.y, k: cam.k }, t0 = performance.now();
    const step = now => { const t = clamp((now - t0) / ms, 0, 1), e = 1 - Math.pow(1 - t, 3); cam.x = s.x + (tx - s.x) * e; cam.y = s.y + (ty - s.y) * e; cam.k = s.k + (tk - s.k) * e; dirty(); if (t < 1) anim = requestAnimationFrame(step); else savePrefsSoon(); };
    anim = requestAnimationFrame(step);
  }
  function centerOn(id, zoom) {
    const p = db.pos[id]; if (!p) return; const k = zoom || Math.max(cam.k, .9);
    animateTo(W / 2 - p.x * k, Hh / 2 - p.y * k, k);
  }
  function fitAll(ids) {
    const list = ids ? V.ents.filter(e => ids.includes(e.id)) : V.ents; if (!list.length) { animateTo(W / 2, Hh / 2, 1); return; }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const e of list) { const p = posOf(e.id), r = radiusOf(e); x0 = Math.min(x0, p.x - r); y0 = Math.min(y0, p.y - r); x1 = Math.max(x1, p.x + r); y1 = Math.max(y1, p.y + r + 22); }
    const pad = 80, k = clamp(Math.min((W - pad * 2) / Math.max(x1 - x0, 1), (Hh - pad * 2) / Math.max(y1 - y0, 1)), .05, 1.4);
    animateTo(W / 2 - ((x0 + x1) / 2) * k, Hh / 2 - ((y0 + y1) / 2) * k, k);
  }
  const viewCenter = () => s2w(W / 2, Hh / 2);

  /* показ підказок: у режимі гравця лише відкриті дані */
  function showTip(sx, sy, hit, rel) {
    let title = '', sub = '';
    if (hit) { title = hit.e.name || 'Без назви'; sub = typeOf(hit.e).name; }
    else if (rel) { title = relName(rel); const A = db.entities[rel.a], B = db.entities[rel.b]; sub = `${A.name} ${rel.dir === 'both' ? '↔' : rel.dir === 'ba' ? '←' : rel.dir === 'ab' ? '→' : '—'} ${B.name}`; if (rel.desc && (!isPlayer() || rel.dpv)) sub += '\n' + rel.desc.slice(0, 160); }
    else { tipEl.hidden = true; return; }
    if (hit && !isPlayer() && !hit.e.visible) sub += ' · приховано від гравців';
    tipEl.replaceChildren(h('b', null, title), h('span', { style: { whiteSpace: 'pre-wrap' } }, sub)); tipEl.hidden = false;
    tipEl.style.left = Math.min(sx + 16, W - 270) + 'px'; tipEl.style.top = Math.min(sy + 16, Hh - 70) + 'px';
  }

  /* події */
  const pt = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function setCursor(c) { if (cv.style.cursor !== c) cv.style.cursor = c; }

  cv.addEventListener('pointerdown', ev => {
    cv.focus({ preventScroll: true }); closePopovers(); hideResults();
    const p = pt(ev), add = ev.ctrlKey || ev.metaKey || ev.shiftKey;
    if (ev.button === 1 || (ev.button === 0 && (space || (ev.pointerType === 'touch' && !hitNode(p.x, p.y))))) {
      drag = { type: 'pan', sx: p.x, sy: p.y, cx: cam.x, cy: cam.y }; cv.setPointerCapture(ev.pointerId); setCursor('grabbing'); ev.preventDefault(); return;
    }
    if (ev.button !== 0) return;
    const hit = hitNode(p.x, p.y);
    if (S.connectFrom) {
      if (hit && hit.e.id !== S.connectFrom) finishConnect(S.connectFrom, hit.e.id); else if (!hit) { S.connectFrom = null; updateBanner(); dirty(); }
      return;
    }
    if (hit) {
      const id = hit.e.id;
      if (!isPlayer() && (ev.altKey || inCenter(hit, p.x, p.y))) {
        drag = { type: 'connect', id, sx: p.x, sy: p.y, target: null }; cv.setPointerCapture(ev.pointerId); setCursor('crosshair'); return;
      }
      if (!S.sel.has(id) && !add) selectOnly(id);
      else if (!S.sel.has(id) && add) { S.sel.add(id); S.selRel = null; selectionChanged(); }
      drag = { type: 'move', id, sx: p.x, sy: p.y, moved: false, add, wasSel: S.sel.has(id), start: new Map([...S.sel].map(i => [i, { ...posOf(i) }])) };
      cv.setPointerCapture(ev.pointerId); return;
    }
    const rel = hitRel(p.x, p.y);
    if (rel) { selectRel(rel.id); return; }
    drag = { type: 'marquee', sx: p.x, sy: p.y, add, moved: false, base: new Set(S.sel) }; cv.setPointerCapture(ev.pointerId);
  });

  cv.addEventListener('pointermove', ev => {
    const p = pt(ev); lastMove = p;
    if (!drag) {
      const hit = hitNode(p.x, p.y), id = hit ? hit.e.id : null; let rel = null;
      if (!hit) rel = hitRel(p.x, p.y);
      const rid = rel ? rel.id : null;
      if (id !== S.hover || rid !== S.hoverRel) { S.hover = id; S.hoverRel = rid; dirty(); }
      setCursor(S.connectFrom ? 'crosshair' : hit ? (!isPlayer() && inCenter(hit, p.x, p.y) ? 'crosshair' : 'pointer') : rel ? 'pointer' : space ? 'grab' : 'default');
      if (hit || rel) showTip(p.x, p.y, hit, rel); else tipEl.hidden = true;
      if (S.connectFrom) dirty();
      return;
    }
    tipEl.hidden = true;
    if (drag.type === 'pan') { cam.x = drag.cx + p.x - drag.sx; cam.y = drag.cy + p.y - drag.sy; dirty(); }
    else if (drag.type === 'move') {
      if (!drag.moved && Math.hypot(p.x - drag.sx, p.y - drag.sy) < 4) return;
      if (isPlayer()) return;
      drag.moved = true; const dx = (p.x - drag.sx) / cam.k, dy = (p.y - drag.sy) / cam.k;
      drag.start.forEach((s, id) => {
        let x = s.x + dx, y = s.y + dy; if (prefs.snap && !ev.altKey) { x = Math.round(x / 40) * 40; y = Math.round(y / 40) * 40; }
        const q = posOf(id); q.x = Math.round(x); q.y = Math.round(y);
      });
      dirty();
    } else if (drag.type === 'connect') {
      drag.sx = p.x; drag.sy = p.y; const hit = hitNode(p.x, p.y); drag.target = hit && hit.e.id !== drag.id ? hit.e.id : null; S.hover = drag.target; dirty();
    } else if (drag.type === 'marquee') {
      if (!drag.moved && Math.hypot(p.x - drag.sx, p.y - drag.sy) < 4) return;
      drag.moved = true; marquee = { x0: drag.sx, y0: drag.sy, x1: p.x, y1: p.y };
      const a = s2w(Math.min(drag.sx, p.x), Math.min(drag.sy, p.y)), b = s2w(Math.max(drag.sx, p.x), Math.max(drag.sy, p.y));
      const ns = new Set(drag.add ? drag.base : []);
      for (const e of V.ents) { const q = posOf(e.id); if (q.x >= a.x && q.x <= b.x && q.y >= a.y && q.y <= b.y) ns.add(e.id); }
      S.sel = ns; S.selRel = null; selectionChanged(true);
    }
  });

  function endDrag(ev) {
    if (!drag) return; const d = drag; drag = null; marquee = null; setCursor('default');
    try { cv.releasePointerCapture(ev.pointerId); } catch (_) { }
    if (d.type === 'move') {
      if (d.moved) { commit(); }
      else if (d.add && d.wasSel) { S.sel.delete(d.id); selectionChanged(); }
      else if (!d.add && S.sel.size > 1) selectOnly(d.id);
    } else if (d.type === 'connect') {
      if (d.target) finishConnect(d.id, d.target); else dirty();
    } else if (d.type === 'marquee') {
      if (!d.moved && !d.add) clearSelection();
      else selectionChanged();
    } else if (d.type === 'pan') savePrefsSoon();
    dirty();
  }
  cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
  cv.addEventListener('pointerleave', () => { if (!drag) { tipEl.hidden = true; if (S.hover || S.hoverRel) { S.hover = null; S.hoverRel = null; dirty(); } } });
  cv.addEventListener('wheel', ev => {
    ev.preventDefault(); const p = pt(ev), d = ev.deltaMode === 1 ? ev.deltaY * 16 : ev.deltaY;
    zoomAt(p.x, p.y, cam.k * Math.exp(-clamp(d, -240, 240) * (ev.ctrlKey ? .01 : .0017)));
  }, { passive: false });
  cv.addEventListener('dblclick', ev => {
    const p = pt(ev), hit = hitNode(p.x, p.y);
    if (hit) { centerOn(hit.e.id, Math.max(cam.k, 1.1)); return; }
    if (!hitRel(p.x, p.y) && !isPlayer()) { const w = s2w(p.x, p.y); openCreateMenu({ x: ev.clientX, y: ev.clientY }, w); }
  });
  cv.addEventListener('contextmenu', ev => {
    ev.preventDefault(); const p = pt(ev), hit = hitNode(p.x, p.y), w = s2w(p.x, p.y), at = { x: ev.clientX, y: ev.clientY };
    if (hit) { if (!S.sel.has(hit.e.id)) selectOnly(hit.e.id); entityMenu(at, hit.e); return; }
    const rel = hitRel(p.x, p.y); if (rel) { selectRel(rel.id); relMenu(at, rel); return; }
    boardMenu(at, w);
  });
  window.addEventListener('keydown', e => { if (e.code === 'Space' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !document.activeElement.isContentEditable) { if (!space) { space = true; setCursor('grab'); } if (document.activeElement === cv) e.preventDefault(); } });
  window.addEventListener('keyup', e => { if (e.code === 'Space') { space = false; setCursor('default'); } });
  mm.addEventListener('pointerdown', e => { mmDrag = true; mm.setPointerCapture(e.pointerId); mmPointer(e); });
  mm.addEventListener('pointermove', e => { if (mmDrag) mmPointer(e); });
  mm.addEventListener('pointerup', () => { mmDrag = false; });

  new ResizeObserver(() => { resize(); }).observe(cv.parentElement);
  (function loop() { if (needs) draw(); requestAnimationFrame(loop); })();

  return { cam, dirty, resize, readTheme, zoomAt, centerOn, fitAll, animateTo, viewCenter, w2s, s2w, get size() { return { W, H: Hh }; }, hitNode, posOf };
})();
