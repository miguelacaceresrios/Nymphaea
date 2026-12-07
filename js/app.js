// Capa de interfaz: enlaza controles, persiste el estado y pinta los mockups.
(function (N) {
  const { palette, color, exporters, importers, presets } = N;
  const LS_KEY = 'nymphaea_state_v2';
  const LS_TARGET = 'nymphaea_export_target';
  const LS_ASCII = 'nymphaea_ascii';
  const LS_PROFILES = 'nymphaea_profiles';
  const $ = id => document.getElementById(id);

  const FIELD_GROUPS = [
    {
      title: 'Paleta base',
      fields: [
        ['bg', 'Fondo'], ['surface', 'Superficie'], ['selbg', 'Selección'],
        ['fg', 'Texto'], ['muted', 'Texto apagado'], ['cursor', 'Cursor']
      ]
    },
    {
      title: 'Acentos (ANSI)',
      fields: [
        ['red', 'Rojo / error'], ['green', 'Verde / ok'], ['yellow', 'Amarillo / aviso'],
        ['blue', 'Azul'], ['magenta', 'Magenta'], ['cyan', 'Cian']
      ]
    }
  ];

  let state = load();
  let bgImageData = null;

  function load() {
    try {
      return palette.sanitize(JSON.parse(localStorage.getItem(LS_KEY) || 'null'));
    } catch (e) {
      return palette.sanitize(null);
    }
  }

  function save() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { /* modo privado, cuota, etc. */ }
  }

  function escapeHtml(str) {
    return str.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function span(c, text) {
    return `<span style="color:${c}">${text}</span>`;
  }

  // ---------- controles ----------

  function buildFields() {
    const root = $('colorFields');
    root.innerHTML = FIELD_GROUPS.map(g => `
      <h2>${g.title}</h2>
      <div class="section">
        ${g.fields.map(([id, label]) => `
          <div class="field">
            <label for="${id}">${label}</label>
            <input type="color" id="${id}">
            <input type="text" id="${id}_t" spellcheck="false" maxlength="7" aria-label="${label} (hex)">
          </div>`).join('')}
      </div>`).join('');
  }

  const DOT_KEYS = ['bg', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'fg'];

  // Tarjeta de paleta (ejemplo o propia) con miniatura de terminal. Es un div con
  // role=button para poder anidar el botón de borrar sin meter un <button> dentro de otro.
  function paletteCard(p, deletable) {
    const c = p.colors;
    const lines = [[c.magenta, 38], [c.blue, 62], [c.fg, 50], [c.green, 30]]
      .map(([col, w]) => `<i style="background:${col};width:${w}%"></i>`).join('');
    return `
      <div class="card" role="button" tabindex="0" data-id="${escapeHtml(p.id)}" title="Aplicar ${escapeHtml(p.name)}">
        <span class="thumb" style="background:${c.bg}">
          <span class="thumb-bar" style="background:${c.surface}"><i style="background:${c.red}"></i><i style="background:${c.yellow}"></i><i style="background:${c.green}"></i></span>
          <span class="thumb-lines">${lines}</span>
        </span>
        <span class="card-name">${escapeHtml(p.name)}</span>
        <span class="card-dots">${DOT_KEYS.map(k => `<span style="background:${c[k]}"></span>`).join('')}</span>
        ${deletable ? `<button type="button" class="card-del" data-del="${escapeHtml(p.id)}" aria-label="Borrar ${escapeHtml(p.name)}">×</button>` : ''}
      </div>`;
  }

  function applyPalette(p) {
    update(p.colors);
    syncInputs();
  }

  function bindCardList(el, getList, onDelete) {
    const activate = e => {
      const del = e.target.closest('.card-del');
      if (del) { onDelete(del.dataset.del); return; }
      const card = e.target.closest('.card');
      if (!card) return;
      const p = getList().find(x => x.id === card.dataset.id);
      if (p) applyPalette(p);
    };
    el.addEventListener('click', activate);
    el.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('card')) {
        e.preventDefault();
        activate(e);
      }
    });
  }

  function buildPresets() {
    $('presetList').innerHTML = presets.map(p => paletteCard(p, false)).join('');
    bindCardList($('presetList'), () => presets);
  }

  // ---------- paletas propias ----------

  let myProfiles = loadProfiles();

  function loadProfiles() {
    try { return N.profiles.parse(JSON.parse(localStorage.getItem(LS_PROFILES) || '[]')); } catch (e) { return []; }
  }

  function saveProfiles() {
    try { localStorage.setItem(LS_PROFILES, JSON.stringify(myProfiles)); } catch (e) { /* sin localStorage */ }
  }

  function renderProfiles() {
    $('profileList').innerHTML = myProfiles.map(p => paletteCard(p, true)).join('');
    markActivePreset();
  }

  function buildProfiles() {
    bindCardList($('profileList'), () => myProfiles, id => {
      const p = myProfiles.find(x => x.id === id);
      if (!p || !confirm(`¿Borrar la paleta "${p.name}"?`)) return;
      myProfiles = N.profiles.remove(myProfiles, id);
      saveProfiles();
      renderProfiles();
      $('profileMsg').textContent = `Borrada "${p.name}".`;
    });

    const doSave = () => {
      const name = $('profileName').value;
      const res = N.profiles.save(myProfiles, name, state);
      const msg = $('profileMsg');
      if (res.error) { msg.textContent = res.error; return; }
      myProfiles = res.list;
      saveProfiles();
      renderProfiles();
      $('profileName').value = '';
      msg.textContent = res.replaced ? 'Paleta actualizada.' : 'Paleta guardada en este navegador.';
    };
    $('profileSave').addEventListener('click', doSave);
    $('profileName').addEventListener('keydown', e => { if (e.key === 'Enter') doSave(); });
    renderProfiles();
  }

  function activePalette() {
    return presets.concat(myProfiles).find(p => palette.COLOR_KEYS.every(k => p.colors[k] === state[k]));
  }

  function markActivePreset() {
    const active = activePalette();
    document.querySelectorAll('.card').forEach(card => {
      card.classList.toggle('active', !!active && card.dataset.id === active.id);
    });
    $('stageName').textContent = active ? active.name : 'Paleta personalizada';
  }

  // ---------- tema de la interfaz: toda la página toma la paleta ----------

  function renderTheme(s) {
    const root = document.documentElement.style;
    palette.COLOR_KEYS.forEach(k => root.setProperty('--c-' + k, s[k]));
    const light = color.isLight(s.bg);
    const page = light ? color.mix(s.bg, '#000000', 0.04) : color.mix(s.bg, '#000000', 0.35);
    root.setProperty('--c-page', page);
    // Texto sobre el acento: el extremo (bg o fg) que más contraste dé con el magenta.
    const dark = light ? s.fg : s.bg, bright = light ? s.bg : s.fg;
    root.setProperty('--c-on-accent', color.isLight(s.magenta) ? dark : bright);
    document.querySelector('meta[name="theme-color"]').setAttribute('content', page);
    root.setProperty('--text-glow', light ? '0 1px 22px rgba(255,255,255,.75)' : '0 2px 24px rgba(0,0,0,.55)');
    root.setProperty('--em-glow', light ? '0 1px 14px rgba(255,255,255,.6)' : '0 2px 18px rgba(0,0,0,.45)');
    if (garden) garden.setPalette(s);
  }

  // ---------- jardín de la portada ----------

  let garden = null;
  function initGarden() {
    if (!N.garden || !window.ResizeObserver || !window.IntersectionObserver) return;
    garden = N.garden.create($('hero'), $('gardenBase'), $('gardenFx'), {
      onFirstInteract: () => setTimeout(() => $('gardenHint').classList.add('done'), 2500)
    });
  }

  function bindNav() {
    const nav = $('nav');
    const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // ---------- pestañas y modo foco ----------

  function openTab(name) {
    document.querySelectorAll('.tabs [role="tab"]').forEach(t => {
      const on = t.dataset.tab === name;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      $('panel-' + t.dataset.tab).hidden = !on;
    });
  }

  function bindTabs() {
    const tabs = Array.from(document.querySelectorAll('.tabs [role="tab"]'));
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => openTab(t.dataset.tab));
      t.addEventListener('keydown', e => {
        const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!dir) return;
        const next = tabs[(i + dir + tabs.length) % tabs.length];
        openTab(next.dataset.tab);
        next.focus();
      });
    });
    openTab('palettes');

    // Enlaces de la portada/nav que abren una pestaña concreta.
    document.querySelectorAll('[data-open-tab]').forEach(a => {
      a.addEventListener('click', () => {
        document.body.classList.remove('focus');
        $('focusBtn').setAttribute('aria-pressed', 'false');
        $('focusBtn').textContent = 'Pantalla completa';
        openTab(a.dataset.openTab);
      });
    });

    $('focusBtn').addEventListener('click', e => {
      const on = document.body.classList.toggle('focus');
      e.currentTarget.setAttribute('aria-pressed', String(on));
      e.currentTarget.textContent = on ? 'Mostrar editor' : 'Pantalla completa';
    });
  }

  function syncInputs() {
    palette.COLOR_KEYS.forEach(id => {
      $(id).value = state[id];
      $(id + '_t').value = state[id];
    });
    $('opacity').value = state.opacity;
    $('tint').value = state.tint;
    $('opacityOut').textContent = state.opacity + '%';
    $('tintOut').textContent = state.tint + '%';
  }

  function update(patch) {
    state = palette.sanitize({ ...state, ...patch });
    save();
    render();
  }

  function bindColor(id) {
    const colorEl = $(id), textEl = $(id + '_t');
    colorEl.addEventListener('input', () => {
      textEl.value = colorEl.value;
      update({ [id]: colorEl.value });
    });
    textEl.addEventListener('input', () => {
      let v = textEl.value.trim();
      if (v && v[0] !== '#') v = '#' + v;
      if (color.isHex(v)) {
        colorEl.value = v.toLowerCase();
        update({ [id]: v });
      }
    });
    // Si el texto quedó inválido al salir del campo, volver al valor vigente.
    textEl.addEventListener('blur', () => { textEl.value = state[id]; });
  }

  function flash(btn, text) {
    const original = btn.dataset.label || btn.textContent;
    btn.dataset.label = original;
    btn.textContent = text;
    clearTimeout(btn._t);
    btn._t = setTimeout(() => { btn.textContent = original; }, 1500);
  }

  async function copyText(text, fallbackEl) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      // file:// o navegadores sin permiso de portapapeles: seleccionar para copiar a mano.
      fallbackEl.focus();
      fallbackEl.select();
      try { return document.execCommand('copy'); } catch (e2) { return false; }
    }
  }

  function bindControls() {
    palette.COLOR_KEYS.forEach(bindColor);
    $('opacity').addEventListener('input', e => { update({ opacity: e.target.value }); syncInputs(); });
    $('tint').addEventListener('input', e => { update({ tint: e.target.value }); syncInputs(); });
    $('asciiInput').addEventListener('input', () => {
      try { localStorage.setItem(LS_ASCII, $('asciiInput').value); } catch (e) { /* sin localStorage */ }
      render();
    });

    $('importBtn').addEventListener('click', () => {
      const { patch, found, ignored } = importers.kitty($('importIn').value);
      const msg = $('importMsg');
      if (!found.length) {
        msg.textContent = 'No encontré colores de kitty (background, foreground, color0–color8…).';
        return;
      }
      update(patch);
      syncInputs();
      msg.textContent = `Importados ${found.length} valores.` +
        (ignored.length ? ` Ignorados (no son hex): ${ignored.join(', ')}.` : '');
    });

    $('imgInput').addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => { bgImageData = ev.target.result; render(); };
      reader.readAsDataURL(file);
    });
    $('imgClear').addEventListener('click', () => {
      bgImageData = null;
      $('imgInput').value = '';
      render();
    });

    $('resetBtn').addEventListener('click', () => {
      state = palette.sanitize(null);
      save();
      syncInputs();
      render();
    });

    const sel = $('exportTarget');
    sel.innerHTML = exporters.targets.map(t => `<option value="${t.id}">${escapeHtml(t.label)}</option>`).join('');
    try {
      const saved = localStorage.getItem(LS_TARGET);
      if (exporters.targets.some(t => t.id === saved)) sel.value = saved;
    } catch (e) { /* sin localStorage */ }
    sel.addEventListener('change', () => {
      try { localStorage.setItem(LS_TARGET, sel.value); } catch (e) { /* sin localStorage */ }
      renderExport();
    });

    $('copyBtn').addEventListener('click', async e => {
      const btn = e.currentTarget;
      const ok = await copyText($('exportOut').value, $('exportOut'));
      flash(btn, ok ? 'Copiado ✓' : 'Usá Ctrl+C');
    });

    $('downloadBtn').addEventListener('click', () => {
      const t = currentTarget();
      const blob = new Blob([$('exportOut').value], { type: 'text/plain;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = t.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
  }

  function currentTarget() {
    const id = $('exportTarget').value;
    return exporters.targets.find(t => t.id === id) || exporters.targets[0];
  }

  function renderExport() {
    const t = currentTarget();
    $('exportPath').textContent = '→ ' + t.path;
    $('exportOut').value = exporters.build(t.id, state, {
      hasImage: !!bgImageData,
      ascii: $('asciiInput').value
    });
  }

  // ---------- mockups ----------

  function renderAnsiRow(ansi) {
    $('ansiRow').innerHTML = ansi.map((c, i) =>
      `<span class="swatch" style="background:${c}" title="color${i} ${c}"></span>`
    ).join('');
  }

  function renderTerminal(s, ansi) {
    const bar = $('termBar');
    bar.style.background = s.surface;
    bar.querySelectorAll('.dot').forEach((d, i) => {
      d.style.background = [s.red, s.yellow, s.green][i];
    });
    $('termTitle').style.color = s.muted;

    // Capa de fondo separada del texto: background_opacity de kitty solo afecta al fondo.
    const bg = $('termBg');
    const a = color.alphaHex(s.tint);
    bg.style.backgroundColor = s.bg;
    bg.style.backgroundImage = bgImageData
      ? `linear-gradient(${s.bg}${a}, ${s.bg}${a}), url("${bgImageData}")`
      : 'none';
    bg.style.opacity = s.opacity / 100;

    $('termBody').style.color = s.fg;

    const ascii = $('asciiInput').value;
    $('asciiOut').innerHTML = ascii.split('\n').map(line =>
      span(palette.logoLineRole(line) === 2 ? s.green : s.magenta, escapeHtml(line))
    ).join('\n');

    const mods = [
      ['os', 'NixOS 25.11'], ['kernel', '6.12'], ['wm', 'Hyprland'], ['shell', 'bash'],
      ['terminal', 'kitty'], ['packages', '1024 (nix-system)'], ['memory', '3.2 GiB / 16 GiB'], ['uptime', '2h 14m']
    ];
    const blocks = row => row.map(c => `<span class="block" style="background:${c}"></span>`).join('');
    $('modsOut').innerHTML =
      `<div>${span(s.blue, 'user')}${span(s.muted, '@')}${span(s.blue, 'nixos')}</div>` +
      `<div>${span(s.muted, '─────────────────')}</div>` +
      mods.map(([k, v]) => `<div>${span(s.magenta, k)}${span(s.muted, ': ')}${span(s.fg, v)}</div>`).join('') +
      `<div class="blocks">${blocks(ansi.slice(0, 8))}</div>` +
      `<div class="blocks">${blocks(ansi.slice(8))}</div>`;

    $('promptOut').innerHTML =
      span(s.green, 'user') + span(s.muted, '@') + span(s.green, 'nixos') + ' ' +
      span(s.blue, '~') + ' ' + span(s.magenta, '❯') + ' ' +
      `<span class="cursor" style="background:${s.cursor}"></span>`;
  }

  function renderBar(s) {
    const bar = $('barMock');
    bar.style.background = s.surface + 'e6';
    bar.style.color = s.fg;
    bar.style.border = `1px solid ${s.selbg}`;
    $('barLeft').innerHTML =
      `<span class="ws" style="background:${s.green};color:${s.bg}">1</span>` +
      `<span class="ws" style="color:${s.muted}">2</span>` +
      `<span class="ws" style="color:${s.muted}">3</span>` +
      span(s.muted, 'kitty');
    const now = new Date();
    $('barCenter').innerHTML = span(s.fg,
      String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0'));
    $('barRight').innerHTML =
      span(s.green, 'cpu 18%') + span(s.yellow, 'ram 42%') + span(s.blue, 'vol 60%');
  }

  function renderDunst(s) {
    const d = $('dunstMock');
    d.style.background = s.surface;
    d.style.border = `1px solid ${s.magenta}55`;
    $('dunstTitle').style.color = s.magenta;
    $('dunstBody').style.color = s.muted;
  }

  function renderRofi(s) {
    const r = $('rofiMock');
    r.style.background = s.bg;
    r.style.border = `1px solid ${s.selbg}`;
    const input = $('rofiInput');
    input.style.background = s.surface;
    input.style.color = s.muted;
    input.querySelector('.rofi-prompt').style.color = s.magenta;
    const items = ['kitty', 'firefox', 'code', 'btop', 'thunar'];
    $('rofiList').innerHTML = items.map((it, i) =>
      `<div class="rofi-item" style="color:${i === 0 ? s.bg : s.fg};background:${i === 0 ? s.green : 'transparent'}">${it}</div>`
    ).join('');
  }

  function render() {
    const s = state;
    const ansi = palette.deriveAnsi(s);
    renderTheme(s);
    renderAnsiRow(ansi);
    renderTerminal(s, ansi);
    renderBar(s);
    renderDunst(s);
    renderRofi(s);
    renderExport();
    markActivePreset();
    $('imgClear').hidden = !bgImageData;
  }

  try {
    const savedAscii = localStorage.getItem(LS_ASCII);
    if (savedAscii !== null) $('asciiInput').value = savedAscii;
  } catch (e) { /* sin localStorage */ }

  buildPresets();
  buildProfiles();
  buildFields();
  syncInputs();
  bindControls();
  bindTabs();
  bindNav();
  initGarden();
  render();
  // Habilitar transiciones recién después de pintar con la paleta guardada.
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove('no-anim')));
})(window.Nymphaea);
