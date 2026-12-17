(function () {
  'use strict';

  var root = document.documentElement;
  var $ = function (id) { return document.getElementById(id); };
  var all = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function cssVar(n) { return getComputedStyle(root).getPropertyValue(n).trim(); }
  // Deterministic pseudo-noise in [0, 1) so waveforms look the same on every load.
  function noise(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  var colors = {};
  function readColors() { colors = { ink: cssVar('--ink'), muted: cssVar('--muted'), signal: cssVar('--signal') }; }
  readColors();
  var redraws = [];

  /* ---------- Theme ---------- */
  $('themeBtn').addEventListener('click', function () {
    var cur = root.getAttribute('data-theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    var next = cur === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('attest-theme', next); } catch (e) {}
    readColors(); redraws.forEach(function (f) { f(); });
  });

  function fitCanvas(c) {
    var r = c.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    c.width = Math.max(1, Math.round(r.width * d)); c.height = Math.max(1, Math.round(r.height * d));
    var ctx = c.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0);
    return { ctx: ctx, w: r.width, h: r.height };
  }

  /* =====================================================================
     Scroll-synced clock: the page is read as a 5:00 clip
     ===================================================================== */
  var CLIP = 300;
  function mmss(s) { s = Math.max(0, Math.min(CLIP, s)); var m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ':' + (r < 10 ? '0' : '') + r; }
  var secs = all('.sec');
  function scrollMax() { return Math.max(1, document.documentElement.scrollHeight - window.innerHeight); }
  function docH() { return Math.max(1, document.documentElement.scrollHeight); }
  function layoutClock() {
    var H = docH(), marks = '';
    secs.forEach(function (s, i) {
      var a = s.offsetTop / H, b = i + 1 < secs.length ? secs[i + 1].offsetTop / H : 1;
      s.querySelector('.ts').textContent = mmss(a * CLIP) + ' – ' + mmss(b * CLIP);
      marks += '<a href="#' + s.id + '" title="' + s.getAttribute('data-title') + '" style="top:' + (a * 100).toFixed(2) + '%;height:' + ((b - a) * 100).toFixed(2) + '%"></a>';
    });
    $('railMarks').innerHTML = marks;
    onScroll();
  }
  var navLinks = all('.bar-links a');
  function onScroll() {
    var p = Math.min(1, Math.max(0, window.scrollY / scrollMax()));
    // Playhead = the document position of a reading line that slides from the top of the
    // viewport (page start) to the bottom (page end), so it agrees with the section spans.
    var f = Math.min(1, (window.scrollY + p * window.innerHeight) / docH());
    var t = mmss(f * CLIP);
    $('railTime').textContent = t; $('barTime').textContent = t;
    var track = $('railHead').parentNode;
    $('railHead').style.transform = 'translateY(' + (f * track.clientHeight) + 'px)';
    $('barProg').style.transform = 'scaleX(' + f + ')';
    var cur = '';
    secs.forEach(function (s) { if (s.getBoundingClientRect().top < window.innerHeight * 0.4) cur = s.id; });
    navLinks.forEach(function (a) { a.classList.toggle('cur', a.getAttribute('href') === '#' + cur); });
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  /* =====================================================================
     Hero tape: the example clip from Fig. 1
     ===================================================================== */
  var TL = [
    [0.0, 14.8, 'A person is washing dishes'],
    [14.8, 39.5, 'The person is cooking'],
    [39.5, 62.0, 'The person is setting the table'],
    [62.0, 83.8, 'The person is serving food'],
    [83.8, 104.5, 'The person is eating food']
  ];
  // Segments printed in Fig. 1 keep their timestamps; truncated captions are completed and the
  // elided middle of the clip (15.6s to 83.8s) is filled in with plausible events for illustration.
  var EV = [ // start, end, caption, lane
    [0.4, 14.8, 'Water flowing out of a tap', 'bg'],
    [0.9, 4.9, 'Breathing', 'self'],
    [1.1, 2.9, 'Dishes clinking', 'in'],
    [4.3, 6.3, 'Dishes clinking', 'in'],
    [14.8, 15.6, 'Stirring a pot', 'in'],
    [17.0, 38.6, 'Oil sizzling in a pan', 'bg'],
    [19.2, 24.6, 'Chopping on a cutting board', 'in'],
    [27.8, 31.4, 'Stirring a pot', 'in'],
    [32.5, 36.9, 'Humming a tune', 'self'],
    [40.2, 61.5, 'Refrigerator humming', 'bg'],
    [41.0, 46.4, 'Cutlery placed on a table', 'in'],
    [49.2, 50.3, 'Cupboard door closing', 'in'],
    [51.0, 57.6, 'Footsteps', 'self'],
    [60.4, 64.1, 'Pouring water into a glass', 'in'],
    [66.0, 66.9, 'Phone notification chime', 'media'],
    [68.3, 71.0, 'Clearing throat', 'self'],
    [70.2, 72.1, 'Chair dragged across the floor', 'in'],
    [74.5, 75.7, 'Plate set down on the table', 'in'],
    [84.2, 104.5, 'Birds chirping in the background', 'bg'],
    [90.5, 95.2, 'Chewing', 'self'],
    [96.3, 103.1, 'Television playing', 'media'],
    [99.8, 102.4, 'Chewing', 'self']
  ];
  var QA = [
    { spans: [[86.2, 98.5]], ans: '86.2s - 98.5s' },
    { spans: [[90.5, 95.2], [99.8, 104.5]], ans: '90.5s-95.2s, 99.8s-104.5s' }
  ];
  var END = 104.5;
  function tx(t) { return t / END; }
  function xt(x) { return x * END; }
  var pct = function (v) { return (v * 100).toFixed(3) + '%'; };

  var lanes = {};
  all('#tapeBody [data-lane]').forEach(function (el) { lanes[el.getAttribute('data-lane')] = el; });
  var tlEls = TL.map(function (s) {
    var d = document.createElement('div'); d.className = 'tl'; d.textContent = s[2];
    d.style.left = pct(tx(s[0])); d.style.width = pct(tx(s[1]) - tx(s[0]));
    lanes.tl.appendChild(d); return d;
  });
  var evEls = EV.map(function (s) {
    var d = document.createElement('div'); d.className = 'sg src-' + s[3] + (tx(s[0]) > 0.55 ? ' right' : '');
    d.style.color = 'var(--src-' + s[3] + ')';
    d.style.left = pct(tx(s[0])); d.style.width = pct(tx(s[1]) - tx(s[0]));
    d.setAttribute('data-tip', s[0].toFixed(1) + ' - ' + s[1].toFixed(1) + ', ' + s[2]);
    lanes[s[3]].appendChild(d); return d;
  });
  $('tapeAxis').innerHTML = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map(function (t) {
    return '<span class="tk" style="left:' + pct(tx(t)) + '">' + t + 's</span>';
  }).join('');

  // Schematic waveform: louder where annotated events are.
  var wave = $('tapeWave'), wv;
  function amp(x) {
    var t = xt(x), a = 0.12 + 0.1 * noise(Math.floor(x * 900));
    EV.forEach(function (e, i) { if (t >= e[0] && t <= e[1]) a += (e[3] === 'bg' ? 0.07 : 0.2) * (0.5 + noise(Math.floor(x * 700) + i * 13)); });
    return Math.min(1, a);
  }
  var tapeX = 0;
  function drawWave() {
    var c = wv.ctx, w = wv.w, h = wv.h, step = 3;
    c.clearRect(0, 0, w, h);
    for (var px = 0; px < w; px += step) {
      var x = px / w, a = amp(x);
      c.fillStyle = x <= tapeX ? colors.ink : colors.muted;
      c.globalAlpha = x <= tapeX ? 1 : 0.45;
      var bh = Math.max(2, a * (h - 8));
      c.fillRect(px, (h - bh) / 2, 1.6, bh);
    }
    c.globalAlpha = 1;
  }

  var playing = !reduced, logged = 0, lastT = -1, DUR = 34000, lastFrame = 0;
  var logEl = $('tapeLog');
  function setTape(x) {
    tapeX = Math.max(0, Math.min(1, x));
    var t = xt(tapeX);
    $('tapeHead').style.left = pct(tapeX);
    $('tapeClock').textContent = t.toFixed(1) + 's';
    var scene = '';
    TL.forEach(function (s, i) { var on = t >= s[0] && t < s[1]; tlEls[i].classList.toggle('on', on); if (on) scene = s[2]; });
    $('tapeScene').textContent = scene;
    EV.forEach(function (s, i) {
      evEls[i].classList.toggle('past', t >= s[0]);
      evEls[i].classList.toggle('on', t >= s[0] && t <= s[1]);
    });
    if (t < lastT) { logged = 0; logEl.innerHTML = ''; }
    while (logged < EV.length && EV[logged][0] <= t) {
      var s = EV[logged++], line = document.createElement('span');
      line.innerHTML = '<b>' + s[0].toFixed(1) + ' - ' + s[1].toFixed(1) + '</b>, ' + esc(s[2]);
      logEl.appendChild(line);
      while (logEl.children.length > 6) logEl.removeChild(logEl.firstChild);
    }
    lastT = t;
    drawWave();
  }
  function frame(now) {
    if (playing) {
      var dt = lastFrame ? Math.min(100, now - lastFrame) : 0;
      var nx = tapeX + dt / DUR;
      setTape(nx >= 1 ? 0 : nx);
    }
    lastFrame = now;
    requestAnimationFrame(frame);
  }
  function setPlaying(p) {
    playing = p;
    $('tapeIcon').setAttribute('d', p ? 'M3 2h3.5v12H3zM9.5 2H13v12H9.5z' : 'M4 2l10 6-10 6z');
    $('tapePlay').setAttribute('aria-label', p ? 'Pause' : 'Play');
  }
  $('tapePlay').addEventListener('click', function () { setPlaying(!playing); });
  $('tapeBody').addEventListener('click', function (e) {
    var r = $('tapeOver').getBoundingClientRect();
    if (e.clientX < r.left) return;
    lastT = -1; logged = 0; logEl.innerHTML = '';
    setTape((e.clientX - r.left) / r.width);
  });
  all('.q').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var q = QA[+btn.getAttribute('data-q')];
      all('.q').forEach(function (b) { b.classList.toggle('on', b === btn); });
      $('tapeSpans').innerHTML = q.spans.map(function (s) {
        return '<i style="left:' + pct(tx(s[0])) + ';width:' + pct(tx(s[1]) - tx(s[0])) + '"></i>';
      }).join('');
      $('tapeAns').textContent = '→ ' + q.ans;
      lastT = -1; logged = 0; logEl.innerHTML = '';
      setTape(tx(q.spans[0][0]));
    });
  });
  function sizeTape() { wv = fitCanvas(wave); setTape(tapeX); }
  redraws.push(drawWave);
  setPlaying(playing);

  /* =====================================================================
     Demo 1: counterfactual audio grounding (illustrative)
     ===================================================================== */
  var CL = 30, WIN = [11, 19];
  var REF = [[0.5, 9.0, 'person speaking'], [12.0, 18.0, 'dish clatter'], [21.0, 28.5, 'birds chirping']];
  var ROLL = [
    { name: 'Rollout 1', segs: [[0.6, 9.1, 'person speaking'], [12.1, 17.8, 'dish clatter'], [21.2, 28.4, 'birds chirping']], sim: 0.90 },
    { name: 'Rollout 2', segs: [[0.5, 8.8, 'person speaking'], [12.2, 17.0, 'tap water'], [21.0, 28.6, 'birds chirping']], sim: 0.20 }
  ];
  function tiou(a, b) { var i = Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0])); return i / (Math.max(a[1], b[1]) - Math.min(a[0], b[0])); }
  function inWin(s) { return s[0] >= WIN[0] && s[1] <= WIN[1]; }
  function segHtml(s, cls) {
    return '<i class="cs ' + (cls || '') + '" style="left:' + (s[0] / CL * 100) + '%;width:' + ((s[1] - s[0]) / CL * 100) + '%" title="' +
      s[0].toFixed(1) + ' - ' + s[1].toFixed(1) + ', ' + s[2] + '">' + s[2] + '</i>';
  }
  var refIn = REF.filter(inWin)[0];
  var rowsHtml = '<div class="cr ref"><label>Silenced reference</label><div class="cr-t">' + REF.map(function (s) { return segHtml(s); }).join('') + '</div><output></output><small>in window: “' + refIn[2] + '”</small></div>';
  ROLL.forEach(function (r) {
    var chi = 0, cap = '';
    var segs = r.segs.map(function (s) {
      if (!inWin(s)) return segHtml(s);
      chi = -(tiou(s, refIn) * r.sim); cap = s[2];
      return segHtml(s, chi < -0.5 ? 'bad' : 'ok');
    }).join('');
    rowsHtml += '<div class="cr"><label>' + r.name + '</label><div class="cr-t">' + segs + '</div>' +
      '<output class="' + (chi < -0.5 ? 'bad' : 'ok') + '">χ = ' + chi.toFixed(2).replace('-', '−') + '</output><small>in window: “' + cap + '”</small></div>';
  });
  $('cagRows').innerHTML = rowsHtml;
  $('cagWin').style.left = (WIN[0] / CL * 100) + '%'; $('cagWin').style.width = ((WIN[1] - WIN[0]) / CL * 100) + '%';
  var cagC = $('cagWave'), cg, mute = 0, muteTo = 0;
  function drawCag() {
    var c = cg.ctx, w = cg.w, h = cg.h;
    c.clearRect(0, 0, w, h); c.fillStyle = colors.ink;
    for (var px = 0; px < w; px += 3) {
      var t = px / w * CL;
      var a = 0.22 + 0.5 * noise(Math.floor(px / 3) + 900) * (0.6 + 0.4 * Math.sin(t * 0.9));
      if (t >= WIN[0] && t <= WIN[1]) a *= 1 - mute;
      var bh = Math.max(1.5, a * (h - 8));
      c.fillRect(px, (h - bh) / 2, 1.6, bh);
    }
  }
  function tweenMute() {
    mute += (muteTo - mute) * (reduced ? 1 : 0.14);
    if (Math.abs(muteTo - mute) < 0.005) mute = muteTo;
    drawCag();
    if (mute !== muteTo) requestAnimationFrame(tweenMute);
  }
  $('cagBtn').addEventListener('click', function () {
    var on = $('cagDemo').classList.toggle('silenced');
    muteTo = on ? 1 : 0; tweenMute();
    this.textContent = on ? 'Restore the audio' : 'Silence the window';
    $('cagHint').textContent = on
      ? 'The silenced reference still says “dish clatter”, so Rollout 1 is penalized and Rollout 2 is not. χ = −tIoU × Sim.'
      : 'Two rollouts on the original audio describe the same 30-second clip. Which one actually listened?';
  });
  redraws.push(function () { drawCag(); });

  /* =====================================================================
     Demo 2: attention density (illustrative)
     ===================================================================== */
  var NT = 48, S0 = 18, S1 = 30; // claimed span covers tokens [18, 30)
  var cells = '';
  for (var i = 0; i < NT; i++) cells += '<i' + (i >= S0 && i < S1 ? ' class="in"' : '') + '></i>';
  $('adCells').innerHTML = cells;
  $('adSpan').firstElementChild.style.left = (S0 / NT * 100) + '%';
  $('adSpan').firstElementChild.style.width = ((S1 - S0) / NT * 100) + '%';
  function attn(mode) {
    var w = [], sum = 0, mid = (S0 + S1 - 1) / 2;
    for (var i = 0; i < NT; i++) {
      var v = mode === 'focused'
        ? 0.05 + 0.1 * noise(i + 40) + 1.3 * Math.exp(-Math.pow((i - mid) / 4.6, 2))
        : 0.45 + 0.55 * noise(i + 7) + 0.18 * Math.exp(-Math.pow((i - mid) / 9, 2));
      w.push(v); sum += v;
    }
    return w.map(function (v) { return v / sum; });
  }
  function showAd(mode) {
    var w = attn(mode), max = Math.max.apply(null, w), inside = 0, f = (S1 - S0) / NT;
    all('#adCells i').forEach(function (el, i) { el.style.transform = 'scaleY(' + Math.max(0.04, w[i] / max).toFixed(3) + ')'; if (i >= S0 && i < S1) inside += w[i]; });
    var rho = Math.min(5, inside / f);
    $('adRead').textContent = 'mass in span ' + inside.toFixed(2) + ' ÷ span fraction ' + f.toFixed(2) + ' → ρ = ' + rho.toFixed(2);
    all('[data-ad]').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-ad') === mode ? 'true' : 'false'); });
  }
  all('[data-ad]').forEach(function (b) { b.addEventListener('click', function () { showAd(b.getAttribute('data-ad')); }); });
  showAd('diffuse');

  /* =====================================================================
     Demo 3: token-wise advantage (illustrative)
     ===================================================================== */
  var TA = [['0.4 - 14.8, water flowing', 1.1], ['1.1 - 2.9, dishes clattering', 0.6], ['8.0 - 11.5, dog barking', -1.4], ['14.8 - 15.6, stirring', 0.5]];
  var seqA = TA.reduce(function (a, s) { return a + s[1]; }, 0) / TA.length;
  $('taOut').innerHTML = TA.map(function (s) { return '<span>' + s[0] + '</span>'; }).join('');
  function tint(a) {
    var k = Math.min(1, Math.abs(a) / 1.4) * 55;
    return 'color-mix(in srgb, var(' + (a >= 0 ? '--teal' : '--bad') + ') ' + k.toFixed(0) + '%, transparent)';
  }
  function showTa(mode) {
    all('#taOut span').forEach(function (el, i) {
      var a = mode === 'tok' ? TA[i][1] : seqA;
      el.style.background = tint(a);
      el.setAttribute('data-a', 'Â = ' + (a >= 0 ? '+' : '−') + Math.abs(a).toFixed(1));
    });
    $('taHint').textContent = mode === 'tok'
      ? 'Each segment is judged on its own: the unsupported “dog barking” is pushed down while the grounded segments are reinforced.'
      : 'One number for the whole response: the unsupported “dog barking” gets the same credit as everything else.';
    all('[data-ta]').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-ta') === mode ? 'true' : 'false'); });
  }
  all('[data-ta]').forEach(function (b) { b.addEventListener('click', function () { showTa(b.getAttribute('data-ta')); }); });
  showTa('seq');

  /* =====================================================================
     Tables
     ===================================================================== */
  function renderTable(el, head, rows, ncols) {
    var html = '<thead>' + head + '</thead><tbody>';
    rows.forEach(function (r) {
      if (r.g) { html += '<tr class="grp"><td colspan="' + ncols + '">' + esc(r.g) + '</td></tr>'; return; }
      var cls = [r.sub ? 'sub' : '', r.ours ? 'ours' : ''].join(' ').trim();
      html += '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + esc(r.n) + '</td>';
      r.v.forEach(function (v) {
        html += v === true ? '<td class="yes">&#10003;</td>' : v === false ? '<td class="no">&#10007;</td>' : '<td>' + esc(v) + '</td>';
      });
      html += '</tr>';
    });
    el.innerHTML = html + '</tbody>';
  }

  // Table 1. ego: F@0.3 F@0.5 F@0.7 EvtF1 SegF1 Hal% SrcF1 | as: F@0.3 F@0.5 F@0.7 EvtF1 SegF1 Hal%
  var DAC = [
    { g: 'Proprietary models' },
    { n: 'Gemini 3.1 Pro', ego: ['0.235','0.213','0.201','0.084','0.276','31.1','0.371'], as: ['0.207','0.192','0.181','0.079','0.126','22.7'] },
    { n: 'Gemini 3.6 Flash', ego: ['0.242','0.215','0.200','0.091','0.197','38.9','0.351'], as: ['0.217','0.200','0.172','0.037','0.066','30.3'] },
    { n: 'GPT 4o Audio', ego: ['0.226','0.208','0.198','0.059','0.186','48.4','0.359'], as: ['0.208','0.184','0.167','0.051','0.058','50.9'] },
    { g: 'Captioning models' },
    { n: 'AF-Next Cap.', ego: ['0.244','0.218','0.201','0.099','0.147','52.7','0.325'], as: ['0.239','0.207','0.184','0.058','0.087','44.6'] },
    { n: 'Qwen3 Omni Cap.', ego: ['0.270','0.232','0.206','0.257','0.335','64.4','0.369'], as: ['0.257','0.220','0.190','0.048','0.057','63.6'] },
    { g: 'Audio and omni LLMs' },
    { n: 'Qwen2 Audio*', ego: ['0.207','0.199','0.196','0.048','0.127','51.0','0.232'], as: ['0.207','0.191','0.182','0.054','0.076','43.1'] },
    { n: 'Kimi-Audio*', ego: ['0.188','0.183','0.177','0.042','0.034','42.9','0.207'], as: ['0.224','0.198','0.175','0.061','0.107','33.9'] },
    { n: 'TimeAudio*', ego: ['0.340','0.310','0.271','0.256','0.344','35.2','–'], as: ['0.426','0.389','0.352','0.353','0.372','36.3'] },
    { n: 'AudioFlamingo 2', ego: ['0.193','0.193','0.192','0.004','0.001','59.7','–'], as: ['0.192','0.176','0.167','0.079','0.084','55.5'] },
    { n: 'AF-Next', ego: ['0.181','0.178','0.176','0.022','0.014','45.9','0.030'], as: ['0.226','0.202','0.184','0.089','0.114','48.5'] },
    { n: 'Qwen2.5 Omni', ego: ['0.178','0.177','0.176','0.021','0.035','48.2','0.165'], as: ['0.220','0.202','0.192','0.124','0.190','20.5'] },
    { n: '+ SFT', sub: 1, ego: ['0.412','0.367','0.313','0.320','0.303','47.2','0.564'], as: ['0.448','0.403','0.362','0.336','0.337','25.8'] },
    { n: '+ TimePro-RL', sub: 1, ego: ['0.445','0.410','0.358','0.349','0.348','31.3','0.642'], as: ['0.475','0.430','0.385','0.347','0.370','20.1'] },
    { n: '+ ATTEST', sub: 1, ours: 1, ego: ['0.461','0.427','0.372','0.371','0.355','30.5','0.656'], as: ['0.489','0.442','0.399','0.354','0.389','18.2'] },
    { n: 'AudioFlamingo 3', ego: ['0.196','0.194','0.193','0.042','0.010','40.3','–'], as: ['0.204','0.189','0.177','0.119','0.131','32.4'] },
    { n: '+ SFT', sub: 1, ego: ['0.376','0.344','0.298','0.258','0.248','44.4','0.587'], as: ['0.453','0.406','0.362','0.345','0.396','36.3'] },
    { n: '+ TimePro-RL', sub: 1, ego: ['0.421','0.388','0.328','0.335','0.329','34.0','0.620'], as: ['0.489','0.440','0.384','0.369','0.385','29.2'] },
    { n: '+ ATTEST', sub: 1, ours: 1, ego: ['0.437','0.400','0.342','0.346','0.345','31.8','0.641'], as: ['0.503','0.451','0.398','0.380','0.400','25.3'] }
  ];
  function showDac(key) {
    var cols = ['F@0.3', 'F@0.5', 'F@0.7', 'EvtF1', 'SegF1', 'Hal% ↓'];
    if (key === 'ego') cols.push('SrcF1');
    renderTable($('dacTable'), '<tr><th>Model</th>' + cols.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr>',
      DAC.map(function (r) { return r.g ? r : { n: r.n, v: r[key], sub: r.sub, ours: r.ours }; }), cols.length + 1);
    all('[data-dac]').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-dac') === key ? 'true' : 'false'); });
  }
  all('[data-dac]').forEach(function (b) { b.addEventListener('click', function () { showDac(b.getAttribute('data-dac')); }); });
  showDac('ego');

  // Table 2: zero-shot temporal audio grounding.
  var TAG = [
    { g: 'Proprietary models' },
    { n: 'Gemini 3.1 Pro', v: ['0.385','0.296','0.344','0.340','0.240','0.294','0.080','0.041','0.081'] },
    { n: 'Gemini 3.6 Flash', v: ['0.581','0.431','0.536','0.570','0.410','0.524','0.233','0.124','0.223'] },
    { n: 'GPT 4o Audio', v: ['0.106','0.031','0.185','0.200','0.060','0.216','0.042','0.018','0.062'] },
    { g: 'Fine-tuned temporal grounding models' },
    { n: 'AM-DETR', v: ['0.882','0.827','0.809','0.580','0.410','0.428','0.094','0.062','0.103'] },
    { n: 'SpotSound-A', v: ['0.908','0.853','0.868','0.780','0.620','0.725','0.180','0.115','0.181'] },
    { n: 'UVCOM', v: ['0.885','0.832','0.820','0.590','0.360','0.518','0.302','0.191','0.317'] },
    { g: 'Audio and omni LLMs' },
    { n: 'Qwen2 Audio*', v: ['0.043','0.005','0.131','0.080','0.040','0.181','0.053','0.020','0.097'] },
    { n: 'Kimi-Audio*', v: ['0.088','0.025','0.164','0.180','0.030','0.265','0.080','0.022','0.146'] },
    { n: 'AudioFlamingo 2', v: ['0.009','0.003','0.023','0.040','0.010','0.056','0.011','0.005','0.016'] },
    { n: 'AF-Next', v: ['0.004','0.002','0.019','0.030','0.030','0.069','0.008','0.002','0.013'] },
    { n: 'Qwen2.5 Omni', v: ['0.409','0.141','0.426','0.470','0.280','0.458','0.092','0.048','0.116'] },
    { n: '+ SFT', sub: 1, v: ['0.875','0.821','0.830','0.790','0.600','0.693','0.224','0.123','0.269'] },
    { n: '+ TimePro-RL', sub: 1, v: ['0.895','0.844','0.859','0.800','0.620','0.711','0.252','0.143','0.295'] },
    { n: '+ ATTEST', sub: 1, ours: 1, v: ['0.909','0.859','0.876','0.820','0.650','0.729','0.297','0.186','0.312'] },
    { n: 'AudioFlamingo 3', v: ['0.142','0.063','0.163','0.120','0.030','0.147','0.008','0.004','0.013'] },
    { n: '+ SFT', sub: 1, v: ['0.850','0.754','0.801','0.780','0.620','0.708','0.147','0.095','0.170'] },
    { n: '+ TimePro-RL', sub: 1, v: ['0.892','0.799','0.836','0.810','0.650','0.744','0.168','0.110','0.189'] },
    { n: '+ ATTEST', sub: 1, ours: 1, v: ['0.903','0.819','0.854','0.850','0.660','0.753','0.202','0.123','0.266'] }
  ];
  var triple = '<th>R@0.5</th><th>R@0.7</th><th>mIoU</th>';
  renderTable($('tagTable'),
    '<tr class="top"><th></th><th colspan="3">Clotho-Moment</th><th colspan="3">UnAV-100</th><th colspan="3">CASTELLA</th></tr>' +
    '<tr><th>Model</th>' + triple + triple + triple + '</tr>', TAG, 10);

  // Table 4: general audio benchmarks.
  var GEN = [
    { n: 'Qwen2.5 Omni', v: ['63.2','56.0','61.5','60.1'] },
    { n: '+ TimePro-RL', sub: 1, v: ['61.0','55.4','58.3','59.5'] },
    { n: '+ ATTEST', sub: 1, ours: 1, v: ['64.4','58.2','62.8','62.2'] },
    { n: '+ ATTEST w/ markers', sub: 1, v: ['62.2','56.9','60.5','61.2'] },
    { n: 'AudioFlamingo 3', v: ['60.4','53.2','57.7','53.9'] },
    { n: '+ TimePro-RL', sub: 1, v: ['58.3','51.0','55.2','52.5'] },
    { n: '+ ATTEST', sub: 1, ours: 1, v: ['62.1','57.9','59.6','57.2'] },
    { n: '+ ATTEST w/ markers', sub: 1, v: ['59.2','52.8','56.9','53.5'] }
  ];
  renderTable($('genTable'),
    '<tr class="top"><th></th><th colspan="2">MMAR</th><th colspan="2">LongAudioBench</th></tr>' +
    '<tr><th>Model</th><th>All</th><th>Temporal</th><th>All</th><th>Temporal</th></tr>', GEN, 5);

  // Table 3: ablation.
  var D = '–';
  var ABL = [
    { n: 'Qwen2.5 Omni', v: [D, D, D, D, '0.177','48.2','0.169','55.2','0.409','0.092'] },
    { n: '+ SFT', v: [D, D, D, D, '0.367','47.2','0.321','50.1','0.875','0.224'] },
    { n: '+ Vanilla GRPO', v: [false, false, false, true, '0.395','38.2','0.379','41.2','0.879','0.236'] },
    { n: '+ ATTEST', ours: 1, v: [true, true, true, true, '0.427','30.5','0.414','34.2','0.909','0.297'] },
    { n: 'w/o counterfactual reward', sub: 1, v: [true, false, true, true, '0.405','37.2','0.382','38.4','0.898','0.252'] },
    { n: 'w/o attention reward', sub: 1, v: [true, true, false, true, '0.409','33.7','0.385','35.8','0.896','0.260'] },
    { n: 'w/o correctness reward', sub: 1, v: [true, true, true, false, '0.382','34.1','0.375','36.5','0.881','0.241'] },
    { n: 'w/o token-wise adv.', sub: 1, v: [false, true, true, true, '0.411','32.1','0.398','34.9','0.901','0.268'] }
  ];
  renderTable($('ablTable'),
    '<tr class="top"><th></th><th colspan="4">Components</th><th colspan="2">EgoSCAPE, all</th><th colspan="2">EgoSCAPE, &gt;120 s</th><th>Clotho-M.</th><th>CASTELLA</th></tr>' +
    '<tr><th>Model</th><th class="c">Token adv.</th><th class="c">R<sub>CAG</sub></th><th class="c">R<sub>AD</sub></th><th class="c">R<sub>DAC</sub></th>' +
    '<th>F@0.5</th><th>Hal% ↓</th><th>F@0.5</th><th>Hal% ↓</th><th>R@0.5</th><th>R@0.5</th></tr>', ABL, 11);
  all('#ablTable tbody tr').forEach(function (tr) { for (var i = 1; i <= 4; i++) if (tr.cells[i]) tr.cells[i].classList.add('c'); });

  /* ---------- Charts (Fig. 3 and Fig. 4 of the paper) ---------- */
  var HAL = [['Short', '0–30 s', 42.3, 46.1], ['Mid', '30–120 s', 47.6, 46.6], ['Long', '120 s+', 56.0, 50.1]];
  $('halChart').innerHTML = HAL.map(function (d, i) {
    function bar(v, cls, k) { return '<div class="cb ' + cls + '" style="height:' + (v / 60 * 100).toFixed(1) + '%;transition-delay:' + (i * 0.12 + k * 0.06) + 's"><span>' + v.toFixed(1) + '</span></div>'; }
    return '<div><div class="cg-bars">' + bar(d[2], 'a', 0) + bar(d[3], 'b', 1) + '</div><div class="cg-l"><b>' + d[0] + '</b> ' + d[1] + '</div></div>';
  }).join('');
  var ROB = [['Qwen2.5 Omni', 0.067, 0.032], ['Qwen3 Omni', 0.130, 0.031], ['AudioFlamingo 3', 0.109, 0.036]];
  $('robChart').innerHTML = ROB.map(function (d, i) {
    function row(v, cls, k) { return '<div class="hr"><div class="hb ' + cls + '" style="width:' + (v / 0.15 * 100).toFixed(1) + '%;transition-delay:' + (i * 0.12 + k * 0.06) + 's"></div><span>−' + v.toFixed(3) + '</span></div>'; }
    return '<div class="hg"><span>' + d[0] + '</span><div>' + row(d[1], 'a', 0) + row(d[2], 'b', 1) + '</div></div>';
  }).join('');

  /* ---------- Reveal on scroll + number count-up ---------- */
  function countUp(el) {
    var to = +el.getAttribute('data-count'), dec = +(el.getAttribute('data-dec') || 0), suf = el.getAttribute('data-suf') || '', sep = el.hasAttribute('data-sep');
    function fmt(v) { var s = v.toFixed(dec); if (sep) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ','); return s + suf; }
    if (reduced) { el.textContent = fmt(to); return; }
    var t0 = performance.now();
    (function tick(now) {
      var p = Math.min(1, (now - t0) / 1100), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(to * e);
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        if (en.target.hasAttribute('data-count')) countUp(en.target); else en.target.classList.add('in');
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    all('.rv, [data-count]').forEach(function (el) { io.observe(el); });
  } else {
    all('.rv').forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- Copy BibTeX ---------- */
  $('copyBtn').addEventListener('click', function () {
    var btn = this, text = $('bibText').textContent;
    function done() { btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = 'Copy BibTeX'; }, 1600); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () {});
    else {
      var r = document.createRange(); r.selectNodeContents($('bibText'));
      var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
      try { document.execCommand('copy'); done(); } catch (e) {}
    }
  });

  /* ---------- Layout ---------- */
  function layout() { sizeTape(); cg = fitCanvas(cagC); drawCag(); layoutClock(); }
  layout();
  window.addEventListener('resize', layout);
  window.addEventListener('load', layout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { readColors(); redraws.forEach(function (f) { f(); }); });
  if (reduced) setTape(1);
  requestAnimationFrame(frame);
})();
