/* Player for the team's original PowerPoint (slides are images exported by PowerPoint itself).
   No frameworks, no network needed after load: the same folder runs from a USB stick.

   Manual mode (default): slides are silent. Narration plays only when asked, never changes the
   slide, and stops the moment the slide changes. Automatic mode is opt-in: it plays slides 1-17
   in order and advances by itself. One <audio> element, so two narrations can never overlap. */
(function () {
  'use strict';
  var D = window.DECK, S = D.slides, N = S.length;
  var MAIN = S.filter(function (s) { return !s.appendix; }).length;
  var $ = function (id) { return document.getElementById(id); };
  var app = $('app'), audio = $('audio'), imgs = [$('imgA'), $('imgB')], front = 0;
  var st = { i: 0, step: 0, auto: false, playing: false, captions: true, hidden: false, fallback: false, started: null };
  var timers = [], speechRun = 0, typed = '';

  var clock = function (s) { s = Math.max(0, s); return Math.floor(s / 60) + ':' + ('0' + Math.floor(s % 60)).slice(-2); };
  var later = function (fn, ms) { timers.push(setTimeout(fn, ms)); };
  var clearTimers = function () { timers.forEach(clearTimeout); timers = []; };
  var startClock = function () { if (st.started == null) st.started = performance.now(); };
  var maxStep = function (i) { return S[i].images.length - 1; };

  /* ---------- slide images ---------- */
  var wantSrc = null, cache = {};
  function show(src, instant) {
    wantSrc = src;
    var cur = imgs[front], back = imgs[1 - front];
    if (cur.getAttribute('data-src') === src) { back.onload = back.onerror = null; return; }   // already on screen; drop any pending swap
    var swap = function () {
      back.onload = back.onerror = null;
      if (wantSrc !== src) return;                 // a newer slide was requested meanwhile
      back.classList.add('on'); cur.classList.remove('on'); front = 1 - front;
    };
    back.setAttribute('data-src', src);
    back.onload = swap; back.onerror = swap;
    back.src = 'slides/' + src;
    if (back.complete && back.naturalWidth) swap();
    if (instant) { back.style.transition = cur.style.transition = 'none'; setTimeout(function () { back.style.transition = cur.style.transition = ''; }, 60); }
  }
  function preload(i) {
    if (i < 0 || i >= N) return;
    S[i].images.forEach(function (f) { if (!cache[f]) { cache[f] = new Image(); cache[f].decoding = 'async'; cache[f].src = 'slides/' + f; } });
  }
  /* After the first slide is up, fetch every other slide image one at a time in the background,
     so slide changes are instant in class even if the Wi-Fi drops afterwards. */
  function preloadAll() {
    var list = []; S.forEach(function (s) { s.images.forEach(function (f) { list.push(f); }); });
    (function nextOne() {
      var f; while ((f = list.shift()) && cache[f]) {}
      if (!f) return;
      cache[f] = new Image(); cache[f].onload = cache[f].onerror = function () { setTimeout(nextOne, 30); }; cache[f].src = 'slides/' + f;
    })();
  }
  function render() {
    var s = S[st.i];
    show(s.images[Math.min(st.step, maxStep(st.i))]);
    $('stage').setAttribute('aria-label', 'Slide ' + s.n + ' of ' + N + ': ' + s.title);
    $('count').textContent = s.n + ' / ' + N;
    $('prev').disabled = st.i === 0;
    $('next').disabled = st.i === N - 1 && st.step >= maxStep(st.i);
    document.title = 'Slide ' + s.n + ': ' + s.title;
    $('seek').max = s.duration; $('seek').value = audio.currentTime || 0;
    $('notesTitle').textContent = s.n + '. ' + s.title;
    $('notesMeta').textContent = 'Narration ' + clock(s.duration) + ' · ' + (s.images.length - 1) + ' click' + (s.images.length === 2 ? '' : 's') + ' on this slide';
    var ol = $('transcript'); ol.innerHTML = '';
    s.cues.forEach(function (c, k) {
      var li = document.createElement('li'), b = document.createElement('button');
      b.textContent = c.text; b.onclick = function () { seekTo(c.start); };
      li.appendChild(b); li.setAttribute('data-k', k); ol.appendChild(li);
    });
    tick();
  }

  /* ---------- narration ---------- */
  function stopSpeech() { speechRun++; try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {} }
  function halt() {
    st.want = false; clearTimers(); stopSpeech(); if (typeof cancelResume === 'function') cancelResume(); audio.pause();
    try { audio.currentTime = 0; } catch (e) {}
    st.playing = false; tick();
  }
  function load(i) {
    st.fallback = false; errCount = 0; lastGood = 0; resets = 0;
    audio.src = S[i].audio; audio.load();
  }
  function onEnded() {
    st.want = false; st.playing = false; st.step = maxStep(st.i); render();
    if (!st.auto) return;                       // manual: stay on this slide
    if (st.i >= MAIN - 1) { setAuto(false); toast('End of the presentation. Elapsed ' + clock(elapsed()) + '.', 6000); return; }
    later(function () { go(st.i + 1); }, S[st.i].transition * 400);   // hold, then advance
  }
  function speakFallback() {                    // only if an mp3 cannot load
    var cues = S[st.i].cues, run = ++speechRun; st.playing = true; tick();
    if (!window.speechSynthesis) { later(onEnded, S[st.i].duration * 1000); return; }
    (function say(k) {
      if (run !== speechRun) return;
      if (k >= cues.length) { onEnded(); return; }
      st.step = Math.max(st.step, Math.min(cues[k].step, maxStep(st.i))); render(); setCaption(cues[k].text);
      var u = new SpeechSynthesisUtterance(cues[k].text); u.lang = 'en-US'; u.rate = 0.95; u.volume = +$('vol').value;
      u.onend = u.onerror = function () { say(k + 1); }; speechSynthesis.speak(u);
    })(0);
  }
  function play(fromStart) {
    startClock(); clearTimers(); st.want = true;
    if (st.fallback) { stopSpeech(); st.step = 0; speakFallback(); return; }
    if (fromStart || audio.ended) { try { audio.currentTime = 0; } catch (e) {} st.step = 0; render(); }
    var p = audio.play();
    if (p && p.catch) p.catch(function (e) {
      if (e && e.name === 'NotAllowedError') toast('The browser blocked sound until you click.', 0, 'Play narration', function () { play(); });
      else if (e && e.name === 'AbortError') { console.warn('play() interrupted, retrying'); later(function () { var q = audio.play(); if (q && q.catch) q.catch(function () {}); }, 250); }
      else { console.warn('play() failed: ' + (e && e.name)); st.fallback = true; toast('Recorded narration could not load. Using the browser voice.', 5000); speakFallback(); }
    });
  }
  function pause() { st.want = false; clearTimers(); cancelResume(); if (st.fallback) stopSpeech(); audio.pause(); st.playing = false; tick(); }
  function toggle() { st.playing ? pause() : play(); }
  function seekTo(t) { if (st.fallback) return; try { audio.currentTime = t; } catch (e) {} onTime(); }
  function currentCue() {
    var s = S[st.i], t = audio.currentTime, cue = null;
    if (!st.playing && t === 0) return null;
    for (var k = 0; k < s.cues.length; k++) if (t >= s.cues[k].start - 0.05) cue = s.cues[k];
    return cue;
  }
  function setCaption(text) {
    var on = st.captions && !!text;
    $('caption').hidden = !(st.captions && (st.playing || st.auto || audio.currentTime > 0));
    $('captionText').textContent = on ? text : '';
  }
  function onTime() {
    var cue = currentCue();
    if (cue) { var target = Math.min(cue.step, maxStep(st.i)); if (target > st.step) { st.step = target; render(); } }
    tick();
  }
  audio.addEventListener('timeupdate', onTime);
  audio.addEventListener('ended', onEnded);
  audio.addEventListener('play', function () { st.playing = true; hideToast(); tick(); });
  audio.addEventListener('pause', function () { if (pendingResume || audio.error) return; st.playing = false; tick(); });
  /* Audio errors (for example the sound output changing when a projector is plugged in) are
     recovered from: reload the same file, return to the same position and carry on. Only after
     three failures in a row does the player fall back to the browser's own voice. */
  var errCount = 0, lastGood = 0, pendingResume = null, resets = 0;
  function cancelResume() { if (pendingResume) { audio.removeEventListener('loadedmetadata', pendingResume); pendingResume = null; } }
  audio.addEventListener('playing', function () { errCount = 0; });
  audio.addEventListener('timeupdate', function () { if (!audio.seeking && audio.currentTime > 0) lastGood = audio.currentTime; });
  audio.addEventListener('error', function () {
    var code = audio.error ? audio.error.code + ' ' + (audio.error.message || '') : '';
    console.warn('narration audio error on slide ' + S[st.i].n + ': ' + code);
    var want = st.playing || st.auto, at = lastGood, slide = st.i;
    if (++errCount <= 3) {
      later(function () {
        if (st.i !== slide) return;
        audio.src = S[slide].audio; audio.load();
        if (want) {
          cancelResume();
          pendingResume = function () { cancelResume(); if (st.i !== slide) return; try { audio.currentTime = Math.max(0, at - 0.3); } catch (e) {} var p = audio.play(); if (p && p.catch) p.catch(function () {}); };
          audio.addEventListener('loadedmetadata', pendingResume);
        }
      }, 350 * errCount);
      return;
    }
    st.fallback = true; if (want) { st.step = 0; speakFallback(); }
  });
  /* Watchdog. If narration should be playing but the clock is not moving, rebuild the audio
     from the last good position (twice). If the sound device still will not play, the rest of
     the slide is read by the browser voice, or timed silently, so narration is never skipped
     and an automatic run keeps its timing. */
  var lastT = -1, stuck = 0;
  function rebuild() {
    var at = lastGood, slide = st.i;
    cancelResume();
    pendingResume = function () { cancelResume(); if (st.i !== slide) return; try { audio.currentTime = Math.max(0, at - 0.3); } catch (e) {} var p = audio.play(); if (p && p.catch) p.catch(function () {}); };
    audio.addEventListener('loadedmetadata', pendingResume);
    audio.src = S[slide].audio + (location.protocol === 'file:' ? '' : '?r=' + Date.now()); audio.load();
  }
  function substitute() {            // finish this slide without the recording
    var s = S[st.i], cues = s.cues, from = 0, run = ++speechRun;
    for (var k = 0; k < cues.length; k++) if (lastGood >= cues[k].start) from = k;
    st.fallback = true; st.playing = true; cancelResume(); audio.pause();
    toast('Sound output failed. Finishing this slide with the browser voice.', 5000);
    if (!window.speechSynthesis) { setCaption(cues[from].text); later(onEnded, Math.max(1, s.duration - lastGood) * 1000); return; }
    (function say(k) {
      if (run !== speechRun) return;
      if (k >= cues.length) { onEnded(); return; }
      st.step = Math.max(st.step, Math.min(cues[k].step, maxStep(st.i))); render(); $('caption').hidden = !st.captions; $('captionText').textContent = cues[k].text;
      var u = new SpeechSynthesisUtterance(cues[k].text), done = false, nextK = function () { if (!done) { done = true; say(k + 1); } };
      u.lang = 'en-US'; u.rate = 0.95; u.volume = +$('vol').value; u.onend = u.onerror = nextK;
      later(nextK, (cues[k].end - cues[k].start + 1.5) * 1000);     // if the browser voice is silent too, keep time
      speechSynthesis.speak(u);
    })(from);
  }
  setInterval(function () {
    if (st.fallback || !st.want) { stuck = 0; lastT = -1; return; }
    var t = audio.currentTime;
    if (t !== lastT) { stuck = 0; lastT = t; if (!audio.paused) resets = 0; return; }
    if (++stuck < 4) return;
    stuck = 0;
    console.warn('narration not advancing on slide ' + S[st.i].n + ' at ' + t.toFixed(1) + 's; recovery attempt ' + (resets + 1));
    if (resets++ < 2) rebuild(); else { resets = 0; substitute(); }
  }, 1000);

  /* ---------- navigation ---------- */
  function go(i, built) {
    i = Math.max(0, Math.min(N - 1, i));
    startClock(); halt();
    st.i = i; st.step = built ? maxStep(i) : 0;
    load(i); render(); preload(i); preload(i + 1); preload(i - 1);
    try { history.replaceState(null, '', '#' + S[i].n); } catch (e) { location.hash = S[i].n; }
    warm(i + 1);
    if (st.auto) { if (i >= MAIN) setAuto(false); else later(function () { play(true); }, S[i].transition * 600); }
  }
  /* Warm the browser cache for the next narration with ONE reusable request. (Throwaway Audio
     objects each hold a connection open and can starve the audio that is actually playing.) */
  var warmed = {};
  function warm(i) {
    if (!S[i] || warmed[i] || location.protocol === 'file:' || !window.fetch) return;
    warmed[i] = true;
    fetch(S[i].audio).then(function (r) { return r.blob(); }).catch(function () { warmed[i] = false; });
  }
  function next() {
    if (!st.auto && !st.playing && st.step < maxStep(st.i)) { startClock(); st.step++; render(); return; }
    if (st.i < N - 1) go(st.i + 1);
  }
  function prev() { if (st.i > 0) go(st.i - 1, true); }
  function setAuto(on) {
    st.auto = on; clearTimers();
    $('modeAuto').setAttribute('aria-pressed', on); $('modeManual').setAttribute('aria-pressed', !on);
    if (on) { if (st.i >= MAIN) go(0); else if (!st.playing) play(audio.currentTime === 0); requestWake(); }
    tick();
  }
  function restart() { setAuto(false); st.started = null; go(0); st.started = null; tick(); }

  /* ---------- chrome ---------- */
  function elapsed() { return st.started == null ? 0 : (performance.now() - st.started) / 1000; }
  function plannedLeft() {
    if (st.i >= MAIN) return 0;
    var t = 0;
    for (var k = st.i; k < MAIN; k++) t += S[k].duration + (k < MAIN - 1 ? S[k].transition : 0);
    return t - Math.min(audio.currentTime || 0, S[st.i].duration);
  }
  function tick() {
    var s = S[st.i], t = Math.min(audio.currentTime || 0, s.duration), left = plannedLeft(), total = D.totals.totalSeconds;
    $('playLabel').textContent = st.playing ? 'Pause narration' : (t > 0 ? 'Resume narration' : 'Play narration');
    $('playIcon').innerHTML = st.playing ? '<path d="M7 5h3v14H7zM14 5h3v14h-3z"/>' : '<path d="M7 4l13 8-13 8z"/>';
    $('play').setAttribute('aria-label', $('playLabel').textContent);
    if (document.activeElement !== $('seek')) $('seek').value = t;
    $('time').textContent = clock(t) + ' / ' + clock(s.duration);
    $('elapsed').textContent = clock(elapsed());
    $('left').textContent = clock(left); $('left').parentNode.className = elapsed() + left > 600 ? 'over' : '';
    $('deckbar').style.width = (st.i >= MAIN ? 100 : Math.max(0, (total - left) / total) * 100) + '%';
    var cue = currentCue(); setCaption(cue ? cue.text : '');
    var lis = $('transcript').children;
    for (var k = 0; k < lis.length; k++) lis[k].className = cue === s.cues[k] ? 'now' : '';
  }
  var toastTimer = 0;
  function toast(msg, ms, btn, fn) {
    var t = $('toast'); t.innerHTML = ''; var p = document.createElement('span'); p.textContent = msg; t.appendChild(p);
    if (btn) { var b = document.createElement('button'); b.textContent = btn; b.onclick = function () { hideToast(); fn(); }; t.appendChild(b); }
    t.hidden = false; clearTimeout(toastTimer); if (ms) toastTimer = setTimeout(hideToast, ms);
  }
  function hideToast() { $('toast').hidden = true; }
  function setHidden(h) { st.hidden = h; app.classList.toggle('chromeless', h); $('unhide').hidden = !h; }
  function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (app.requestFullscreen) app.requestFullscreen().catch(function () {});
  }
  function openGrid() {
    var ol = $('gridList');
    if (!ol.children.length) S.forEach(function (s, i) {
      var li = document.createElement('li'), b = document.createElement('button'), im = document.createElement('img'), sp = document.createElement('span');
      im.loading = 'lazy'; im.alt = ''; im.src = 'slides/' + s.images[s.images.length - 1];
      sp.innerHTML = '<b>' + s.n + (s.appendix ? ' · appendix' : '') + '</b>' + clock(s.duration);
      b.appendChild(im); b.appendChild(sp); b.setAttribute('aria-label', 'Slide ' + s.n + ': ' + s.title);
      b.onclick = function () { $('grid').hidden = true; go(i); }; li.appendChild(b); ol.appendChild(li);
    });
    [].forEach.call(ol.querySelectorAll('button'), function (b, i) { b.setAttribute('aria-current', i === st.i); });
    $('grid').hidden = false; $('gridClose').focus();
  }
  var wake = null;
  function requestWake() { try { navigator.wakeLock && navigator.wakeLock.request('screen').then(function (l) { wake = l; }).catch(function () {}); } catch (e) {} }

  /* ---------- wiring ---------- */
  $('prev').onclick = $('zonePrev').onclick = prev;
  $('next').onclick = $('zoneNext').onclick = next;
  $('play').onclick = toggle;
  $('replay').onclick = function () { play(true); };
  $('stop').onclick = halt;
  $('seek').oninput = function () { seekTo(+this.value); };
  $('vol').oninput = function () { audio.volume = +this.value; };
  $('modeManual').onclick = function () { setAuto(false); };
  $('modeAuto').onclick = function () { setAuto(true); };
  $('capBtn').onclick = function () { st.captions = !st.captions; this.setAttribute('aria-pressed', st.captions); tick(); };
  $('notesBtn').onclick = function () { var n = $('notes'); n.hidden = !n.hidden; this.setAttribute('aria-pressed', !n.hidden); };
  $('gridBtn').onclick = openGrid; $('gridClose').onclick = function () { $('grid').hidden = true; };
  $('helpBtn').onclick = function () { $('help').hidden = false; $('helpClose').focus(); }; $('helpClose').onclick = function () { $('help').hidden = true; };
  $('restart').onclick = restart; $('fs').onclick = fullscreen;
  $('hide').onclick = function () { setHidden(true); }; $('unhide').onclick = function () { setHidden(false); };
  ['grid', 'help'].forEach(function (id) { $(id).addEventListener('click', function (e) { if (e.target === this) this.hidden = true; }); });
  if (location.protocol === 'file:') $('exit').hidden = true;
  // After a mouse click, hand the keyboard back to the deck so Space and arrows keep their meaning.
  $('controls').addEventListener('pointerup', function (e) { var b = e.target.closest('button, input'); if (b) setTimeout(function () { b.blur(); }, 0); });

  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key, tag = e.target && e.target.tagName;
    if (k === 'Escape') { $('grid').hidden = true; $('help').hidden = true; return; }
    if (!$('grid').hidden || !$('help').hidden) return;
    if (tag === 'INPUT' && (k.indexOf('Arrow') === 0 || k === 'Home' || k === 'End' || k.indexOf('Page') === 0)) return;
    if (/^[0-9]$/.test(k)) { typed = (typed + k).slice(-2); return; }
    if (k === 'Enter' && typed) { var n = +typed; typed = ''; if (n >= 1 && n <= N) go(n - 1); e.preventDefault(); return; }
    typed = '';
    if (k === 'ArrowRight' || k === 'PageDown') { e.preventDefault(); next(); }
    else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); prev(); }
    else if (k === ' ') { if (tag !== 'BUTTON' && tag !== 'A') { e.preventDefault(); toggle(); } }
    else if (k === 'Home') { e.preventDefault(); go(0); }
    else if (k === 'End') { e.preventDefault(); go(N - 1); }
    else switch (k.toLowerCase()) {
      case 'p': toggle(); break;
      case 'r': play(true); break;
      case 's': halt(); break;
      case 'a': setAuto(!st.auto); break;
      case 'c': $('capBtn').click(); break;
      case 'n': $('notesBtn').click(); break;
      case 'o': openGrid(); break;
      case 'f': fullscreen(); break;
      case 'h': setHidden(!st.hidden); break;
      case '?': $('helpBtn').click(); break;
    }
  });
  var idleT = 0;
  function wakeUI() { app.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(function () { if (document.fullscreenElement) app.classList.add('idle'); }, 3000); }
  ['pointermove', 'pointerdown', 'keydown'].forEach(function (ev) { window.addEventListener(ev, wakeUI); });
  setInterval(tick, 250);

  /* ---------- start: slide from the address, silent, manual ---------- */
  var m = /(?:#|\/present\/)(\d+)/.exec(location.hash || location.pathname) || /#(\d+)/.exec(location.hash);
  var first = m ? Math.max(1, Math.min(N, +m[1])) - 1 : 0;
  st.i = first; st.step = 0; load(first); imgs[0].classList.add('on'); show(S[first].images[0], true); render(); preload(first); preload(first + 1); warm(first + 1); setTimeout(preloadAll, 1200);
  window.addEventListener('hashchange', function () { var h = /#(\d+)/.exec(location.hash); if (h && +h[1] - 1 !== st.i) go(+h[1] - 1); });
  window.__deck = { state: st, go: go, slides: S };   // for automated tests
})();
