'use strict';

/* ============================================================
   CONSTANTS
   ============================================================ */

const RANKS = ['A','K','Q','J','T','9','8','7','6','5','4','3','2'];
const SUITS = ['s','h','d','c'];
const SUIT_SYMBOLS = { s:'♠', h:'♥', d:'♦', c:'♣' };

// Numeric values for comparison
const RANK_VALUES = {
  'A':14,'K':13,'Q':12,'J':11,'T':10,
  '9':9,'8':8,'7':7,'6':6,'5':5,'4':4,'3':3,'2':2
};

/* ============================================================
   PRELOADED RANGES
   Defined as explicit hand-name sets (pairs/suited/offsuit notation)
   ============================================================ */

// Helper: build a Set from multiple arrays of hand names
function buildRange(...groups) {
  return new Set(groups.flat());
}

const PRELOADED_RANGES = {

  'UTG': buildRange(
    // All pairs
    ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','22'],
    // Premium suited
    ['AKs','AQs','AJs'],
    // Offsuit broadways
    ['AKo','AQo'],
    // Suited broadway
    ['KQs']
  ),

  'MP': buildRange(
    ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','22'],
    ['AKs','AQs','AJs','ATs'],
    ['AKo','AQo','AJo'],
    ['KQs','KJs'],
    ['QJs','JTs','T9s']
  ),

  'CO': buildRange(
    ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','22'],
    ['AKs','AQs','AJs','ATs','A9s','A8s'],
    ['AKo','AQo','AJo'],
    ['KQs','KJs','KTs'],
    ['QJs','QTs'],
    ['JTs','T9s','98s','87s']
  ),

  'BTN': buildRange(
    // All pairs
    ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','22'],
    // All suited aces
    ['AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s'],
    // Suited kings (wide)
    ['KQs','KJs','KTs','K9s','K8s','K7s','K6s'],
    // Suited queens & jacks
    ['QJs','QTs','Q9s','Q8s'],
    ['JTs','J9s','J8s'],
    // Suited connectors
    ['T9s','T8s'],
    ['98s','97s'],
    ['87s','86s'],
    ['76s','75s'],
    ['65s','54s'],
    // Offsuit broadways & strong hands
    ['AKo','AQo','AJo','ATo'],
    ['KQo','KJo','KTo'],
    ['QJo','QTo','JTo']
  ),

  'SB': buildRange(
    ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','22'],
    // All suited aces
    ['AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s'],
    // Suited kings (tighter than BTN)
    ['KQs','KJs','KTs','K9s','K8s','K7s'],
    // Suited connectors
    ['QJs','QTs','Q9s'],
    ['JTs','J9s'],
    ['T9s','T8s'],
    ['98s','97s'],
    ['87s','76s','65s'],
    // Offsuit
    ['AKo','AQo','AJo','ATo'],
    ['KQo','KJo','KTo'],
    ['QJo','JTo']
  ),

  'BB vs BTN': buildRange(
    // All pairs
    ['AA','KK','QQ','JJ','TT','99','88','77','66','55','44','33','22'],
    // All suited aces
    ['AKs','AQs','AJs','ATs','A9s','A8s','A7s','A6s','A5s','A4s','A3s','A2s'],
    // All suited kings
    ['KQs','KJs','KTs','K9s','K8s','K7s','K6s','K5s','K4s','K3s','K2s'],
    // Wide suited combos
    ['QJs','QTs','Q9s','Q8s','Q7s','Q6s'],
    ['JTs','J9s','J8s','J7s'],
    ['T9s','T8s','T7s'],
    ['98s','97s','96s'],
    ['87s','86s','85s'],
    ['76s','75s','74s'],
    ['65s','64s','63s'],
    ['54s','53s','52s','43s','42s','32s'],
    // All offsuit aces
    ['AKo','AQo','AJo','ATo','A9o','A8o','A7o','A6o','A5o','A4o','A3o','A2o'],
    // Offsuit broadway combos
    ['KQo','KJo','KTo','K9o','K8o'],
    ['QJo','QTo','Q9o'],
    ['JTo','J9o'],
    ['T9o','98o']
  )
};

/* ============================================================
   BUCKET DEFINITIONS
   ============================================================ */

const FLOP_TURN_BUCKETS = [
  { id: 'made',    label: 'MADE HAND (Set / Two Pair / Straight / Flush)',          color: '#16a34a' },
  { id: 'toppair', label: 'TOP PAIR / OVERPAIR', color: '#3b82f6' },
  { id: 'pair',    label: 'PAIR (2ND / UNDER)',  color: '#7c3aed' },
  { id: 'draw',    label: 'DRAW (Flush draw / Straight draw)',                color: '#d97706' },
  { id: 'air',     label: 'AIR / OVERCARDS',     color: '#4b5563' }
];

