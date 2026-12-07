// Lectores de configs existentes. Puros: texto -> { patch, found, ignored }.
(function (N) {
  const KITTY_MAP = {
    background: 'bg',
    foreground: 'fg',
    cursor: 'cursor',
    selection_background: 'selbg',
    color0: 'surface',
    color1: 'red',
    color2: 'green',
    color3: 'yellow',
    color4: 'blue',
    color5: 'magenta',
    color6: 'cyan',
    color8: 'muted'
  };

  // #rgb -> #rrggbb; devuelve null si no es un hex válido.
  function normalizeHex(v) {
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v || '');
    if (!m) return null;
    const h = m[1].length === 3 ? m[1].split('').map(c => c + c).join('') : m[1];
    return '#' + h.toLowerCase();
  }

  function kitty(text) {
    const patch = {};
    const found = [];
    const ignored = [];
    String(text).split(/\r?\n/).forEach(raw => {
      const line = raw.trim();
      if (!line || line.startsWith('#')) return;
      const m = /^(\S+)\s+(\S+)/.exec(line);
      if (!m) return;
      const [, key, value] = m;
      if (key === 'background_opacity') {
        const v = parseFloat(value);
        if (Number.isFinite(v)) { patch.opacity = Math.round(v * 100); found.push(key); }
        return;
      }
      const field = KITTY_MAP[key];
      if (!field) return;
      const hex = normalizeHex(value);
      if (hex) { patch[field] = hex; found.push(key); } else ignored.push(key);
    });
    return { patch, found, ignored };
  }

  N.importers = { kitty, normalizeHex };
})(window.Nymphaea = window.Nymphaea || {});
