// Paletas guardadas por el usuario. Puro: opera sobre arrays y devuelve arrays nuevos;
// la persistencia (localStorage) la hace la interfaz.
(function (N) {
  const MAX_PROFILES = 50;
  const MAX_NAME = 40;

  function pickColors(s) {
    const out = {};
    N.palette.COLOR_KEYS.forEach(k => { out[k] = s[k]; });
    return out;
  }

  function cleanName(name) {
    return String(name || '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
  }

  // Valida lo que venga de localStorage: descarta entradas rotas y corrige colores.
  function parse(raw) {
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    return raw
      .filter(p => p && typeof p === 'object' && cleanName(p.name) && typeof p.id === 'string')
      .filter(p => !seen.has(p.id) && seen.add(p.id))
      .slice(0, MAX_PROFILES)
      .map(p => ({ id: p.id, name: cleanName(p.name), colors: pickColors(N.palette.sanitize(p.colors)) }));
  }

  // Guardar con un nombre que ya existe reemplaza esa paleta (en su lugar).
  function save(list, name, state, id) {
    const n = cleanName(name);
    if (!n) return { list, error: 'Poné un nombre para la paleta.' };
    const entry = { id: id || 'u' + Date.now().toString(36), name: n, colors: pickColors(state) };
    const i = list.findIndex(p => p.name.toLowerCase() === n.toLowerCase());
    if (i >= 0) {
      const copy = list.slice();
      copy[i] = { ...entry, id: list[i].id };
      return { list: copy, replaced: true };
    }
    if (list.length >= MAX_PROFILES) return { list, error: `Máximo ${MAX_PROFILES} paletas guardadas.` };
    return { list: list.concat(entry), replaced: false };
  }

  function remove(list, id) {
    return list.filter(p => p.id !== id);
  }

  N.profiles = { parse, save, remove, MAX_PROFILES, MAX_NAME };
})(window.Nymphaea = window.Nymphaea || {});