const RIVER_BUCKETS = [
  { id: 'value',        label: 'VALUE HANDS',    color: '#16a34a' },
  { id: 'showdown',     label: 'SHOWDOWN VALUE', color: '#3b82f6' },
  { id: 'bluffs',       label: 'BLUFFS',         color: '#dc2626' }
];

/* ============================================================
   APP STATE  (single source of truth)
   ============================================================ */

const state = {
  stage:              'select',   // 'select' | 'flop' | 'turn' | 'river'
  deck:               [],
  board:              [],
  activeRange:        new Set(),  // hand names currently in range
  selectedHands:      new Set(),  // currently highlighted cells
  handBucketMap:      {},         // { handName: bucketId }
  isCustomMode:       false,
  customRange:        new Set(),  // hands in the active edit session
  editingRangeName:   '',         // pre-filled name when editing a preset/saved range
  activeSavedKey:     null,       // key of the currently loaded saved range (if any)
  revealActive:       false,
  activeBuckets:      FLOP_TURN_BUCKETS
};

/* ============================================================
   DECK UTILITIES
   ============================================================ */

/** Create a fresh ordered 52-card deck */
function createDeck() {
  const deck = [];
  for (const rank of RANKS) {
    for (const suit of SUITS) {
      deck.push({ rank, suit });
    }
  }
  return deck;
}

/** Fisher-Yates shuffle — returns new array */
function shuffleDeck(deck) {
  const d = [...deck];
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}

/* ============================================================
   HAND NAME UTILITIES
   ============================================================ */

/**
 * Convert matrix position to hand name:
 *   diagonal → pair (AA, KK ...)
 *   row < col → suited (AKs — upper triangle)
 *   row > col → offsuit (AKo — lower triangle)
 */
function getHandName(row, col) {
  const r1 = RANKS[row];
  const r2 = RANKS[col];
  if (row === col) return r1 + r2;         // pair
  if (row < col)   return r1 + r2 + 's';  // suited
  return r2 + r1 + 'o';                    // offsuit (higher rank first)
}

/** Parse hand name into components */
function parseHand(handName) {
  if (handName.length === 2) {
    // Pair: "AA", "KK", "22" etc.
    return { r1: handName[0], r2: handName[0], isPair: true, isSuited: false };
  }
  return {
    r1:       handName[0],        // higher rank
    r2:       handName[1],        // lower rank
    isPair:   false,
    isSuited: handName[2] === 's'
  };
}

/** Display label: strip s/o suffix — position in matrix shows type */
function cellLabel(handName) {
  return handName.length === 2 ? handName : handName.slice(0, 2);
}

/* ============================================================
   HAND MATRIX — BUILD DOM
   ============================================================ */

function buildMatrix() {
  const matrix = document.getElementById('hand-matrix');
  matrix.innerHTML = '';

  for (let row = 0; row < 13; row++) {
    for (let col = 0; col < 13; col++) {
      const handName = getHandName(row, col);

      const cell = document.createElement('div');
      cell.className  = 'hand-cell';
      cell.dataset.hand = handName;
      cell.textContent  = cellLabel(handName);
      cell.title        = handName; // tooltip on hover

      if (row === col)     cell.classList.add('hand-pair');
      else if (row < col)  cell.classList.add('hand-suited');
      else                 cell.classList.add('hand-offsuit');

      cell.addEventListener('click', () => onCellClick(handName));
      matrix.appendChild(cell);
    }
  }
}

/* ============================================================
   RANGE SELECTION
   ============================================================ */

function selectRange(rangeKey) {
  const isCustom = (rangeKey === 'custom');

  if (isCustom) {
    // Start a blank custom/edit session
    state.customRange        = new Set();
    state.activeRange        = new Set();
    state.isCustomMode       = true;
    state.editingRangeName   = '';
    state.activeSavedKey     = null;
    document.getElementById('range-name-input').value = '';
  } else {
    const preset = PRELOADED_RANGES[rangeKey];
    if (!preset) return;
    state.activeRange      = new Set(preset);
    state.isCustomMode     = false;
    state.activeSavedKey   = null;
  }

  // Highlight preset buttons & groups
  document.querySelectorAll('.range-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.range === rangeKey);
  });
  document.querySelectorAll('.range-btn-group').forEach(grp => {
    const btn = grp.querySelector('.range-btn');
    grp.classList.toggle('active', btn && btn.classList.contains('active'));
  });

  // Toggle edit toolbar
  document.getElementById('custom-controls').classList.toggle('hidden', !isCustom);

  // Matrix custom-mode class
  document.getElementById('hand-matrix').classList.toggle('custom-mode', isCustom);

  // Clear transient state
  state.selectedHands.clear();
  state.handBucketMap = {};
  state.revealActive  = false;

  applyRangeToMatrix();
  updateMatrixBucketDisplay();
  updateSelectionCount();
  updateRangeStats();
  clearRevealAll();
  removeRevealLegend();
  document.getElementById('btn-reveal').classList.remove('active');
  document.getElementById('btn-reveal').textContent = 'Reveal Interaction';
  refreshSavedRangeActiveHighlight();
}

