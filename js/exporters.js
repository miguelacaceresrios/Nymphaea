// Generadores de archivos de configuración. Puros: (estado, contexto) -> texto.
// Cada app tiene un "builder de datos" compartido entre su formato nativo y el módulo
// de home-manager, para que ambos salgan siempre iguales.
(function (N) {
  const { deriveAnsi, logoLineRole } = N.palette;
  const HEADER = 'Generado con Nymphaea';

  // ---------- datos compartidos ----------

  function kittyData(s) {
    const a = deriveAnsi(s);
    return [
      ['background', s.bg],
      ['foreground', s.fg],
      ['cursor', s.cursor],
      ['selection_background', s.selbg],
      ['selection_foreground', s.fg],
      ...a.map((c, i) => ['color' + i, c]),
      ['background_opacity', (s.opacity / 100).toFixed(2)]
    ];
  }

  function dunstData(s) {
    const base = { background: s.surface, foreground: s.muted };
    return {
      global: {
        frame_width: 1,
        corner_radius: 10,
        separator_color: 'frame',
        markup: 'full',
        // "\\n" queda como los dos caracteres \n, que dunst interpreta como salto de línea.
        format: `<span foreground='${s.magenta}'><b>%s</b></span>\\n%b`
      },
      urgency_low: { ...base, frame_color: s.selbg },
      urgency_normal: { ...base, frame_color: s.magenta + '55' },
      urgency_critical: { ...base, frame_color: s.red }
    };
  }

  // Fastfetch usa nombres ANSI: hereda los colores que kitty ya tiene configurados.
  function fastfetchData() {
    const mod = (type, key) => ({ type, key });
    return {
      logo: {
        type: 'file',
        source: '~/.config/fastfetch/logo.txt',
        color: { 1: 'magenta', 2: 'green' },
        padding: { right: 3 }
      },
      display: {
        separator: ': ',
        color: { keys: 'magenta', separator: 'bright_black' }
      },
      modules: [
        { type: 'title', color: { user: 'blue', at: 'bright_black', host: 'blue' } },
        'separator',
        mod('os', 'os'), mod('kernel', 'kernel'), mod('wm', 'wm'), mod('shell', 'shell'),
        mod('terminal', 'terminal'), mod('packages', 'packages'), mod('memory', 'memory'),
        mod('uptime', 'uptime'),
        'break',
        'colors'
      ]
    };
  }

  // Logo con marcadores de color de fastfetch: $1 (magenta) y $2 (verde). "$" literal = "$$".
  function fastfetchLogo(ascii) {
    return ascii.split('\n')
      .map(line => '$' + logoLineRole(line) + line.replace(/\$/g, '$$$$'))
      .join('\n') + '\n';
  }

  // ---------- formatos nativos ----------

  function kitty(s, ctx) {
    const lines = ['# ' + HEADER];
    kittyData(s).forEach(([k, v]) => {
      if (k === 'color0' || k === 'background_opacity') lines.push('');
      lines.push(`${k.padEnd(20)} ${v}`);
    });
    if (ctx.hasImage) {
      lines.push(
        '# Cambiá la ruta por la de tu imagen:',
        '# background_image /ruta/a/tu/imagen.png',
        'background_image_layout scaled',
        `background_tint ${(s.tint / 100).toFixed(2)}`
      );
    }
    return lines.join('\n') + '\n';
  }

  function rofi(s) {
    return `/* ${HEADER} */
* {
    bg:      ${s.bg};
    surface: ${s.surface};
    selbg:   ${s.selbg};
    fg:      ${s.fg};
    muted:   ${s.muted};
    accent:  ${s.green};
    prompt:  ${s.magenta};

    background-color: transparent;
    text-color:       @fg;
}

window {
    width:            480px;
    padding:          10px;
    background-color: @bg;
    border:           1px;
    border-color:     @selbg;
    border-radius:    10px;
}

inputbar {
    children:         [ prompt, entry ];
    spacing:          8px;
    padding:          8px 10px;
    background-color: @surface;
    border-radius:    6px;
}

prompt { text-color: @prompt; }

entry {
    placeholder:       "buscar...";
    placeholder-color: @muted;
}

listview {
    lines:        6;
    spacing:      2px;
    margin:       6px 0 0 0;
    fixed-height: false;
}

element {
    padding:       7px 10px;
    border-radius: 5px;
}

element normal.normal, element alternate.normal {
    background-color: transparent;
    text-color:       @fg;
}

element selected.normal {
    background-color: @accent;
    text-color:       @bg;
}

element-text, element-icon {
    background-color: inherit;
    text-color:       inherit;
}
`;
  }

  function iniValue(v) {
    return typeof v === 'number' ? String(v) : `"${String(v).replace(/"/g, '\\"')}"`;
  }

  function dunst(s) {
    const out = ['# ' + HEADER];
    Object.entries(dunstData(s)).forEach(([section, kv]) => {
      out.push('', `[${section}]`);
      Object.entries(kv).forEach(([k, v]) => out.push(`    ${k} = ${iniValue(v)}`));
    });
    return out.join('\n') + '\n';
  }

  function fastfetch() {
    const data = {
      $schema: 'https://github.com/fastfetch-cli/fastfetch/raw/dev/doc/json_schema.json',
      ...fastfetchData()
    };
    return `// ${HEADER}\n// Guardá el logo en ~/.config/fastfetch/logo.txt\n` + JSON.stringify(data, null, 2) + '\n';
  }

  function fastfetchLogoFile(s, ctx) {
    return fastfetchLogo(ctx.ascii);
  }

  function eww(s) {
    return `// ${HEADER}
$bg: ${s.bg};
$surface: ${s.surface};
$selbg: ${s.selbg};
$fg: ${s.fg};
$muted: ${s.muted};
$cursor: ${s.cursor};
$red: ${s.red};
$green: ${s.green};
$yellow: ${s.yellow};
$blue: ${s.blue};
$magenta: ${s.magenta};
$cyan: ${s.cyan};

// Clases de ejemplo, iguales al mockup:
.bar {
  background-color: $surface;
  color: $fg;
  border: 1px solid $selbg;
  border-radius: 10px;
  padding: 4px 14px;
}
.workspace { color: $muted; padding: 2px 8px; border-radius: 5px; }
.workspace.active { background-color: $green; color: $bg; }
.cpu { color: $green; }
.ram { color: $yellow; }
.vol { color: $blue; }
`;
  }

  // ---------- Nix / home-manager ----------

  function nixString(str) {
    return '"' + String(str)
      .replace(/\\/g, '\\\\')
      .replace(/"/g, '\\"')
      .replace(/\$\{/g, '\\${')
      .replace(/\n/g, '\\n') + '"';
  }

  function nixKey(k) {
    return /^[A-Za-z_][A-Za-z0-9_'-]*$/.test(k) ? k : nixString(k);
  }

  function toNix(v, indent) {
    indent = indent || '';
    const next = indent + '  ';
    if (Array.isArray(v)) {
      if (!v.length) return '[ ]';
      return '[\n' + v.map(x => next + toNix(x, next)).join('\n') + '\n' + indent + ']';
    }
    if (v && typeof v === 'object') {
      const entries = Object.entries(v);
      if (!entries.length) return '{ }';
      return '{\n' + entries.map(([k, x]) => `${next}${nixKey(k)} = ${toNix(x, next)};`).join('\n') + '\n' + indent + '}';
    }
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    return nixString(v);
  }

  function homeManager(s, ctx) {
    const kittySettings = Object.fromEntries(kittyData(s));
    return `# ${HEADER}: módulo de home-manager.
# Uso: guardalo junto a tu home.nix e importalo con  imports = [ ./nymphaea.nix ];
# Este módulo solo pone colores; habilitá cada programa (programs.kitty.enable = true; etc.) donde ya lo tengas.
{ ... }:
{
  programs.kitty.settings = ${toNix(kittySettings, '  ')};

  services.dunst.settings = ${toNix(dunstData(s), '  ')};

  programs.fastfetch.settings = ${toNix(fastfetchData(), '  ')};

  xdg.configFile."fastfetch/logo.txt".text = ${nixString(fastfetchLogo(ctx.ascii))};

  # Rofi: guardá el tema exportado como nymphaea.rasi junto a este archivo.
  programs.rofi.theme = ./nymphaea.rasi;

  # Eww: home-manager no maneja sus estilos; copiá colors.scss a ~/.config/eww/ e importalo en eww.scss.
}
`;
  }

  // ---------- registro ----------

  const targets = [
    { id: 'kitty', label: 'kitty: kitty.conf', filename: 'kitty.conf', path: '~/.config/kitty/kitty.conf', build: kitty },
    { id: 'rofi', label: 'rofi: nymphaea.rasi', filename: 'nymphaea.rasi', path: '~/.config/rofi/nymphaea.rasi (en config.rasi: @theme "nymphaea")', build: rofi },
    { id: 'dunst', label: 'dunst: dunstrc', filename: 'dunstrc', path: '~/.config/dunst/dunstrc', build: dunst },
    { id: 'fastfetch', label: 'fastfetch: config.jsonc', filename: 'config.jsonc', path: '~/.config/fastfetch/config.jsonc', build: fastfetch },
    { id: 'fastfetch-logo', label: 'fastfetch: logo.txt', filename: 'logo.txt', path: '~/.config/fastfetch/logo.txt', build: fastfetchLogoFile },
    { id: 'eww', label: 'eww: colors.scss', filename: 'colors.scss', path: '~/.config/eww/colors.scss (en eww.scss: @import "colors";)', build: eww },
    { id: 'home-manager', label: 'NixOS: home-manager (nymphaea.nix)', filename: 'nymphaea.nix', path: 'junto a tu home.nix', build: homeManager }
  ];

  function build(id, s, ctx) {
    const t = targets.find(x => x.id === id) || targets[0];
    return t.build(s, { hasImage: false, ascii: '', ...ctx });
  }

  N.exporters = { targets, build, toNix, nixString };
})(window.Nymphaea = window.Nymphaea || {});
