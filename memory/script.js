(() => {
  const CARDS = [
    { label: 'A♠', red: false }, { label: 'K♥', red: true },
    { label: 'Q♦', red: true },  { label: 'J♣', red: false },
    { label: '10♠', red: false }, { label: '9♥', red: true },
    { label: '8♦', red: true },  { label: '7♣', red: false }
  ];

  const gridEl = document.getElementById('grid');
  const movesEl = document.getElementById('moves');
  const pairsEl = document.getElementById('pairs');
  const timerEl = document.getElementById('timer');
  const statusEl = document.getElementById('status');
  const restartBtn = document.getElementById('restart-btn');

  let firstCard = null;
  let secondCard = null;
  let lockBoard = false;
  let moves = 0;
  let matchedPairs = 0;
  let seconds = 0;
  let timer = null;

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function startTimer() {
    if (timer) return;
    timer = setInterval(() => {
      seconds++;
      timerEl.textContent = `${String(seconds).padStart(3, '0')}s`;
    }, 1000);
  }

  function init() {
    clearInterval(timer);
    timer = null;
    seconds = 0;
    moves = 0;
    matchedPairs = 0;
    firstCard = null;
    secondCard = null;
    lockBoard = false;

    movesEl.textContent = '0';
    pairsEl.textContent = `0 / ${CARDS.length}`;
    timerEl.textContent = '000s';
    statusEl.textContent = 'Flip two cards to find a matching pair!';
    statusEl.className = 'status';

    const deck = shuffle([...CARDS, ...CARDS]);
    gridEl.innerHTML = '';
    deck.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'card';
      btn.dataset.label = item.label;
      btn.innerHTML = `<span>${item.label}</span>`;
      if (item.red) btn.classList.add('red-card');
      btn.addEventListener('click', () => flipCard(btn, item));
      gridEl.appendChild(btn);
    });
  }

  function flipCard(card, item) {
    if (lockBoard || card === firstCard || card.classList.contains('matched')) return;
    startTimer();
    card.classList.add('flipped');
    if (item.red) card.classList.add('red');

    if (!firstCard) {
      firstCard = card;
      return;
    }

    secondCard = card;
    moves++;
    movesEl.textContent = moves;
    lockBoard = true;

    if (firstCard.dataset.label === secondCard.dataset.label) {
      firstCard.classList.add('matched');
      secondCard.classList.add('matched');
      matchedPairs++;
      pairsEl.textContent = `${matchedPairs} / ${CARDS.length}`;
      resetTurn();
      if (matchedPairs === CARDS.length) {
        clearInterval(timer);
        statusEl.textContent = `🎉 You won in ${moves} moves and ${seconds}s!`;
        statusEl.classList.add('win');
      }
    } else {
      setTimeout(() => {
        firstCard.classList.remove('flipped', 'red');
        secondCard.classList.remove('flipped', 'red');
        resetTurn();
      }, 700);
    }
  }

  function resetTurn() {
    [firstCard, secondCard, lockBoard] = [null, null, false];
  }

  restartBtn.addEventListener('click', init);
  init();
})();