/**
 * Enter edit mode pre-seeded with an existing range (preset or saved).
 * @param {string} name   - display name to pre-fill
 * @param {Set}    hands  - the hand set to load into the matrix
 */
function enterEditMode(name, hands) {
  state.customRange       = new Set(hands);
  state.activeRange       = new Set(hands);
  state.isCustomMode      = true;
  state.editingRangeName  = name;
  state.activeSavedKey    = null;

  // Deactivate all preset buttons
  document.querySelectorAll('.range-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.range-btn-group').forEach(g => g.classList.remove('active'));

  // Show toolbar with pre-filled name
  const toolbar = document.getElementById('custom-controls');
  toolbar.classList.remove('hidden');
  document.getElementById('range-name-input').value = name;

  document.getElementById('hand-matrix').classList.add('custom-mode');

  state.selectedHands.clear();
  state.handBucketMap = {};
  state.revealActive  = false;

  applyRangeToMatrix();
  updateMatrixBucketDisplay();
  updateSelectionCount();
  updateRangeStats();
  clearRevealAll();
  removeRevealLegend();
}

/** Dim/undim cells based on activeRange */
function applyRangeToMatrix() {
  document.querySelectorAll('.hand-cell').forEach(cell => {
    const inRange = state.activeRange.has(cell.dataset.hand);
    cell.classList.toggle('out-of-range', !inRange);
    clearRevealClasses(cell);
  });
}

/** Count combos (pairs=6, suited=4, offsuit=12) */
function updateRangeStats() {
  const el = document.getElementById('range-stats');
  const total = state.activeRange.size;
  if (total === 0) { el.textContent = ''; return; }

  let combos = 0;
  state.activeRange.forEach(h => {
    if (h.length === 2)        combos += 6;
    else if (h.endsWith('s'))  combos += 4;
    else                       combos += 12;
  });

  el.textContent = `${total} hand types · ${combos} combos`;
}

/* ============================================================
   CUSTOM RANGE — NAMED MULTI-RANGE STORAGE
   Storage key: 'rangeReader_ranges'
   Format: { "Name": ["AA","AKs",...], ... }
   ============================================================ */

