// Pruebas de la lógica pura, sin dependencias: node tests/run.js
const path = require('path');
global.window = {};
['color', 'palette', 'presets', 'profiles', 'exporters', 'importers'].forEach(f =>
  require(path.join(__dirname, '..', 'js', f + '.js')));
const N = window.Nymphaea;
const B = String.fromCharCode(92); // barra invertida

let failed = 0;
function test(name, fn) {
  try { fn(); console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message); }
}
function eq(a, b, msg) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg || ''} esperado ${JSON.stringify(b)}, obtenido ${JSON.stringify(a)}`);
}

test('sanitize descarta valores inválidos y acota rangos', () => {
  const s = N.palette.sanitize({ bg: '#zzz', fg: '#ABCDEF', opacity: '150', tint: null, extra: 1 });
  eq([s.bg, s.fg, s.opacity, s.tint, 'extra' in s], ['#131513', '#abcdef', 100, 50, false]);
  eq(N.palette.sanitize('basura'), N.palette.DEFAULTS);
});

test('deriveAnsi devuelve 16 colores con azul y magenta distintos', () => {
  const a = N.palette.deriveAnsi(N.palette.DEFAULTS);
  eq(a.length, 16);
  if (a[4] === a[5]) throw new Error('color4 y color5 iguales');
});

test('tema claro: negro oscuro, blanco claro y brillantes más oscuros', () => {
  const latte = N.presets.find(p => p.id === 'catppuccin-latte').colors;
  const s = N.palette.sanitize({ ...N.palette.DEFAULTS, ...latte });
  const a = N.palette.deriveAnsi(s);
  const L = N.color.luminance;
  if (!(L(a[0]) < L(s.bg) / 2)) throw new Error('color0 no es oscuro: ' + a[0]);
  if (!(L(a[7]) > L(a[0]))) throw new Error('color7 no es más claro que color0');
  if (!(L(a[9]) < L(a[1]))) throw new Error('color9 no es más oscuro que color1');
  // Y en tema oscuro, al revés:
  const d = N.palette.deriveAnsi(N.palette.DEFAULTS);
  eq([d[0], d[7]], [N.palette.DEFAULTS.surface, N.palette.DEFAULTS.fg]);
});

test('perfiles: guardar, reemplazar por nombre, borrar y validar', () => {
  const P = N.profiles, s = N.palette.DEFAULTS;
  let r = P.save([], '  Mi  paleta ', s, 'a');
  eq([r.list.length, r.list[0].name, r.replaced], [1, 'Mi paleta', false]);
  if ('opacity' in r.list[0].colors) throw new Error('el perfil no debe guardar opacity');
  r = P.save(r.list, 'mi PALETA', { ...s, bg: '#000000' }, 'b');
  eq([r.list.length, r.list[0].id, r.list[0].colors.bg, r.replaced], [1, 'a', '#000000', true]);
  eq(P.save(r.list, '   ', s).error.length > 0, true);
  eq(P.remove(r.list, 'a'), []);
  const parsed = P.parse([null, { id: 'x', name: 'ok', colors: { bg: 'roto' } }, { id: 'x', name: 'dup' }, { name: 'sin id' }]);
  eq([parsed.length, parsed[0].colors.bg], [1, N.palette.DEFAULTS.bg]);
  eq(P.parse('basura'), []);
});

test('las paletas de ejemplo tienen todos los colores válidos', () => {
  N.presets.forEach(p => N.palette.COLOR_KEYS.forEach(k => {
    if (!N.color.isHex(p.colors[k])) throw new Error(`${p.id}.${k} = ${p.colors[k]}`);
  }));
});

test('kitty.conf: exportar e importar conserva cada paleta', () => {
  N.presets.forEach(p => {
    const s = N.palette.sanitize({ ...N.palette.DEFAULTS, ...p.colors, opacity: 70 });
    const { patch } = N.importers.kitty(N.exporters.build('kitty', s, {}));
    const back = N.palette.sanitize({ ...N.palette.DEFAULTS, ...patch });
    eq(back, s, p.id);
  });
});

test('importador kitty: hex corto, mayúsculas, comentarios y nombres', () => {
  const r = N.importers.kitty('# x\nbackground #FFF\nforeground white\ncolor4 #12AbCd # nota\nbackground_opacity 0.9');
  eq(r.patch, { bg: '#ffffff', blue: '#12abcd', opacity: 90 });
  eq(r.ignored, ['foreground']);
});

test('logo de fastfetch: marcadores de color y $ escapado', () => {
  const out = N.exporters.build('fastfetch-logo', N.palette.DEFAULTS, { ascii: ' /' + B + ' $x\n ~~~' });
  eq(out, '$1 /' + B + ' $$x\n$2 ~~~\n');
});

test('config.jsonc es JSON válido sin los comentarios', () => {
  const out = N.exporters.build('fastfetch', N.palette.DEFAULTS, {});
  JSON.parse(out.replace(/^\/\/.*$/mg, ''));
});

test('strings Nix escapan barra, comillas, ${ y saltos de línea', () => {
  eq(N.exporters.nixString(B + '"${x}\n'), '"' + B + B + B + '"' + B + '${x}' + B + 'n"');
});

test('todos los destinos generan texto no vacío', () => {
  N.exporters.targets.forEach(t => {
    const out = N.exporters.build(t.id, N.palette.DEFAULTS, { ascii: 'x' });
    if (!out.trim()) throw new Error(t.id + ' vacío');
  });
});

console.log(failed ? `\n${failed} prueba(s) fallaron` : '\nTodas las pruebas pasaron');
process.exit(failed ? 1 : 0);
