// Paletas de ejemplo. Los valores de esquemas conocidos vienen de sus paletas
// públicas (todas con licencia MIT); acá solo se mapean a los campos de Nymphaea.
(function (N) {
  const presets = [
    {
      id: 'nymphaea', name: 'Nymphaea',
      colors: { ...N.palette.DEFAULTS }
    },
    {
      id: 'catppuccin-mocha', name: 'Catppuccin Mocha',
      colors: {
        bg: '#1e1e2e', surface: '#313244', selbg: '#585b70', fg: '#cdd6f4', muted: '#6c7086', cursor: '#f5e0dc',
        red: '#f38ba8', green: '#a6e3a1', yellow: '#f9e2af', blue: '#89b4fa', magenta: '#f5c2e7', cyan: '#94e2d5'
      }
    },
    {
      id: 'catppuccin-latte', name: 'Catppuccin Latte',
      colors: {
        bg: '#eff1f5', surface: '#ccd0da', selbg: '#acb0be', fg: '#4c4f69', muted: '#9ca0b0', cursor: '#dc8a78',
        red: '#d20f39', green: '#40a02b', yellow: '#df8e1d', blue: '#1e66f5', magenta: '#ea76cb', cyan: '#179299'
      }
    },
    {
      id: 'nord', name: 'Nord',
      colors: {
        bg: '#2e3440', surface: '#3b4252', selbg: '#434c5e', fg: '#d8dee9', muted: '#4c566a', cursor: '#d8dee9',
        red: '#bf616a', green: '#a3be8c', yellow: '#ebcb8b', blue: '#81a1c1', magenta: '#b48ead', cyan: '#88c0d0'
      }
    },
    {
      id: 'gruvbox-dark', name: 'Gruvbox Dark',
      colors: {
        bg: '#282828', surface: '#3c3836', selbg: '#504945', fg: '#ebdbb2', muted: '#928374', cursor: '#ebdbb2',
        red: '#cc241d', green: '#98971a', yellow: '#d79921', blue: '#458588', magenta: '#b16286', cyan: '#689d6a'
      }
    },
    {
      id: 'tokyo-night', name: 'Tokyo Night',
      colors: {
        bg: '#1a1b26', surface: '#24283b', selbg: '#33467c', fg: '#c0caf5', muted: '#565f89', cursor: '#c0caf5',
        red: '#f7768e', green: '#9ece6a', yellow: '#e0af68', blue: '#7aa2f7', magenta: '#bb9af7', cyan: '#7dcfff'
      }
    },
    {
      id: 'rose-pine', name: 'Rosé Pine',
      colors: {
        bg: '#191724', surface: '#26233a', selbg: '#403d52', fg: '#e0def4', muted: '#6e6a86', cursor: '#524f67',
        red: '#eb6f92', green: '#31748f', yellow: '#f6c177', blue: '#9ccfd8', magenta: '#c4a7e7', cyan: '#ebbcba'
      }
    }
  ];

  // Solo colores: la opacidad y el tint son preferencias del usuario y se conservan.
  presets.forEach(p => {
    delete p.colors.opacity;
    delete p.colors.tint;
  });

  N.presets = presets;
})(window.Nymphaea = window.Nymphaea || {});