function getAllSavedRanges() {
  try {
    const raw = localStorage.getItem('rangeReader_ranges');
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

function persistAllRanges(obj) {
  try {
    localStorage.setItem('rangeReader_ranges', JSON.stringify(obj));
  } catch { showToast('Could not save — localStorage unavailable'); }
}

/** Save the current edit session under the typed name */
function saveCustomRange() {
  const nameInput = document.getElementById('range-name-input');
  const name      = nameInput.value.trim();

  if (!name) { showToast('Enter a name for this range'); nameInput.focus(); return; }
  if (state.customRange.size === 0) { showToast('Range is empty — add some hands first'); return; }

  const all = getAllSavedRanges();
  all[name]  = [...state.customRange];
  persistAllRanges(all);

  showToast(`Saved "${name}" (${state.customRange.size} hand types)`);

  // Exit edit mode; load the freshly saved range as active
  state.activeSavedKey = name;
  state.isCustomMode   = false;
  state.activeRange    = new Set(state.customRange);

  document.getElementById('custom-controls').classList.add('hidden');
  document.getElementById('hand-matrix').classList.remove('custom-mode');

  // Deactivate preset buttons
  document.querySelectorAll('.range-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.range-btn-group').forEach(g => g.classList.remove('active'));

  applyRangeToMatrix();
  updateRangeStats();
  renderSavedRangesList();
  refreshSavedRangeActiveHighlight();
}

/** Cancel edit mode without saving — restore previous active range or clear */
function cancelEditMode() {
  state.isCustomMode = false;
  document.getElementById('custom-controls').classList.add('hidden');
  document.getElementById('hand-matrix').classList.remove('custom-mode');

  // If there was a loaded range before editing, go back to it; else clear
  if (state.activeSavedKey) {
    const all = getAllSavedRanges();
    if (all[state.activeSavedKey]) {
      state.activeRange = new Set(all[state.activeSavedKey]);
    }
  } else if (state.editingRangeName && PRELOADED_RANGES[state.editingRangeName]) {
    state.activeRange = new Set(PRELOADED_RANGES[state.editingRangeName]);
    // Re-highlight the preset button
    document.querySelectorAll('.range-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.range === state.editingRangeName);
    });
    document.querySelectorAll('.range-btn-group').forEach(g => {
      const b = g.querySelector('.range-btn');
      g.classList.toggle('active', b && b.classList.contains('active'));
    });
  }

  state.editingRangeName = '';
  applyRangeToMatrix();
  updateRangeStats();
  refreshSavedRangeActiveHighlight();
}

/** Load a saved range by name into the active session */
function loadSavedRange(name) {
  const all = getAllSavedRanges();
  if (!all[name]) { showToast('Range not found'); return; }

  state.activeRange    = new Set(all[name]);
  state.isCustomMode   = false;
  state.activeSavedKey = name;

  document.getElementById('custom-controls').classList.add('hidden');
  document.getElementById('hand-matrix').classList.remove('custom-mode');

  document.querySelectorAll('.range-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.range-btn-group').forEach(g => g.classList.remove('active'));

  state.selectedHands.clear();
  state.handBucketMap = {};
  state.revealActive  = false;

  applyRangeToMatrix();
  updateMatrixBucketDisplay();
  updateSelectionCount();
  updateRangeStats();
  clearRevealAll();
  removeRevealLegend();
  refreshSavedRangeActiveHighlight();
}

/** Open a saved range for editing */
function editSavedRange(name) {
  const all = getAllSavedRanges();
  if (!all[name]) return;
  state.activeSavedKey = name;
  enterEditMode(name, new Set(all[name]));
}

/** Delete a saved range by name */
function deleteSavedRange(name) {
  const all = getAllSavedRanges();
  if (!all[name]) return;
  delete all[name];
  persistAllRanges(all);

  if (state.activeSavedKey === name) {
    state.activeSavedKey = null;
    state.activeRange.clear();
    applyRangeToMatrix();
    updateRangeStats();
  }

  showToast(`Deleted "${name}"`);
  renderSavedRangesList();
}

/** Render the saved-ranges list panel */
function renderSavedRangesList() {
  const all      = getAllSavedRanges();
  const names    = Object.keys(all);
  const section  = document.getElementById('saved-ranges-section');
  const listEl   = document.getElementById('saved-ranges-list');
  const countEl  = document.getElementById('saved-count');

  if (names.length === 0) {
    section.classList.add('hidden');
    return;
  }

  section.classList.remove('hidden');
  countEl.textContent = `(${names.length})`;
  listEl.innerHTML    = '';

  names.forEach(name => {
    const hands   = all[name];
    let combos    = 0;
    hands.forEach(h => {
      if (h.length === 2)       combos += 6;
      else if (h.endsWith('s')) combos += 4;
      else                      combos += 12;
    });

    const row = document.createElement('div');
    row.className = 'saved-range-row';
    row.dataset.key = name;

    row.innerHTML =
      `<span class="saved-range-name" title="${name}">${name}</span>
       <span class="saved-range-meta">${hands.length}h · ${combos}c</span>
       <div class="saved-range-actions">
         <button class="sra-btn load" data-action="load" data-name="${name}">Load</button>
         <button class="sra-btn edit" data-action="edit" data-name="${name}">Edit</button>
         <button class="sra-btn del"  data-action="del"  data-name="${name}">✕</button>
       </div>`;

    listEl.appendChild(row);
  });

  refreshSavedRangeActiveHighlight();
}

/** Highlight the row of the currently active saved range */
function refreshSavedRangeActiveHighlight() {
  document.querySelectorAll('.saved-range-row').forEach(row => {
    row.classList.toggle('active-saved', row.dataset.key === state.activeSavedKey);
  });
}

/* ============================================================
   CELL CLICK HANDLER
   ============================================================ */

function onCellClick(handName) {
  // In custom mode: toggle hand in/out of custom range
  if (state.isCustomMode) {
    if (state.customRange.has(handName)) {
      state.customRange.delete(handName);
      state.activeRange.delete(handName);
    } else {
      state.customRange.add(handName);
      state.activeRange.add(handName);
    }
    applyRangeToMatrix();
    updateRangeStats();
    return;
  }

  // Normal mode: skip cells outside the active range
  if (!state.activeRange.has(handName)) return;

  if (state.selectedHands.has(handName)) {
    state.selectedHands.delete(handName);
  } else {
    state.selectedHands.add(handName);
  }

  // Sync visual selected class
  syncCellSelectedClass(handName);
  updateSelectionCount();
}

function syncCellSelectedClass(handName) {
  const cell = document.querySelector(`.hand-cell[data-hand="${handName}"]`);
  if (cell) cell.classList.toggle('selected', state.selectedHands.has(handName));
}

function updateSelectionCount() {
  document.getElementById('selection-count').textContent =
    `${state.selectedHands.size} selected`;
}

function clearSelection() {
  state.selectedHands.clear();
  document.querySelectorAll('.hand-cell.selected').forEach(c => c.classList.remove('selected'));
  updateSelectionCount();
}

function selectAllInRange() {
  state.selectedHands = new Set(state.activeRange);
  document.querySelectorAll('.hand-cell').forEach(cell => {
    cell.classList.toggle('selected', state.activeRange.has(cell.dataset.hand));
  });
  updateSelectionCount();
}

/* ============================================================
   BOARD GENERATION
   ============================================================ */

function generateFlop() {
  // Fresh shuffled deck, deal 3 flop cards
  state.deck   = shuffleDeck(createDeck());
  state.board  = state.deck.splice(0, 3);

  state.handBucketMap = {};
  state.revealActive  = false;
  state.stage         = 'flop';
  state.activeBuckets = FLOP_TURN_BUCKETS;

  renderBoard();
  updateStage();
  resetBuckets();
  clearRevealAll();
  removeRevealLegend();

  document.getElementById('btn-deal-turn').disabled  = false;
  document.getElementById('btn-deal-river').disabled = true;
  document.getElementById('btn-reveal').disabled     = false;
  document.getElementById('btn-reveal').classList.remove('active');
  document.getElementById('btn-reveal').textContent  = 'Reveal Interaction';
}

function dealTurn() {
  // Pop next card from remaining deck
  const card = state.deck.splice(0, 1)[0];
  state.board.push(card);

  state.handBucketMap = {};
  state.revealActive  = false;
  state.stage         = 'turn';
  state.activeBuckets = FLOP_TURN_BUCKETS;

  renderBoard();
  updateStage();
  resetBuckets();
  clearRevealAll();
  removeRevealLegend();

  document.getElementById('btn-deal-turn').disabled  = true;
  document.getElementById('btn-deal-river').disabled = false;
  document.getElementById('btn-reveal').classList.remove('active');
  document.getElementById('btn-reveal').textContent  = 'Reveal Interaction';
}

function dealRiver() {
  const card = state.deck.splice(0, 1)[0];
  state.board.push(card);

  state.handBucketMap = {};
  state.revealActive  = false;
  state.stage         = 'river';
  state.activeBuckets = RIVER_BUCKETS;

  renderBoard();
  updateStage();
  resetBuckets();
  clearRevealAll();
  removeRevealLegend();

  document.getElementById('btn-deal-river').disabled = true;
  document.getElementById('btn-reveal').classList.remove('active');
  document.getElementById('btn-reveal').textContent  = 'Reveal Interaction';
}

function newDrill() {
  state.stage         = 'select';
  state.board         = [];
  state.deck          = [];
  state.handBucketMap = {};
  state.revealActive  = false;

  state.selectedHands.clear();

  renderBoard();
  updateStage();
  resetBuckets();
  clearRevealAll();
  clearSelection();
  removeRevealLegend();

  document.getElementById('btn-deal-turn').disabled  = true;
  document.getElementById('btn-deal-river').disabled = true;
  document.getElementById('btn-reveal').disabled     = true;
  document.getElementById('btn-reveal').classList.remove('active');
  document.getElementById('btn-reveal').textContent  = 'Reveal Interaction';
}

/* ============================================================
   BOARD RENDERING
   ============================================================ */

function renderBoard() {
  const el = document.getElementById('board-cards');

  if (state.board.length === 0) {
    el.innerHTML = '<div class="board-placeholder">♣ Generate a flop to begin your drill</div>';
    return;
  }

  el.innerHTML = '';
  state.board.forEach((card, i) => {
    const cardEl = makeCardElement(card);
    cardEl.style.animationDelay = `${i * 0.07}s`;
    el.appendChild(cardEl);
  });
}

function makeCardElement(card) {
  const isRed = card.suit === 'h' || card.suit === 'd';
  const el    = document.createElement('div');
  el.className = `card ${isRed ? 'card-red' : 'card-black'}`;

  // Small corner label
  const displayRank = card.rank === 'T' ? '10' : card.rank;
  el.setAttribute('data-corner', displayRank + SUIT_SYMBOLS[card.suit]);

  el.innerHTML =
    `<span class="card-rank">${displayRank}</span>` +
    `<span class="card-suit">${SUIT_SYMBOLS[card.suit]}</span>`;

  return el;
}

/* ============================================================
   STAGE MANAGEMENT
   ============================================================ */

function updateStage() {
  const badge  = document.getElementById('stage-badge');
  const labels = { select:'SELECT RANGE', flop:'FLOP', turn:'TURN', river:'RIVER' };

  badge.textContent = labels[state.stage] || 'SELECT RANGE';
  badge.className   = 'stage-badge';
  if (state.stage !== 'select') badge.classList.add(`stage-${state.stage}`);

  // Show/hide bucket classification section
  const bucketsSec = document.getElementById('buckets-section');
  bucketsSec.style.display = (state.stage === 'select') ? 'none' : 'block';
}

/* ============================================================
   BUCKET SYSTEM
   ============================================================ */

function resetBuckets() {
  // Update section label
  const label = document.getElementById('buckets-label');
  label.textContent = (state.stage === 'river') ? 'RIVER CLASSIFICATION' : 'CLASSIFY HANDS';

  renderBucketButtons();
  renderBucketPanels();
  updateMatrixBucketDisplay();
}

/** Render clickable bucket assignment buttons */
function renderBucketButtons() {
  const container = document.getElementById('bucket-buttons');
  container.innerHTML = '';
  if (state.stage === 'select') return;

  state.activeBuckets.forEach(bucket => {
    const btn = document.createElement('button');
    btn.className   = 'bucket-btn';
    btn.textContent = bucket.label;
    btn.style.backgroundColor = bucket.color;
    btn.style.color = isLightHex(bucket.color) ? '#111' : '#fff';
    btn.title = `Assign selected hands to "${bucket.label}"`;
    btn.addEventListener('click', () => assignToBucket(bucket.id, btn));
    container.appendChild(btn);
  });
}

/** Render bucket display panels */
function renderBucketPanels() {
  const container = document.getElementById('bucket-panels');
  container.innerHTML = '';
  if (state.stage === 'select') return;

  state.activeBuckets.forEach(bucket => {
    const panel = document.createElement('div');
    panel.className = 'bucket-panel';
    panel.id = `panel-${bucket.id}`;

    const hands = getHandsInBucket(bucket.id);
    if (hands.length) panel.classList.add('has-hands');

    panel.innerHTML =
      `<div class="bucket-panel-header">
        <div class="bucket-dot" style="background:${bucket.color}"></div>
        <span class="bucket-panel-title">${bucket.label}</span>
        <span class="bucket-panel-count" id="count-${bucket.id}">${hands.length} hand${hands.length !== 1 ? 's' : ''}</span>
        <button class="bucket-clear-btn" data-clear="${bucket.id}" title="Clear all hands from this bucket">Clear</button>
      </div>
      <div class="bucket-hands" id="hands-${bucket.id}">
        ${hands.map(h => bucketTagHTML(h, bucket.id)).join('')}
      </div>`;

    container.appendChild(panel);
  });

  // Event delegation for tag removal and bucket clearing
  container.addEventListener('click', e => {
    // Remove individual hand tag
    const tag = e.target.closest('.bucket-hand-tag');
    if (tag) {
      const hand     = tag.dataset.hand;
      const bucketId = tag.dataset.bucket;
      if (state.handBucketMap[hand] === bucketId) {
        delete state.handBucketMap[hand];
        refreshBucketPanel(bucketId);
        updateMatrixBucketDisplay();
      }
      return;
    }
    // Clear entire bucket
    const clearBtn = e.target.closest('.bucket-clear-btn');
    if (clearBtn) {
      const bucketId = clearBtn.dataset.clear;
      Object.keys(state.handBucketMap).forEach(hand => {
        if (state.handBucketMap[hand] === bucketId) delete state.handBucketMap[hand];
      });
      refreshBucketPanel(bucketId);
      updateMatrixBucketDisplay();
    }
  });
}

function bucketTagHTML(handName, bucketId) {
  return `<span class="bucket-hand-tag" data-hand="${handName}" data-bucket="${bucketId}" title="Click to remove">${handName}</span>`;
}

function getHandsInBucket(bucketId) {
  return Object.entries(state.handBucketMap)
    .filter(([, bid]) => bid === bucketId)
    .map(([hand]) => hand)
    .sort();
}

/** Assign all currently selected hands to a bucket */
function assignToBucket(bucketId, btnEl) {
  if (state.selectedHands.size === 0) {
    showToast('Select hands in the matrix first');
    return;
  }

  state.selectedHands.forEach(hand => {
    state.handBucketMap[hand] = bucketId;
  });

  clearSelection();
  refreshAllBucketPanels();
  updateMatrixBucketDisplay();

  // Brief button flash
  if (btnEl) {
    btnEl.classList.add('has-hands');
    setTimeout(() => btnEl.classList.remove('has-hands'), 600);
  }
}

function refreshBucketPanel(bucketId) {
  const handsEl = document.getElementById(`hands-${bucketId}`);
  const countEl = document.getElementById(`count-${bucketId}`);
  const panel   = document.getElementById(`panel-${bucketId}`);
  if (!handsEl || !countEl) return;

  const hands = getHandsInBucket(bucketId);
  countEl.textContent = `${hands.length} hand${hands.length !== 1 ? 's' : ''}`;
  handsEl.innerHTML   = hands.map(h => bucketTagHTML(h, bucketId)).join('');
  panel.classList.toggle('has-hands', hands.length > 0);
}

function refreshAllBucketPanels() {
  state.activeBuckets.forEach(b => refreshBucketPanel(b.id));
}

/** Sync bucket-assigned indicator on matrix cells */
function updateMatrixBucketDisplay() {
  document.querySelectorAll('.hand-cell').forEach(cell => {
    const hand     = cell.dataset.hand;
    const assigned = hand in state.handBucketMap;
    cell.classList.toggle('bucket-assigned', assigned);

    if (assigned) {
      const bucket = state.activeBuckets.find(b => b.id === state.handBucketMap[hand]);
      if (bucket) cell.style.setProperty('--bucket-color', bucket.color);
    } else {
      cell.style.removeProperty('--bucket-color');
    }
  });
}

/* ============================================================
   BOARD INTERACTION REVEAL
   ============================================================ */

function toggleReveal() {
  if (state.board.length < 3) return;

  state.revealActive = !state.revealActive;
  const btn = document.getElementById('btn-reveal');
  btn.classList.toggle('active', state.revealActive);
  btn.textContent = state.revealActive ? 'Hide Interaction' : 'Reveal Interaction';

  if (state.revealActive) {
    applyRevealColors();
    showRevealLegend();
  } else {
    clearRevealAll();
    removeRevealLegend();
  }
}

function applyRevealColors() {
  document.querySelectorAll('.hand-cell').forEach(cell => {
    const hand = cell.dataset.hand;
    if (!state.activeRange.has(hand)) return;

    clearRevealClasses(cell);
    const cls = classifyHandVsBoard(hand, state.board);
    if (cls) cell.classList.add(`reveal-${cls}`);
  });
}

function clearRevealAll() {
  document.querySelectorAll('.hand-cell').forEach(c => clearRevealClasses(c));
}

function clearRevealClasses(cell) {
  cell.classList.remove('reveal-made','reveal-toppair','reveal-pair','reveal-draw','reveal-air');
}

function showRevealLegend() {
  const legend = document.getElementById('reveal-legend');
  legend.classList.remove('hidden');
  legend.innerHTML = [
    ['var(--rv-made)',    'Made Hand (Set / Two Pair / Straight / Flush)'],
    ['var(--rv-tp)',      'Top Pair / Overpair'],
    ['var(--rv-pair)',    'Pair (2nd pair / underpair)'],
    ['var(--rv-draw)',    'Draw (Flush draw / Straight draw)'],
    ['var(--rv-air)',     'Air / Overcards']
  ].map(([color, label]) =>
    `<div class="legend-item">
      <div class="legend-pip" style="background:${color}"></div>
      <span>${label}</span>
    </div>`
  ).join('');
}

function removeRevealLegend() {
  document.getElementById('reveal-legend').classList.add('hidden');
}

/* ============================================================
   HAND EVALUATION ENGINE
   Classifies how a hand-range type connects with the board.
   Returns: 'made' | 'toppair' | 'pair' | 'draw' | 'air'
   ============================================================ */

function classifyHandVsBoard(handName, board) {
  if (!board || board.length < 3) return null;

  const { r1, r2, isPair, isSuited } = parseHand(handName);
  const boardRanks = board.map(c => c.rank);
  const boardSuits = board.map(c => c.suit);
  const boardVals  = boardRanks.map(r => RANK_VALUES[r]).sort((a, b) => b - a);
  const v1         = RANK_VALUES[r1];
  const v2         = isPair ? v1 : RANK_VALUES[r2];
  const topVal     = boardVals[0];

  // ── SET ─────────────────────────────────────────────────
  if (isPair && boardRanks.includes(r1)) return 'made';

  // ── TWO PAIR ────────────────────────────────────────────
  if (!isPair && boardRanks.includes(r1) && boardRanks.includes(r2)) return 'made';

  // ── FLUSH (suited hand + board has 3+ same-suit cards) ──
  if (isSuited) {
    const suitCount = maxSuitCount(boardSuits);
    if (suitCount >= 3) return 'made';  // flush completed for matching combos
  }

  // ── STRAIGHT (hand + board make 5 consecutive ranks) ────
  if (!isPair) {
    const st = checkStraight(r1, r2, boardRanks);
    if (st === 'made') return 'made';
  }

  // ── OVERPAIR ────────────────────────────────────────────
  if (isPair && v1 > topVal) return 'toppair';

  // ── TOP PAIR ────────────────────────────────────────────
  if (boardRanks.includes(r1) && v1 === topVal) return 'toppair';
  if (!isPair && boardRanks.includes(r2) && v2 === topVal) return 'toppair';

  // ── UNDERPAIR ───────────────────────────────────────────
  if (isPair && !boardRanks.includes(r1) && v1 < topVal) return 'pair';

  // ── SECOND / LOWER PAIR ─────────────────────────────────
  const hasPair = boardRanks.includes(r1) || (!isPair && boardRanks.includes(r2));
  if (hasPair) return 'pair';

  // ── FLUSH DRAW (suited + 2 board cards same suit) ───────
  if (isSuited && maxSuitCount(boardSuits) >= 2) return 'draw';

  // ── STRAIGHT DRAW ───────────────────────────────────────
  if (!isPair) {
    const st = checkStraight(r1, r2, boardRanks);
    if (st === 'draw') return 'draw';
  }

  // ── AIR ─────────────────────────────────────────────────
  return 'air';
}

/** Check for straight or straight draw using hand + board ranks */
function checkStraight(r1, r2, boardRanks) {
  const allRanks = [r1, r2, ...boardRanks];
  const vals     = [...new Set(allRanks.map(r => RANK_VALUES[r]))];

  // Ace can be low (1) for A-2-3-4-5 wheel
  if (vals.includes(14)) vals.push(1);

  const sorted = [...new Set(vals)].sort((a, b) => a - b);
  const minV   = sorted[0];
  const maxV   = sorted[sorted.length - 1];

  // Slide a window of 5 consecutive integers across the range
  for (let start = minV; start <= maxV - 4; start++) {
    let count = 0;
    for (let v = start; v <= start + 4; v++) {
      if (sorted.includes(v)) count++;
    }
    if (count >= 5) return 'made';  // straight complete
    if (count >= 4) return 'draw';  // 4 to a straight (OESD or gutshot)
  }

  return null;
}

/** Return the highest count of any single suit in an array of suits */
function maxSuitCount(suits) {
  const counts = {};
  suits.forEach(s => counts[s] = (counts[s] || 0) + 1);
  return Math.max(...Object.values(counts), 0);
}

/* ============================================================
   CUSTOM RANGE — LOCAL STORAGE  (see saveCustomRange above)
   ============================================================ */

/* ============================================================
   TOAST NOTIFICATION
   ============================================================ */

let toastTimer = null;

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

/* ============================================================
   UTILITY
   ============================================================ */

/** Determine if a hex color is light (for button text contrast) */
function isLightHex(hex) {
  const r = parseInt(hex.slice(1,3), 16);
  const g = parseInt(hex.slice(3,5), 16);
  const b = parseInt(hex.slice(5,7), 16);
  return (r * 0.299 + g * 0.587 + b * 0.114) > 160;
}

/* ============================================================
   EVENT WIRING
   ============================================================ */

function initEvents() {
  // Board flow
  document.getElementById('btn-generate-flop').addEventListener('click', generateFlop);
  document.getElementById('btn-deal-turn').addEventListener('click', dealTurn);
  document.getElementById('btn-deal-river').addEventListener('click', dealRiver);
  document.getElementById('btn-reveal').addEventListener('click', toggleReveal);
  document.getElementById('btn-new-drill').addEventListener('click', newDrill);

  // Preset range buttons
  document.querySelectorAll('.range-btn').forEach(btn => {
    btn.addEventListener('click', () => selectRange(btn.dataset.range));
  });

  // Edit-preset pencil buttons
  document.querySelectorAll('.range-btn-edit').forEach(btn => {
    btn.addEventListener('click', () => {
      const presetKey = btn.dataset.edit;
      const preset    = PRELOADED_RANGES[presetKey];
      if (!preset) return;
      state.editingRangeName = presetKey;
      state.activeSavedKey   = null;
      enterEditMode(presetKey, preset);
    });
  });

  // Edit toolbar — Save & Cancel
  document.getElementById('btn-save-custom').addEventListener('click', saveCustomRange);
  document.getElementById('btn-cancel-custom').addEventListener('click', cancelEditMode);

  // Allow Enter key to save
  document.getElementById('range-name-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') saveCustomRange();
    if (e.key === 'Escape') cancelEditMode();
  });

  // Matrix controls
  document.getElementById('btn-select-all-range').addEventListener('click', selectAllInRange);
  document.getElementById('btn-clear-selection').addEventListener('click', clearSelection);

  // Saved ranges list — event delegation
  document.getElementById('saved-ranges-list').addEventListener('click', e => {
    const btn = e.target.closest('.sra-btn');
    if (!btn) return;
    const name   = btn.dataset.name;
    const action = btn.dataset.action;
    if (action === 'load') loadSavedRange(name);
    if (action === 'edit') editSavedRange(name);
    if (action === 'del')  deleteSavedRange(name);
  });
}

/* ============================================================
   INITIALISE
   ============================================================ */

function init() {
  buildMatrix();
  initEvents();

  // Initial state setup
  document.getElementById('buckets-section').style.display = 'none';
  document.getElementById('btn-deal-turn').disabled  = true;
  document.getElementById('btn-deal-river').disabled = true;
  document.getElementById('btn-reveal').disabled     = true;

  // Render any previously saved ranges
  renderSavedRangesList();

  // Load UTG as the default range
  selectRange('UTG');
}

document.addEventListener('DOMContentLoaded', init);
