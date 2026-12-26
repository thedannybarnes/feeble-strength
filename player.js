/* Music player. You shouldn't need to edit this file: songs live in tracks.js. */
{
  const $ = (s) => document.querySelector(s);
  const root = document.documentElement;
  const SITE = window.SITE || {};
  const TRACKS = (window.TRACKS || []).filter((t) => t && t.src);
  const PALETTE = ['#ff5a36', '#2f6bff', '#9a4dff', '#00a37a', '#e0326e', '#f0a400'];
  const EMBED = root.classList.contains('embed');
  const audio = $('#audio');

  const store = {
    get(k, d) { try { const v = localStorage.getItem('player:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('player:' + k, JSON.stringify(v)); } catch { /* storage off */ } },
  };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (s) => { s = isFinite(s) && s > 0 ? Math.floor(s) : 0; return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const hash = (str) => { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) || 1; };
  const rng = (seed) => { let s = seed % 2147483647 || 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, p) => { const A = rgb(a), B = rgb(b); return 'rgb(' + A.map((v, i) => Math.round(v * (1 - p) + B[i] * p)).join(',') + ')'; };

  TRACKS.forEach((t, i) => {
    const raw = String(t.id || t.title || 'track-' + (i + 1));
    t._id = raw.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'track-' + (i + 1);
    t._color = /^#[0-9a-f]{6}$/i.test(t.color || '') ? t.color : PALETTE[i % PALETTE.length];
    t._dur = NaN;
  });

  /* ---------- generated sleeve art (used when a track has no `cover`) ---------- */
  function coverSVG(t, i) {
    const c = t._color, r = rng(hash(t._id)), dk = mix(c, '#0b0a0e', 0.6), lt = mix(c, '#ffffff', 0.6), md = mix(c, '#ffffff', 0.25);
    let g = '';
    const v = i % 4;
    if (v === 0) { // sun sinking into stripes
      const cx = 38 + r() * 24;
      g = `<rect width="100" height="100" fill="${dk}"/><circle cx="${cx}" cy="54" r="30" fill="${lt}"/><circle cx="${cx}" cy="54" r="30" fill="${c}" clip-path="url(#h${i})"/>`;
      g += `<clipPath id="h${i}"><rect y="54" width="100" height="46"/></clipPath>`;
      for (let k = 0; k < 7; k++) g += `<rect y="${58 + k * 6}" width="100" height="${1 + k * 0.7}" fill="${dk}"/>`;
      g += `<rect y="86" width="100" height="14" fill="${c}"/>`;
    } else if (v === 1) { // rings off the corner
      const x = 70 + r() * 20, y = 20 + r() * 20, cols = [c, dk, md, dk];
      g = `<rect width="100" height="100" fill="${lt}"/>`;
      for (let k = 0; k < 12; k++) g += `<circle cx="${x}" cy="${y}" r="${120 - k * 10}" fill="${cols[k % 4]}"/>`;
    } else if (v === 2) { // layered hills under a small moon
      g = `<rect width="100" height="100" fill="${mix(c, '#0b0a0e', 0.35)}"/><circle cx="${25 + r() * 50}" cy="24" r="7" fill="${lt}"/>`;
      for (let k = 0; k < 5; k++) {
        const y = 40 + k * 12, a = y - 8 - r() * 14;
        g += `<path d="M0 ${y} Q25 ${a} 50 ${y} T100 ${y} V100 H0Z" fill="${mix(c, k < 2 ? '#ffffff' : '#0b0a0e', k < 2 ? 0.45 - k * 0.2 : (k - 1) * 0.18)}"/>`;
      }
    } else { // halftone dots with a diagonal field
      g = `<rect width="100" height="100" fill="${c}"/><path d="M0 100 L100 0 V100Z" fill="${dk}"/>`;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const d = (x + (7 - y)) / 14;
        g += `<circle cx="${7 + x * 12.3}" cy="${7 + y * 12.3}" r="${(0.8 + d * 4.4).toFixed(2)}" fill="${lt}" opacity="${(0.35 + d * 0.65).toFixed(2)}"/>`;
      }
    }
    return `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">${g}</svg>`;
  }
  const coverHTML = (t, i) => (t.cover ? `<img src="${esc(t.cover)}" alt="">` : coverSVG(t, i));

  /* ---------- waveform ---------- */
  const wave = $('#wave'), cv = wave.querySelector('canvas'), cx = cv.getContext('2d'), tip = $('#tip');
  const peakJobs = {};
  let peaks = [], hoverX = -1, dragging = false, raf = 0;

  function fakePeaks(t, n = 220) {
    const r = rng(hash(t._id) + 3), out = [];
    let a = 0.55;
    for (let i = 0; i < n; i++) {
      a = Math.min(1, Math.max(0.2, a + (r() - 0.5) * 0.3));
      const env = Math.min(1, i / 10, (n - i) / 10);
      out.push(Math.max(0.05, (a * 0.7 + r() * 0.3) * env));
    }
    return out;
  }

  function realPeaks(t) {
    const pre = (window.PEAKS || {})[t._id];
    if (Array.isArray(pre) && pre.length) return Promise.resolve({ peaks: pre.map((v) => Math.max(0.04, +v || 0)), dur: NaN });
    if (!peakJobs[t._id]) peakJobs[t._id] = (async () => {
      const res = await fetch(t.src);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.arrayBuffer();
      const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const ctx = new Ctx(1, 2, 44100);
      const buf = await new Promise((ok, ko) => { const p = ctx.decodeAudioData(data, ok, ko); if (p && p.then) p.then(ok, ko); });
      const ch = buf.getChannelData(0), N = 480, step = Math.max(1, Math.floor(ch.length / N)), out = [];
      for (let i = 0; i < N; i++) {
        let m = 0, sum = 0, c = 0;
        for (let j = i * step, e = Math.min(ch.length, j + step); j < e; j += 3) { const v = Math.abs(ch[j]); sum += v * v; c++; if (v > m) m = v; }
        out.push(Math.sqrt(sum / (c || 1)) * 0.65 + m * 0.35);
      }
      const top = Math.max(...out) || 1;
      return { peaks: out.map((v) => Math.max(0.04, v / top)), dur: buf.duration };
    })();
    return peakJobs[t._id];
  }

  let colPlayed = '#fff';
  function drawWave() {
    const W = wave.clientWidth, H = wave.clientHeight, dpr = window.devicePixelRatio || 1;
    if (!W || !H) return;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.clearRect(0, 0, W, H);
    const bw = W < 520 ? 2 : 3, gap = W < 520 ? 1.5 : 2, n = Math.max(12, Math.floor((W + gap) / (bw + gap)));
    const dur = audio.duration, prog = isFinite(dur) && dur > 0 ? audio.currentTime / dur : 0;
    const mid = Math.round(H * 0.66);
    for (let i = 0; i < n; i++) {
      const a = Math.floor((i / n) * peaks.length), b = Math.max(a + 1, Math.floor(((i + 1) / n) * peaks.length));
      let v = 0;
      for (let k = a; k < b; k++) v = Math.max(v, peaks[k] || 0);
      const x = i * (bw + gap), up = Math.max(1, v * (mid - 3)), down = Math.max(1, v * (H - mid - 2) * 0.85);
      const played = (x + bw / 2) / W <= prog, hov = hoverX >= 0 && x <= hoverX;
      cx.fillStyle = played ? colPlayed : hov ? 'rgba(255,255,255,.62)' : 'rgba(255,255,255,.3)';
      cx.fillRect(x, mid - up, bw, up);
      cx.globalAlpha = 0.45;
      cx.fillRect(x, mid + 1.5, bw, down);
      cx.globalAlpha = 1;
    }
  }
  const waveRO = new ResizeObserver(drawWave);
  waveRO.observe(wave);

  /* ---------- state + UI ---------- */
  let idx = 0, pendingSeek = 0, lastSave = 0, playedSet = new Set();
  let shuffle = !!store.get('shuffle', false), repeat = store.get('repeat', 'off');
  if (!['off', 'all', 'one'].includes(repeat)) repeat = 'off';

  function setText(id, s) { const el = $(id); if (el) el.textContent = s; }

  function renderList() {
    if (!TRACKS.length) { $('#tracks').innerHTML = '<li class="empty">No songs yet. Add them to tracks.js.</li>'; return; }
    $('#tracks').innerHTML = TRACKS.map((t, i) => `<li data-i="${i}"><button class="row" data-i="${i}" aria-label="Play ${esc(t.title)}"><span class="num"><span class="n">${i + 1}</span><span class="eq" aria-hidden="true"><i></i><i></i><i></i></span></span><span class="sw" aria-hidden="true">${coverHTML(t, i)}</span><span class="tt"><b>${esc(t.title)}</b><small>${esc(t.notes || '')}</small></span><span class="d" id="d${i}">–:––</span></button></li>`).join('');
  }

  function renderDurations() {
    let total = 0, known = 0;
    TRACKS.forEach((t, i) => { if (isFinite(t._dur)) { setText('#d' + i, fmt(t._dur)); total += t._dur; known++; } });
    const n = TRACKS.length, words = n + (n === 1 ? ' song' : ' songs');
    if (known === n && n) { const m = Math.floor(total / 60), s = Math.round(total % 60); setText('#meta', `${words}, ${m ? m + ' min ' : ''}${s} sec`); }
    else setText('#meta', words);
  }

  function markCurrent() {
    document.querySelectorAll('#tracks li').forEach((li) => {
      const on = +li.dataset.i === idx;
      li.classList.toggle('cur', on);
      const b = li.querySelector('button');
      if (b) b.setAttribute('aria-current', on ? 'true' : 'false');
    });
  }

  function load(i, { play = false, at = 0 } = {}) {
    if (!TRACKS.length) return;
    idx = (i + TRACKS.length) % TRACKS.length;
    const t = TRACKS[idx];
    pendingSeek = at;
    audio.src = t.src;
    $('#err').hidden = true;

    root.style.setProperty('--acc', t._color);
    colPlayed = mix(t._color, '#ffffff', 0.3);
    setText('#title', t.title || 'Untitled');
    setText('#pos', `Song ${idx + 1} of ${TRACKS.length}`);
    setText('#notes', t.notes || '');
    setText('#miniTitle', t.title || 'Untitled');
    $('#cover').innerHTML = coverHTML(t, idx);
    $('#miniCover').innerHTML = coverHTML(t, idx);
    setText('#cur', '0:00');
    setText('#dur', isFinite(t._dur) ? fmt(t._dur) : '0:00');
    document.title = (t.title || 'Untitled') + ' – ' + (SITE.artist || 'Music player');
    markCurrent();
    try { if (location.hash.slice(1) !== t._id) history.replaceState(null, '', '#' + t._id); } catch { /* sandboxed */ }

    peaks = fakePeaks(t);
    drawWave();
    realPeaks(t).then((r) => {
      if (TRACKS[idx] === t) { peaks = r.peaks; drawWave(); }
      if (!isFinite(t._dur)) { t._dur = r.dur; renderDurations(); }
    }).catch(() => { /* keep the drawn placeholder (e.g. opened from file://) */ });

    setMedia(t, idx);
    store.set('last', { id: t._id, at });
    if (play) playNow();
  }

  function playNow() {
    if (!audio.src) { load(idx, { play: true }); return; }
    const p = audio.play();
    if (p && p.catch) p.catch((e) => { if (e.name !== 'AbortError' && e.name !== 'NotAllowedError') showError(); });
  }
  const toggle = () => (audio.paused ? playNow() : audio.pause());

  function nextIndex(auto) {
    const n = TRACKS.length;
    if (shuffle && n > 1) {
      playedSet.add(idx);
      let pool = TRACKS.map((_, i) => i).filter((i) => !playedSet.has(i));
      if (!pool.length) {
        if (auto && repeat !== 'all') return -1;
        playedSet = new Set([idx]);
        pool = TRACKS.map((_, i) => i).filter((i) => i !== idx);
      }
      return pool[Math.floor(Math.random() * pool.length)];
    }
    if (idx >= n - 1) return auto && repeat !== 'all' ? -1 : 0;
    return idx + 1;
  }
  function next(auto = false) {
    const j = nextIndex(auto);
    if (j < 0) { playedSet.clear(); load(0); return; } // end of the list: cue the first song, stopped
    load(j, { play: true });
  }
  function prev() {
    if (audio.currentTime > 3) { audio.currentTime = 0; return; }
    load(idx - 1, { play: true });
  }
  function seekBy(s) { if (isFinite(audio.duration)) audio.currentTime = Math.max(0, Math.min(audio.duration - 0.1, audio.currentTime + s)); }

  function showError() {
    const t = TRACKS[idx];
    const el = $('#err');
    el.textContent = `Couldn't play “${t.title}”. Check that ${t.src} exists and that its path in tracks.js is spelled exactly the same.`;
    el.hidden = false;
  }

  function tick() {
    const d = audio.duration, c = audio.currentTime;
    setText('#cur', fmt(c));
    if (isFinite(d)) setText('#dur', fmt(d));
    wave.setAttribute('aria-valuenow', Math.floor(c));
    wave.setAttribute('aria-valuetext', `${fmt(c)} of ${fmt(d)}`);
    $('#miniBar').style.width = (isFinite(d) && d ? (c / d) * 100 : 0) + '%';
    drawWave();
    if (!audio.paused) raf = requestAnimationFrame(tick);
  }

  function setMode() {
    const sb = $('#shuffle'), rb = $('#repeat');
    sb.classList.toggle('on', shuffle);
    sb.setAttribute('aria-pressed', shuffle);
    rb.classList.toggle('on', repeat !== 'off');
    rb.classList.toggle('one-mode', repeat === 'one');
    rb.setAttribute('aria-label', 'Repeat: ' + ({ off: 'off', all: 'all songs', one: 'this song' })[repeat]);
    rb.title = rb.getAttribute('aria-label');
  }

  function setVolumeUI() {
    const v = audio.muted ? 0 : audio.volume, vol = $('#volume');
    vol.value = v;
    vol.style.setProperty('--fill', v * 100 + '%');
    const m = $('#mute');
    m.setAttribute('aria-label', audio.muted || !v ? 'Unmute' : 'Mute');
    m.querySelector('.x').style.display = audio.muted || !v ? '' : 'none';
    m.querySelector('.w1').style.display = audio.muted || !v ? 'none' : '';
    m.querySelector('.w2').style.display = audio.muted || v < 0.5 ? 'none' : '';
  }

  /* ---------- lock screen / media keys ---------- */
  function setMedia(t, i) {
    if (!('mediaSession' in navigator) || !window.MediaMetadata) return;
    const meta = { title: t.title || '', artist: SITE.artist || '', album: SITE.release || '' };
    try { navigator.mediaSession.metadata = new MediaMetadata({ ...meta, artwork: t.cover ? [{ src: new URL(t.cover, location.href).href }] : [] }); } catch { return; }
    if (t.cover) return;
    const img = new Image(), url = URL.createObjectURL(new Blob([coverSVG(t, i)], { type: 'image/svg+xml' }));
    img.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 512;
        c.getContext('2d').drawImage(img, 0, 0, 512, 512);
        if (TRACKS[idx] === t) navigator.mediaSession.metadata = new MediaMetadata({ ...meta, artwork: [{ src: c.toDataURL('image/png'), sizes: '512x512', type: 'image/png' }] });
      } catch { /* fine without art */ }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }
  if ('mediaSession' in navigator) {
    const h = { play: playNow, pause: () => audio.pause(), previoustrack: prev, nexttrack: () => next(), seekbackward: () => seekBy(-10), seekforward: () => seekBy(10), seekto: (e) => { audio.currentTime = e.seekTime; } };
    for (const k in h) { try { navigator.mediaSession.setActionHandler(k, h[k]); } catch { /* unsupported action */ } }
  }

  /* ---------- audio events ---------- */
  audio.addEventListener('loadedmetadata', () => {
    const t = TRACKS[idx];
    if (pendingSeek && pendingSeek < audio.duration - 2) audio.currentTime = pendingSeek;
    pendingSeek = 0;
    t._dur = audio.duration;
    wave.setAttribute('aria-valuemax', Math.floor(audio.duration));
    renderDurations();
    tick();
  });
  audio.addEventListener('play', () => { root.classList.add('playing'); $('#play').setAttribute('aria-label', 'Pause'); $('#miniPlay').setAttribute('aria-label', 'Pause'); cancelAnimationFrame(raf); tick(); });
  audio.addEventListener('pause', () => { root.classList.remove('playing'); $('#play').setAttribute('aria-label', 'Play'); $('#miniPlay').setAttribute('aria-label', 'Play'); tick(); });
  audio.addEventListener('ended', () => { if (repeat === 'one') { audio.currentTime = 0; playNow(); } else next(true); });
  audio.addEventListener('error', () => { if (audio.src) showError(); });
  audio.addEventListener('seeked', tick);
  audio.addEventListener('volumechange', setVolumeUI);
  audio.addEventListener('timeupdate', () => {
    const now = Date.now();
    if (now - lastSave > 3000) { lastSave = now; store.set('last', { id: TRACKS[idx]._id, at: audio.currentTime }); }
    try { if (isFinite(audio.duration)) navigator.mediaSession.setPositionState({ duration: audio.duration, position: audio.currentTime, playbackRate: audio.playbackRate }); } catch { /* unsupported */ }
  });

  /* ---------- waveform seeking ---------- */
  const fracAt = (e) => { const r = wave.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); };
  function seekFrac(f) {
    if (isFinite(audio.duration)) audio.currentTime = f * audio.duration;
    else pendingSeek = f * (TRACKS[idx]._dur || 0);
    tick();
  }
  wave.addEventListener('pointerdown', (e) => {
    dragging = true;
    try { wave.setPointerCapture(e.pointerId); } catch { /* ok */ }
    seekFrac(fracAt(e));
    if (audio.paused) playNow();
  });
  wave.addEventListener('pointermove', (e) => {
    const f = fracAt(e), r = wave.getBoundingClientRect();
    hoverX = e.pointerType === 'mouse' || dragging ? f * r.width : -1;
    const d = audio.duration || TRACKS[idx]?._dur;
    if (hoverX >= 0 && isFinite(d)) { tip.hidden = false; tip.textContent = fmt(f * d); tip.style.left = Math.min(r.width - 24, Math.max(24, hoverX)) + 'px'; }
    if (dragging) seekFrac(f); else drawWave();
  });
  const endDrag = () => { dragging = false; };
  wave.addEventListener('pointerup', endDrag);
  wave.addEventListener('pointercancel', endDrag);
  wave.addEventListener('pointerleave', () => { if (!dragging) { hoverX = -1; tip.hidden = true; drawWave(); } });
  wave.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: -5, ArrowRight: 5, ArrowDown: -5, ArrowUp: 5, PageDown: -30, PageUp: 30 }[e.key];
    if (k) { e.preventDefault(); seekBy(k); }
    else if (e.key === 'Home') { e.preventDefault(); audio.currentTime = 0; }
    else if (e.key === 'End' && isFinite(audio.duration)) { e.preventDefault(); audio.currentTime = audio.duration - 0.5; }
  });

  /* ---------- buttons ---------- */
  $('#play').addEventListener('click', toggle);
  $('#miniPlay').addEventListener('click', toggle);
  $('#next').addEventListener('click', () => next());
  $('#miniNext').addEventListener('click', () => next());
  $('#prev').addEventListener('click', prev);
  $('#miniPrev').addEventListener('click', prev);
  $('#shuffle').addEventListener('click', () => { shuffle = !shuffle; playedSet.clear(); store.set('shuffle', shuffle); setMode(); });
  $('#repeat').addEventListener('click', () => { repeat = { off: 'all', all: 'one', one: 'off' }[repeat]; store.set('repeat', repeat); setMode(); });
  $('#mute').addEventListener('click', () => { if (!audio.volume) { audio.volume = 0.6; audio.muted = false; } else audio.muted = !audio.muted; });
  $('#volume').addEventListener('input', (e) => { audio.volume = +e.target.value; audio.muted = false; store.set('volume', audio.volume); });
  $('#tracks').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-i]');
    if (!b) return;
    const i = +b.dataset.i;
    if (i === idx && audio.src) toggle(); else load(i, { play: true });
  });

  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || !$('#sheet').hidden) return;
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const onCtl = tag === 'BUTTON' || e.target === wave;
    if (e.key === ' ' && !onCtl) { e.preventDefault(); toggle(); }
    else if (e.key === 'k' || e.key === 'K') toggle();
    else if (e.key === 'ArrowRight' && !onCtl) { e.preventDefault(); seekBy(5); }
    else if (e.key === 'ArrowLeft' && !onCtl) { e.preventDefault(); seekBy(-5); }
    else if (e.key === 'n' || e.key === 'N') next();
    else if (e.key === 'p' || e.key === 'P') prev();
    else if (e.key === 'm' || e.key === 'M') audio.muted = !audio.muted;
  });

  /* ---------- share sheet ---------- */
  const sheet = $('#sheet');
  let opener = null;
  const pageURL = () => location.href.split('#')[0].replace(/[?&]embed(=[^&]*)?/, '').replace(/\?$/, '');
  function openSheet() {
    const t = TRACKS[idx];
    if (!t) return;
    const base = pageURL(), link = base + '#' + t._id, sep = base.includes('?') ? '&' : '?';
    setText('#sheetTitle', 'Share “' + t.title + '”');
    $('#shareLink').value = link;
    $('#shareEmbed').value = `<iframe src="${base}${sep}embed=1#${t._id}" width="100%" height="190" style="border:0;border-radius:12px;max-width:640px" allow="autoplay" title="${esc(t.title)} by ${esc(SITE.artist || '')}"></iframe>`;
    setText('#shareHint', base.startsWith('file:') ? 'These links point at a file on your computer. They will work for others once the site is online.' : 'Paste the embed code into any page that accepts HTML to show a compact player.');
    opener = document.activeElement;
    sheet.hidden = false;
    $('#copyLink').focus();
  }
  function closeSheet() { sheet.hidden = true; if (opener && opener.focus) opener.focus(); }
  async function copy(field, btn) {
    const el = $(field);
    el.select();
    try { await navigator.clipboard.writeText(el.value); btn.textContent = 'Copied'; }
    catch { btn.textContent = 'Press ⌘C'; }
    setTimeout(() => { btn.textContent = 'Copy'; }, 1800);
  }
  $('#share').addEventListener('click', openSheet);
  $('#closeSheet').addEventListener('click', closeSheet);
  $('#copyLink').addEventListener('click', (e) => copy('#shareLink', e.currentTarget));
  $('#copyEmbed').addEventListener('click', (e) => copy('#shareEmbed', e.currentTarget));
  sheet.addEventListener('click', (e) => { if (e.target === sheet) closeSheet(); });
  sheet.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

  /* ---------- mini player when the big one scrolls away ---------- */
  const mini = $('#mini');
  if (!EMBED && 'IntersectionObserver' in window) {
    const heroIO = new IntersectionObserver(([en]) => {
      const show = !en.isIntersecting;
      mini.classList.toggle('show', show);
      mini.setAttribute('aria-hidden', String(!show));
      mini.querySelectorAll('button').forEach((b) => { b.tabIndex = show ? 0 : -1; });
    });
    heroIO.observe($('#controls'));
  }

  /* ---------- start ---------- */
  setText('#artist', SITE.artist || '');
  setText('#release', [SITE.release, SITE.year].filter(Boolean).join(', '));
  setText('#listTitle', SITE.release || 'Songs');
  setText('#blurb', SITE.blurb || '');
  setText('#miniArtist', SITE.artist || '');
  setText('#credit', '© ' + (SITE.year || new Date().getFullYear()) + ' ' + (SITE.artist || ''));
  $('#links').innerHTML = (SITE.links || []).filter((l) => l && /^https?:/i.test(l.url || '')).map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label || l.url)}</a>`).join('');

  audio.volume = Math.min(1, Math.max(0, +store.get('volume', 0.8) || 0));
  // iPhones/iPads ignore page volume (hardware buttons only): hide the slider there, keep mute.
  try { const probe = new Audio(); probe.volume = 0.5; if (probe.volume !== 0.5) document.documentElement.classList.add('fixed-vol'); } catch { /* ignore */ }
  setVolumeUI();
  setMode();
  renderList();
  renderDurations();

  if (!TRACKS.length) {
    setText('#title', 'No songs yet');
    setText('#notes', 'Add your songs to tracks.js and reload this page.');
    $('#controls').style.visibility = 'hidden';
  } else {
    const fromHash = TRACKS.findIndex((t) => t._id === location.hash.slice(1));
    const last = store.get('last', null), fromLast = last ? TRACKS.findIndex((t) => t._id === last.id) : -1;
    if (fromHash >= 0) load(fromHash);
    else if (fromLast >= 0 && !EMBED) load(fromLast, { at: +last.at || 0 });
    else load(0);

    // read song lengths for the list without downloading whole files
    TRACKS.forEach((t, i) => {
      if (i === idx) return;
      const a = new Audio();
      a.preload = 'metadata';
      a.addEventListener('loadedmetadata', () => { if (!isFinite(t._dur)) { t._dur = a.duration; renderDurations(); } a.removeAttribute('src'); a.load(); }, { once: true });
      a.src = t.src;
    });
  }

  window.addEventListener('hashchange', () => {
    const j = TRACKS.findIndex((t) => t._id === location.hash.slice(1));
    if (j >= 0 && j !== idx) load(j, { play: !audio.paused });
  });
}
