(() => {
  'use strict';

  // ========== Difficulty Configurations ==========
  const DIFFICULTIES = {
    easy:   { label: 'Easy',   rows: 9,  cols: 9,  mines: 10 },
    medium: { label: 'Medium', rows: 16, cols: 16, mines: 40 },
    hard:   { label: 'Hard',   rows: 16, cols: 30, mines: 99 }
  };

  const STORAGE_KEYS = {
    leaderboard: 'minesweeper_leaderboard_v1',
    theme: 'minesweeper_theme_v1',
    sound: 'minesweeper_sound_v1'
  };

  // ========== Game State ==========
  let currentDifficulty = 'easy';
  let rows = DIFFICULTIES.easy.rows;
  let cols = DIFFICULTIES.easy.cols;
  let totalMines = DIFFICULTIES.easy.mines;

  let board = [];
  let revealedCount = 0;
  let flagCount = 0;
  let gameState = 'ready'; // 'ready' | 'playing' | 'win' | 'lose'
  let firstClick = true;
  let timer = 0;
  let timerInterval = null;
  let flagMode = false;
  let soundEnabled = true;
  let activeLeaderboardTab = 'easy';
  let focusedCell = { r: 0, c: 0 };
  let audioCtx = null;

  // ========== DOM References ==========
  const boardEl = document.getElementById('board');
  const mineCounterEl = document.getElementById('mine-counter');
  const timerEl = document.getElementById('timer');
  const statusTextEl = document.getElementById('status-text');
  const restartBtn = document.getElementById('restart-btn');
  const restartEmoji = document.getElementById('restart-emoji');
  const difficultyBadge = document.getElementById('difficulty-badge');
  const diffButtons = document.querySelectorAll('.diff-btn');

  const welcomeScreen = document.getElementById('welcome-screen');
  const playBtn = document.getElementById('play-btn');

  const confirmModal = document.getElementById('confirm-modal');
  const confirmCancel = document.getElementById('confirm-cancel');
  const confirmRestart = document.getElementById('confirm-restart');

  const leaderboardModal = document.getElementById('leaderboard-modal');
  const leaderboardBtn = document.getElementById('leaderboard-btn');
  const closeLeaderboard = document.getElementById('close-leaderboard');
  const closeLeaderboardFooter = document.getElementById('close-leaderboard-footer');
  const clearLeaderboardBtn = document.getElementById('clear-leaderboard');
  const leaderboardList = document.getElementById('leaderboard-list');
  const tabButtons = document.querySelectorAll('.tab-btn');

  const soundToggle = document.getElementById('sound-toggle');
  const themeToggle = document.getElementById('theme-toggle');
  const modeToggle = document.getElementById('mode-toggle');
  const modeIcon = document.getElementById('mode-icon');
  const modeLabel = document.getElementById('mode-label');

  // ========== Sound Engine (Web Audio API) ==========
  function playSound(type) {
    if (!soundEnabled) return;
    try {
      if (!audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        audioCtx = new AudioContextClass();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }

      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      switch (type) {
        case 'reveal':
          osc.type = 'sine';
          osc.frequency.setValueAtTime(520, now);
          osc.frequency.exponentialRampToValueAtTime(680, now + 0.05);
          gain.gain.setValueAtTime(0.06, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
          osc.start(now);
          osc.stop(now + 0.06);
          break;
        case 'flag':
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(380, now);
          osc.frequency.exponentialRampToValueAtTime(480, now + 0.06);
          gain.gain.setValueAtTime(0.08, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
          osc.start(now);
          osc.stop(now + 0.08);
          break;
        case 'lose':
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(190, now);
          osc.frequency.exponentialRampToValueAtTime(55, now + 0.4);
          gain.gain.setValueAtTime(0.14, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
          osc.start(now);
          osc.stop(now + 0.42);
          break;
        case 'win':
          playNotes([523.25, 659.25, 783.99, 1046.5], 0.09);
          break;
      }
    } catch {
      // Fail silently if audio is blocked
    }
  }

  function playNotes(frequencies, duration) {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    frequencies.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * duration);
      gain.gain.setValueAtTime(0.09, now + i * duration);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (i + 1) * duration + 0.08);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + i * duration);
      osc.stop(now + (i + 1) * duration + 0.09);
    });
  }

  // ========== Helpers ==========
  function formatCounter(num) {
    const clamped = Math.max(-99, Math.min(999, num));
    if (clamped < 0) return `-${String(Math.abs(clamped)).padStart(2, '0')}`;
    return String(clamped).padStart(3, '0');
  }

  function getNeighbors(r, c) {
    const neighbors = [];
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
          neighbors.push([nr, nc]);
        }
      }
    }
    return neighbors;
  }

  // ========== Timer ==========
  function startTimer() {
    stopTimer();
    timerInterval = setInterval(() => {
      timer += 1;
      timerEl.textContent = formatCounter(timer);
      if (timer >= 999) stopTimer();
    }, 1000);
  }

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  // ========== Game Initialization ==========
  function initGame(diffKey = currentDifficulty) {
    currentDifficulty = diffKey;
    const config = DIFFICULTIES[diffKey];
    rows = config.rows;
    cols = config.cols;
    totalMines = config.mines;

    stopTimer();
    timer = 0;
    revealedCount = 0;
    flagCount = 0;
    firstClick = true;
    gameState = 'ready';
    focusedCell = { r: 0, c: 0 };

    // Update UI
    mineCounterEl.textContent = formatCounter(totalMines);
    timerEl.textContent = '000';
    difficultyBadge.textContent = `${config.label} • ${cols}×${rows}`;
    updateStatus('Ready', 'ready', '🙂');
    boardEl.classList.remove('win-anim', 'lose-anim');

    diffButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.difficulty === diffKey);
    });

    // Create blank board data
    board = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => ({
        isMine: false,
        isRevealed: false,
        isFlagged: false,
        neighborMines: 0,
        el: null
      }))
    );

    renderBoard();
  }

  function renderBoard() {
    boardEl.innerHTML = '';
    boardEl.style.gridTemplateColumns = `repeat(${cols}, var(--cell-size))`;

    const fragment = document.createDocumentFragment();
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cellBtn = document.createElement('button');
        cellBtn.type = 'button';
        cellBtn.className = 'cell';
        cellBtn.dataset.row = r;
        cellBtn.dataset.col = c;
        cellBtn.setAttribute('role', 'gridcell');
        cellBtn.setAttribute('aria-label', `Row ${r + 1}, Column ${c + 1}, hidden`);

        cellBtn.addEventListener('click', () => handleCellClick(r, c));
        cellBtn.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          toggleFlag(r, c);
        });
        cellBtn.addEventListener('keydown', (e) => handleCellKeydown(e, r, c));

        board[r][c].el = cellBtn;
        fragment.appendChild(cellBtn);
      }
    }
    boardEl.appendChild(fragment);
  }

  // Place mines safely AFTER the first click
  function placeMines(safeR, safeC) {
    let placed = 0;
    while (placed < totalMines) {
      const r = Math.floor(Math.random() * rows);
      const c = Math.floor(Math.random() * cols);
      if (board[r][c].isMine) continue;
      // Guarantee first clicked cell and immediate neighbors are safe when possible
      const isSafeZone = Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1;
      if (isSafeZone && totalMines < rows * cols - 9) continue;
      if (r === safeR && c === safeC) continue;

      board[r][c].isMine = true;
      placed++;
    }

    // Calculate neighbor mine counts
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (board[r][c].isMine) continue;
        board[r][c].neighborMines = getNeighbors(r, c).filter(
          ([nr, nc]) => board[nr][nc].isMine
        ).length;
      }
    }
  }

  // ========== Gameplay Actions ==========
  function handleCellClick(r, c) {
    if (gameState === 'win' || gameState === 'lose') return;
    if (flagMode) {
      toggleFlag(r, c);
      return;
    }
    revealCell(r, c);
  }

  function toggleFlag(r, c) {
    if (gameState === 'win' || gameState === 'lose') return;
    const cell = board[r][c];
    if (cell.isRevealed) return;

    cell.isFlagged = !cell.isFlagged;
    flagCount += cell.isFlagged ? 1 : -1;

    cell.el.classList.toggle('flagged', cell.isFlagged);
    cell.el.textContent = cell.isFlagged ? '🚩' : '';
    cell.el.setAttribute(
      'aria-label',
      `Row ${r + 1}, Column ${c + 1}, ${cell.isFlagged ? 'flagged' : 'hidden'}`
    );

    mineCounterEl.textContent = formatCounter(totalMines - flagCount);
    playSound('flag');
  }

  function revealCell(startR, startC) {
    const startCell = board[startR][startC];
    if (startCell.isRevealed || startCell.isFlagged) return;

    if (firstClick) {
      firstClick = false;
      placeMines(startR, startC);
      gameState = 'playing';
      updateStatus('Playing', 'playing', '🙂');
      startTimer();
    }

    if (startCell.isMine) {
      triggerLose(startR, startC);
      return;
    }

    // Iterative flood-fill (BFS) to avoid stack overflow on large boards
    const queue = [[startR, startC]];
    while (queue.length > 0) {
      const [r, c] = queue.shift();
      const cell = board[r][c];
      if (cell.isRevealed || cell.isFlagged || cell.isMine) continue;

      cell.isRevealed = true;
      revealedCount++;

      cell.el.classList.add('revealed');
      cell.el.disabled = true;

      if (cell.neighborMines > 0) {
        cell.el.textContent = cell.neighborMines;
        cell.el.classList.add(`num-${cell.neighborMines}`);
        cell.el.setAttribute(
          'aria-label',
          `Row ${r + 1}, Column ${c + 1}, ${cell.neighborMines} neighboring mines`
        );
      } else {
        cell.el.setAttribute('aria-label', `Row ${r + 1}, Column ${c + 1}, empty`);
        getNeighbors(r, c).forEach(([nr, nc]) => {
          if (!board[nr][nc].isRevealed && !board[nr][nc].isFlagged) {
            queue.push([nr, nc]);
          }
        });
      }
    }

    playSound('reveal');
    checkWin();
  }

  function checkWin() {
    const totalSafeCells = rows * cols - totalMines;
    if (revealedCount === totalSafeCells) {
      gameState = 'win';
      stopTimer();
      updateStatus('You Win!', 'win', '😎');
      boardEl.classList.add('win-anim');
      revealAllMines(true);
      mineCounterEl.textContent = '000';
      saveScore(currentDifficulty, timer);
      playSound('win');
    }
  }

  function triggerLose(hitR, hitC) {
    gameState = 'lose';
    stopTimer();
    updateStatus('Game Over', 'lose', '😵');
    boardEl.classList.add('lose-anim');
    revealAllMines(false, hitR, hitC);
    playSound('lose');
  }

  function revealAllMines(won, hitR = -1, hitC = -1) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = board[r][c];
        cell.el.classList.add('game-over');
        if (cell.isMine) {
          if (won) {
            cell.el.textContent = '🚩';
            cell.el.classList.add('flagged');
          } else if (r === hitR && c === hitC) {
            cell.el.textContent = '💥';
            cell.el.classList.add('mine-hit');
          } else if (!cell.isFlagged) {
            cell.el.textContent = '💣';
            cell.el.classList.add('mine-shown');
          }
        } else if (!won && cell.isFlagged) {
          cell.el.textContent = '❌';
        }
      }
    }
  }

  function updateStatus(text, stateClass, emoji) {
    statusTextEl.textContent = text;
    statusTextEl.className = `status-text ${stateClass}`;
    restartEmoji.textContent = emoji;
  }

  // ========== Keyboard Accessibility ==========
  function handleCellKeydown(e, r, c) {
    let nr = r;
    let nc = c;
    if (e.key === 'ArrowUp') nr = Math.max(0, r - 1);
    else if (e.key === 'ArrowDown') nr = Math.min(rows - 1, r + 1);
    else if (e.key === 'ArrowLeft') nc = Math.max(0, c - 1);
    else if (e.key === 'ArrowRight') nc = Math.min(cols - 1, c + 1);
    else if (e.key.toLowerCase() === 'f') {
      e.preventDefault();
      toggleFlag(r, c);
      return;
    } else {
      return;
    }

    e.preventDefault();
    focusedCell = { r: nr, c: nc };
    board[nr][nc].el.focus();
  }

  // ========== Leaderboard (localStorage) ==========
  function loadLeaderboard() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.leaderboard);
      return raw ? JSON.parse(raw) : { easy: [], medium: [], hard: [] };
    } catch {
      return { easy: [], medium: [], hard: [] };
    }
  }

  function saveScore(diff, seconds) {
    const data = loadLeaderboard();
    if (!Array.isArray(data[diff])) data[diff] = [];
    data[diff].push({
      time: seconds,
      date: new Date().toLocaleDateString()
    });
    data[diff].sort((a, b) => a.time - b.time);
    data[diff] = data[diff].slice(0, 5); // Top 5
    localStorage.setItem(STORAGE_KEYS.leaderboard, JSON.stringify(data));
  }

  function renderLeaderboard(diff = activeLeaderboardTab) {
    activeLeaderboardTab = diff;
    tabButtons.forEach((btn) => {
      const isActive = btn.dataset.tab === diff;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });

    const data = loadLeaderboard();
    const scores = data[diff] || [];
    leaderboardList.innerHTML = '';

    if (scores.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'leaderboard-empty';
      empty.textContent = 'No completed games yet. Be the first!';
      leaderboardList.appendChild(empty);
      return;
    }

    scores.forEach((entry, index) => {
      const li = document.createElement('li');
      li.className = 'leaderboard-item';
      const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`;
      li.innerHTML = `
        <span><strong>${medal}</strong> ${entry.date}</span>
        <span class="mono"><strong>${formatCounter(entry.time)}s</strong></span>
      `;
      leaderboardList.appendChild(li);
    });
  }

  // ========== Restart Confirmation ==========
  function requestRestart(targetDifficulty = currentDifficulty) {
    if (gameState === 'playing') {
      confirmModal.classList.remove('hidden');
      confirmRestart.dataset.targetDiff = targetDifficulty;
    } else {
      initGame(targetDifficulty);
    }
  }

  // ========== Theme & Sound Preferences ==========
  function loadPreferences() {
    const savedTheme = localStorage.getItem(STORAGE_KEYS.theme) || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
    themeToggle.textContent = savedTheme === 'dark' ? '🌙' : '☀️';

    const savedSound = localStorage.getItem(STORAGE_KEYS.sound);
    soundEnabled = savedSound !== 'false';
    soundToggle.textContent = soundEnabled ? '🔊' : '🔇';
    soundToggle.setAttribute('aria-pressed', String(soundEnabled));
  }

  // ========== Event Listeners ==========
  playBtn.addEventListener('click', () => {
    welcomeScreen.classList.add('hidden');
    if (board[0] && board[0][0]) board[0][0].el.focus();
  });

  restartBtn.addEventListener('click', () => requestRestart(currentDifficulty));

  diffButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const diff = btn.dataset.difficulty;
      if (diff === currentDifficulty && gameState === 'ready') return;
      requestRestart(diff);
    });
  });

  confirmCancel.addEventListener('click', () => {
    confirmModal.classList.add('hidden');
  });

  confirmRestart.addEventListener('click', () => {
    const targetDiff = confirmRestart.dataset.targetDiff || currentDifficulty;
    confirmModal.classList.add('hidden');
    initGame(targetDiff);
  });

  leaderboardBtn.addEventListener('click', () => {
    renderLeaderboard(currentDifficulty);
    leaderboardModal.classList.remove('hidden');
  });

  [closeLeaderboard, closeLeaderboardFooter].forEach((el) => {
    el.addEventListener('click', () => leaderboardModal.classList.add('hidden'));
  });

  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => renderLeaderboard(btn.dataset.tab));
  });

  clearLeaderboardBtn.addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEYS.leaderboard);
    renderLeaderboard(activeLeaderboardTab);
  });

  soundToggle.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    localStorage.setItem(STORAGE_KEYS.sound, String(soundEnabled));
    soundToggle.textContent = soundEnabled ? '🔊' : '🔇';
    soundToggle.setAttribute('aria-pressed', String(soundEnabled));
  });

  themeToggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(STORAGE_KEYS.theme, next);
    themeToggle.textContent = next === 'dark' ? '🌙' : '☀️';
  });

  modeToggle.addEventListener('click', () => {
    flagMode = !flagMode;
    modeToggle.classList.toggle('flag-mode', flagMode);
    modeToggle.setAttribute('aria-pressed', String(flagMode));
    modeIcon.textContent = flagMode ? '🚩' : '⛏️';
    modeLabel.textContent = flagMode ? 'Mode: Flag' : 'Mode: Reveal';
  });

  // Close modals on Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      confirmModal.classList.add('hidden');
      leaderboardModal.classList.add('hidden');
    }
  });

  // ========== Boot ==========
  loadPreferences();
  initGame('easy');
})();