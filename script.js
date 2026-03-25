'use strict';

const LEVELS = {
  easy: [
    { expr: '6 + 2 × 3' },
    { expr: '10 - 3 + 2' },
    { expr: '8 ÷ 2 × 4' },
    { expr: '5 + 4 − 2 × 3' }
  ],
  medium: [
    { expr: '8 + 3 × (2 + 4)' },
    { expr: '(5 + 3) × 2 − 4' },
    { expr: '3 × (7 − 2) + 8 ÷ 4' },
    { expr: '(12 − 4) ÷ (2 + 2)' }
  ],
  hard: [
    { expr: '2 ^ 3 + 4 × 3' },
    { expr: '(3 + 1) ^ 2 × 2' },
    { expr: '5 + (2 ^ 3 − 4) × 3' },
    { expr: '(2 + 3) ^ 2 ÷ 5 + 2 × 4' }
  ]
};

const G = {
  difficulty: 'easy',
  levelIndex: 0,
  tokens: [],
  score: 0,
  streak: 0,
  hintsLeft: 3,
  timeLeft: 30,
  timerInterval: null,
  totalSteps: 0,
  currentStep: 0
};

const $ = id => document.getElementById(id);

const screens = {
  menu: $('screen-menu'),
  howto: $('screen-howto'),
  game: $('screen-game'),
  complete: $('screen-complete'),
  gameover: $('screen-gameover')
};

function showScreen(name) {
  Object.values(screens).forEach(s => s.classList.remove('active'));
  screens[name].classList.add('active');
}

function tokenize(expr) {
  return expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .split(/(\d+|\-|\+|\*|\/|\^|\(|\))/)
    .filter(x => x && x.trim());
}

function isNumber(x) {
  return /^-?\d+$/.test(x);
}

function getPriority(op) {
  if (op === '^') return 3;
  if (op === '*' || op === '/') return 2;
  if (op === '+' || op === '-') return 1;
  return 0;
}

function findNextOp(tokens) {
  let stack = [];
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i] === '(') stack.push(i);
    if (tokens[i] === ')') {
      let start = stack.pop();
      if (stack.length === 0) {
        let inner = tokens.slice(start + 1, i);
        let idx = findNextOp(inner);
        if (idx !== null) return start + 1 + idx;
      }
    }
  }

  let best = null;
  let maxPriority = -1;
  for (let i = 0; i < tokens.length; i++) {
    let t = tokens[i];
    if (['+', '-', '*', '/', '^'].includes(t)) {
      let p = getPriority(t);
      if (p > maxPriority) {
        maxPriority = p;
        best = i;
      }
    }
  }
  return best;
}

function evaluate(a, op, b) {
  a = Number(a);
  b = Number(b);
  if (op === '+') return a + b;
  if (op === '-') return a - b;
  if (op === '*') return a * b;
  if (op === '/') return a / b;
  if (op === '^') return Math.pow(a, b);
}

function render() {
  const wrap = $('expression-wrapper');
  wrap.innerHTML = '';
  G.tokens.forEach((t, i) => {
    const el = document.createElement('div');
    el.className = 'tile';
    if (isNumber(t)) el.classList.add('tile-number');
    else if (t === '(' || t === ')') el.classList.add('tile-paren');
    else el.classList.add('tile-op');
    el.textContent = display(t);
    if (['+', '-', '*', '/', '^'].includes(t)) {
      el.onclick = () => handleClick(i);
    }
    wrap.appendChild(el);
  });
}

function display(t) {
  return t === '*' ? '×' :
         t === '/' ? '÷' :
         t === '-' ? '−' :
         t === '^' ? '^' : t;
}

function handleClick(i) {
  const correct = findNextOp(G.tokens);
  if (i === correct) {
    let a = G.tokens[i - 1];
    let op = G.tokens[i];
    let b = G.tokens[i + 1];
    let res = evaluate(a, op, b);
    G.tokens.splice(i - 1, 3, String(res));
    let newIdx = i - 1;
    if (newIdx >= 0 && G.tokens[newIdx - 1] === '(' && G.tokens[newIdx + 1] === ')') {
      G.tokens.splice(newIdx + 1, 1);
      G.tokens.splice(newIdx - 1, 1);
    }
    G.currentStep++;
    G.score += 100;
    G.streak++;
    showFeedback('+100', 'success');
    $('hint-panel').classList.add('hidden');
    if (G.tokens.length === 1) {
      levelComplete();
      return;
    }
    render();
  } else {
    G.score = Math.max(0, G.score - 50);
    G.streak = 0;
    showFeedback('Follow BODMAS (Left to Right)!', 'error');
    if (G.score <= 0 && G.levelIndex > 0) {
      stopTimer();
      showScreen('gameover');
    }
  }
  updateHUD();
}

