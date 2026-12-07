// Modelo de paleta: valores por defecto, validación y derivación de los 16 ANSI.
(function (N) {
  const { isHex, mix } = N.color;

  const COLOR_KEYS = [
    'bg', 'surface', 'selbg', 'fg', 'muted', 'cursor',
    'red', 'green', 'yellow', 'blue', 'magenta', 'cyan'
  ];
  const RANGE_KEYS = ['opacity', 'tint'];

  const DEFAULTS = {
    bg: '#131513', surface: '#1d201d', selbg: '#2a2f2a',
    fg: '#e6e8e3', muted: '#6f756e', cursor: '#e8b4c2',
    red: '#d08a96', green: '#7fa37f', yellow: '#d4c08e',
    blue: '#8aa6c8', magenta: '#e8b4c2', cyan: '#8fb8a4',
    opacity: 85, tint: 50
  };

  // Acepta cualquier cosa (p. ej. JSON de localStorage) y devuelve un estado válido.
  function sanitize(raw) {
    const out = { ...DEFAULTS };
    if (!raw || typeof raw !== 'object') return out;
    COLOR_KEYS.forEach(k => {
      if (isHex(raw[k])) out[k] = raw[k].toLowerCase();
    });
    RANGE_KEYS.forEach(k => {
      const v = Number(raw[k]);
      if (raw[k] !== null && raw[k] !== '' && Number.isFinite(v)) {
        out[k] = Math.min(100, Math.max(0, Math.round(v)));
      }
    });
    return out;
  }

  // Orden ANSI estándar: negro, rojo, verde, amarillo, azul, magenta, cian, blanco,
  // y luego sus versiones brillantes.
  // Tema oscuro: negro = superficie, blanco = texto; los brillantes se aclaran.
  // Tema claro: se invierte (negro = texto, blanco = superficie) para que el texto
  // "negro" siga siendo legible, y los brillantes se oscurecen para no perder contraste.
  function deriveAnsi(s) {
    const light = N.color.isLight(s.bg);
    const black = light ? s.fg : s.surface;
    const white = light ? s.surface : s.fg;
    const accents = [s.red, s.green, s.yellow, s.blue, s.magenta, s.cyan];
    const shift = c => (light ? mix(c, '#000000', 0.15) : mix(c, '#ffffff', 0.18));
    return [
      black, ...accents, white,
      s.muted, ...accents.map(shift), mix(white, '#ffffff', 0.5)
    ];
  }

  // Color de cada línea del logo: 2 (verde, "agua") si es una línea de ~, si no 1 (magenta).
  // Lo usan el mockup y el exportador de fastfetch, para que coincidan.
  function logoLineRole(line) {
    return /^\s*~|~~~/.test(line) ? 2 : 1;
  }

  N.palette = { COLOR_KEYS, RANGE_KEYS, DEFAULTS, sanitize, deriveAnsi, logoLineRole };
})(window.Nymphaea = window.Nymphaea || {});
