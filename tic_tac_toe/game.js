(function () {
  const board = Array(9).fill(null);
  let currentPlayer = 'X';
  let gameActive = true;
  let mode = 'pvp'; // 'pvp' or 'pvai'
  const scores = { X: 0, O: 0, draw: 0 };

  const cells = document.querySelectorAll('.cell');
  const turnSpan = document.getElementById('current-turn');
  const messageEl = document.getElementById('message');
  const playAgainBtn = document.getElementById('play-again');
  const modeBtns = document.querySelectorAll('.mode-btn');

  const WIN_LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ];

  function checkWinner(b) {
    for (const line of WIN_LINES) {
      const [a, c, d] = line;
      if (b[a] && b[a] === b[c] && b[a] === b[d]) {
        return { winner: b[a], line };
      }
    }
    if (b.every(cell => cell !== null)) {
      return { winner: 'draw', line: null };
    }
    return null;
  }

  function render() {
    cells.forEach((cell, i) => {
      cell.textContent = board[i] || '';
      cell.className = 'cell';
      if (board[i]) {
        cell.classList.add('taken', board[i].toLowerCase());
      }
    });
    turnSpan.textContent = currentPlayer;
  }

  function endGame(result) {
    gameActive = false;
    if (result.winner === 'draw') {
      messageEl.textContent = "It's a Draw!";
      scores.draw++;
    } else {
      messageEl.textContent = `${result.winner} Wins!`;
      scores[result.winner]++;
      result.line.forEach(i => cells[i].classList.add('win'));
    }
    document.getElementById('score-x').textContent = scores.X;
    document.getElementById('score-o').textContent = scores.O;
    document.getElementById('score-draw').textContent = scores.draw;
    playAgainBtn.style.display = 'inline-block';
  }

  function makeMove(index) {
    if (!gameActive || board[index]) return false;
    board[index] = currentPlayer;
    render();
    const result = checkWinner(board);
    if (result) {
      endGame(result);
      return true;
    }
    currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
    turnSpan.textContent = currentPlayer;
    return true;
  }

  // Minimax AI
  function minimax(b, isMaximizing) {
    const result = checkWinner(b);
    if (result) {
      if (result.winner === 'O') return 10;
      if (result.winner === 'X') return -10;
      return 0;
    }

    if (isMaximizing) {
      let best = -Infinity;
      for (let i = 0; i < 9; i++) {
        if (!b[i]) {
          b[i] = 'O';
          best = Math.max(best, minimax(b, false));
          b[i] = null;
        }
      }
      return best;
    } else {
      let best = Infinity;
      for (let i = 0; i < 9; i++) {
        if (!b[i]) {
          b[i] = 'X';
          best = Math.min(best, minimax(b, true));
          b[i] = null;
        }
      }
      return best;
    }
  }

  function aiMove() {
    let bestScore = -Infinity;
    let bestIdx = -1;
    for (let i = 0; i < 9; i++) {
      if (!board[i]) {
        board[i] = 'O';
        const score = minimax(board, false);
        board[i] = null;
        if (score > bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
    }
    if (bestIdx !== -1) {
      makeMove(bestIdx);
    }
  }

  function handleCellClick(e) {
    const index = parseInt(e.target.dataset.index);
    if (isNaN(index)) return;
    if (mode === 'pvai' && currentPlayer === 'O') return;
    const moved = makeMove(index);
    if (moved && mode === 'pvai' && gameActive) {
      setTimeout(aiMove, 150);
    }
  }

  function resetBoard() {
    board.fill(null);
    currentPlayer = 'X';
    gameActive = true;
    messageEl.textContent = '';
    playAgainBtn.style.display = 'none';
    render();
  }

  function resetAll() {
    scores.X = 0;
    scores.O = 0;
    scores.draw = 0;
    document.getElementById('score-x').textContent = 0;
    document.getElementById('score-o').textContent = 0;
    document.getElementById('score-draw').textContent = 0;
    resetBoard();
  }

  // Event listeners
  document.getElementById('board').addEventListener('click', handleCellClick);
  playAgainBtn.addEventListener('click', resetBoard);

  modeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      modeBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      mode = btn.dataset.mode;
      resetAll();
    });
  });

  render();
})();
