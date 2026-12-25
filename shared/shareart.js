/* MasterLeague Pro — arte pronta para Instagram (1080×1350, feed 4:5).
   MLShareArt.open(opts) desenha num canvas e abre uma janela com a prévia
   e os botões Compartilhar (celular) e Baixar PNG.
   opts.kind = 'match' : { comp, match, home, away, when, scorers[], star, crestSVG(team) }
   opts.kind = 'table' : { comp, category, rows (standings), crestSVG(team) }
   crestSVG(team) devolve o SVG do escudo gerado ou { url } do logo enviado.
   Logo de outro domínio que "suje" o canvas cai para o escudo gerado. */
(function (root) {
  'use strict';
  if (typeof document === 'undefined') return;
  var W = 1080, H = 1350;
  var DISPLAY = '"Barlow Condensed", "Arial Narrow", Arial, sans-serif';
  var BODY = 'Inter, "Segoe UI", Arial, sans-serif';
  var C = { bg1: '#06112a', bg2: '#0c2350', line: 'rgba(255,255,255,.10)', text: '#ffffff', muted: '#a9bbe0', gold: '#f5c542', win: '#35d07f', lose: '#ff6b7f', draw: '#a9bbe0' };

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function loadImg(src, cors) {
    return new Promise(function (res) {
      var img = new Image();
      if (cors) img.crossOrigin = 'anonymous';
      img.onload = function () { res(img); };
      img.onerror = function () { res(null); };
      img.src = src;
    });
  }
  function svgToSrc(svg) {
    svg = String(svg).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="448" ');
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  function clean(img) {
    try { var t = document.createElement('canvas'); t.width = t.height = 2; var x = t.getContext('2d'); x.drawImage(img, 0, 0, 2, 2); x.getImageData(0, 0, 1, 1); return true; }
    catch (e) { return false; }
  }
  function crestImage(team, crestSVG) {
    if (!team) return Promise.resolve(null);
    var c = crestSVG ? crestSVG(team) : '';
    var fallback = function () { return root.MLCrest ? loadImg(svgToSrc(root.MLCrest.svg(team.name))) : Promise.resolve(null); };
    if (c && typeof c === 'object' && c.url) {
      return loadImg(c.url, !/^data:/.test(c.url)).then(function (img) { return img && clean(img) ? img : fallback(); });
    }
    return c ? loadImg(svgToSrc(c)) : fallback();
  }
  function fontsReady() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all([
      document.fonts.load('800 120px "Barlow Condensed"'), document.fonts.load('700 40px "Barlow Condensed"'),
      document.fonts.load('600 32px Inter'), document.fonts.load('400 28px Inter')
    ]).catch(function () {});
  }
  function fit(ctx, text, maxW, size, weight, family) {
    var s = size;
    do { ctx.font = weight + ' ' + s + 'px ' + family; s -= 2; } while (ctx.measureText(text).width > maxW && s > 18);
    return text;
  }
  function ellipsis(ctx, text, maxW) {
    text = String(text || '');
    if (ctx.measureText(text).width <= maxW) return text;
    while (text.length > 1 && ctx.measureText(text + '…').width > maxW) text = text.slice(0, -1);
    return text + '…';
  }
  function background(ctx) {
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, C.bg2); g.addColorStop(1, C.bg1);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // linhas da quadra, discretas
    ctx.save(); ctx.strokeStyle = C.line; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(W / 2, H * 0.47, 250, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, H * 0.47); ctx.lineTo(W, H * 0.47); ctx.stroke();
    ctx.strokeRect(60, 60, W - 120, H - 120);
    // faixa de luz diagonal
    var lg = ctx.createLinearGradient(0, 0, W, 0);
    lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, 'rgba(255,255,255,.06)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = lg; ctx.translate(W / 2, H / 2); ctx.rotate(-0.5); ctx.fillRect(-900, -120, 1800, 240);
    ctx.restore();
    // faixa dourada no topo
    ctx.fillStyle = C.gold; ctx.fillRect(0, 0, W, 14);
  }
  function header(ctx, comp, sub) {
    ctx.textAlign = 'center'; ctx.fillStyle = C.gold;
    fit(ctx, comp && comp.name || 'MasterLeague', W - 200, 64, '800', DISPLAY);
    ctx.fillText(String(comp && comp.name || 'MasterLeague').toUpperCase(), W / 2, 150);
    ctx.fillStyle = C.muted; ctx.font = '500 30px ' + BODY;
    ctx.fillText(ellipsis(ctx, sub, W - 200), W / 2, 200);
  }
  function footer(ctx) {
    ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '600 26px ' + BODY;
    ctx.fillText('MasterLeague · tabela, jogos e artilharia ao vivo', W / 2, H - 92);
  }
  function drawMatch(ctx, o, imgs) {
    var m = o.match;
    background(ctx);
    header(ctx, o.comp, [m.category, m.stageLabel || (m.round ? 'Rodada ' + m.round : ''), o.when].filter(Boolean).join(' · '));
    // selo
    ctx.fillStyle = 'rgba(245,197,66,.16)'; roundRect(ctx, W / 2 - 130, 240, 260, 56, 28); ctx.fill();
    ctx.fillStyle = C.gold; ctx.font = '700 28px ' + BODY; ctx.textAlign = 'center'; ctx.fillText('RESULTADO FINAL', W / 2, 278);
    var cy = 560, size = 210;
    [[imgs[0], 215, o.home], [imgs[1], W - 215, o.away]].forEach(function (x) {
      if (x[0]) { var w = size, h = size * (x[0].height / x[0].width || 1.12); if (h > 250) { h = 250; w = h * (x[0].width / x[0].height); } ctx.drawImage(x[0], x[1] - w / 2, cy - h / 2, w, h); }
      ctx.fillStyle = C.text; ctx.textAlign = 'center';
      fit(ctx, x[2] ? x[2].name : 'A definir', 340, 46, '700', DISPLAY);
      ctx.fillText(ellipsis(ctx, x[2] ? x[2].name : 'A definir', 340), x[1], cy + 185);
    });
    var hs = Number(m.homeScore) || 0, as = Number(m.awayScore) || 0;
    ctx.fillStyle = C.text; ctx.font = '800 180px ' + DISPLAY; ctx.textAlign = 'center';
    ctx.fillText(hs + '', W / 2 - 92, cy + 65); ctx.fillText(as + '', W / 2 + 92, cy + 65);
    ctx.fillStyle = C.gold; ctx.font = '800 90px ' + DISPLAY; ctx.fillText('×', W / 2, cy + 40);
    // gols
    var y = 880;
    var home = o.scorers.filter(function (s) { return s.side === 'home'; }), away = o.scorers.filter(function (s) { return s.side === 'away'; });
    function group(list) {
      var map = {}, order = [];
      list.forEach(function (s) { if (!map[s.name]) { map[s.name] = []; order.push(s.name); } if (s.minute !== '' && s.minute != null) map[s.name].push(s.minute + "'"); else map[s.name].push(''); });
      return order.map(function (n) { var k = map[n].length; var mins = map[n].filter(Boolean); return n + (k > 1 ? ' (' + k + ')' : '') + (mins.length ? '  ' + mins.join(' ') : ''); });
    }
    var gh = group(home), ga = group(away), rows = Math.min(6, Math.max(gh.length, ga.length));
    if (rows) {
      ctx.fillStyle = 'rgba(255,255,255,.06)'; roundRect(ctx, 110, y - 50, W - 220, rows * 48 + 60, 24); ctx.fill();
      ctx.font = '500 28px ' + BODY; ctx.fillStyle = C.text;
      for (var i = 0; i < rows; i++) {
        if (gh[i]) { ctx.textAlign = 'left'; ctx.fillText(ellipsis(ctx, gh[i], 380), 140, y + i * 48); }
        if (ga[i]) { ctx.textAlign = 'right'; ctx.fillText(ellipsis(ctx, ga[i], 380), W - 140, y + i * 48); }
      }
      y += rows * 48 + 40;
    }
    if (o.star) {
      ctx.textAlign = 'center'; ctx.fillStyle = C.gold; ctx.font = '700 32px ' + BODY;
      ctx.fillText(ellipsis(ctx, '★  Craque do jogo: ' + o.star, W - 240), W / 2, Math.min(y + 40, H - 170));
    }
    footer(ctx);
  }
  function drawTable(ctx, o, imgs) {
    background(ctx);
    header(ctx, o.comp, 'Classificação' + (o.category ? ' · ' + o.category : ''));
    var rows = o.rows.slice(0, 12), top = 260, bottom = H - 150;
    var rh = Math.min(112, Math.floor((bottom - top - 60) / Math.max(rows.length, 1)));
    top = Math.max(top, Math.round((top + bottom - 60 - rh * rows.length) / 2) - 30);
    var x0 = 100, x1 = W - 100;
    var cols = [['P', x1 - 330], ['J', x1 - 250], ['V', x1 - 170], ['SG', x1 - 70]];
    ctx.font = '700 26px ' + BODY; ctx.fillStyle = C.muted;
    var nameX = x0 + 80 + Math.round((rh - 24) * .92) + 22;
    ctx.textAlign = 'left'; ctx.fillText('EQUIPE', nameX, top + 30);
    ctx.textAlign = 'center'; cols.forEach(function (c) { ctx.fillText(c[0], c[1], top + 30); });
    rows.forEach(function (r, i) {
      var y = top + 60 + i * rh;
      if (i % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,.05)'; roundRect(ctx, x0 - 20, y, x1 - x0 + 40, rh - 8, 16); ctx.fill(); }
      var mid = y + (rh - 8) / 2;
      ctx.fillStyle = i === 0 ? C.gold : 'rgba(255,255,255,.14)';
      ctx.beginPath(); ctx.arc(x0 + 30, mid, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i === 0 ? '#1d1500' : C.text; ctx.font = '800 30px ' + DISPLAY; ctx.textAlign = 'center'; ctx.fillText(String(i + 1), x0 + 30, mid + 10);
      var img = imgs[i];
      if (img) { var h = rh - 24, w = h * (img.width / img.height || .9); ctx.drawImage(img, x0 + 80, mid - h / 2, w, h); }
      ctx.textAlign = 'left'; ctx.fillStyle = C.text; ctx.font = '700 ' + Math.min(44, rh * .46) + 'px ' + DISPLAY;
      ctx.fillText(ellipsis(ctx, r.team.name, cols[0][1] - nameX - 40), nameX, mid + 12);
      ctx.textAlign = 'center'; ctx.font = '700 ' + Math.min(42, rh * .44) + 'px ' + DISPLAY;
      var sg = r.gf - r.ga;
      [[r.pts, C.gold], [r.played, C.text], [r.wins, C.text], [(sg > 0 ? '+' : '') + sg, C.text]].forEach(function (v, k) {
        ctx.fillStyle = v[1]; ctx.fillText(String(v[0]), cols[k][1], mid + 12);
      });
    });
    if (!rows.length) { ctx.fillStyle = C.muted; ctx.font = '500 34px ' + BODY; ctx.textAlign = 'center'; ctx.fillText('Nenhuma equipe nesta categoria ainda.', W / 2, H / 2); }
    footer(ctx);
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function render(o) {
    var canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    var teams = o.kind === 'match' ? [o.home, o.away] : o.rows.slice(0, 12).map(function (r) { return r.team; });
    return fontsReady().then(function () {
      return Promise.all(teams.map(function (t) { return crestImage(t, o.crestSVG); }));
    }).then(function (imgs) {
      if (o.kind === 'match') drawMatch(ctx, o, imgs); else drawTable(ctx, o, imgs);
      return canvas;
    });
  }
  function slug(s) { return String(s || 'arte').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function icon(n) { return root.MLIcons ? root.MLIcons.svg(n) : ''; }
  function close() {
    var el = document.querySelector('.art-modal'); if (el) el.remove();
    document.body.classList.remove('art-open');
  }
  function open(o) {
    close();
    var name = slug((o.comp && o.comp.name) + '-' + (o.kind === 'match' ? (o.home && o.home.name) + '-x-' + (o.away && o.away.name) : 'classificacao-' + (o.category || ''))) + '.png';
    var wrap = document.createElement('div');
    wrap.className = 'art-modal';
    wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', 'Arte para o Instagram');
    wrap.innerHTML = '<div class="art-backdrop" data-art-close></div><div class="art-panel">' +
      '<div class="art-head"><div><strong>Arte para o Instagram</strong><span>1080 × 1350 · formato do feed</span></div>' +
      '<button type="button" class="sheet-close" data-art-close aria-label="Fechar">' + icon('close') + '</button></div>' +
      '<div class="art-preview"><div class="art-loading"><span class="spinner"></span> Gerando arte…</div></div>' +
      '<div class="art-actions"><button type="button" class="btn primary" data-art-share disabled>' + icon('share') + ' Compartilhar</button>' +
      '<a class="btn" data-art-download download="' + esc(name) + '" aria-disabled="true">' + icon('download') + ' Baixar PNG</a></div>' +
      '<p class="muted small art-tip">No celular, toque em Compartilhar e escolha o Instagram. No computador, baixe e publique.</p></div>';
    document.body.appendChild(wrap);
    document.body.classList.add('art-open');
    wrap.addEventListener('click', function (e) { if (e.target.closest('[data-art-close]')) close(); });
    document.addEventListener('keydown', function onKey(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onKey); } });
    var closeBtn = wrap.querySelector('.sheet-close'); if (closeBtn) closeBtn.focus();
    render(o).then(function (canvas) {
      var url;
      try { url = canvas.toDataURL('image/png'); } catch (e) { url = ''; }
      var prev = wrap.querySelector('.art-preview');
      if (!url) { prev.innerHTML = '<p class="muted">Não consegui gerar a arte neste aparelho.</p>'; return; }
      prev.innerHTML = '<img alt="Prévia da arte gerada" src="' + url + '">';
      var dl = wrap.querySelector('[data-art-download]'); dl.href = url; dl.removeAttribute('aria-disabled');
      var share = wrap.querySelector('[data-art-share]');
      canvas.toBlob(function (blob) {
        var file = blob && typeof File === 'function' ? new File([blob], name, { type: 'image/png' }) : null;
        var can = file && navigator.canShare && navigator.canShare({ files: [file] });
        if (!can) { share.hidden = true; return; }
        share.disabled = false;
        share.addEventListener('click', function () {
          navigator.share({ files: [file], title: o.comp ? o.comp.name : 'MasterLeague' }).catch(function () {});
        });
      }, 'image/png');
    });
  }
  root.MLShareArt = { open: open, close: close, render: render };
})(typeof window !== 'undefined' ? window : globalThis);
