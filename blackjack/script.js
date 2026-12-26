(() => {
  const SUITS = ['♠', '♥', '♦', '♣'];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

  const dealerCardsEl = document.getElementById('dealer-cards');
  const playerCardsEl = document.getElementById('player-cards');
  const dealerScoreEl = document.getElementById('dealer-score');
  const playerScoreEl = document.getElementById('player-score');
  const messageEl = document.getElementById('message');
  const winsEl = document.getElementById('wins');
  const lossesEl = document.getElementById('losses');

  const dealBtn = document.getElementById('deal-btn');
  const hitBtn = document.getElementById('hit-btn');
  const standBtn = document.getElementById('stand-btn');

  let deck = [];
  let playerHand = [];
  let dealerHand = [];
  let gameActive = false;
  let wins = 0;
  let losses = 0;

  function createDeck() {
    const d = [];
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        d.push({ suit, rank, isRed: suit === '♥' || suit === '♦' });
      }
    }
    for (let i = d.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [d[i], d[j]] = [d[j], d[i]];
    }
    return d;
  }

  function handValue(hand) {
    let total = 0;
    let aces = 0;
    for (const card of hand) {
      if (card.rank === 'A') { total += 11; aces++; }
      else if (['J', 'Q', 'K'].includes(card.rank)) total += 10;
      else total += Number(card.rank);
    }
    while (total > 21 && aces > 0) {
      total -= 10;
      aces--;
    }
    return total;
  }

  function renderCard(card, hidden = false) {
    const div = document.createElement('div');
    if (hidden) {
      div.className = 'playing-card hidden-card';
      div.textContent = '🂠';
      return div;
    }
    div.className = `playing-card${card.isRed ? ' red' : ''}`;
    div.innerHTML = `<div>${card.rank}</div><div class="suit-center">${card.suit}</div>`;
    return div;
  }

  function render(hideDealerCard = true) {
    dealerCardsEl.innerHTML = '';
    playerCardsEl.innerHTML = '';

    dealerHand.forEach((c, idx) => {
      dealerCardsEl.appendChild(renderCard(c, hideDealerCard && idx === 1));
    });
    playerHand.forEach((c) => playerCardsEl.appendChild(renderCard(c, false)));

    dealerScoreEl.textContent = hideDealerCard ? '?' : handValue(dealerHand);
    playerScoreEl.textContent = handValue(playerHand);
  }

  function endRound(text, result) {
    gameActive = false;
    hitBtn.disabled = true;
    standBtn.disabled = true;
    dealBtn.disabled = false;
    messageEl.textContent = text;
    if (result === 'win') { wins++; winsEl.textContent = wins; }
    if (result === 'lose') { losses++; lossesEl.textContent = losses; }
    render(false);
  }

  function deal() {
    deck = createDeck();
    playerHand = [deck.pop(), deck.pop()];
    dealerHand = [deck.pop(), deck.pop()];
    gameActive = true;
    dealBtn.disabled = true;
    hitBtn.disabled = false;
    standBtn.disabled = false;
    messageEl.textContent = 'Hit or Stand?';
    render(true);

    if (handValue(playerHand) === 21) {
      endRound('🎉 Blackjack! You win!', 'win');
    }
  }

  function hit() {
    if (!gameActive) return;
    playerHand.push(deck.pop());
    render(true);
    if (handValue(playerHand) > 21) {
      endRound('💥 Bust! You went over 21.', 'lose');
    }
  }

  function stand() {
    if (!gameActive) return;
    while (handValue(dealerHand) < 17) {
      dealerHand.push(deck.pop());
    }
    const p = handValue(playerHand);
    const d = handValue(dealerHand);
    if (d > 21 || p > d) endRound(`🎉 You win! (${p} vs ${d})`, 'win');
    else if (p < d) endRound(`😵 Dealer wins! (${d} vs ${p})`, 'lose');
    else endRound(`🤝 Push (Tie)! (${p} vs ${d})`, 'tie');
  }

  dealBtn.addEventListener('click', deal);
  hitBtn.addEventListener('click', hit);
  standBtn.addEventListener('click', stand);
})();