function updateHUD() {
  $('hud-score').textContent = G.score;
  $('hud-streak').textContent = G.streak;
  $('hud-level-num').textContent = G.levelIndex + 1;
  $('btn-hint').innerHTML = `💡 ${G.hintsLeft}`;
  $('hud-timer').textContent = G.timeLeft;
  $('steps-label').textContent = `${G.currentStep} / ${G.totalSteps} steps`;
  const progressPercent = G.totalSteps > 0 ? (G.currentStep / G.totalSteps) * 100 : 0;
  $('progress-fill').style.width = `${progressPercent}%`;
}

function showFeedback(msg, type) {
  const el = $('feedback-banner');
  $('feedback-text').textContent = msg;
  el.className = 'feedback-banner ' + type;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 1200);
}

function startTimer() {
  stopTimer();
  G.timeLeft = 30;
  $('timer-hud').classList.remove('hidden');
  G.timerInterval = setInterval(() => {
    G.timeLeft--;
    if (G.timeLeft <= 0) {
      G.timeLeft = 0;
      updateHUD();
      stopTimer();
      showScreen('gameover');
    }
    updateHUD();
  }, 1000);
}

function stopTimer() {
  if (G.timerInterval) {
    clearInterval(G.timerInterval);
    G.timerInterval = null;
  }
}

function startLevel() {
  const lvl = LEVELS[G.difficulty][G.levelIndex];
  G.tokens = tokenize(lvl.expr);
  G.hintsLeft = 3;
  G.currentStep = 0;
  G.totalSteps = G.tokens.filter(t => ['+', '-', '*', '/', '^'].includes(t)).length;
  $('hint-panel').classList.add('hidden');
  if ($('toggle-timer').checked) {
    startTimer();
  } else {
    $('timer-hud').classList.add('hidden');
    stopTimer();
  }
  render();
  updateHUD();
  showScreen('game');
}

function levelComplete() {
  stopTimer();
  $('stat-score').textContent = G.score;
  $('stat-streak').textContent = G.streak;
  if (G.levelIndex === LEVELS[G.difficulty].length - 1) {
    $('complete-title').textContent = "You Win! Difficulty Cleared!";
    $('btn-next-level').style.display = 'none';
  } else {
    $('complete-title').textContent = "Level Complete!";
    $('btn-next-level').style.display = 'block';
  }
  showScreen('complete');
}

$('btn-hint').onclick = () => {
  if (G.hintsLeft > 0) {
    const correctIdx = findNextOp(G.tokens);
    const op = G.tokens[correctIdx];
    let opName = (op === '^') ? "Orders" : (op === '*' || op === '/') ? "Mul/Div" : "Add/Sub";
    $('hint-text').textContent = `Next: ${opName} (Left to Right)`;
    $('hint-panel').classList.remove('hidden');
    G.hintsLeft--;
    updateHUD();
  } else {
    showFeedback('No hints left!', 'error');
  }
};

$('hint-close').onclick = () => $('hint-panel').classList.add('hidden');

document.querySelectorAll('.diff-btn').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    G.difficulty = btn.dataset.diff;
  };
});

$('btn-start').onclick = () => {
  G.levelIndex = 0;
  G.score = 100;
  G.streak = 0;
  startLevel();
};

$('btn-howto').onclick = () => showScreen('howto');
$('btn-back-menu').onclick = () => showScreen('menu');
$('btn-next-level').onclick = () => {
  G.levelIndex++;
  startLevel();
};
$('btn-retry').onclick = startLevel;
$('btn-complete-menu').onclick = () => { stopTimer(); showScreen('menu'); };
$('btn-go-menu').onclick = () => { stopTimer(); showScreen('menu'); };
$('btn-go-retry').onclick = () => { G.score = 100; startLevel(); };
$('btn-menu-back').onclick = () => { stopTimer(); showScreen('menu'); };

showScreen('menu');