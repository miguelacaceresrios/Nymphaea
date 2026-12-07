// Generadores de archivos de configuración a partir del estado. Puros: estado -> texto.
(function (N) {
  function kitty(s, opts) {
    const a = N.palette.deriveAnsi(s);
    const hasImage = opts && opts.hasImage;
    const lines = [
      '# Generado con Nymphaea',
      `background ${s.bg}`,
      `foreground ${s.fg}`,
      `cursor ${s.cursor}`,
      `selection_background ${s.selbg}`,
      `selection_foreground ${s.fg}`,
      '',
      ...a.map((c, i) => `color${i}${i < 10 ? ' ' : ''} ${c}`),
      '',
      `background_opacity ${(s.opacity / 100).toFixed(2)}`
    ];
    if (hasImage) {
      lines.push(
        '# Cambiá la ruta por la de tu imagen:',
        '# background_image /ruta/a/tu/imagen.png',
        'background_image_layout scaled',
        `background_tint ${(s.tint / 100).toFixed(2)}`
      );
    }
    return lines.join('\n') + '\n';
  }

  N.exporters = { kitty };
})(window.Nymphaea = window.Nymphaea || {});
