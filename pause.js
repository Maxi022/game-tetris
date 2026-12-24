'use strict';

// Menú de pausa. Se carga antes de game.js: init, togglePause y paused
// viven allí y solo se usan aquí dentro de funciones y manejadores.

const pauseOverlay = document.getElementById('pause-overlay');
const resumeBtn = document.getElementById('resume-btn');
const pauseRestartBtn = document.getElementById('pause-restart-btn');
const controlsBtn = document.getElementById('controls-btn');
const pauseControls = document.getElementById('pause-controls');
const startLevelSelect = document.getElementById('start-level');

let nextStartLevel = Number(startLevelSelect.value); // elegido en el menú
let startLevel = nextStartLevel; // el de la partida en curso

// Teclas pulsadas durante la pausa: se ignoran hasta que se sueltan.
const blockedKeys = new Set();

function dropIntervalFor(level) {
  return Math.max(100, 1000 - (level - 1) * 90);
}

function isKeyBlocked(e) {
  if (paused) {
    blockedKeys.add(e.code);
    return true;
  }
  // Una pulsación nueva implica que la anterior ya se soltó (aunque se perdiera el keyup).
  if (!e.repeat) blockedKeys.delete(e.code);
  return blockedKeys.has(e.code);
}

function showPauseControls(show) {
  pauseControls.hidden = !show;
  controlsBtn.textContent = show ? 'Ocultar controles' : 'Ver controles';
  controlsBtn.setAttribute('aria-expanded', String(show));
}

function openPauseMenu() {
  pauseOverlay.classList.remove('hidden');
}

function closePauseMenu() {
  if (pauseOverlay.contains(document.activeElement)) document.activeElement.blur();
  pauseOverlay.classList.add('hidden');
  showPauseControls(false);
}

document.addEventListener('keyup', e => blockedKeys.delete(e.code));
resumeBtn.addEventListener('click', () => togglePause());
pauseRestartBtn.addEventListener('click', () => init());
controlsBtn.addEventListener('click', () => showPauseControls(pauseControls.hidden));
startLevelSelect.addEventListener('change', () => {
  nextStartLevel = Number(startLevelSelect.value);
});
