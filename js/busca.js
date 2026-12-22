/* Demostración del buscador de ley-energia-mx (sección 05). Lee datos/busqueda.json, que genera
   build/busqueda-demo.py con resultados reales del motor, y dibuja cómo se fusionan las listas.
   Sin este archivo la sección se lee igual: el panel empieza oculto. */
(function () {
  'use strict';
  var box = document.getElementById('busca');
  if (!box || !window.fetch) return;
  var $ = function (s) { return box.querySelector(s); };
  var NS = 'http://www.w3.org/2000/svg';
  var en = document.documentElement.lang === 'en';
  var quieto = window.matchMedia('(prefers-reduced-motion: reduce)');
  var ancho = window.matchMedia('(min-width: 1000px)');
  var T = en
    ? { lexica: 'by words', vectorial: 'by meaning', articulo: 'exact article', documento: 'by law named', n: '#', ab: 'In force on that date, repealed since ', fuente: 'official source' }
    : { lexica: 'por palabras', vectorial: 'por significado', articulo: 'artículo exacto', documento: 'por norma nombrada', n: 'n.º ', ab: 'Vigente en esa fecha, abrogada desde el ', fuente: 'fuente oficial' };
  var grid = $('.busca__grid'), svg = $('.busca__trazos'), qs = $('.busca__qs'), nota = $('.busca__nota');
  var ol = { lexica: $('.busca__col--lex ol'), final: $('.busca__col--fin ol'), vectorial: $('.busca__col--vec ol') };
  var datos = null, actual = 0, visto = false;

  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function fecha(iso) {
    var p = iso.split('-');
    return new Date(+p[0], p[1] - 1, +p[2]).toLocaleDateString(en ? 'en-US' : 'es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function pintar(animar) {
    var c = datos.casos[actual], F = datos.fragmentos;
    var enFinal = c.final.map(function (x) { return x.id; });
    nota.textContent = c.nota[en ? 'en' : 'es'];
    ['lexica', 'vectorial'].forEach(function (s) {
      ol[s].textContent = '';
      c[s].forEach(function (id) {
        var li = el('li', enFinal.indexOf(id) >= 0 ? 'is-on' : '', F[id].cita);
        li.dataset.id = id;
        ol[s].appendChild(li);
      });
    });
    ol.final.textContent = '';
    c.final.forEach(function (x) {
      var f = F[x.id], li = el('li', 'busca__fin' + (f.abrogada ? ' busca__fin--ab' : '')), a = el('a', 'busca__cita', f.cita), s = el('p', 'busca__sen');
      li.dataset.id = x.id;
      a.href = f.url; a.rel = 'noopener'; a.setAttribute('aria-label', f.cita + ', ' + T.fuente);
      ['articulo', 'lexica', 'vectorial', 'documento'].forEach(function (k) {
        if (!x.senales[k] || (k === 'documento' && x.senales.articulo)) return;
        s.appendChild(el('span', 's-' + k, k === 'articulo' ? T[k] : T.n + x.senales[k] + ' ' + T[k]));
      });
      li.appendChild(a);
      li.appendChild(el('p', 'busca__txt', f.texto));
      if (f.abrogada) li.appendChild(el('p', 'busca__ab', T.ab + fecha(f.abrogada) + '.'));
      li.appendChild(s);
      ol.final.appendChild(li);
    });
    Array.prototype.forEach.call(qs.children, function (b, i) { b.setAttribute('aria-pressed', i === actual ? 'true' : 'false'); });
    grid.classList.remove('is-anim');
    if (animar && !quieto.matches) { void grid.offsetWidth; grid.classList.add('is-anim'); }
    trazar();
  }

  /* líneas de cada lista hacia su lugar en el resultado */
  function trazar() {
    svg.textContent = '';
    if (!datos || !ancho.matches) return;
    var g = grid.getBoundingClientRect(), n = 0;
    svg.setAttribute('viewBox', '0 0 ' + g.width + ' ' + g.height);
    datos.casos[actual].final.forEach(function (x) {
      var fin = ol.final.querySelector('[data-id="' + x.id + '"]').getBoundingClientRect();
      ['lexica', 'vectorial'].forEach(function (s) {
        var li = ol[s].querySelector('[data-id="' + x.id + '"]');
        if (!li) return;
        var o = li.getBoundingClientRect(), izq = s === 'lexica';
        var x1 = (izq ? o.right : o.left) - g.left, y1 = o.top + o.height / 2 - g.top;
        var x2 = (izq ? fin.left : fin.right) - g.left, y2 = fin.top + fin.height / 2 - g.top, mx = (x1 + x2) / 2;
        var p = document.createElementNS(NS, 'path');
        p.setAttribute('d', 'M' + x1 + ',' + y1 + ' C' + mx + ',' + y1 + ' ' + mx + ',' + y2 + ' ' + x2 + ',' + y2);
        p.setAttribute('pathLength', '1');
        p.setAttribute('class', 't-' + s);
        p.style.animationDelay = (120 + 70 * n++) + 'ms';
        svg.appendChild(p);
      });
    });
  }

  fetch(box.dataset.src).then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); }).then(function (d) {
    datos = d;
    d.casos.forEach(function (c, i) {
      var b = el('button', '', c.consulta);
      b.type = 'button';
      if (c.etiqueta) { b.appendChild(document.createTextNode(' ')); b.appendChild(el('span', '', c.etiqueta[en ? 'en' : 'es'])); }
      b.addEventListener('click', function () {
        if (i === actual) return;
        var h = box.offsetHeight;
        actual = i; visto = true; pintar(true);
        if (qs.scrollWidth > qs.clientWidth) qs.scrollTo({ left: b.offsetLeft - qs.offsetLeft - 20, behavior: quieto.matches ? 'auto' : 'smooth' });
        if (box.offsetHeight !== h && window.ScrollTrigger) window.ScrollTrigger.refresh();
      });
      qs.appendChild(b);
    });
    box.hidden = false;
    pintar(false);
    if (window.ScrollTrigger && document.readyState === 'complete') window.ScrollTrigger.refresh();
    if ('ResizeObserver' in window) new ResizeObserver(trazar).observe(grid);
    if ('IntersectionObserver' in window && !quieto.matches) {
      box.classList.add('espera');
      var io = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        io.disconnect(); box.classList.remove('espera');
        if (!visto) { visto = true; pintar(true); }
      }, { threshold: 0.45 });
      io.observe(grid);
    }
  }).catch(function () {});
})();
