// Replays a recorded Stratego game on any <div class="board" data-replay>.
// The game comes from the Stratego project's own test matches. Two rule-based players made these moves.

const GAME = {
  // Setups are listed square by square. In the project's records, "1" is the strongest piece and "9" is a scout.
  orange: 'FB52S96B1BB6894795689888493BB59997574637',
  blue: '99957675648B389876974B9BFBB9S88455B61239',
  // Each move is the starting square times 100, plus the square it lands on.
  moves: [
    3060, 6131, 2070, 6260, 3545, 6010, 4555, 6555, 3444, 7262, 2131, 6858, 2434, 5848,
    3848, 7868, 1121, 6959, 1424, 7969, 414, 8272, 4858, 5949, 5868, 4939, 6867, 3929,
    6777, 2928, 7787, 9787, 3141, 8878, 1929, 6959, 4454, 5554, 2575, 6465, 3444, 7868,
    2939, 9888, 1525, 8878, 2131, 9997, 2434, 5949, 2535, 4939, 525, 3938, 3738, 6858,
    3848, 5859, 1424, 8979, 4151, 7868, 3141, 7978, 5464, 6555, 6474, 7565, 7484,
  ],
};

// The number each piece shows today, from 1 (spy) to 10 (marshal). Bombs and flags have no number.
const RANK = { S: 1, 9: 2, 8: 3, 7: 4, 6: 5, 5: 6, 4: 7, 3: 8, 2: 9, 1: 10 };
const label = (code) => ('SBF'.includes(code) ? code : String(RANK[code]));

function attackerWins(attacker, defender) {
  if (defender === 'F') return true;
  if (defender === 'B') return attacker === '8'; // only miners clear bombs
  if (attacker === 'S' && defender === '1') return true; // the spy beats the marshal when it attacks
  return RANK[attacker] > RANK[defender];
}

// Plays the first `count` moves and returns where every piece ends up.
function positionAfter(count) {
  const place = (side, codes, first) =>
    [...codes].map((code, i) => ({ side, code, square: first + i, known: false, out: false, moved: false }));
  const pieces = [...place('orange', GAME.orange, 0), ...place('blue', GAME.blue, 60)];
  const at = new Map(pieces.map((piece) => [piece.square, piece]));

  GAME.moves.slice(0, count).forEach((move, i) => {
    const from = Math.floor(move / 100);
    const to = move % 100;
    const piece = at.get(from);
    const rival = at.get(to);
    at.delete(from);
    piece.square = to;
    piece.moved = i === count - 1;

    if (!rival) {
      const distance = Math.abs(to - from);
      if (distance > 1 && distance !== 10) piece.known = true; // only scouts can move this far
      at.set(to, piece);
      return;
    }

    piece.known = true;
    rival.known = true;
    if (piece.code === rival.code) {
      piece.out = true;
      rival.out = true;
      at.delete(to);
    } else if (attackerWins(piece.code, rival.code)) {
      rival.out = true;
      at.set(to, piece);
    } else {
      piece.out = true;
    }
  });

  return pieces;
}

function startReplay(board) {
  const game = board.closest('.game');
  const playButton = game.querySelector('[data-play]');
  const peekButton = game.querySelector('[data-peek]');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let count = Number(board.dataset.start || 0);
  let playing = !calm.matches;
  let peeking = false;
  let onScreen = true;
  let rest = 0;

  const elements = positionAfter(0).map(() => {
    const element = document.createElement('div');
    element.append(document.createElement('span'));
    board.append(element);
    return element;
  });

  function draw() {
    positionAfter(count).forEach((piece, i) => {
      const element = elements[i];
      element.className = `piece ${piece.side}${piece.moved ? ' moved' : ''}${piece.out ? ' out' : ''}`;
      element.style.left = `${(piece.square % 10) * 10}%`;
      element.style.top = `${(9 - Math.floor(piece.square / 10)) * 10}%`;
      element.firstChild.textContent = piece.known || peeking ? label(piece.code) : '';
    });
    playButton.textContent = playing ? 'Pause' : 'Play';
    peekButton.textContent = peeking ? 'Hide them again' : 'Show hidden pieces';
    peekButton.setAttribute('aria-pressed', String(peeking));
  }

  playButton.addEventListener('click', () => { playing = !playing; draw(); });
  peekButton.addEventListener('click', () => { peeking = !peeking; draw(); });
  calm.addEventListener('change', () => { playing = !calm.matches; draw(); });
  new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; }).observe(board);

  setInterval(() => {
    if (!playing || !onScreen || document.hidden) return;
    if (count < GAME.moves.length) {
      count += 1;
      rest = 0;
    } else {
      rest += 1; // hold the final position for a few seconds, then start again
      if (rest < 6) return;
      count = 0;
    }
    draw();
  }, 800);

  draw();
}

document.querySelectorAll('.board[data-replay]').forEach(startReplay);
