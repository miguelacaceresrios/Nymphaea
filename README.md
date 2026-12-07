# Nymphaea

Previewer de rice para Linux en una página web, sin dependencias ni build. Armá tu paleta
sobre un escritorio de mentira (barra, kitty con fastfetch, rofi y dunst) que se actualiza en
vivo, exportá la config lista para pegar y recién ahí tocá tu sistema. La página entera toma
tus colores.

Probalo online: https://miguelacaceresrios.github.io/Nymphaea/

Por ahora los mockups y valores de ejemplo apuntan a **NixOS**.

## Uso

Abrí `index.html` en el navegador. No necesita servidor.

La portada es un jardín zen que toma tu paleta, con islas de musgo, un camino de piedras y
un estanque con koi. Mové el cursor para rastrillar la arena, hacé clic en la arena para dejar
círculos o en el agua para hacer ondas: los koi se acercan como si les dieras de comer, y
huyen si les acercás el cursor.

- Arrancá desde una paleta de ejemplo: Nymphaea, Catppuccin Mocha y Latte, Nord, Gruvbox Dark,
  Tokyo Night o Rosé Pine.
- O pegá tu `kitty.conf` en "Importar" para cargar tus colores actuales.
- Guardá tus variantes en "Mis paletas" (quedan en tu navegador).
- Editá los colores base y los seis acentos ANSI; los 16 colores del terminal se derivan solos
  (con fondo claro se invierten negro y blanco para que todo siga legible).
- La opacidad afecta solo al fondo del terminal, igual que `background_opacity` en kitty
  (el damero representa tu escritorio).
- Subí una imagen para probarla como fondo del terminal, con tint ajustable.
- Editá el ASCII del logo y mirá cómo queda coloreado.
- En "Exportar" elegí el archivo, y copialo o descargalo. Se actualiza en vivo y te indica
  dónde va.

## Exportaciones

| Archivo | Destino |
| --- | --- |
| `kitty.conf` | `~/.config/kitty/kitty.conf` |
| `nymphaea.rasi` | `~/.config/rofi/` y en `config.rasi`: `@theme "nymphaea"` |
| `dunstrc` | `~/.config/dunst/dunstrc` |
| `config.jsonc` + `logo.txt` | `~/.config/fastfetch/` |
| `colors.scss` | `~/.config/eww/` y en `eww.scss`: `@import "colors";` |
| `nymphaea.nix` | módulo de home-manager: `imports = [ ./nymphaea.nix ];` |

Fastfetch usa los nombres de color ANSI (`magenta`, `blue`...), así toma la paleta del
terminal que configuraste con kitty. El módulo de NixOS genera kitty, dunst y fastfetch
desde los mismos datos que los archivos sueltos, y apunta rofi al `.rasi` exportado.

La paleta se guarda en tu navegador (localStorage). Nada se envía a ningún lado.

## Estructura

```text
index.html        marcado
css/style.css     estilos (toda la interfaz toma la paleta vía variables --c-*)
assets/           logo del loto y tipografías locales (OFL)
js/color.js       utilidades de color (puras)
js/palette.js     modelo de paleta: defaults, validación, derivación ANSI (puro)
js/presets.js     paletas de ejemplo
js/profiles.js    paletas guardadas por el usuario (puro)
js/exporters.js   generadores de configs y módulo home-manager (puros: estado -> texto)
js/importers.js   lectores de configs existentes (puros: texto -> estado)
js/garden.js      jardín zen interactivo de la portada (canvas, teñido con la paleta)
js/app.js         interfaz y mockups
tests/run.js      pruebas de la lógica pura
```

Para correr las pruebas (solo hace falta Node, sin instalar nada):

```sh
node tests/run.js
```

La lógica pura no toca el DOM, así se puede reutilizar si más adelante se porta a escritorio.

## Roadmap

- Importar desde otros formatos (Xresources, alacritty, foot).
- Publicar en GitHub Pages.
- Más adelante: app de escritorio (Tauri) que lea y escriba los dotfiles directo del disco.

## Licencia

MIT. Las paletas de ejemplo de Catppuccin, Nord, Gruvbox, Tokyo Night y Rosé Pine son de
sus respectivos autores, también bajo MIT.
