(() => {
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const puntero = matchMedia('(hover: hover) and (pointer: fine)').matches;

  document.getElementById('anio').textContent = new Date().getFullYear();

  /* ---- Idioma ---- */
  const botones = [...document.querySelectorAll('[data-lang]')];
  function idiomaInicial() {
    try {
      const g = localStorage.getItem('lang');
      if (g === 'es' || g === 'en') return g;
    } catch (e) {}
    return (navigator.language || 'es').toLowerCase().startsWith('en') ? 'en' : 'es';
  }
  function poner(lang) {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-es]').forEach(el => { el.textContent = el.dataset[lang]; });
    botones.forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang));
    try { localStorage.setItem('lang', lang); } catch (e) {}
  }
  botones.forEach(b => b.addEventListener('click', () => poner(b.dataset.lang)));
  poner(idiomaInicial());

  /* ---- Reloj de Bogotá ---- */
  const elHora = document.getElementById('hora');
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Bogota', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  });
  const tic = () => { elHora.textContent = fmt.format(new Date()); };
  tic(); setInterval(tic, 1000);

  /* ---- Coordenadas en el pie ---- */
  const elCoord = document.getElementById('coord');
  const pad = n => String(Math.round(n)).padStart(4, '0');

  if (puntero) {
    addEventListener('pointermove', e => {
      elCoord.textContent = 'X ' + pad(e.clientX) + ' · Y ' + pad(e.clientY);
    }, { passive: true });
  }

  /* ---- La estrella de la lámina te mira ---- */
  const iris = document.getElementById('iris');
  const lamina = document.querySelector('.lamina-svg');
  if (iris && lamina && puntero && !reducido) {
    addEventListener('pointermove', e => {
      const r = lamina.getBoundingClientRect();
      const k = r.width / 1200;
      const cx = r.left + 600 * k, cy = r.top + 478 * k;
      const dx = e.clientX - cx, dy = e.clientY - cy, d = Math.hypot(dx, dy) || 1;
      const m = Math.min(1, d / 400) * 22;
      iris.style.transform = 'translate(' + (dx / d) * m + 'px,' + (dy / d) * m * 0.6 + 'px)';
    }, { passive: true });
  }
})();
