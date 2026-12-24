'use strict';

// Tabla de records local. Se carga después de game.js, que le avisa mediante window.Records.
(() => {
  const RECORDS_KEY = 'tetris-records';
  const STATS_KEY = 'tetris-stats';
  const MAX_RECORDS = 5;
  const MAX_NAME = 12;
  const DEFAULT_NAME = 'Anónimo';
  const CONFIRM_MS = 3000;

  const startOverlay = document.getElementById('start-overlay');
  const playBtn = document.getElementById('play-btn');
  const section = document.getElementById('gameover-records');
  const message = document.getElementById('record-message');
  const form = document.getElementById('record-form');
  const nameInput = document.getElementById('record-name');
  const resetButtons = document.querySelectorAll('.records-reset');

  let combo = 0;
  let pendingScore = null; // puntuación en el top todavía sin guardar
  let savedRank = -1;      // posición de la última entrada guardada, para resaltarla
  let resetTimer = null;

  function readJSON(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Sin almacenamiento disponible: el juego sigue funcionando sin records.
    }
  }

  function cleanName(name) {
    const trimmed = typeof name === 'string' ? name.trim() : '';
    return Array.from(trimmed).slice(0, MAX_NAME).join('') || DEFAULT_NAME;
  }

  function loadRecords() {
    const data = readJSON(RECORDS_KEY);
    if (!Array.isArray(data)) return [];
    return data
      .filter(e => e && Number.isFinite(e.score) && e.score > 0)
      .map(e => ({ name: cleanName(e.name), score: e.score }))
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_RECORDS);
  }

  function loadStats() {
    const data = readJSON(STATS_KEY);
    const count = v => (Number.isInteger(v) && v > 0 ? v : 0);
    return { bestCombo: count(data?.bestCombo), maxLines: count(data?.maxLines) };
  }

  // Posición que ocuparía la puntuación (los empates quedan detrás), o -1 si no entra.
  function rankFor(records, points) {
    if (points <= 0) return -1;
    const index = records.findIndex(e => points > e.score);
    const rank = index === -1 ? records.length : index;
    return rank < MAX_RECORDS ? rank : -1;
  }

  function renderTable(tbody, rows, highlight) {
    tbody.textContent = '';
    for (let i = 0; i < MAX_RECORDS; i++) {
      const entry = rows[i];
      const tr = document.createElement('tr');
      if (i === highlight) tr.className = 'highlight';
      const cells = [
        `${i + 1}.`,
        entry ? entry.name : '---',
        entry ? entry.score.toLocaleString() : '-',
      ];
      for (const text of cells) {
        const td = document.createElement('td');
        td.textContent = text;
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
  }

  function render() {
    const records = loadRecords();
    const stats = loadStats();
    for (const el of document.querySelectorAll('.records-stats')) {
      el.textContent = `Mejor combo: ${stats.bestCombo} · Líneas máx.: ${stats.maxLines}`;
    }
    renderTable(document.getElementById('start-records'), records, -1);

    const rows = [...records];
    let highlight = -1;
    if (pendingScore !== null) {
      highlight = rankFor(records, pendingScore);
      if (highlight !== -1) {
        rows.splice(highlight, 0, { name: nameInput.value.trim() || '...', score: pendingScore });
      }
    } else {
      highlight = savedRank;
    }
    renderTable(document.getElementById('gameover-table'), rows, highlight);

    form.classList.toggle('hidden', pendingScore === null);
    message.classList.toggle('hidden', highlight === -1);
    message.textContent = highlight === -1 ? '' : `¡Entraste en el top! Puesto ${highlight + 1}`;
  }

  function savePending() {
    if (pendingScore === null) return;
    const records = loadRecords();
    const rank = rankFor(records, pendingScore);
    if (rank !== -1) {
      records.splice(rank, 0, { name: cleanName(nameInput.value), score: pendingScore });
      savedRank = rank;
      writeJSON(RECORDS_KEY, records.slice(0, MAX_RECORDS));
    }
    pendingScore = null;
    render();
  }

  function disarmReset() {
    clearTimeout(resetTimer);
    for (const btn of resetButtons) {
      delete btn.dataset.armed;
      btn.textContent = 'Borrar records';
    }
  }

  function resetRecords(btn) {
    if (!btn.dataset.armed) {
      disarmReset();
      btn.dataset.armed = 'true';
      btn.textContent = '¿Seguro? Pulsa otra vez';
      resetTimer = setTimeout(disarmReset, CONFIRM_MS);
      return;
    }
    disarmReset();
    try {
      localStorage.removeItem(RECORDS_KEY);
      localStorage.removeItem(STATS_KEY);
    } catch {
      // Sin almacenamiento disponible no hay nada que borrar.
    }
    pendingScore = null;
    savedRank = -1;
    render();
  }

  window.Records = {
    onNewGame() {
      savePending();
      combo = 0;
      savedRank = -1;
      disarmReset();
      section.classList.add('hidden');
      startOverlay.classList.add('hidden');
    },

    // Se llama tras fijar cada pieza; `lines` es el total de la partida (game.js).
    onLock(cleared) {
      combo = cleared ? combo + 1 : 0;
      const stats = loadStats();
      if (combo > stats.bestCombo || lines > stats.maxLines) {
        writeJSON(STATS_KEY, {
          bestCombo: Math.max(combo, stats.bestCombo),
          maxLines: Math.max(lines, stats.maxLines),
        });
      }
    },

    onGameOver() {
      nameInput.value = '';
      savedRank = -1;
      pendingScore = rankFor(loadRecords(), score) === -1 ? null : score;
      disarmReset();
      render();
      section.classList.remove('hidden');
      if (pendingScore !== null) nameInput.focus();
    },
  };

  form.addEventListener('submit', e => {
    e.preventDefault();
    savePending();
  });

  nameInput.addEventListener('input', render);

  // Escribir el nombre no debe llegar a los atajos del juego.
  nameInput.addEventListener('keydown', e => {
    e.stopPropagation();
    // Una tecla mantenida desde la partida (p. ej. Espacio o X) no escribe ni guarda.
    if (e.repeat && (e.key.length === 1 || e.key === 'Enter')) e.preventDefault();
  });

  for (const btn of resetButtons) {
    btn.addEventListener('click', () => resetRecords(btn));
  }

  // Cerrar o recargar la página sin pulsar Guardar no pierde la puntuación.
  window.addEventListener('pagehide', savePending);

  playBtn.addEventListener('click', init);

  // game.js ya arrancó una partida: se detiene hasta pulsar Jugar.
  cancelAnimationFrame(animId);
  gameOver = true;
  render();
})();
