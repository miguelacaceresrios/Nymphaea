// Utilidades de color puras (sin DOM). Reutilizables si la app pasa a Tauri.
(function (N) {
  const HEX = /^#[0-9a-f]{6}$/i;

  function isHex(v) {
    return typeof v === 'string' && HEX.test(v);
  }

  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [n >> 16, (n >> 8) & 0xff, n & 0xff];
  }

  function rgbToHex(rgb) {
    return '#' + rgb.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
  }

  // Mezcla lineal: t=0 devuelve a, t=1 devuelve b.
  function mix(a, b, t) {
    const ca = hexToRgb(a), cb = hexToRgb(b);
    return rgbToHex(ca.map((v, i) => v + (cb[i] - v) * t));
  }

  // Porcentaje 0-100 a canal alfa hex de dos dígitos ("80", "ff", ...).
  function alphaHex(pct) {
    return Math.round((pct / 100) * 255).toString(16).padStart(2, '0');
  }

  N.color = { isHex, hexToRgb, rgbToHex, mix, alphaHex };
})(window.Nymphaea = window.Nymphaea || {});
