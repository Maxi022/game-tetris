'use strict';

// Se carga en <head>: no tocar el DOM fuera de DOMContentLoaded.
// COLORS se declara en game.js, así que solo se lee dentro de funciones.

const NEON_GLOW = 10;
const blockSprites = new Map();

// Los bloques caros de pintar (glow, textura) se dibujan una vez en un canvas
// offscreen y luego se copian; así el estado del canvas principal no se altera.
function cachedSprite(key, width, paint) {
  let sprite = blockSprites.get(key);
  if (!sprite) {
    sprite = document.createElement('canvas');
    sprite.width = width;
    sprite.height = width;
    paint(sprite.getContext('2d'));
    blockSprites.set(key, sprite);
  }
  return sprite;
}

function roundedRectPath(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

function drawRetroBlock(context, px, py, size, color) {
  context.fillStyle = color;
  context.fillRect(px + 1, py + 1, size - 2, size - 2);
  // highlight
  context.fillStyle = 'rgba(255,255,255,0.12)';
  context.fillRect(px + 1, py + 1, size - 2, 4);
}

function drawNeonBlock(context, px, py, size, color) {
  const pad = NEON_GLOW * 2;
  const sprite = cachedSprite(`neon|${color}|${size}`, size + pad * 2, g => {
    g.shadowColor = color;
    g.shadowBlur = NEON_GLOW;
    g.fillStyle = color;
    g.fillRect(pad + 2, pad + 2, size - 4, size - 4);
    g.shadowBlur = 0;
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(pad + 5, pad + 5, size - 10, size - 10);
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.lineWidth = 1;
    g.strokeRect(pad + 2.5, pad + 2.5, size - 5, size - 5);
  });
  context.drawImage(sprite, px - pad, py - pad);
}

function drawPastelBlock(context, px, py, size, color) {
  context.fillStyle = color;
  roundedRectPath(context, px + 1.5, py + 1.5, size - 3, size - 3, size * 0.28);
  context.fill();
  context.strokeStyle = 'rgba(0,0,0,0.12)';
  context.lineWidth = 1;
  context.stroke();
  context.fillStyle = 'rgba(255,255,255,0.45)';
  roundedRectPath(context, px + 6, py + 4, size - 12, size * 0.2, size * 0.1);
  context.fill();
}

function drawPixelBlock(context, px, py, size, color) {
  const sprite = cachedSprite(`pixel|${color}|${size}`, size, g => {
    const unit = size / 10;
    const pixel = (col, row, width, height, fill) => {
      g.fillStyle = fill;
      g.fillRect(col * unit, row * unit, width * unit, height * unit);
    };
    pixel(0, 0, 10, 10, color);
    // trama tipo dithering
    for (let row = 2; row < 8; row++)
      for (let col = 2; col < 8; col++)
        if ((row + col) % 2 === 0) pixel(col, row, 1, 1, 'rgba(0,0,0,0.18)');
    // bisel: luz arriba e izquierda, sombra abajo y derecha
    pixel(0, 0, 10, 1, 'rgba(255,255,255,0.5)');
    pixel(0, 1, 1, 9, 'rgba(255,255,255,0.5)');
    pixel(1, 9, 9, 1, 'rgba(0,0,0,0.45)');
    pixel(9, 1, 1, 8, 'rgba(0,0,0,0.45)');
    // brillo en la esquina
    pixel(2, 2, 2, 1, 'rgba(255,255,255,0.8)');
    pixel(2, 3, 1, 1, 'rgba(255,255,255,0.8)');
  });
  context.drawImage(sprite, px, py);
}

// Cada paleta usa los índices 1–12 de PIECES (7 estándar + 5 raras).
const SKINS = {
  retro: {
    get palette() { return COLORS; },
    draw: drawRetroBlock,
  },
  neon: {
    palette: [
      null,
      '#00f6ff', '#fff200', '#c400ff', '#39ff14', '#ff1744', '#2979ff',
      '#ff9100', '#ff2bd6', '#00ffc3', '#c6ff00', '#ffc400', '#b3c7ff',
    ],
    draw: drawNeonBlock,
    forcedTheme: 'dark',
  },
  pastel: {
    palette: [
      null,
      '#9ed9e6', '#f7dc8b', '#cdb4e8', '#b2dfab', '#f4a9a8', '#a9bdf0',
      '#f8c396', '#f5b3d1', '#9bd9cb', '#d6e594', '#f3cb72', '#bccad8',
    ],
    draw: drawPastelBlock,
  },
  pixel: {
    palette: [
      null,
      '#29adff', '#e8c020', '#9b5de5', '#00b843', '#e8364f', '#3b5dc9',
      '#ef7d00', '#e85d9f', '#008f7a', '#94b80e', '#d89b00', '#7b8794',
    ],
    draw: drawPixelBlock,
  },
};

function storedSkin() {
  const id = localStorage.getItem('skin');
  return Object.prototype.hasOwnProperty.call(SKINS, id) ? id : 'retro';
}

let activeSkin = storedSkin();

document.addEventListener('DOMContentLoaded', () => {
  const select = document.getElementById('skin-select');
  select.value = activeSkin;
  select.addEventListener('change', () => {
    activeSkin = select.value;
    localStorage.setItem('skin', activeSkin);
    // applyTheme (game.js) aplica las clases, recalcula la rejilla y redibuja
    applyTheme(localStorage.getItem('theme') === 'light' ? 'light' : 'dark');
    // sin foco, las flechas del juego no cambian la opción
    select.blur();
  });
  // Si el foco se queda (se reelige la misma opción o se cierra la lista), las
  // teclas del juego no deben cambiar el skin. Alt+flecha sigue abriendo la lista.
  select.addEventListener('keydown', e => {
    if (e.altKey || !/^(Arrow(Left|Right|Up|Down)|Space|Key[PX])$/.test(e.code)) return;
    e.preventDefault();
    select.blur();
  });
});
