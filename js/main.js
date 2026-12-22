/* Propuesta B: animaciones de scroll (GSAP + ScrollTrigger + Lenis).
   Todo el contenido es legible sin este archivo; aquí sólo se agrega movimiento. */
(function () {
  'use strict';

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var SVGNS = 'http://www.w3.org/2000/svg';
  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- construcciones estáticas (no dependen de GSAP) ---------- */

  // Celdas del corpus: un cuadro por documento, en grupos (data-groups): leyes, reglamentos, DACG, abrogadas
  var cells = $('.cells');
  if (cells) {
    var frag = document.createDocumentFragment(), cls = ['', 'cy', 'am', 'off'];
    (cells.getAttribute('data-groups') || '').split(',').forEach(function (n, g) {
      for (var i = 0; i < +n; i++) {
        var c = document.createElement('i');
        if (cls[g]) c.className = cls[g];
        frag.appendChild(c);
      }
    });
    cells.appendChild(frag);
  }

  // Estudios de viabilidad: pila ilustrativa de hojas, cada una con su punto de semáforo (sin casos reales)
  (function () {
    var pile = $('.viab__pile');
    if (!pile) return;
    var cols = ['var(--lime)', 'var(--amber)', 'var(--lime)', 'var(--coral)', 'var(--lime)', 'var(--amber)'];
    for (var n = 0; n < 12; n++) {
      var sh = document.createElement('div');
      var rot = ((n * 37) % 17) - 8, dx = ((n * 53) % 23) - 11, dy = ((n * 29) % 19) - 9;
      sh.className = 'viab__sheet';
      sh.dataset.r = rot; sh.dataset.x = dx; sh.dataset.y = dy;
      sh.style.transform = 'translate(' + dx + 'px,' + dy + 'px) rotate(' + rot + 'deg)';
      sh.style.setProperty('--c', cols[n % cols.length]);
      pile.appendChild(sh);
    }
  })();

  // Carteles de los destacados: cada SVG se inserta en línea al acercarse (así su flecha se mueve al pasar el cursor)
  (function () {
    var links = $$('.cartel[data-svg]');
    if (!links.length || !window.fetch || !window.DOMParser) return;
    function load(a) {
      var url = a.getAttribute('data-svg');
      a.removeAttribute('data-svg');
      fetch(url).then(function (r) { return r.ok ? r.text() : Promise.reject(r.status); }).then(function (t) {
        var svg = new DOMParser().parseFromString(t, 'image/svg+xml').documentElement;
        if (!svg || svg.nodeName !== 'svg') return;
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
        a.insertBefore(document.importNode(svg, true), a.firstChild);
      }).catch(function () {});
    }
    /* los cuatro se cargan juntos al acercarse la fila (en el carrusel del celular, los de la derecha quedan fuera de vista) */
    var fila = links[0].closest('.carteles') || links[0];
    if (!('IntersectionObserver' in window)) { links.forEach(load); return; }
    var io = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); links.forEach(load); }
    }, { rootMargin: '700px 0px' });
    io.observe(fila);
  })();

  /* ÍNDICE: el botón de la barra abre la lista completa de secciones; Esc, "Cerrar", un clic afuera o un enlace la cierran */
  (function () {
    var btn = $('.top__idx'), panel = $('#indice');
    if (!btn || !panel) return;
    var box = $('.idx__box', panel);
    var campo = $('#idx-q', box), lista = $('.idx__list:not(.idx__res)', box), res = $('.idx__res', box), nada = $('.idx__nada', box);
    var fino = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    /* con teclado abre sin animación; en pantalla táctil el foco va a la lista para no levantar el teclado */
    function abrir(teclado) {
      panel.classList.toggle('sin-anim', !!teclado);
      panel.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      if (lenis) lenis.stop();
      if (campo) { campo.value = ''; filtrar(); }
      var f = campo && (fino || teclado) ? campo : $('a', box);
      if (f) f.focus({ preventScroll: true });
    }
    /* BUSCADOR DEL ÍNDICE: secciones y repositorios, sin acentos; todo sale de la propia página */
    var llano = function (t) { return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };
    var indice = null;
    function armar() {
      indice = $$('a', lista).map(function (a) {
        var n = $('span', a), num = n ? n.textContent : '', t = a.textContent.slice(num.length);
        return { t: t, num: num, href: a.getAttribute('href'), q: llano(t), mas: '' };
      });
      $$('#codigo .repo').forEach(function (r) {
        var h = $('h4', r).cloneNode(true), o = $('.repo__owner', h);
        if (o) o.remove();
        var t = h.textContent.trim();
        r.id = r.id || 'repo-' + llano(t).replace(/[^a-z0-9]+/g, '-');
        indice.push({ t: t, num: '</>', href: '#' + r.id, q: llano(t), mas: llano(r.textContent) });
      });
    }
    function filtrar() {
      if (!indice) armar();
      var q = llano(campo.value.trim()), en = document.documentElement.lang === 'en';
      lista.hidden = !!q; res.hidden = !q; nada.hidden = true;
      res.textContent = '';
      if (!q) { nada.textContent = ''; return; }
      var hay = indice.map(function (x) {
        var i = x.q.indexOf(q);
        return { x: x, p: i === 0 ? 0 : i > 0 ? 1 : x.mas.indexOf(q) >= 0 ? 2 : 9 };
      }).filter(function (y) { return y.p < 9; }).sort(function (a, b) { return a.p - b.p; }).slice(0, 9);
      hay.forEach(function (y) {
        var li = document.createElement('li'), a = document.createElement('a'), n = document.createElement('span');
        a.href = y.x.href; n.textContent = y.x.num; a.appendChild(n); a.appendChild(document.createTextNode(y.x.t));
        li.appendChild(a); res.appendChild(li);
      });
      if (!hay.length) { nada.hidden = false; nada.textContent = en ? 'Nothing with that name.' : 'No hay nada con ese nombre.'; }
    }
    if (campo) {
      if (!/Mac|iP(hone|ad)/.test(navigator.platform || '')) $('kbd', box).textContent = 'Ctrl K';
      campo.addEventListener('input', filtrar);
      box.addEventListener('keydown', function (e) {
        var f = $$('.idx__list a', box).filter(function (a) { return a.offsetParent; }), i = f.indexOf(document.activeElement);
        if (e.key === 'Enter' && document.activeElement === campo) { e.preventDefault(); if (campo.value.trim() && f[0]) f[0].click(); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); if (f[i + 1]) f[i + 1].focus(); }
        else if (e.key === 'ArrowUp' && i >= 0) { e.preventDefault(); (f[i - 1] || campo).focus(); }
      });
      document.addEventListener('keydown', function (e) {
        if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || (e.key || '').toLowerCase() !== 'k') return;
        e.preventDefault();
        if (panel.hidden) abrir(true); else cerrar(true);
      });
    }
    function cerrar(volver) {
      if (panel.hidden) return;
      panel.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      if (lenis) lenis.start();
      if (volver) btn.focus({ preventScroll: true });
    }
    btn.addEventListener('click', function (e) { if (panel.hidden) abrir(e.detail === 0); else cerrar(true); });
    $('.idx__close', box).addEventListener('click', function () { cerrar(true); });
    panel.addEventListener('click', function (e) {
      if (e.target === panel) { cerrar(true); return; }
      if (e.target.closest && e.target.closest('a')) cerrar(false);
    });
    document.addEventListener('keydown', function (e) {
      if (panel.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); cerrar(true); return; }
      if (e.key !== 'Tab') return;
      var f = $$('a, button, input', box).filter(function (x) { return x.offsetParent; }), primero = f[0], ultimo = f[f.length - 1];
      if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
    });
  })();

  // Diagrama de nueve roles
  var orbit = $('.orbit svg');
  var orbitPts = [];
  if (orbit) {
    var gL = $('.orbit__lines', orbit), gN = $('.orbit__nodes', orbit), gS = $('.orbit__signals', orbit);
    for (var k = 0; k < 9; k++) {
      var a = (-90 + k * 40) * Math.PI / 180;
      var x = 200 + Math.cos(a) * 160, y = 200 + Math.sin(a) * 160;
      orbitPts.push({ x: x, y: y });
      var p = document.createElementNS(SVGNS, 'path');
      p.setAttribute('d', 'M' + x.toFixed(1) + ',' + y.toFixed(1) + ' L200,200');
      p.setAttribute('pathLength', '1');
      gL.appendChild(p);
      var ci = document.createElementNS(SVGNS, 'circle');
      ci.setAttribute('cx', x.toFixed(1)); ci.setAttribute('cy', y.toFixed(1)); ci.setAttribute('r', '17');
      gN.appendChild(ci);
      var s = document.createElementNS(SVGNS, 'circle');
      s.setAttribute('r', '3.5'); s.setAttribute('cx', x.toFixed(1)); s.setAttribute('cy', y.toFixed(1));
      s.setAttribute('opacity', '0');
      gS.appendChild(s);
    }
    // los números van después de los círculos para no romper nth-child
    orbitPts.forEach(function (pt, n) {
      var t = document.createElementNS(SVGNS, 'text');
      t.setAttribute('x', pt.x.toFixed(1)); t.setAttribute('y', (pt.y + 3.5).toFixed(1));
      t.textContent = String(n + 1);
      gN.appendChild(t);
    });
  }

  // Campo de puntos de SupplySense: dos grupos (data-groups), cada punto 1,000 procedimientos
  var dots = { progress: 1, canvas: $('.supply__canvas'), seeds: [], a: 0, n: 0 };
  (function () {
    if (!dots.canvas) return;
    var g = (dots.canvas.getAttribute('data-groups') || '0,0').split(',');
    dots.a = +g[0]; dots.n = dots.a + (+g[1] || 0);
    var cut = 0.92 * dots.a / (dots.n || 1), seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (var d = 0; d < dots.n; d++) {
      dots.seeds.push(d < dots.a ? rnd() * cut : cut + 0.04 + rnd() * (0.92 - cut));
    }
  })();
  function drawDots() {
    var cv = dots.canvas; if (!cv) return;
    var r = cv.getBoundingClientRect(); if (!r.width) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    var ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    var pad = 18 * dpr, w = W - pad * 2, h = H - pad * 2, N = dots.n;
    var cols = Math.ceil(Math.sqrt(N * w / h)), rows = Math.ceil(N / cols);
    var cw = w / cols, ch = h / rows, rad = Math.min(cw, ch) * 0.32;
    for (var n = 0; n < N; n++) {
      var t = (dots.progress - dots.seeds[n]) * 9;
      var cx = pad + (n % cols + 0.5) * cw, cy = pad + (Math.floor(n / cols) + 0.5) * ch;
      if (t <= 0) {
        ctx.fillStyle = 'rgba(236,238,230,0.07)';
        ctx.beginPath(); ctx.arc(cx, cy, rad * 0.45, 0, 6.2832); ctx.fill();
        continue;
      }
      var e = t > 1 ? 1 : t;
      ctx.fillStyle = n < dots.a ? '#cfff45' : '#7fd8ff';
      ctx.globalAlpha = 0.25 + e * 0.75;
      ctx.beginPath(); ctx.arc(cx, cy, rad * (0.45 + 0.55 * e) * (t < 1.6 ? 1 + (1.6 - t) * 0.25 * e : 1), 0, 6.2832); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  // Fondo del hero: retícula de puntos con una onda
  var hero = { canvas: $('.hero__canvas'), raf: 0, on: false, mx: -9999, my: -9999 };
  function drawHero(time) {
    var cv = hero.canvas; if (!cv) return;
    var r = cv.getBoundingClientRect(); if (!r.width) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    var ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    var step = (r.width < 700 ? 26 : 34) * dpr, t = time / 1000;
    var mx = hero.mx * dpr, my = hero.my * dpr;
    for (var y = step / 2; y < H; y += step) {
      for (var x = step / 2; x < W; x += step) {
        var wv = Math.sin(x * 0.0042 / dpr * 2 + y * 0.006 / dpr * 2 - t * 0.9) * 0.5 + 0.5;
        var band = Math.pow(wv, 6);
        var dx = x - mx, dy = y - my, dist = Math.sqrt(dx * dx + dy * dy);
        var near = Math.max(0, 1 - dist / (190 * dpr));
        var v = Math.min(1, band + near);
        if (v > 0.35) { ctx.fillStyle = 'rgba(207,255,69,' + (0.2 + v * 0.75).toFixed(3) + ')'; }
        else { ctx.fillStyle = 'rgba(236,238,230,' + (0.07 + v * 0.2).toFixed(3) + ')'; }
        var rad = (1 + v * 2.1) * dpr;
        ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.2832); ctx.fill();
      }
    }
  }
  function heroLoop(time) { if (!hero.on) return; drawHero(time); hero.raf = requestAnimationFrame(heroLoop); }
  function heroStart() { if (hero.on) return; hero.on = true; hero.raf = requestAnimationFrame(heroLoop); }
  function heroStop() { hero.on = false; cancelAnimationFrame(hero.raf); }

  window.addEventListener('resize', function () { drawDots(); if (!hero.on) drawHero(2600); });

  // BeCa: un clic saluda
  var pet = $('.beca__pet');
  function petAnim(name) {
    if (!pet) return;
    pet.removeAttribute('data-anim');
    void pet.offsetWidth;
    pet.setAttribute('data-anim', name);
  }
  if (pet) pet.addEventListener('click', function () { petAnim('greet'); });

  /* ---------- recorrido de color: el fondo pasa del tono de una sección al de la siguiente ----------
     Los tonos viven en el CSS (--bg de cada sección oscura); aquí sólo se mezclan con el scroll.
     Es cambio de color, no de movimiento, así que también corre con movimiento reducido. */
  (function () {
    var root = document.documentElement, secs = $$('main > section:not(.paper):not(.fill)');
    if (!secs.length) return;
    var stops = [], last = '', queued = 0;
    var toRgb = function (v) {
      var m = /#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(v) || /(\d+)\D+(\d+)\D+(\d+)/.exec(v);
      if (!m) return [10, 12, 16];
      return m[0].charAt(0) === '#' ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [+m[1], +m[2], +m[3]];
    };
    secs.forEach(function (s) { stops.push({ el: s, c: toRgb(getComputedStyle(s).getPropertyValue('--bg')), top: 0 }); });
    var measure = function () {
      stops.forEach(function (st) { st.top = st.el.getBoundingClientRect().top + window.scrollY; });
      paint();
    };
    var paint = function () {
      queued = 0;
      var vh = window.innerHeight, y = window.scrollY, c = stops[0].c.slice();
      for (var i = 1; i < stops.length; i++) {
        var p = (y + vh * 0.8 - stops[i].top) / (vh * 0.55);
        if (p <= 0) break;
        p = p >= 1 ? 1 : p * p * (3 - 2 * p);
        for (var k = 0; k < 3; k++) c[k] += (stops[i].c[k] - c[k]) * p;
      }
      var v = 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')';
      if (v !== last) { root.style.setProperty('--tone', v); last = v; }
    };
    root.classList.add('tone-on');
    window.addEventListener('scroll', function () { if (!queued) queued = requestAnimationFrame(paint); }, { passive: true });
    window.addEventListener('resize', measure);
    window.addEventListener('load', measure);
    if (window.ScrollTrigger) window.ScrollTrigger.addEventListener('refresh', measure);
    measure();
  })();

  /* ---------- flecha guía: la flecha de PIVOTEK sale del nombre y recorre la página ----------
     Escritorio: se suelta del nombre, gira hacia abajo y baja por el margen izquierdo dejando una línea.
     Antes de Con Criterio, Legal, Código abierto y Contacto cruza la página a 90° hacia el otro margen, por la
     franja vacía al final de la sección anterior. Al pasar por la etiqueta de cada sección gira para señalarla.
     Sobre fondos claros, la flecha y la línea cambian a tinta.
     Celular: cada etiqueta lleva su flechita que gira al llegar. Movimiento reducido: se queda junto al nombre. */
  (function () {
    var slot = $('.hero__slot'), hero = $('.hero');
    if (!slot || !hero) return;
    var all = $$('main > section, footer.contact');
    var secs = all.filter(function (s) { return s !== hero && $('.eyebrow', s); });
    var eyes = secs.map(function (s) { return $('.eyebrow', s); });
    var isLight = function (s) { return s.classList.contains('fill') || s.classList.contains('paper') || s.classList.contains('contact'); };
    eyes.forEach(function (e) { e.classList.add('has-arrow'); });
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('is-on', e.isIntersecting); }); }, { rootMargin: '-35% 0px -45% 0px' });
      eyes.forEach(function (e) { io.observe(e); });
    }
    if (reduceMQ.matches) { slot.classList.add('is-static'); return; }

    var CROSS = ['concriterio', 'legal', 'codigo', 'contacto'];   /* la línea cruza antes de estas secciones */
    var CW = 0.32, LAG = 0.55;   /* recorrido del cruce y recuperación, en pantallas de scroll */

    var guide = document.createElement('div'); guide.className = 'guide'; guide.setAttribute('aria-hidden', 'true');
    guide.appendChild(document.createElement('i'));
    /* la línea: un trazo base tenue y el avance encima; cada uno dos veces, recortado a fondos oscuros o claros */
    var svg = document.createElementNS(SVGNS, 'svg'), defs = document.createElementNS(SVGNS, 'defs');
    svg.setAttribute('class', 'path'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    svg.appendChild(defs);
    var clips = {}, bases = [], progs = [];
    ['dark', 'light'].forEach(function (k) {
      var cp = document.createElementNS(SVGNS, 'clipPath'); cp.setAttribute('id', 'guia-' + k); defs.appendChild(cp); clips[k] = cp;
      var g = document.createElementNS(SVGNS, 'g'); g.setAttribute('clip-path', 'url(#guia-' + k + ')');
      var pb = document.createElementNS(SVGNS, 'path'), pp = document.createElementNS(SVGNS, 'path');
      pb.setAttribute('class', 'p-base p-' + k); pp.setAttribute('class', 'p-prog p-' + k);
      g.appendChild(pb); g.appendChild(pp); svg.appendChild(g); bases.push(pb); progs.push(pp);
    });
    var ticks = eyes.map(function () { var t = document.createElement('i'); t.className = 'tick'; t.setAttribute('aria-hidden', 'true'); return t; });
    document.body.appendChild(svg);
    ticks.forEach(function (t) { document.body.appendChild(t); });
    document.body.appendChild(guide);

    var deskMQ = window.matchMedia('(min-width: 900px)'), W1 = 22, rot = 0, curX = null, curY = null;
    var xL = 40, xR = 1400, docTop = 0, docEnd = 0, heroH = 1, vhM = 800, ready = false, slotR = null;
    var eyeY = [], eyeX = [], bands = [], cross = [], pts = [], segLen = [], total = 1, lastProg = -1, lastE = -1;
    var lerp = function (a, b, t) { return a + (b - a) * t; };
    function sideAt(y) { var side = 0; for (var i = 0; i < cross.length; i++) if (y > cross[i].y) side = 1 - side; return side ? xR : xL; }
    function lightAt(y) { for (var i = 0; i < bands.length; i++) if (bands[i].a <= y && bands[i].b > y) return bands[i].light; return false; }
    function measure() {
      if (!deskMQ.matches) return;
      var y0 = window.scrollY, vh = window.innerHeight, W = document.documentElement.clientWidth;
      var wrap = $('.wrap', hero).getBoundingClientRect();
      vhM = vh; xL = Math.max(16, wrap.left / 2); xR = W - xL;
      heroH = hero.offsetHeight;
      docTop = heroH * 0.6 + vh * 0.5;
      eyes.forEach(function (e, i) { var r = e.getBoundingClientRect(); eyeY[i] = r.top + y0 + r.height / 2; });
      docEnd = eyeY[eyeY.length - 1];
      bands = all.map(function (s) { var r = s.getBoundingClientRect(); return { a: r.top + y0, b: r.bottom + y0, light: isLight(s) }; });
      /* cada cruce va a media altura entre el final del contenido de la sección anterior y el inicio de la marcada */
      cross = [];
      all.forEach(function (s, i) {
        if (!i || CROSS.indexOf(s.id) < 0) return;
        var top = bands[i].a, bot = 0;
        Array.prototype.forEach.call(all[i - 1].children, function (c) { bot = Math.max(bot, c.getBoundingClientRect().bottom + y0); });
        if (!bot || bot > top) bot = top - 96;
        var cy = Math.round((bot + top) / 2);
        /* si la sección anterior no deja franja vacía (termina con una cinta), el cruce va en el margen superior de la marcada */
        if (top - bot < 48) {
          var first = s.firstElementChild ? s.firstElementChild.getBoundingClientRect().top + y0 : top + 96;
          cy = Math.round(top + Math.max(24, (first - top) / 2));
        }
        if (cy > docTop && cy < docEnd) cross.push({ y: cy });
      });
      pts = [[xL, docTop]];
      var side = 0;
      cross.forEach(function (c) {
        c.xa = side ? xR : xL; c.xb = side ? xL : xR; c.dir = side ? -1 : 1;
        pts.push([c.xa, c.y], [c.xb, c.y]);
        side = 1 - side;
      });
      pts.push([side ? xR : xL, docEnd]);
      segLen = []; total = 0;
      for (var k = 1; k < pts.length; k++) { var l = Math.abs(pts[k][0] - pts[k - 1][0]) + Math.abs(pts[k][1] - pts[k - 1][1]); segLen.push(l); total += l; }
      var d = 'M' + pts.map(function (q) { return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(' L');
      var H = Math.ceil(docEnd + 40);
      svg.setAttribute('width', W); svg.setAttribute('height', H);
      svg.style.width = W + 'px'; svg.style.height = H + 'px';
      bases.concat(progs).forEach(function (q) { q.setAttribute('d', d); });
      progs.forEach(function (q) { q.style.strokeDasharray = total + ' ' + total; });
      lastProg = -1;
      /* recortes: las franjas claras van en tinta; todo lo demás, en lima */
      var light = bands.filter(function (bd) { return bd.light; }).sort(function (m, n) { return m.a - n.a; }), dark = [], from = 0;
      light.forEach(function (bd) { if (bd.a > from) dark.push({ a: from, b: bd.a }); from = Math.max(from, bd.b); });
      if (from < H) dark.push({ a: from, b: H });
      [['light', light], ['dark', dark]].forEach(function (pair) {
        var cp = clips[pair[0]];
        while (cp.firstChild) cp.removeChild(cp.firstChild);
        pair[1].forEach(function (bd) {
          var r = document.createElementNS(SVGNS, 'rect');
          r.setAttribute('x', 0); r.setAttribute('y', bd.a); r.setAttribute('width', W); r.setAttribute('height', Math.max(0, bd.b - bd.a));
          cp.appendChild(r);
        });
      });
      /* puntos: del lado por donde va la línea a esa altura */
      eyes.forEach(function (e, i) {
        eyeX[i] = sideAt(eyeY[i]);
        ticks[i].style.left = eyeX[i] + 'px';
        ticks[i].style.top = eyeY[i] + 'px';
        ticks[i].classList.toggle('on-light', lightAt(eyeY[i]));
      });
      ready = true;
      document.documentElement.classList.add('guide-on');
    }
    /* posición de la flecha en el documento según el scroll: baja, cruza y vuelve a bajar */
    function place(s) {
      var lag = 0, from = -1e9, i;
      for (i = 0; i < cross.length; i++) {
        var c = cross[i], end = c.y + CW * vhM;
        if (s < c.y) break;
        if (s <= end) { var t = (s - c.y) / (CW * vhM); t = t * t * (3 - 2 * t); return { x: c.xa + (c.xb - c.xa) * t, y: c.y, dir: c.dir }; }
        from = c.y;
        var rec = (s - end) / (LAG * vhM);
        lag = rec >= 1 ? 0 : CW * vhM * (1 - rec);
      }
      var y = Math.min(docEnd, s - lag);
      return { x: sideAt(y), y: y, dir: 0, from: from, to: i < cross.length ? cross[i].y : docEnd };
    }
    /* cuánto de la línea va recorrido hasta un punto que está sobre ella */
    function progressAt(x, y) {
      var acc = 0;
      for (var k = 1; k < pts.length; k++) {
        var a = pts[k - 1], b = pts[k];
        if (a[1] === b[1]) { if (Math.abs(y - a[1]) < 0.5 && (x - a[0]) * (x - b[0]) <= 0) return acc + Math.abs(x - a[0]); }
        else if (Math.abs(x - a[0]) < 0.5 && y >= Math.min(a[1], b[1]) - 0.5 && y <= Math.max(a[1], b[1]) + 0.5) return acc + Math.abs(y - a[1]);
        acc += segLen[k - 1];
      }
      return y < docTop ? 0 : total;
    }
    function frame() {
      requestAnimationFrame(frame);
      if (!ready || !deskMQ.matches) return;
      var vh = window.innerHeight, y = window.scrollY, center = vh * 0.5;
      var p = Math.max(0, Math.min(1, y / (heroH * 0.6))), e = p * p * (3 - 2 * p);
      /* sólo se lee el hueco del nombre mientras la flecha sigue en la portada */
      if (e < 1 || !slotR) slotR = slot.getBoundingClientRect();
      var s = slotR;
      var st = place(y + center), vx = st.x, vy = st.y - y, point = false;
      if (!st.dir) {
        for (var i = 0; i < eyes.length; i++) {
          if (eyeX[i] !== vx) continue;
          var cy = eyeY[i] - y;
          if (Math.abs(cy - vy) < vh * 0.12) { vy = cy; point = true; }
        }
      }
      for (var j = 0; j < ticks.length; j++) ticks[j].classList.toggle('is-on', eyeY[j] < st.y + 2);
      curX = curX === null ? vx : lerp(curX, vx, 0.25);
      curY = curY === null ? vy : lerp(curY, vy, 0.2);
      var w = lerp(s.width, W1, e), h = w * 171 / 154;
      var x = lerp(s.left + s.width / 2, curX, e), yy = lerp(s.top + s.height / 2, curY, e);
      var want = st.dir ? (st.dir > 0 ? -180 : 0) : (point ? (vx > xL ? 0 : -180) : -90);
      rot = e < 1 ? -90 * e : lerp(rot, want, 0.16);
      guide.style.width = w + 'px';
      guide.style.height = h + 'px';
      guide.style.transform = 'translate3d(' + (x - w / 2).toFixed(1) + 'px,' + (yy - h / 2).toFixed(1) + 'px,0) rotate(' + rot.toFixed(1) + 'deg)';
      guide.style.color = e < 0.5 ? 'var(--fg)' : (lightAt(y + curY) ? 'var(--ink)' : 'var(--lime)');
      /* la línea llega hasta la flecha: en bajada sigue su altura suavizada, sin salirse del tramo */
      var prog = st.dir ? progressAt(st.x, st.y) : progressAt(st.x, Math.max(st.from, Math.min(st.to, y + curY)));
      if (Math.abs(prog - lastProg) > 0.3) {
        lastProg = prog;
        for (var q = 0; q < progs.length; q++) progs[q].style.strokeDashoffset = (total - prog).toFixed(1);
      }
      if (e !== lastE) {
        lastE = e;
        svg.style.opacity = e;
        for (var k = 0; k < ticks.length; k++) ticks[k].style.opacity = e;
      }
    }
    window.addEventListener('resize', measure);
    if (window.ScrollTrigger) window.ScrollTrigger.addEventListener('refresh', measure);
    /* si la página cambia de alto después de medir (textos o imágenes que se acomodan), se vuelve a medir */
    var reT = 0;
    if ('ResizeObserver' in window) new ResizeObserver(function () { if (!ready) return; clearTimeout(reT); reT = setTimeout(measure, 150); }).observe(document.body);
    /* se arma cuando la página ya cargó y el navegador está libre, para no competir con la carga */
    var start = function () { (window.requestIdleCallback || function (f) { setTimeout(f, 200); })(function () { measure(); requestAnimationFrame(frame); }, { timeout: 1500 }); };
    if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
  })();

  /* ---------- sin GSAP o con movimiento reducido: todo estático ---------- */
  var hasGSAP = !!(window.gsap && window.ScrollTrigger);
  drawDots();
  drawHero(2600);
  if (!hasGSAP) return;

  var gsap = window.gsap, ScrollTrigger = window.ScrollTrigger;
  gsap.registerPlugin(ScrollTrigger);
  /* GSAP 3.13: SplitText (renglones y letras con máscara) y ScrambleText (texto que se descifra) */
  var Split = window.SplitText || null, canScramble = !!window.ScrambleTextPlugin;
  if (Split) gsap.registerPlugin(Split);
  if (canScramble) gsap.registerPlugin(window.ScrambleTextPlugin);
  var SCRAMBLE = '●○•·';

  /* ---------- divisiones de texto (una sola vez) ---------- */
  function splitWords(el) {
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (n) {
      var f = document.createDocumentFragment();
      n.nodeValue.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { f.appendChild(document.createTextNode(' ')); return; }
        var sp = document.createElement('span'); sp.className = 'w'; sp.textContent = part; f.appendChild(sp);
      });
      n.parentNode.replaceChild(f, n);
    });
    return $$('.w', el);
  }
  function splitChars(el) {
    var txt = el.textContent; el.textContent = '';
    txt.split('').forEach(function (chr) {
      var sp = document.createElement('span'); sp.className = 'ch';
      sp.textContent = chr === ' ' ? ' ' : chr; el.appendChild(sp);
    });
    return $$('.ch', el);
  }

  var lenis = null;
  if (!reduceMQ.matches && window.Lenis) {
    lenis = new window.Lenis({ duration: 1.15, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
    document.addEventListener('click', function (ev) {
      var a = ev.target.closest ? ev.target.closest('a[href^="#"]') : null;
      if (!a) return;
      var target = document.getElementById(a.getAttribute('href').slice(1));
      if (!target) return;
      ev.preventDefault();
      /* un repositorio se deja a media pantalla; una sección, arriba */
      var repo = target.classList.contains('repo');
      lenis.scrollTo(target, { offset: repo ? -(window.innerHeight - target.offsetHeight) / 2 : 0, duration: 1.4 });
      history.replaceState(null, '', a.getAttribute('href'));
    });
  }

  var fmt = function (v) { return Math.round(v).toLocaleString('en-US'); };
  var mm = gsap.matchMedia();

  mm.add({
    desk: '(min-width: 900px)',
    mobile: '(max-width: 899.98px)',
    reduce: '(prefers-reduced-motion: reduce)'
  }, function (ctx) {
    var desk = ctx.conditions.desk, reduce = ctx.conditions.reduce;
    if (reduce) { heroStop(); dots.progress = 1; drawDots(); drawHero(2600); return; }

    var undo = [];
    /* Animaciones de una sola vez. No usan `once: true` de ScrollTrigger: ese modo borra el disparador
       en cuanto se cumple, y si eso pasa mientras ScrollTrigger recalcula todo (al cambiar de escritorio
       a celular, o al girar una tableta, con la página ya bajada) le mueve la lista que está recorriendo
       y truena con "Cannot read properties of undefined (reading 'pin')". Aquí la animación se reproduce
       una vez y el disparador se queda quieto hasta que matchMedia lo limpia. */
    var once = function (trigger, start) { return { trigger: trigger, start: start || 'top 86%', toggleActions: 'play none none none' }; };
    var onEnterOnce = function (trigger, start, fn) {
      var done = false;
      return ScrollTrigger.create({ trigger: trigger, start: start, onEnter: function () { if (done) return; done = true; fn(); } });
    };

    /* barra de progreso y encabezado */
    gsap.to('.progress', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });
    var top = $('.top');
    ScrollTrigger.create({
      start: 200, end: 'max',
      /* en celular la barra no se esconde: el Índice queda siempre a la mano */
      onUpdate: function (self) { top.classList.toggle('is-hidden', desk && self.direction === 1 && self.scroll() > 400); }
    });
    undo.push(function () { top.classList.remove('is-hidden'); });

    /* 1. HERO: letras que suben + líneas que se separan con el scroll */
    var lines = $$('.hero__line'), glyphs = $$('.hero__svg .g');
    var intro = gsap.timeline({ defaults: { ease: 'power4.out' } });
    /* cada letra del nombre (trazos de Neue Haas) sube desde abajo de su renglón */
    if (glyphs.length) intro.from(glyphs, { y: 1100, duration: 1.1, stagger: 0.028 }, 0.1);
    else {
      lines.forEach(function (l) { if (!l.querySelector('.ch')) splitChars(l); });
      intro.from('.hero__line .ch', { yPercent: 115, duration: 1.1, stagger: 0.028 }, 0.1);
    }
    intro
      .from('.hero__eyebrow', { opacity: 0, y: 14, duration: 0.8 }, 0.2)
      /* sin opacity: el texto del hero se pinta desde el primer cuadro (LCP) y sólo se acomoda */
      .from('.hero__row > *', { y: 22, duration: 1, stagger: 0.08 }, 0.15)
      .from('.hero__chips li', { y: 12, scale: 0.95, duration: 0.7, stagger: 0.04 }, 0.3);
    lines.forEach(function (l) {
      gsap.to(l, { xPercent: (l.dataset.dir === '1' ? 1 : -1) * (desk ? 16 : 8), ease: 'none',
        scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    });
    gsap.to('.hero__canvas', { yPercent: 22, scale: 1.12, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    ScrollTrigger.create({ trigger: '.hero', start: 'top bottom', end: 'bottom top',
      onToggle: function (self) { if (self.isActive) heroStart(); else heroStop(); } });
    heroStart();
    var onMove = function (ev) { var r = hero.canvas.getBoundingClientRect(); hero.mx = ev.clientX - r.left; hero.my = ev.clientY - r.top; };
    window.addEventListener('pointermove', onMove, { passive: true });
    undo.push(function () { window.removeEventListener('pointermove', onMove); heroStop(); });

    /* 2. MANIFIESTO: texto que se revela palabra por palabra. Cada palabra entra con un color de la
       paleta según su lugar en la frase (cian, lima, ámbar, coral) y vuelve al color del texto cuando
       pasa la ola; al final del recorrido queda todo en el color normal (pedido de BEG). */
    var mtext = $('.manifesto__text');
    var words = $$('.w', mtext); if (!words.length) words = splitWords(mtext);
    var mbase = getComputedStyle(mtext).color;
    var mola = gsap.utils.interpolate(['#7fd8ff', '#cfff45', '#ffb648', '#ff5d47']);
    var mtl = gsap.timeline({ scrollTrigger: { trigger: mtext, start: 'top 80%', end: 'bottom 45%', scrub: 0.5 } });
    words.forEach(function (w, i) {
      var t = i * 0.1, c = mola(words.length > 1 ? i / (words.length - 1) : 0);
      mtl.fromTo(w, { opacity: 0.12, color: mbase }, { opacity: 1, color: c, ease: 'none', duration: 0.3 }, t)
        .to(w, { color: mbase, ease: 'power1.in', duration: 0.7 }, t + 0.7);
    });

    /* 2b. ESTE SOY YO: la foto se abre desde un recuadro hasta llenar la pantalla */
    if ($('.yo')) {
      if (desk) {
        gsap.timeline({ scrollTrigger: { trigger: '.yo', start: 'top top', end: '+=150%', scrub: 0.6, pin: '.yo__pin', anticipatePin: 1 } })
          .fromTo('.yo__frame', { clipPath: 'inset(24% 37% 24% 37% round 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none', duration: 1 }, 0)
          .fromTo('.yo__img', { scale: 1.4 }, { scale: 1, ease: 'none', duration: 1 }, 0)
          .from('.yo__txt > *', { y: 44, opacity: 0, ease: 'power2.out', duration: 0.3, stagger: 0.08 }, 0.62);
      } else {
        gsap.fromTo('.yo__frame', { clipPath: 'inset(20% 14% 20% 14% round 18px)' }, { clipPath: 'inset(0% 0% 0% 0% round 18px)', ease: 'none',
          scrollTrigger: { trigger: '.yo__frame', start: 'top 92%', end: 'center 55%', scrub: 0.6 } });
        gsap.fromTo('.yo__img', { scale: 1.3 }, { scale: 1, ease: 'none',
          scrollTrigger: { trigger: '.yo__frame', start: 'top bottom', end: 'bottom top', scrub: true } });
        gsap.from('.yo__txt > *', { y: 28, opacity: 0, duration: 0.7, ease: 'power3.out', stagger: 0.08, scrollTrigger: once('.yo__txt') });
      }
    }

    /* 2c. PIVOTEK (va después de ESTE SOY YO; los pines se crean en el orden de la página): la P aparece, la flecha hace el giro y el nombre se parte en pivot + tek */
    if ($('.pvk')) {
      if (desk) {
        /* la P se arma mientras la sección sube y la palabra ya está, apagada: al fijarse nunca hay pantalla negra */
        gsap.fromTo('.pvk__p', { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none',
          scrollTrigger: { trigger: '.pvk', start: 'top 70%', end: 'top 8%', scrub: 0.4 } });
        gsap.timeline({ scrollTrigger: { trigger: '.pvk', start: 'top top', end: '+=140%', scrub: 0.6, pin: '.pvk__pin', anticipatePin: 1 } })
          .fromTo('.pvk__arrow', { x: 240, rotation: 180, opacity: 0 }, { x: 0, rotation: 0, opacity: 1, ease: 'power2.inOut', duration: 0.42 }, 0)
          .fromTo('.pvk__pivo', { opacity: 0.16 }, { opacity: 1, ease: 'none', duration: 0.14 }, 0.3)
          .fromTo('.pvk__t', { opacity: 0.16 }, { opacity: 1, ease: 'none', duration: 0.12 }, 0.38)
          .fromTo('.pvk__ek', { opacity: 0.16 }, { opacity: 1, ease: 'none', duration: 0.14 }, 0.44)
          .from('.pvk__def--pivot', { y: 40, opacity: 0, ease: 'power2.out', duration: 0.16 }, 0.54)
          .from('.pvk__def--tek', { y: 40, opacity: 0, ease: 'power2.out', duration: 0.16 }, 0.62)
          .from('.pvk__why', { y: 34, opacity: 0, ease: 'power2.out', duration: 0.14 }, 0.72)
          .from('.pvk__logo', { y: 30, opacity: 0, ease: 'power2.out', duration: 0.12 }, 0.82);
      } else {
        gsap.fromTo('.pvk__p', { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.9, ease: 'power3.out', scrollTrigger: once('.pvk__iso') });
        gsap.fromTo('.pvk__arrow', { x: 110, rotation: 180, opacity: 0 }, { x: 0, rotation: 0, opacity: 1, duration: 1.1, delay: 0.35, ease: 'back.out(1.4)', scrollTrigger: once('.pvk__iso') });
        gsap.from(['.pvk__word', '.pvk__def--pivot', '.pvk__def--tek', '.pvk__why', '.pvk__logo'], { y: 30, opacity: 0, duration: 0.7, stagger: 0.12, ease: 'power3.out', scrollTrigger: once('.pvk__copy') });
      }
    }

    /* genéricos: títulos, bloques y grupos.
       Títulos (h2) y párrafos de entrada (.lead): cada renglón sale desde su máscara, uno tras otro;
       al terminar se deshace la división y queda el texto original. Lo demás sube y aparece. */
    $$('[data-reveal]').forEach(function (el) {
      var isH = el.tagName === 'H2', isLead = el.classList.contains('lead');
      if (Split && (isH || isLead)) {
        /* la división se arma justo antes de que el texto llegue a la pantalla, no al cargar la página;
           aria: 'none' porque aria-label no se permite en <p> y el texto dividido sigue siendo texto */
        onEnterOnce(el, 'top 115%', function () {
          ctx.add(function () {
            Split.create(el, { type: 'lines', mask: 'lines', linesClass: 'sl', aria: 'none', autoSplit: true, onSplit: function (self) {
              if (el.dataset.splitDone) { self.revert(); return; }
              return gsap.from(self.lines, {
                yPercent: isH ? 135 : 125, opacity: isH ? 1 : 0, duration: isH ? 1.1 : 0.8, stagger: isH ? 0.1 : 0.06, ease: 'power4.out',
                scrollTrigger: once(el, 'top 90%'),
                onComplete: function () { el.dataset.splitDone = '1'; self.revert(); }
              });
            } });
          });
        });
        undo.push(function () { delete el.dataset.splitDone; });
        return;
      }
      gsap.from(el, { y: 46, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: once(el, 'top 90%') });
    });

    /* etiquetas de sección (.eyebrow): se descifran letra por letra al entrar.
       Se respeta su alto mientras están vacías para que nada brinque. */
    if (canScramble) $$('.eyebrow').forEach(function (el) {
      if (el.classList.contains('hero__eyebrow') || el.children.length) return;
      var txt = el.textContent;
      onEnterOnce(el, 'top 96%', function () {
        ctx.add(function () {
          el.style.minHeight = el.offsetHeight + 'px';
          el.textContent = '';
          gsap.to(el, { duration: Math.min(1.4, 0.5 + txt.length * 0.022), ease: 'none',
            scrambleText: { text: txt, chars: SCRAMBLE, speed: 0.6 },
            onComplete: function () { el.style.minHeight = ''; } });
        });
      });
      undo.push(function () { el.textContent = txt; el.style.minHeight = ''; });
    });
    $$('[data-stagger]').forEach(function (el) {
      gsap.from(el.children, { y: 28, opacity: 0, duration: 0.7, ease: 'power3.out', stagger: 0.07, scrollTrigger: once(el) });
    });

    /* logos de las universidades: barrido con línea lima ligado al scroll (escalonado en escritorio) */
    $$('.acad__logo').forEach(function (el, i) {
      var off = desk ? i * 6 : 0;
      gsap.timeline({ scrollTrigger: { trigger: el, start: 'top ' + (88 - off) + '%', end: 'top ' + (56 - off) + '%', scrub: 0.6 } })
        .fromTo(el, { '--scan': '0%' }, { '--scan': '100%', ease: 'none', duration: 1 }, 0)
        .fromTo(el, { '--scan-o': 0 }, { '--scan-o': 1, ease: 'none', duration: 0.08 }, 0)
        .to(el, { '--scan-o': 0, ease: 'none', duration: 0.12 }, 0.88)
        .fromTo($('img', el), { filter: 'blur(6px)', scale: 1.05, transformOrigin: '0% 50%' }, { filter: 'blur(0px)', scale: 1, ease: 'power1.out', duration: 1 }, 0);
    });

    /* contadores */
    $$('[data-count]').forEach(function (el) {
      var end = +el.dataset.count, o = { v: 0 }, final = el.textContent;
      if (end < 3) return;
      el.textContent = '0';
      gsap.to(o, { v: end, duration: end > 5000 ? 2.4 : 1.6, ease: 'power2.out',
        onUpdate: function () { el.textContent = fmt(o.v); },
        scrollTrigger: once(el, 'top 92%') });
      undo.push(function () { el.textContent = final; });
    });

    /* 3. CIFRAS: celdas que entran en cascada */
    gsap.from('.fig', { opacity: 0, y: 50, duration: 0.9, ease: 'power3.out', stagger: 0.08, scrollTrigger: once('.figures__grid', 'top 82%') });

    /* marquesinas que reaccionan a la velocidad del scroll */
    var mTweens = [];
    $$('.marquee').forEach(function (m) {
      var inner = $('.marquee__inner', m);
      if (!m.classList.contains('is-live')) {
        $$('li', inner).forEach(function (li) { var cl = li.cloneNode(true); cl.setAttribute('aria-hidden', 'true'); cl.classList.add('is-clone'); inner.appendChild(cl); });
      }
      m.classList.add('is-live');
      var back = m.dataset.dir === '-1';
      mTweens.push(gsap.fromTo(inner, { xPercent: back ? -50 : 0 }, { xPercent: back ? 0 : -50, duration: 46, ease: 'none', repeat: -1 }));
      undo.push(function () { m.classList.remove('is-live'); $$('.is-clone', inner).forEach(function (n) { n.remove(); }); });
    });
    var skew = gsap.quickTo('.marquee__inner', 'skewX', { duration: 0.4, ease: 'power3.out' });
    ScrollTrigger.create({ start: 0, end: 'max', onUpdate: function (self) {
      var v = gsap.utils.clamp(-8, 8, self.getVelocity() / 260);
      mTweens.forEach(function (tw) {
        gsap.to(tw, { timeScale: 1 + Math.abs(v) * 1.4, duration: 0.25, overwrite: true });
        gsap.to(tw, { timeScale: 1, duration: 1.2, delay: 0.3 });
      });
      skew(v * -1.6);
      gsap.delayedCall(0.35, function () { skew(0); });
    } });

    /* 4. MAPA: las tarjetas entran en orden, renglón por renglón */
    if (desk) gsap.from('.skill', { y: 44, opacity: 0, duration: 0.7, ease: 'power3.out', stagger: 0.045, scrollTrigger: once('.skills-grid', 'top 84%') });
    else $$('.skill').forEach(function (el) { gsap.from(el, { y: 26, opacity: 0, duration: 0.6, ease: 'power3.out', scrollTrigger: once(el, 'top 94%') }); });

    /* LUZ EN LAS FICHAS: el borde se ilumina donde está el cursor (sólo con mouse) */
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      var luz = null, luzRaf = 0;
      var onLuz = function (ev) {
        luz = ev;
        if (luzRaf) return;
        luzRaf = requestAnimationFrame(function () {
          luzRaf = 0;
          var c = luz.target.closest ? luz.target.closest('.skill, .repo, .busca__fin') : null;
          if (!c) return;
          var q = c.getBoundingClientRect();
          c.style.setProperty('--lx', (luz.clientX - q.left).toFixed(0) + 'px');
          c.style.setProperty('--ly', (luz.clientY - q.top).toFixed(0) + 'px');
        });
      };
      document.addEventListener('pointermove', onLuz, { passive: true });
      undo.push(function () { document.removeEventListener('pointermove', onLuz); });
    }

    /* DESTACADOS: los cuatro carteles suben y se acomodan uno tras otro (en celular van en carrusel, sin entrada) */
    if (desk) gsap.from('.carteles li', { y: 110, rotation: function (i) { return [-6, 5, -4, 6][i % 4]; }, duration: 1.1, stagger: 0.09,
      ease: 'power3.out', scrollTrigger: once('.carteles', 'top 88%') });

    /* 5. CON CRITERIO: cifras que entran */
    gsap.from('.cc__stats li', { opacity: 0, y: 40, duration: 0.8, stagger: 0.1, ease: 'power3.out', scrollTrigger: once('.cc__stats') });

    /* 6. RAG: línea que avanza y etapas que se encienden */
    var stages = $('.rag__stages');
    stages.classList.add('is-live');
    undo.push(function () { stages.classList.remove('is-live'); $$('.stage').forEach(function (s) { s.classList.remove('is-on'); }); });
    gsap.fromTo('.rag__line', { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: stages, start: 'top 62%', end: 'bottom 62%', scrub: 0.4 } });
    $$('.stage').forEach(function (st) {
      ScrollTrigger.create({ trigger: st, start: 'top 62%',
        onEnter: function () { st.classList.add('is-on'); },
        onLeaveBack: function () { st.classList.remove('is-on'); } });
    });
    gsap.from('.cells i', { scale: 0, opacity: 0, duration: 0.35, ease: 'back.out(2)', stagger: { amount: 1.3 }, scrollTrigger: once('.cells', 'top 88%') });

    /* 7. SUPPLYSENSE: campo de puntos ligado al scroll */
    dots.progress = 0; drawDots();
    gsap.to(dots, { progress: 1, ease: 'none', onUpdate: drawDots,
      scrollTrigger: { trigger: dots.canvas, start: 'top 85%', end: 'bottom 55%', scrub: 0.6 } });
    undo.push(function () { dots.progress = 1; drawDots(); });

    /* 8. CIERRE: 20 bloques, carriles paralelos, scroll horizontal y compuerta */
    gsap.from('.b', { rotationX: -92, opacity: 0, duration: 0.6, ease: 'back.out(1.6)', stagger: 0.045, scrollTrigger: once('.tally__blocks', 'top 84%') });
    gsap.fromTo('.lanes__svg', { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', ease: 'none',
      scrollTrigger: { trigger: '.lanes', start: 'top 78%', end: 'top 38%', scrub: 0.5 } });
    gsap.from('.lanes__to li', { opacity: 0, x: -24, stagger: 0.12, ease: 'power2.out',
      scrollTrigger: { trigger: '.lanes', start: 'top 60%', end: 'top 30%', scrub: 0.5 } });

    if (desk) {
      var hs = $('.hscroll'), track = $('.hscroll__track');
      hs.classList.add('is-h');
      undo.push(function () { hs.classList.remove('is-h'); });
      var dist = function () { return Math.max(0, track.scrollWidth - window.innerWidth); };
      var hTween = gsap.to(track, { x: function () { return -dist(); }, ease: 'none',
        scrollTrigger: { trigger: hs, start: 'top top', end: function () { return '+=' + dist(); }, pin: true, scrub: 0.6, invalidateOnRefresh: true, anticipatePin: 1 } });
      $$('.piece').forEach(function (pc) {
        gsap.from($('.piece__n', pc), { yPercent: 60, opacity: 0, ease: 'power2.out',
          scrollTrigger: { trigger: pc, containerAnimation: hTween, start: 'left 96%', end: 'left 62%', scrub: true } });
      });
    } else {
      gsap.from('.piece', { opacity: 0, y: 40, duration: 0.7, stagger: 0.06, ease: 'power3.out', scrollTrigger: once('.hscroll__track') });
    }

    var gate = gsap.timeline({ scrollTrigger: { trigger: '.gate', start: 'top 72%', end: 'top 18%', scrub: 0.5 } });
    gate.from('.gate__light i', { backgroundColor: '#2c313d', boxShadow: '0 0 0px rgba(207,255,69,0)', duration: 0.4, stagger: 0.5 })
      .from('.gate__arm', { rotation: 0, duration: 1.4, ease: 'power2.inOut' }, '>-0.1')
      .from('.gate__result', { opacity: 0, x: -20, duration: 0.6 }, '>-0.5');

    /* 9. DOF: nodos del flujo que se activan en secuencia */
    var nodes = $$('.node');
    var flow = gsap.timeline({ scrollTrigger: { trigger: '.flow', start: desk ? 'top 75%' : 'top 70%', end: desk ? 'top 25%' : 'bottom 60%', scrub: 0.5 } });
    flow.fromTo('.flow__line i', desk ? { scaleX: 0 } : { scaleY: 0 }, desk ? { scaleX: 1, ease: 'none', duration: nodes.length } : { scaleY: 1, ease: 'none', duration: nodes.length }, 0);
    nodes.forEach(function (nd, n) {
      flow.from(nd, { opacity: 0.18, duration: 0.5 }, n * 0.95)
        .from($('.node__ico', nd), { scale: 0.6, rotation: -20, duration: 0.6, ease: 'back.out(2.2)' }, n * 0.95);
    });

    /* 10. LEGAL: filas con barrido */
    gsap.from('.legal__gen > div', { opacity: 0, x: 60, duration: 0.8, ease: 'power3.out', stagger: 0.1, scrollTrigger: once('.legal__gen', 'top 80%') });

    /* 11. ESTUDIO: parallax de sitios */
    if (desk) {
      $$('.site').forEach(function (st) {
        var sp = parseFloat(st.dataset.speed || 0);
        gsap.fromTo(st, { y: sp * 90 }, { y: sp * -90, ease: 'none', scrollTrigger: { trigger: st, start: 'top bottom', end: 'bottom top', scrub: true } });
      });
    }
    gsap.from('.site__bar', { scaleX: 0, transformOrigin: '0 50%', duration: 0.9, ease: 'power3.out', stagger: 0.12, scrollTrigger: once('.sites') });

    /* 12. CONECTORES: barras que crecen */
    gsap.from('.bar__fill', { scaleX: 0, duration: 1.5, ease: 'power3.out', stagger: 0.15, scrollTrigger: once('.bars', 'top 80%') });

    /* 12b. CÓDIGO ABIERTO: se teclea el comando; cada bloque entra en cascada y su CI pasa de ámbar a verde
       (en celular, tarjeta por tarjeta) */
    if ($('.oss')) {
      var ossType = $('.oss__type');
      var ossChars = $('.ch', ossType) ? $$('.ch', ossType) : splitChars(ossType);
      var ossTl = gsap.timeline({ scrollTrigger: once('.oss__term', 'top 84%') })
        .fromTo(ossChars, { opacity: 0 }, { opacity: 1, duration: 0.01, stagger: 0.045, ease: 'none' }, 0);
      var ossOut = $('.oss__out');
      if (canScramble && ossOut) {
        var ossTxt = ossOut.textContent;
        ossOut.style.minHeight = ossOut.offsetHeight + 'px';
        ossOut.textContent = '';
        ossTl.to(ossOut, { duration: 1, ease: 'none', scrambleText: { text: ossTxt, chars: SCRAMBLE, speed: 0.6 } }, '+=0.15');
        undo.push(function () { ossOut.textContent = ossTxt; ossOut.style.minHeight = ''; });
      } else {
        ossTl.fromTo('.oss__out', { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' }, '+=0.15');
      }
      var ossRun = function (items, trigger, head) {
        var step = desk ? 0.09 : 0.06, at = head ? 0.2 : 0;
        var gt = gsap.timeline({ scrollTrigger: once(trigger, desk ? 'top 80%' : 'top 88%') });
        if (head) gt.fromTo(head, { opacity: 0, x: -24 }, { opacity: 1, x: 0, duration: 0.6, ease: 'power3.out' }, 0);
        if (!items.length) return;
        gt.fromTo(items, { opacity: 0, y: 46, rotationX: desk ? -14 : 0, transformOrigin: '50% 0%' },
          { opacity: 1, y: 0, rotationX: 0, duration: 0.75, stagger: step, ease: 'power3.out' }, at);
        items.forEach(function (item, idx) {
          var ci = $('.repo__ci', item);
          if (!ci) return;
          var b = $('b', ci), n = +(b.dataset.n || 0), o = { v: 0 };
          var start = at + idx * step + 0.25, run = 0.9 + ((idx * 37) % 5) * 0.16;
          ci.classList.add('is-run');
          if (n) {
            b.textContent = '0';
            gt.to(o, { v: n, duration: run, ease: 'power1.inOut', onUpdate: function () { b.textContent = Math.round(o.v); } }, start);
          }
          gt.call(function () { ci.classList.remove('is-run'); }, null, start + run)
            .fromTo(ci, { scale: 1 }, { scale: 1.12, duration: 0.14, yoyo: true, repeat: 1, ease: 'power2.out' }, start + run);
          undo.push(function () { ci.classList.remove('is-run'); if (n) b.textContent = String(n); });
        });
      };
      $$('.oss__group').forEach(function (g) {
        var head = $('.oss__gh', g), items = $$('.oss__grid > li', g);
        if (desk) { ossRun(items, g, head); return; }
        ossRun([], head, head);
        items.forEach(function (item) { ossRun([item], item, null); });
      });
    }

    /* 13. BECA: la ventana cae y los estados cambian con el scroll */
    gsap.from('.beca__win', { y: -90, rotation: -7, opacity: 0, duration: 1.3, ease: 'elastic.out(1,0.55)', scrollTrigger: once('.beca__grid', 'top 78%') });
    var states = $('.beca__states'), stateItems = $$('li', states);
    var hookEl = $('.beca__hook'), doesEl = $('.beca__does');
    var hook0 = hookEl.textContent, does0 = doesEl.textContent;
    states.classList.add('is-live');
    function setState(li) {
      stateItems.forEach(function (o) { o.classList.toggle('is-active', o === li); });
      hookEl.textContent = $('.st__cc', li).textContent;
      doesEl.textContent = $('.st__beca', li).textContent;
      petAnim(li.dataset.anim);
    }
    stateItems.forEach(function (li) {
      ScrollTrigger.create({ trigger: li, start: 'top 58%', end: 'bottom 58%', onToggle: function (self) { if (self.isActive) setState(li); } });
    });
    undo.push(function () {
      states.classList.remove('is-live');
      stateItems.forEach(function (o) { o.classList.remove('is-active'); });
      hookEl.textContent = hook0; doesEl.textContent = does0; pet.removeAttribute('data-anim');
    });

    /* 14. SISTEMAS: líneas SVG que se dibujan y señales que viajan */
    if (orbit) {
      var ot = gsap.timeline({ scrollTrigger: { trigger: '.orbit', start: 'top 80%', end: 'top 30%', scrub: 0.6 } });
      ot.from('.orbit__nodes circle', { scale: 0, transformOrigin: '50% 50%', stagger: 0.1, duration: 0.4, ease: 'back.out(2)' }, 0)
        .from('.orbit__nodes text', { opacity: 0, stagger: 0.1, duration: 0.3 }, 0.1)
        .fromTo('.orbit__lines path', { strokeDashoffset: 1 }, { strokeDashoffset: 0, stagger: 0.1, duration: 0.6, ease: 'none' }, 0.2)
        .from('.orbit__core, .orbit__t', { scale: 0.4, opacity: 0, transformOrigin: '50% 50%', duration: 0.5, ease: 'back.out(2)' }, 0.9);
      var sig = gsap.timeline({ repeat: -1, paused: true });
      $$('.orbit__signals circle').forEach(function (sc, n) {
        var pt = orbitPts[n], at = (n * 4 % 9) * 0.32;
        sig.fromTo(sc, { attr: { cx: pt.x, cy: pt.y }, opacity: 0 }, { attr: { cx: 200, cy: 200 }, opacity: 1, duration: 0.9, ease: 'power1.in' }, at)
          .to(sc, { opacity: 0, duration: 0.15 }, at + 0.9);
      });
      ScrollTrigger.create({ trigger: '.orbit', start: 'top 55%', end: 'bottom top',
        onToggle: function (self) { if (self.isActive) sig.play(); else sig.pause(); } });
    }

    /* 15. VIABILIDAD: llueven estudios y forman una pila, el escáner prende el semáforo de cada fase,
       se enciende el veredicto, cae el sello y la frase se revela palabra por palabra.
       Escritorio: fijado y ligado al scroll. Celular: se reproduce una vez al llegar. */
    if ($('.viab__stage')) {
      var vSheets = $$('.viab__sheet'), vRows = $$('.viab__phases li'), vLights = $$('.viab__l'), vPh = $('.viab__ph');
      var vTxt = $('.viab__gen p'), vWords = $$('.w', vTxt); if (!vWords.length) vWords = splitWords(vTxt);
      var vMark = $('.viab__gen mark'), vR = $('.viab__tl-r'), vA = $('.viab__tl-a'), vV = $('.viab__tl-v');
      var OFF = '#2c313d', NOGLOW = 'rgba(0, 0, 0, 0) 0px 0px 0px 0px', CORAL = '#ff5d47', AMBER = '#ffb648';
      var fin = function (el) { var cs = getComputedStyle(el); return { backgroundColor: cs.backgroundColor, boxShadow: cs.boxShadow }; };
      var vt = gsap.timeline(desk
        ? { scrollTrigger: { trigger: '.viab', start: 'top top', end: '+=170%', scrub: 0.6, pin: '.viab__pin', anticipatePin: 1, invalidateOnRefresh: true } }
        : { paused: true });

      /* las hojas llegan desde la derecha, girando, y aterrizan en la pila */
      vSheets.forEach(function (s, n) {
        vt.fromTo(s, { x: (desk ? 420 : 230) + (n % 4) * (desk ? 90 : 40), y: ((n % 5) - 2) * (desk ? 170 : 90), rotation: (n % 2 ? 1 : -1) * (35 + n * 7), opacity: 0 },
          { x: +s.dataset.x, y: +s.dataset.y, rotation: +s.dataset.r, opacity: 1, ease: 'power3.out', duration: 0.11 }, n * 0.016);
      });
      vt.fromTo('.viab__card', { y: 110, rotation: 5, opacity: 0 }, { y: 0, rotation: 0, opacity: 1, ease: 'power3.out', duration: 0.12 }, 0.2);

      /* escáner: baja por las fases y prende cada semáforo (rojo, ámbar y su color final) */
      vt.fromTo('.viab__scan', { opacity: 0 }, { opacity: 1, ease: 'none', duration: 0.02 }, 0.34)
        .fromTo('.viab__scan', { y: 0 }, { y: function () { return vPh.offsetHeight; }, ease: 'none', duration: 0.36 }, 0.34)
        .to('.viab__scan', { opacity: 0, ease: 'none', duration: 0.03 }, 0.69);
      vRows.forEach(function (row, n) {
        var t = 0.34 + 0.36 * (2 * n + 1) / (2 * vRows.length), l = vLights[n], f = fin(l);
        vt.fromTo(row, { opacity: 0.3 }, { opacity: 1, ease: 'none', duration: 0.03 }, t - 0.02)
          .fromTo(l, { backgroundColor: OFF, boxShadow: NOGLOW }, { backgroundColor: CORAL, ease: 'none', duration: 0.015 }, t)
          .to(l, { backgroundColor: AMBER, ease: 'none', duration: 0.015 }, t + 0.015)
          .to(l, { backgroundColor: f.backgroundColor, boxShadow: f.boxShadow, ease: 'none', duration: 0.02 }, t + 0.03);
      });

      /* veredicto: el semáforo recorre rojo y ámbar y se queda en verde */
      var fv = fin(vV);
      vt.fromTo(vR, { backgroundColor: OFF }, { backgroundColor: CORAL, ease: 'none', duration: 0.02 }, 0.72)
        .to(vR, { backgroundColor: OFF, ease: 'none', duration: 0.02 }, 0.75)
        .fromTo(vA, { backgroundColor: OFF }, { backgroundColor: AMBER, ease: 'none', duration: 0.02 }, 0.75)
        .to(vA, { backgroundColor: OFF, ease: 'none', duration: 0.02 }, 0.78)
        .fromTo(vV, { backgroundColor: OFF, boxShadow: NOGLOW }, { backgroundColor: fv.backgroundColor, boxShadow: fv.boxShadow, ease: 'none', duration: 0.03 }, 0.78);

      /* sello: cae con fuerza y la hoja tiembla */
      vt.fromTo('.viab__stamp', { scale: 2.8, rotation: -30, opacity: 0 }, { scale: 1, rotation: -12, opacity: 1, ease: 'power4.in', duration: 0.07 }, 0.84)
        .to('.viab__card', { x: -7, ease: 'none', duration: 0.012 }, 0.91)
        .to('.viab__card', { x: 6, ease: 'none', duration: 0.012 }, 0.922)
        .to('.viab__card', { x: 0, ease: 'power2.out', duration: 0.02 }, 0.934);

      if (desk) {
        /* la frase se ilumina palabra por palabra y al final se subraya «validadas por mí» */
        vt.fromTo(vWords, { opacity: 0.14 }, { opacity: 1, ease: 'none', duration: 0.08, stagger: 0.62 / vWords.length }, 0.1)
          .fromTo(vMark, { backgroundSize: '0% 0.42em' }, { backgroundSize: '100% 0.42em', ease: 'power2.out', duration: 0.06 }, 0.9)
          .to({}, { duration: 0.08 });
      } else {
        vt.duration(3.6);
        onEnterOnce('.viab__stage', 'top 78%', function () { vt.play(); });
        gsap.timeline({ scrollTrigger: once('.viab__gen', 'top 85%') })
          .fromTo(vWords, { opacity: 0.14 }, { opacity: 1, ease: 'power1.out', duration: 0.35, stagger: 0.035 })
          .fromTo(vMark, { backgroundSize: '0% 0.42em' }, { backgroundSize: '100% 0.42em', ease: 'power2.out', duration: 0.6 }, '-=0.15');
      }
    }

    /* 16. MÉTODO: la regla activa se resalta y el contador cambia */
    var pr = $('.principles'), prItems = $$('li', pr), cur = $('.method__cur');
    pr.classList.add('is-live');
    prItems.forEach(function (li, n) {
      ScrollTrigger.create({ trigger: li, start: 'top 60%', end: 'bottom 60%',
        onToggle: function (self) {
          li.classList.toggle('is-active', self.isActive);
          if (self.isActive && cur.textContent !== String(n + 1)) {
            cur.textContent = String(n + 1);
            gsap.fromTo(cur, { yPercent: 30, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.35, ease: 'power3.out' });
          }
        } });
    });
    undo.push(function () { pr.classList.remove('is-live'); prItems.forEach(function (o) { o.classList.remove('is-active'); }); cur.textContent = '1'; });

    /* 17. STACK: chips que aparecen por grupo */
    $$('.tech > div').forEach(function (row) {
      gsap.from($$('.chips li', row), { opacity: 0, scale: 0.6, y: 14, duration: 0.45, ease: 'back.out(2)', stagger: 0.035, scrollTrigger: once(row, 'top 90%') });
      gsap.from($('dt', row), { opacity: 0, x: -30, duration: 0.6, ease: 'power3.out', scrollTrigger: once(row, 'top 90%') });
    });

    /* 18. CONTACTO */
    /* título de contacto: cada letra sube desde su máscara y luego se descifra la cursiva */
    var ch = $('.contact__h'), cem = ch && $('em', ch);
    if (Split && canScramble && cem && ch.firstChild && ch.firstChild.nodeType === 3) {
      var chLead = document.createElement('span');
      chLead.textContent = ch.firstChild.nodeValue;
      ch.replaceChild(chLead, ch.firstChild);
      var chSplit = Split.create(chLead, { type: 'chars', mask: 'chars', charsClass: 'sc', aria: 'none' });
      var chTxt = cem.textContent;
      ch.style.minHeight = ch.offsetHeight + 'px';
      cem.textContent = '';
      gsap.timeline({ scrollTrigger: once('.contact', 'top 70%'),
        onComplete: function () { chSplit.revert(); ch.style.minHeight = ''; } })
        .from(chSplit.chars, { yPercent: 130, duration: 0.9, stagger: 0.03, ease: 'power4.out' }, 0)
        .to(cem, { duration: 1.1, ease: 'none', scrambleText: { text: chTxt, chars: SCRAMBLE, speed: 0.6 } }, 0.55);
      undo.push(function () { chSplit.revert(); cem.textContent = chTxt; ch.style.minHeight = ''; });
    } else {
      gsap.from('.contact__h', { yPercent: 40, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: once('.contact', 'top 70%') });
    }
    gsap.from('.contact__mail span', { yPercent: 100, opacity: 0, duration: 1, stagger: 0.12, ease: 'power4.out', scrollTrigger: once('.contact__mail', 'top 88%') });
    gsap.from('.contact__links li', { opacity: 0, y: 20, stagger: 0.08, duration: 0.6, scrollTrigger: once('.contact__links', 'top 95%') });
    gsap.from('.contact__beca', { y: 60, rotation: 14, opacity: 0, duration: 1.1, ease: 'elastic.out(1,0.6)', scrollTrigger: once('.contact__end', 'top 96%') });

    return function () { undo.forEach(function (fn) { try { fn(); } catch (e) {} }); };
  });

  var refresh = function () { ScrollTrigger.refresh(); };
  window.addEventListener('load', refresh);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);

  /* AVISO DE SCROLL: ventanita al inicio que invita a bajar; se va con el primer scroll,
     con la × o con Esc, y no vuelve a salir en la misma sesión. Sube si está el banner de cookies. */
  (function () {
    var CLAVE = 'pivotek-aviso-scroll';
    try { if (sessionStorage.getItem(CLAVE)) return; } catch (e) {}
    var en = (document.documentElement.lang || '').indexOf('en') === 0;
    var t = en
      ? { titulo: 'Scroll down', texto: 'The portfolio unfolds as you scroll: each section comes to life on the way down.', cerrar: 'Close' }
      : { titulo: 'Desliza hacia abajo', texto: 'El portafolio se recorre con scroll: cada sección cobra vida al bajar.', cerrar: 'Cerrar' };

    var caja = document.createElement('div');
    caja.className = 'scrollhint';
    caja.setAttribute('role', 'status');
    var ir = document.createElement('button');
    ir.type = 'button';
    ir.className = 'scrollhint__go';
    ir.innerHTML = '<span class="scrollhint__ico" aria-hidden="true"><i></i></span><span class="scrollhint__txt"><strong></strong><span></span></span>';
    ir.querySelector('strong').textContent = t.titulo;
    ir.querySelector('.scrollhint__txt span').textContent = t.texto;
    var x = document.createElement('button');
    x.type = 'button';
    x.className = 'scrollhint__x';
    x.setAttribute('aria-label', t.cerrar);
    x.textContent = '×';
    caja.appendChild(ir);
    caja.appendChild(x);

    var cerrado = false;
    function cerrar() {
      if (cerrado) return;
      cerrado = true;
      try { sessionStorage.setItem(CLAVE, '1'); } catch (e) {}
      caja.classList.remove('is-on');
      window.removeEventListener('scroll', alBajar);
      setTimeout(function () { if (caja.parentNode) caja.parentNode.removeChild(caja); }, 500);
    }
    function alBajar() { if (window.scrollY > 80) cerrar(); }
    function posicion() {
      var c = document.querySelector('.cookies');
      caja.style.bottom = c && !c.hidden ? (c.offsetHeight + 10) + 'px' : '';
    }

    ir.addEventListener('click', function () {
      var destino = window.innerHeight * 0.9;
      if (lenis) lenis.scrollTo(destino); else window.scrollTo({ top: destino, behavior: 'smooth' });
      cerrar();
    });
    x.addEventListener('click', cerrar);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') cerrar(); });
    window.addEventListener('scroll', alBajar, { passive: true });
    window.addEventListener('resize', posicion);
    document.addEventListener('pivotek:cookies', function () { setTimeout(posicion, 0); });

    function mostrar() {
      if (cerrado || caja.parentNode || window.scrollY > 80) return;
      posicion(); // antes de insertarla, para que no se deslice desde abajo
      document.body.appendChild(caja);
      requestAnimationFrame(function () { requestAnimationFrame(function () { caja.classList.add('is-on'); }); });
    }
    /* en la primera visita espera a que se elija sobre las cookies: dos avisos juntos tapaban la portada */
    var cookies = window.pivotekCookies;
    if (cookies && !cookies.decision()) document.addEventListener('pivotek:cookies', function () { setTimeout(mostrar, 700); }, { once: true });
    else setTimeout(mostrar, 1600);
  })();
})();
