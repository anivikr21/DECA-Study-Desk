'use strict';

const { questions, papers, areas } = window.DECA_BANK;
const byId = new Map(questions.map(q => [q.id, q]));
const byGroup = Map.groupBy(questions, q => q.group);
const letters = 'ABCD';
const storageKey = 'deca-hrm-study-desk-v1';
const main = document.querySelector('main');
const dialog = document.querySelector('dialog');
const routeNames = { dashboard: 'Overview', practice: 'Practice', diagnostics: 'Diagnostics', review: 'Review queue', bank: 'Question bank', quiz: 'Quiz', results: 'Results' };
const formats = ['Term recall', 'Scenario', 'Best action', 'Compare', 'Sequence', 'Calculation'];
const typeTips = {
  'Term recall': 'Recall the defining feature of the concept. Match that feature to one choice.',
  Scenario: 'Find the behavior or event in the stem that distinguishes the correct concept.',
  'Best action': 'Identify the goal and any constraints. Compare how directly each choice addresses them.',
  Compare: 'State the difference between the two ideas before checking which choice preserves it.',
  Sequence: 'Identify the stage asked for. Check which action must come before the others.',
  Calculation: 'Identify the quantity the question asks for, then check the units and any percentages.',
};
const paths = {
  mark: '<path d="M12 2.8 21 12l-9 9.2L3 12z"/><path d="M12 7.8 16.1 12 12 16.2 7.9 12z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  zap: '<path d="m13 2-9 12h7l-1 8 10-12h-7z"/>',
  chart: '<path d="M3 3v18h18M8 16v-4m5 4V8m5 8V5"/>',
  rotate: '<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5m4 0v5l3 2"/>',
  library: '<path d="M3 4h4v16H3zm5 0h4v16H8zm6 1 4-1 4 15-4 1z"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
  shield: '<path d="m12 22 1.5-.8C18 18.9 20 15.1 20 11V5l-8-3-8 3v6c0 4.1 2 7.9 6.5 10.2z"/><path d="m9 12 2 2 4-4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 13.5A9 9 0 0 1 10.5 3 9 9 0 1 0 21 13.5Z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  users: '<circle cx="9" cy="7" r="3"/><path d="M2 20v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2M17 4a3 3 0 0 1 0 6m5 10v-2a4 4 0 0 0-3-3.8"/>',
  sliders: '<path d="M4 6h5m4 0h7M4 12h10m4 0h2M4 18h2m4 0h10"/><circle cx="11" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zm0 0v6h6M8 13h8m-8 4h8"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  flag: '<path d="M4 22V3c5-4 10 4 16 0v12c-6 4-11-4-16 0"/>',
  cross: '<path d="m6 6 12 12M18 6 6 18"/>',
};

function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function readStorage(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

const state = Object.assign({ attempts: {}, saved: [], history: [], active: null }, readStorage(storageKey, {}));
let lastResult = null;
let resultTab = 'Missed';
let reviewTab = 'Due';
let bankPage = 0;
let confirmation = null;
let storageAvailable = true;

function persist() {
  try { localStorage.setItem(storageKey, JSON.stringify(state)); }
  catch {
    if (storageAvailable) announce('Browser storage is unavailable. Progress will last for this tab only.');
    storageAvailable = false;
  }
}

function announce(message) { document.querySelector('#announcement').textContent = message; }

function currentRoute() {
  const route = location.hash.slice(1).split('?')[0];
  return Object.hasOwn(routeNames, route) ? route : 'dashboard';
}

function go(route) {
  if (location.hash === `#${route}`) render();
  else location.hash = route;
}

function panelHeading(title, subtitle) {
  return `<section class="page-heading"><h1>${title}</h1><p>${subtitle}</p></section>`;
}

function box(name, color = '') { return `<span class="icon-box ${color}">${icon(name)}</span>`; }
function tag(label, color = '') { return `<span class="tag ${color}">${escapeHtml(label)}</span>`; }
function gauge(percent, label) { return `<div class="gauge" role="meter" aria-label="${escapeHtml(label)}" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100"><span style="width:${percent}%"></span></div>`; }
function pct(n, total) { return total ? Math.round(n / total * 100) : 0; }
function fraction(n, total) { return total ? `${pct(n, total)}%` : '—'; }
function unique(pool) {
  const seen = new Set();
  return pool.filter(q => {
    if (seen.has(q.group)) return false;
    seen.add(q.group);
    return true;
  });
}
function goodAttempt(attempt) { return attempt && attempt.correct && attempt.confidence !== 'guess'; }
function last(group) { return state.attempts[group]?.at(-1); }
function lastScored(group) { return state.attempts[group]?.findLast(attempt => attempt.selected !== null); }
function dueQuestions() {
  return Object.values(state.attempts).map(log => log.at(-1)).filter(a => !goodAttempt(a))
    .sort((a, b) => Number(b.confidence === 'sure' && !b.correct) - Number(a.confidence === 'sure' && !a.correct) || b.at - a.at)
    .map(a => byId.get(a.id));
}

function issueGroups() {
  const entries = Map.groupBy(weakQuestions(), q => q.term);
  return [...entries].map(([term, items]) => ({ term, items })).sort((a, b) => b.items.length - a.items.length);
}

function weakQuestions() {
  return dueQuestions().filter(q => lastScored(q.group) && !goodAttempt(lastScored(q.group)));
}

function firstPass(pool) {
  const seen = unique(pool).map(q => state.attempts[q.group]?.find(a => a.selected !== null)).filter(Boolean);
  return { total: seen.length, correct: seen.filter(a => a.correct).length, guesses: seen.filter(a => a.confidence === 'guess').length };
}

function statusTag(q) {
  const attempt = last(q.group);
  if (!attempt) return tag('Unseen');
  if (attempt.selected === null) return tag('Skipped', 'gold');
  if (!attempt.correct) return tag(attempt.confidence === 'sure' ? 'Confident miss' : 'Missed', 'pink');
  if (attempt.confidence === 'guess') return tag('Guessed', 'gold');
  return tag('Correct', 'teal');
}

function mode(action, symbol, color, title, note, description, extra = '') {
  return `<button type="button" class="tile mode-card" data-action="${action}" ${extra}><span class="mode-top">${box(symbol, color)}<span class="mode-meta">${note}</span></span><strong>${title}</strong><p>${description}</p></button>`;
}

function statsCard(symbol, color, value, label, description) {
  return `<div class="tile stat">${box(symbol, color)}<div><div class="stat-value">${value}</div><div class="stat-name">${label}</div><div class="stat-note">${description}</div></div></div>`;
}

function dashboard() {
  const scores = firstPass(questions);
  const due = dueQuestions();
  const terms = issueGroups().slice(0, 3);
  const hasBaseline = state.history.some(run => run.form === 'A');
  const heroAction = state.active ? 'resume' : hasBaseline ? 'quick' : 'bench-a';
  const heroButton = state.active ? 'Resume session' : hasBaseline ? 'Start quick quiz' : 'Start baseline';
  const finishCopy = hasBaseline ? 'Keep drilling the questions and concepts that need another look.' : 'Take a short benchmark to see which categories and concepts need your study time.';
  const focus = terms.length
    ? terms.map(({ term, items }) => `<div class="focus-line"><div><strong>${escapeHtml(term)}</strong><small>${items.length} ${items.length === 1 ? 'question' : 'questions'} to revisit</small></div><button class="text-action" data-action="drill-term" data-value="${escapeHtml(term)}">Drill</button></div>`).join('') + '<a class="text-action" href="#review">Open review queue</a>'
    : `<div class="empty">${box('target', 'teal')}<strong>${due.length ? 'Skipped questions to revisit' : scores.total ? 'You’re caught up' : 'Your focus list starts here'}</strong><p>${due.length ? 'Try these questions to see which concepts need more practice.' : scores.total ? 'Missed questions and correct guesses will appear here after your next quiz.' : 'Answer a few questions to surface missed terms, shaky guesses, and areas to drill.'}</p>${due.length ? '<a class="text-action" href="#review">Open review queue</a>' : scores.total ? '' : '<a class="text-action" href="#diagnostics">How diagnostics work</a>'}</div>`;
  return `${panelHeading('Study dashboard', 'Human Resources Management · Business Management & Administration')}
    <section class="hero" aria-label="Recommended session">
      <div class="hero-art" aria-hidden="true"><div class="target"><i></i><i></i><i></i><i></i><span class="target-center"></span><span class="target-point"></span><span class="target-point alt"></span></div><span class="spark one">✦</span><span class="spark two">✧</span><span class="spark three">✦</span></div>
      <div class="hero-content"><div class="hero-kicker">${icon('target')} ${state.active ? 'Session in progress' : hasBaseline ? 'Recommended practice' : 'Baseline benchmark'}</div>
        <h2>${state.active ? 'Pick up where you left off.' : hasBaseline ? 'Make the next quiz count.' : 'Find your weak spots.'}</h2><p>${state.active ? `${escapeHtml(state.active.title)} · Question ${state.active.index + 1} of ${state.active.ids.length}` : finishCopy}</p>
        <div class="hero-actions"><button class="button primary" data-action="${heroAction}">${icon(hasBaseline && !state.active ? 'zap' : 'target')}${heroButton}</button>${state.active ? '' : `<span class="hero-timing">${icon('clock')} ${hasBaseline ? '10 questions · Instant feedback' : '20 questions · 18 min'}</span>`}</div>
      </div>
    </section>
    <div class="stats">
      ${statsCard('library', '', questions.length, 'Bank questions', `${Object.keys(papers).length} supplied DECA exams`)}
      ${statsCard('chart', 'teal', fraction(scores.correct, scores.total), 'First-pass accuracy', scores.total ? `${scores.correct} correct of ${scores.total} unique answered` : 'Once you answer a question')}
      ${statsCard('rotate', 'gold', due.length, 'Ready to review', 'Missed, skipped, and guessed')}
    </div>
    <div class="dashboard-grid">
      <section><div class="section-heading"><h2>Practice modes</h2><a class="text-action" href="#practice">All modes</a></div><div class="mode-grid">
        ${mode('quick', 'zap', '', 'Quick quiz', '10 questions', 'Mix fresh questions with concepts you’ve struggled with.')}
        ${mode('hr', 'users', 'teal', 'HRM focus', '10 questions', 'Drill staffing, workplace disputes, and people management.')}
        ${mode('go-practice', 'sliders', 'pink', 'Category drill', 'Custom', 'Choose an instructional area, question type, or exam source.')}
        ${mode('go-exam', 'clock', 'gold', 'Full exam', '90 min', 'Sit a complete 100-question paper with feedback at the end.')}
      </div></section>
      <section><div class="section-heading"><h2>Review priorities</h2>${due.length ? `<span class="tag gold">${due.length} due</span>` : ''}</div><div class="panel focus-panel">${focus}</div></section>
    </div>
    <div class="dashboard-foot">${icon('shield')} Local practice from your supplied exam banks. ${storageAvailable ? '' : 'Browser storage is unavailable.'}</div>`;
}

const areaOptions = Object.entries(areas).filter(([code]) => questions.some(q => q.area === code)).sort((a, b) => a[1].localeCompare(b[1]));
const paperOptions = Object.entries(papers);
const formatOptions = formats.map(format => [format, format]);
const focusOptions = [...new Set(questions.map(q => q.focus).filter(Boolean))].sort().map(focus => [focus, focus]);

function selectField(label, name, options, allLabel, selected = '') {
  const choices = allLabel ? [['', allLabel], ...options] : options;
  return `<label class="field"><span>${label}</span><select name="${name}" aria-label="${label}">${choices.map(([value, text]) => `<option value="${escapeHtml(value)}" ${String(value) === String(selected) ? 'selected' : ''}>${escapeHtml(text)}</option>`).join('')}</select></label>`;
}

function filters(defaults = {}) {
  return `${selectField('Category', 'area', areaOptions, 'All categories', defaults.area)}
    ${selectField('Question type', 'format', formatOptions, 'All types', defaults.format)}
    ${selectField('HRM focus', 'focus', [['hr', 'All HRM-related'], ...focusOptions], 'All BMA topics', defaults.focus)}
    ${selectField('Source exam', 'paper', paperOptions, 'All sources', defaults.paper)}`;
}

function matching(form) {
  const values = new FormData(form);
  const query = (values.get('query') || '').trim().toLowerCase();
  const focus = values.get('focus');
  return questions.filter(q => (!values.get('area') || q.area === values.get('area'))
    && (!values.get('format') || q.format === values.get('format'))
    && (!values.get('paper') || q.paper === values.get('paper'))
    && (!focus || (focus === 'hr' ? q.focus : q.focus === focus))
    && (!query || `${q.stem} ${q.indicator} ${q.skill} ${q.term} ${q.focus || ''}`.toLowerCase().includes(query)));
}

function practice() {
  const params = new URLSearchParams(location.hash.split('?')[1]);
  return `${panelHeading('Practice', 'Start a quiz, build a drill, or run a complete exam.')}
    ${state.active ? `<section class="panel list-row" style="margin-bottom:15px;padding:14px 17px"><div><h3>Session in progress</h3><p class="micro muted">${escapeHtml(state.active.title)} · ${state.active.index + 1} of ${state.active.ids.length}</p></div><button class="button primary" data-action="resume">Resume</button></section>` : ''}
    <div class="mode-grid">
      ${mode('quick', 'zap', '', 'Quick quiz', '10 questions', 'Adaptive mix of new questions and related concepts you’ve missed.')}
      ${mode('hr', 'users', 'teal', 'HRM focus', '10 questions', 'Target the HRM-related slice of the BMA question bank.')}
    </div>
    <div class="split space-top">
      <section class="panel" id="category-drill"><h2>Build a category drill</h2><p class="panel-desc">Choose what to practice and get feedback after every answer.</p>
        <form id="custom-form"><div class="fields">${filters(Object.fromEntries(params))}
          ${selectField('Length', 'length', [[5, '5 questions'], [10, '10 questions'], [20, '20 questions'], [30, '30 questions']], '', 10)}
        </div><div class="button-row"><button class="button primary" type="submit">Start drill</button><span class="micro subtle" id="custom-count"></span></div></form>
      </section>
      <section class="panel" id="full-exam"><h2>Full exam</h2><p class="panel-desc">100 questions in source order, with a 90-minute timer. Your score and explanations appear when you submit.</p>
        <form id="exam-form"><div class="fields">${selectField('Source exam', 'paper', paperOptions.slice().reverse(), '')}</div><button class="button primary" type="submit">Start timed exam</button></form>
      </section>
    </div>
    <section class="panel space-top"><div class="section-heading"><h2>Benchmark your progress</h2><a class="text-action" href="#diagnostics">View diagnostics</a></div><p class="panel-desc">Compare two timed, 20-question forms with the same study-area mix and distinct questions.</p><div class="button-row" style="margin-top:13px"><button data-action="bench-a" class="button secondary">Baseline A</button><button data-action="bench-b" class="button secondary">Recheck B</button></div></section>`;
}

function shuffled(items, seed = Math.floor(Math.random() * 4294967296)) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function benchmarkForms() {
  const slots = [
    ...focusOptions.flatMap(([focus]) => [q => q.focus === focus, q => q.focus === focus]),
    ...['OP', 'OP', 'SM', 'PJ', 'EI', 'CO', 'BL', 'NF', 'FI', 'QM', 'KM', 'EC']
      .map(area => q => q.area === area && !q.focus),
  ];
  const used = new Set();
  const ordered = shuffled(questions, 68013);
  return Object.fromEntries(['A', 'B'].map(form => {
    const picked = slots.map(match => {
      const q = ordered.find(item => match(item) && !used.has(item.stemKey));
      if (!q) throw new Error(`Benchmark ${form} cannot fill its category mix.`);
      used.add(q.stemKey);
      return q;
    });
    return [form, shuffled(picked, form === 'A' ? 1007 : 2099)];
  }));
}

const benchmarks = benchmarkForms();

function timedAssessment(form) {
  requestSession(benchmarks[form], { title: form === 'A' ? 'Baseline A' : 'Recheck B', form, minutes: 18 });
}

function adaptive(pool, count = 10) {
  const reserves = new Set(['A', 'B'].filter(form => !state.history.some(run => run.form === form))
    .flatMap(form => benchmarks[form].map(q => q.stemKey)));
  const eligible = pool.filter(q => !reserves.has(q.stemKey));
  const random = unique(shuffled(unique(eligible).length >= count ? eligible : pool));
  const due = dueQuestions();
  const weaknesses = weakQuestions();
  const weakTerms = new Set(weaknesses.map(q => q.term));
  const weakIndicators = new Set(weaknesses.map(q => q.indicator));
  const related = random.filter(q => !last(q.group) && (weakTerms.has(q.term) || weakIndicators.has(q.indicator)));
  const recentMisses = random.filter(q => last(q.group) && !goodAttempt(last(q.group)));
  const fresh = random.filter(q => !last(q.group));
  const target = unique([...related, ...recentMisses]).slice(0, Math.ceil(count * .4));
  const targetGroups = new Set(target.map(q => q.group));
  const rest = unique([...fresh, ...recentMisses, ...random]).filter(q => !targetGroups.has(q.group));
  return shuffled([...target, ...rest.slice(0, count - target.length)]);
}

function requestSession(items, config) {
  if (!items.length) return;
  const start = () => {
    const seenStems = new Set(Object.keys(state.attempts).map(group => byGroup.get(group)?.[0]?.stemKey));
    state.active = {
      title: config.title, form: config.form || '', clock: Boolean(config.minutes),
      deadline: config.minutes ? Date.now() + config.minutes * 60000 : null,
      ids: items.map(q => q.id), previouslySeen: items.filter(q => seenStems.has(q.stemKey)).length,
      index: 0, selected: {}, confidence: {}, checked: {}, start: Date.now(),
    };
    persist();
    go('quiz');
  };
  if (state.active) confirmAction('Start a new session?', 'This replaces your current session. In practice mode, answers you already checked stay in your progress.', 'Start new session', start);
  else start();
}

function confirmAction(title, copy, label, callback) {
  confirmation = callback;
  document.querySelector('#dialog-title').textContent = title;
  document.querySelector('#dialog-copy').textContent = copy;
  document.querySelector('#dialog-action').textContent = label;
  dialog.returnValue = '';
  dialog.showModal();
}

function checkDeadline() {
  const session = state.active;
  if (!session?.deadline || Date.now() < session.deadline) return false;
  finishSession(true);
  return true;
}

function recordAttempt(q, selected, confidence) {
  const entries = state.attempts[q.group] ??= [];
  entries.push({ id: q.id, selected, confidence, correct: selected === q.answer, at: Date.now() });
}

function finishSession(expired = false) {
  const session = state.active;
  if (!session) return;
  const items = session.ids.map(id => {
    const q = byId.get(id);
    const selected = session.clock || session.checked[id] ? (session.selected[id] ?? null) : null;
    const confidence = selected === null ? '' : (session.confidence[id] || '');
    if (session.clock || !session.checked[id]) recordAttempt(q, selected, confidence);
    return { id, selected, confidence, correct: selected === q.answer };
  });
  const { title, form, previouslySeen, start } = session;
  const completed = session.deadline && expired ? session.deadline : Date.now();
  lastResult = { title, form, previouslySeen, items, at: completed, elapsed: Math.max(0, completed - start), expired,
    correct: items.filter(item => item.correct).length };
  resultTab = 'Missed';
  state.history.push(lastResult);
  state.active = null;
  persist();
  announce(expired ? 'Time is up. Your exam was submitted.' : 'Session submitted. Your results are ready.');
  if (currentRoute() === 'quiz') go('results');
  else render();
}

function submitSession() {
  if (!state.active || checkDeadline()) return;
  const { ids, selected, checked, clock } = state.active;
  const blanks = ids.filter(id => clock ? selected[id] === undefined : !checked[id]).length;
  const copy = blanks ? `${blanks} of ${ids.length} ${blanks === 1 ? 'question will' : 'questions will'} be counted as skipped.` : 'See your score, missed concepts, and full answer explanations.';
  confirmAction('Finish this session?', copy, 'Finish and score', finishSession);
}

function quizQuestion() { return byId.get(state.active.ids[state.active.index]); }

function setPosition(index) {
  if (!state.active || checkDeadline()) return;
  const session = state.active;
  session.index = Math.max(0, Math.min(index, session.ids.length - 1));
  persist();
  renderQuiz('#question-heading');
}

function chooseAnswer(value) {
  if (!state.active || checkDeadline()) return;
  const id = quizQuestion().id;
  if (state.active.checked[id]) return;
  state.active.selected[id] = value;
  persist();
  renderQuiz(`[data-action="choose"][data-value="${value}"]`);
}

function checkAnswer() {
  if (!state.active || checkDeadline()) return;
  const q = quizQuestion();
  const session = state.active;
  if (session.checked[q.id] || session.selected[q.id] === undefined || session.clock) return;
  session.checked[q.id] = true;
  recordAttempt(q, session.selected[q.id], session.confidence[q.id] || '');
  persist();
  renderQuiz('#feedback-title');
}

function toggleSave(id) {
  state.saved = state.saved.includes(id) ? state.saved.filter(item => item !== id) : [...state.saved, id];
  persist();
  announce(state.saved.includes(id) ? 'Question bookmarked.' : 'Bookmark removed.');
  updateNav();
}

function stamp(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function tick() {
  if (checkDeadline()) return;
  const timer = document.querySelector('.timer');
  if (!timer || !state.active?.deadline) return;
  const remaining = state.active.deadline - Date.now();
  timer.textContent = stamp(remaining);
  timer.classList.toggle('urgent', remaining < 120000);
}

function questionTags(q, revealFocus = false) {
  return [tag(areas[q.area], 'accent'), tag(q.format), tag(`${papers[q.paper]} · Q${q.number}`),
    revealFocus && q.focus ? tag(q.focus, 'teal') : ''].join('');
}

function feedback(q, attempt, open = false) {
  const answer = `${letters[q.answer]}. ${q.options[q.answer]}`;
  const correct = attempt.selected === q.answer;
  const stateLabel = attempt.selected === null ? 'Skipped' : correct ? (attempt.confidence === 'guess' ? 'Correct guess · review this term' : 'Correct') : 'Incorrect';
  const note = q.indicator === 'BL:160' && [4, 35, 74].includes(q.number)
    ? '<p><strong>Watch the wording.</strong> These papers use both filing a complaint and investigating it as keyed first steps. They describe different stages of a dispute. Check the choices and the explanation for this specific paper.</p>' : '';
  return `<div class="feedback"><strong ${open ? 'id="feedback-title" tabindex="-1"' : ''} class="${correct ? 'good' : 'bad'}">${stateLabel}</strong>
    <p><strong>Answer</strong> · ${escapeHtml(answer)}</p><p><strong>Study term</strong> · ${escapeHtml(q.term)}</p>
    <details ${open ? 'open' : ''}><summary>Answer-key explanation</summary><p>${escapeHtml(q.rationale)}</p>${note}</details>
    <p><strong>Approach</strong> · ${typeTips[q.format]}</p>
    <div class="pills">${tag(`${q.indicator} · ${q.skill}`)}${q.focus ? tag(q.focus, 'teal') : ''}${tag(`PDF pp. ${q.page}, ${q.keyPage}`)}</div></div>`;
}

function quiz() {
  if (!state.active) return `${panelHeading('No session in progress', 'Start a quiz whenever you’re ready.')}<a class="button primary" href="#practice">Open practice</a>`;
  const session = state.active;
  const q = quizQuestion();
  const { ids, index, selected, checked, clock, confidence } = session;
  const answered = Object.keys(clock ? selected : checked).length;
  const locked = Boolean(checked[q.id]);
  const marked = state.saved.includes(q.id);
  const options = q.options.map((choice, i) => {
    const chosen = selected[q.id] === i;
    const correct = locked && i === q.answer;
    const wrong = locked && chosen && !correct;
    return `<button type="button" class="choice ${correct ? 'right' : wrong ? 'wrong' : ''}" aria-pressed="${chosen}" ${locked ? 'disabled' : ''} data-action="choose" data-value="${i}"><span class="letter">${letters[i]}</span><span>${escapeHtml(choice)}</span>${correct ? '<span class="answer-marker good">Correct</span>' : wrong ? '<span class="answer-marker bad">Your answer</span>' : ''}</button>`;
  }).join('');
  const position = ids.map((id, i) => {
    const done = clock ? selected[id] !== undefined : Boolean(checked[id]);
    const flagged = state.saved.includes(id);
    return `<button class="map-button ${done ? 'answered' : ''} ${flagged ? 'flagged' : ''}" ${i === index ? 'aria-current="step"' : ''} aria-label="Question ${i + 1}${done ? ', answered' : ''}${flagged ? ', bookmarked' : ''}" data-action="jump" data-value="${i}">${i + 1}</button>`;
  }).join('');
  return `<div class="session-shell"><div class="quiz-head"><div><h1>${escapeHtml(session.title)}</h1><p>${clock ? 'Timed session · Explanations after submission' : 'Practice · Feedback after each check'}</p></div><div class="pills">${clock ? `<span class="tag gold">${icon('clock')}<span class="timer" aria-label="Time remaining">${stamp(session.deadline - Date.now())}</span></span>` : ''}<button class="button secondary" data-action="submit-session">Finish</button></div></div>
  <div class="quiz-grid"><section class="panel question-panel"><div class="question-top"><div class="pills">${questionTags(q)}</div><button class="button quiet" aria-pressed="${marked}" data-action="save-current" title="Toggle bookmark">${icon('flag')}${marked ? 'Saved' : 'Save'}</button></div>
    <h2 id="question-heading" tabindex="-1">${escapeHtml(q.stem)}</h2><div class="options" aria-label="Answer choices">${options}</div>
    ${!locked && selected[q.id] !== undefined ? `<div class="confidence"><span class="micro muted">Confidence (optional)</span>${[['sure', 'Sure'], ['guess', 'Guess']].map(([value, name]) => `<button class="button secondary" data-action="confidence" data-value="${value}" aria-pressed="${confidence[q.id] === value}">${name}</button>`).join('')}</div>` : ''}
    ${locked ? feedback(q, { selected: selected[q.id], confidence: confidence[q.id] }, true) : ''}
    <div class="quiz-actions"><button class="button quiet" data-action="prev" ${index === 0 ? 'disabled' : ''}>Previous</button><div class="button-row">
    ${!clock && !locked ? `<button class="button secondary" data-action="next" ${index === ids.length - 1 ? 'disabled' : ''}>Skip for now</button><button class="button primary" data-action="check" ${selected[q.id] === undefined ? 'disabled' : ''}>Check answer</button>` : `<button class="button primary" data-action="next">${index === ids.length - 1 ? 'Finish and score' : 'Next question'}</button>`}</div></div>
  </section><aside class="panel quiz-map" aria-label="Question navigator"><h2>Question ${index + 1} of ${ids.length}</h2><span class="micro muted">${answered} ${clock ? 'answered' : 'checked'}</span>${gauge(pct(answered, ids.length), 'Quiz progress')}<div class="question-map">${position}</div><p class="shortcuts"><kbd>1–4</kbd> or <kbd>A–D</kbd> answer · <kbd>Enter</kbd> check/next · <kbd>←</kbd> <kbd>→</kbd> move · <kbd>F</kbd> save</p></aside></div></div>`;
}

function renderQuiz(selector) {
  main.innerHTML = quiz();
  if (selector) main.querySelector(selector)?.focus({ preventScroll: true });
  if (selector === '#question-heading') window.scrollTo(0, 0);
  if (selector === '#feedback-title') main.querySelector(selector)?.scrollIntoView({ block: 'nearest' });
  const map = main.querySelector('.question-map');
  const current = map?.querySelector('[aria-current="step"]');
  if (current && current.offsetTop - map.offsetTop + current.offsetHeight > map.clientHeight) {
    map.scrollTop = current.offsetTop - map.offsetTop - map.clientHeight + current.offsetHeight + 8;
  }
}

function scoreBand(score) {
  if (score >= 80) return 'Strong on this form';
  if (score >= 60) return 'Review priority gaps';
  return 'Rebuild core concepts';
}

function benchmarkCard(form, run) {
  const title = form === 'A' ? 'Baseline A' : 'Recheck B';
  const summary = run ? `${run.correct}/${run.items.length} correct · ${stamp(run.elapsed)} elapsed` : '20 questions · 18 minutes';
  return `<section class="panel"><div class="section-heading"><h2>${title}</h2>${run ? tag('Completed', 'teal') : ''}</div>
    <div class="result-score">${run ? fraction(run.correct, run.items.length) : '—'}</div><p class="panel-desc">${summary}</p>
    ${run ? `<p class="micro muted">${run.previouslySeen} previously attempted · ${run.items.filter(a => a.correct && a.confidence === 'guess').length} correct guesses</p>` : ''}
    <div class="button-row" style="margin-top:13px">${run ? `<button class="button secondary" data-action="open-result" data-value="${state.history.indexOf(run)}">Review result</button>` : `<button class="button primary" data-action="bench-${form.toLowerCase()}">Start ${form === 'A' ? 'baseline' : 'recheck'}</button>`}</div></section>`;
}

function accuracyTable(key, entries) {
  const summaries = entries.map(([value, label]) => {
    const pool = questions.filter(q => q[key] === value);
    return { value, label, count: pool.length, ...firstPass(pool), due: unique(pool).filter(q => last(q.group) && !goodAttempt(last(q.group))).length };
  }).sort((a, b) => b.due - a.due || (b.total > 0) - (a.total > 0) || a.label.localeCompare(b.label));
  return `<div class="table-wrap"><table class="data-table"><thead><tr><th scope="col">${key === 'area' ? 'Category' : key === 'focus' ? 'HRM focus' : 'Question type'}</th><th scope="col">First pass</th><th scope="col">Due</th><th scope="col">Practice</th></tr></thead><tbody>${summaries.map(row => `<tr>
    <td>${escapeHtml(row.label)}</td><td>${row.total ? `${row.correct}/${row.total} · ${fraction(row.correct, row.total)}` : '<span class="subtle">No evidence</span>'}</td><td>${row.due || '—'}</td><td><a class="text-action" aria-label="Drill ${escapeHtml(row.label)}" href="#practice?${encodeURIComponent(key)}=${encodeURIComponent(row.value)}">Drill</a></td></tr>`).join('')}</tbody></table></div>`;
}

function diagnostics() {
  const a = state.history.find(run => run.form === 'A');
  const b = state.history.find(run => run.form === 'B');
  const difference = a && b ? pct(b.correct, b.items.length) - pct(a.correct, a.items.length) : null;
  const terms = issueGroups().slice(0, 8);
  const recent = state.history.slice(-5).reverse();
  const comparison = difference === null ? 'Complete both forms to compare scores.' : `Recheck B scored ${Math.abs(difference)} percentage points ${difference === 0 ? 'apart from' : difference > 0 ? 'above' : 'below'} Baseline A.${a.previouslySeen + b.previouslySeen ? ' Prior exposure may affect the comparison.' : ''}`;
  return `${panelHeading('Diagnostics', 'Measure your first pass, compare benchmark forms, and decide what to study next.')}
    <div class="split">${benchmarkCard('A', a)}${benchmarkCard('B', b)}</div>
    <section class="panel space-top"><h2>Benchmark comparison</h2><p class="panel-desc">${comparison} Each form has 8 HRM-related questions and 12 wider BMA questions with matching category quotas and different stems. Difficulty may vary by form.</p><p class="micro subtle" style="margin-top:9px">Study targets · 0–59% rebuild · 60–79% review gaps · 80%+ strong on this form. These are trainer targets.</p></section>
    <div class="split space-top"><section class="panel"><h2>Priority terms</h2><p class="panel-desc">Ranked by distinct items you missed or guessed correctly. A single item is an early signal.</p>
      ${terms.length ? terms.map(({ term, items }) => `<div class="list-row"><div><h3>${escapeHtml(term)}</h3><p class="micro muted">${items.length} ${items.length === 1 ? 'item due · early signal' : 'items due · repeated signal'}</p></div><button class="button secondary" data-action="drill-term" data-value="${escapeHtml(term)}">Drill term</button></div>`).join('') : '<p class="panel-desc">Missed answers and correct guesses will surface here as you practice.</p>'}</section>
      <section class="panel"><h2>HRM focus areas</h2><p class="panel-desc">See first-pass accuracy across the HRM-relevant parts of the bank.</p>${accuracyTable('focus', focusOptions)}</section></div>
    <div class="split space-top"><section class="panel"><h2>Instructional areas</h2><p class="panel-desc">First scored answer per distinct item. Retakes update the review queue.</p>${accuracyTable('area', areaOptions)}</section>
    <section class="panel"><h2>Question types</h2><p class="panel-desc">See whether recall, scenarios, or choosing an action needs work.</p>${accuracyTable('format', formatOptions.filter(([format]) => questions.some(q => q.format === format)))}</section></div>
    ${recent.length ? `<section class="panel space-top"><h2>Recent sessions</h2>${recent.map(run => `<div class="list-row"><div><h3>${escapeHtml(run.title)}</h3><p class="micro muted">${run.correct}/${run.items.length} correct · ${new Date(run.at).toLocaleDateString()} · ${stamp(run.elapsed)}</p></div><button class="button secondary" data-action="open-result" data-value="${state.history.indexOf(run)}">View result</button></div>`).join('')}</section>` : ''}`;
}

function tabButtons(items, active, action) {
  return `<div class="tabs">${items.map(([text, count]) => `<button class="button secondary" aria-pressed="${text === active}" data-action="${action}" data-value="${text}">${text} ${count}</button>`).join('')}</div>`;
}

function attemptDetail(q, attempt) {
  const picked = attempt?.selected;
  return `<details class="record-detail"><summary>Answer and explanation</summary>${picked !== undefined && picked !== null ? `<p class="panel-desc"><strong>Your answer</strong> · ${letters[picked]}. ${escapeHtml(q.options[picked])}</p>` : ''}
    ${feedback(q, { selected: picked ?? null, confidence: attempt?.confidence }, false)}</details>`;
}

function reviewedRow(q, attempt, status, showTerm = true) {
  return `<article><div class="list-row"><div><h3>${escapeHtml(q.stem)}</h3><div class="pills">${status}${showTerm ? tag(q.term, 'accent') : ''}${questionTags(q, true)}</div></div><button class="button secondary" data-action="drill-one" data-value="${q.id}">Practice</button></div>${attemptDetail(q, attempt)}</article>`;
}

function review() {
  const due = dueQuestions();
  const saved = state.saved.map(id => byId.get(id)).filter(Boolean);
  const list = reviewTab === 'Saved' ? saved : due;
  return `${panelHeading('Review queue', 'Revisit missed questions, skipped items, and correct guesses. Saved questions stay here until you remove them.')}
    <section class="panel"><div class="section-heading"><h2>Review questions</h2>${list.length ? '<button class="button primary" data-action="start-review">Start review quiz</button>' : ''}</div>
    ${tabButtons([['Due', due.length], ['Saved', saved.length]], reviewTab, 'review-tab')}
    ${list.length ? `<div class="stack">${list.map(q => reviewTab === 'Saved'
      ? `<div>${reviewedRow(q, last(q.group), statusTag(q), Boolean(last(q.group)))}<button class="text-action" data-action="toggle-saved" data-value="${q.id}">Remove bookmark</button></div>`
      : reviewedRow(q, last(q.group), statusTag(q))).join('')}</div>` : `<div class="empty">${box(reviewTab === 'Saved' ? 'flag' : 'rotate', 'teal')}<strong>${reviewTab === 'Saved' ? 'No bookmarks yet' : 'Nothing due for review'}</strong><p>${reviewTab === 'Saved' ? 'Use Save during a quiz or in the bank to keep an item here.' : 'Your missed, skipped, and guessed questions appear here after a session.'}</p><a class="text-action" href="#practice">Go to practice</a></div>`}</section>`;
}

function results() {
  const run = lastResult || state.history.at(-1);
  if (!run) return `${panelHeading('Results', 'Complete a session to see your score and review your answers.')}<a class="button primary" href="#practice">Open practice</a>`;
  const { title, items, correct, elapsed, expired, form } = run;
  const missed = items.filter(item => !item.correct);
  const shaky = items.filter(item => item.correct && item.confidence === 'guess');
  const rows = resultTab === 'Missed' ? missed : resultTab === 'Guessed' ? shaky : items;
  const byArea = Map.groupBy(items, item => byId.get(item.id).area);
  return `${panelHeading(`${escapeHtml(title)} results`, expired ? 'Time is up. Your session was submitted automatically.' : 'Use the answer explanations to check what to revisit.')}
    <div class="split"><section class="panel"><h2>Score</h2><div class="result-score">${fraction(correct, items.length)}</div>${gauge(pct(correct, items.length), 'Score')}
      <p class="panel-desc">${correct} of ${items.length} correct · ${items.filter(item => item.selected === null).length} skipped · ${stamp(elapsed)} elapsed</p>
      ${form ? `<p class="micro subtle">${scoreBand(pct(correct, items.length))} · ${run.previouslySeen} previously attempted</p>` : ''}
      <div class="button-row" style="margin-top:13px">${missed.length + shaky.length ? '<button class="button primary" data-action="retry-result">Retry missed and guessed</button>' : ''}<a class="button secondary" href="#diagnostics">Diagnostics</a></div></section>
    <section class="panel"><h2>Category breakdown</h2><div class="table-wrap"><table class="data-table"><thead><tr><th scope="col">Category</th><th scope="col">Correct</th></tr></thead><tbody>${[...byArea].sort((a, b) => fraction(a[1].filter(item => item.correct).length, a[1].length).localeCompare(fraction(b[1].filter(item => item.correct).length, b[1].length), undefined, { numeric: true })).map(([area, group]) => `<tr><td>${areas[area]}</td><td>${group.filter(item => item.correct).length}/${group.length}</td></tr>`).join('')}</tbody></table></div></section></div>
    <section class="panel space-top"><h2 style="margin-bottom:11px">Answer review</h2>${tabButtons([['Missed', missed.length], ['Guessed', shaky.length], ['All', items.length]], resultTab, 'result-tab')}
    ${rows.length ? `<div class="stack">${rows.map(item => reviewedRow(byId.get(item.id), item, item.correct ? tag(item.confidence === 'guess' ? 'Guessed' : 'Correct', item.confidence === 'guess' ? 'gold' : 'teal') : tag(item.selected === null ? 'Skipped' : 'Missed', 'pink'))).join('')}</div>` : '<div class="empty"><strong>No items in this view</strong><p>Open All to read every answer explanation.</p></div>'}</section>`;
}

function bank() {
  return `${panelHeading('Question bank', `Browse ${questions.length} questions from ${Object.keys(papers).length} supplied exam papers. Find items by keyword, performance indicator, or category.`)}
    <section class="panel"><form id="bank-filters" class="toolbar"><label class="field search-field"><span>Search questions</span><input name="query" type="search" placeholder="Try staffing or SM:065" autocomplete="off"></label>${filters()}</form><div id="bank-results" aria-live="polite"></div></section>`;
}

function renderBank() {
  const form = main.querySelector('#bank-filters');
  const root = main.querySelector('#bank-results');
  if (!form || !root) return;
  const list = matching(form);
  const pageSize = 12;
  const pages = Math.max(1, Math.ceil(list.length / pageSize));
  bankPage = Math.min(bankPage, pages - 1);
  const current = list.slice(bankPage * pageSize, (bankPage + 1) * pageSize);
  root.innerHTML = `<div class="bank-header"><span class="micro muted">${list.length} ${list.length === 1 ? 'question' : 'questions'} matched</span>${pages > 1 ? `<span class="micro subtle">Page ${bankPage + 1} of ${pages}</span>` : ''}</div>
  <div class="bank-list">${current.length ? current.map(q => `<article class="list-row"><div><h3>${escapeHtml(q.stem)}</h3><div class="pills">${questionTags(q, true)}</div></div><div class="button-row"><button class="button quiet" aria-pressed="${state.saved.includes(q.id)}" data-action="bank-save" data-value="${q.id}" aria-label="${state.saved.includes(q.id) ? 'Remove bookmark' : 'Bookmark question'}">${icon('flag')}</button><button class="button secondary" data-action="drill-one" data-value="${q.id}">Practice</button></div></article>`).join('') : '<div class="empty"><strong>No matching questions</strong><p>Try a different search or change one of the filters.</p></div>'}</div>
  ${pages > 1 ? `<div class="button-row bank-footer"><button class="button secondary" data-action="bank-prev" ${bankPage ? '' : 'disabled'}>Previous</button><button class="button secondary" data-action="bank-next" ${bankPage + 1 < pages ? '' : 'disabled'}>Next</button></div>` : ''}`;
}

function renderCustom() {
  const form = main.querySelector('#custom-form');
  const available = unique(matching(form)).length;
  form.querySelector('#custom-count').textContent = `${available} distinct ${available === 1 ? 'question' : 'questions'} available`;
  form.querySelector('[type="submit"]').disabled = !available;
}

function updateNav() {
  const route = currentRoute();
  document.querySelector('#page-name').textContent = routeNames[route];
  document.querySelectorAll('[data-route]').forEach(link => {
    if (link.dataset.route === route) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  const count = document.querySelector('#nav-count');
  const dueCount = dueQuestions().length;
  count.textContent = dueCount;
  count.hidden = !dueCount;
  const foot = document.querySelector('.sidebar-foot small');
  foot.textContent = storageAvailable ? 'Progress saved on this device' : 'Storage unavailable in this browser';
}

function render() {
  const route = currentRoute();
  updateNav();
  if (route === 'quiz') renderQuiz();
  else main.innerHTML = { dashboard, practice, diagnostics, review, bank, results }[route]();
  if (route === 'bank') renderBank();
  if (route === 'practice') {
    renderCustom();
    if (location.hash.includes('?exam')) main.querySelector('#full-exam').scrollIntoView({ block: 'nearest' });
    else if (location.hash.includes('?')) main.querySelector('#category-drill').scrollIntoView({ block: 'nearest' });
  }
}

function renderTheme() {
  const dark = document.documentElement.dataset.theme === 'dark';
  const theme = document.querySelector('#theme');
  theme.innerHTML = `${icon(dark ? 'sun' : 'moon')} ${dark ? 'Light mode' : 'Dark mode'}`;
  theme.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
}

function drillTerm(term) {
  const sameTerm = questions.filter(q => q.term === term);
  const indicators = new Set(sameTerm.map(q => q.indicator));
  const more = questions.filter(q => q.term !== term && indicators.has(q.indicator));
  const ordered = [...shuffled(sameTerm.filter(q => !last(q.group))), ...shuffled(more.filter(q => !last(q.group))), ...shuffled(sameTerm), ...shuffled(more)];
  const items = unique(ordered).slice(0, 10);
  requestSession(items, { title: `Term drill · ${term}` });
}

function nextQuestion() {
  if (!state.active || checkDeadline()) return;
  if (state.active.index + 1 >= state.active.ids.length) submitSession();
  else setPosition(state.active.index + 1);
}

function setConfidence(value) {
  if (!state.active || checkDeadline()) return;
  const q = quizQuestion();
  if (state.active.confidence[q.id] === value) delete state.active.confidence[q.id];
  else state.active.confidence[q.id] = value;
  persist();
  renderQuiz(`[data-action="confidence"][data-value="${value}"]`);
}

const actions = {
  'bench-a': () => timedAssessment('A'),
  'bench-b': () => timedAssessment('B'),
  quick: () => requestSession(adaptive(questions), { title: 'Quick quiz' }),
  hr: () => requestSession(adaptive(questions.filter(q => q.focus)), { title: 'HRM focus' }),
  'go-practice': () => go('practice'),
  'go-exam': () => go('practice?exam'),
  resume: () => go('quiz'),
  'drill-term': drillTerm,
  'drill-one': id => requestSession([byId.get(id)], { title: 'Question practice' }),
  'toggle-saved': id => { toggleSave(id); render(); },
  'bank-save': id => {
    toggleSave(id);
    renderBank();
    main.querySelector(`[data-action="bank-save"][data-value="${id}"]`)?.focus();
  },
  'bank-next': () => { bankPage++; renderBank(); document.querySelector('#bank-filters input').focus(); },
  'bank-prev': () => { bankPage = Math.max(0, bankPage - 1); renderBank(); document.querySelector('#bank-filters input').focus(); },
  'review-tab': value => { reviewTab = value; render(); main.querySelector('[aria-pressed="true"]')?.focus(); },
  'result-tab': value => { resultTab = value; render(); main.querySelector('[aria-pressed="true"]')?.focus(); },
  'start-review': () => requestSession(reviewTab === 'Saved' ? state.saved.map(id => byId.get(id)) : dueQuestions().slice(0, 15), { title: reviewTab === 'Saved' ? 'Saved question review' : 'Review quiz' }),
  'open-result': index => { lastResult = state.history[Number(index)]; resultTab = 'Missed'; go('results'); },
  'retry-result': () => requestSession((lastResult || state.history.at(-1)).items.filter(a => !goodAttempt(a)).map(a => byId.get(a.id)), { title: 'Retry missed and guessed' }),
  'save-current': () => { if (!state.active || checkDeadline()) return; toggleSave(quizQuestion().id); renderQuiz('[data-action="save-current"]'); },
  'submit-session': submitSession,
  choose: value => chooseAnswer(Number(value)),
  jump: value => setPosition(Number(value)),
  prev: () => setPosition(state.active.index - 1),
  next: nextQuestion,
  check: checkAnswer,
  confidence: setConfidence,
};

document.querySelectorAll('[data-icon]').forEach(node => { node.innerHTML = icon(node.dataset.icon); });
document.querySelector('.skip-link').addEventListener('click', event => { event.preventDefault(); main.focus(); });
document.querySelector('#theme').addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('deca-desk-theme', theme); } catch {}
  renderTheme();
});
dialog.addEventListener('close', () => {
  const callback = confirmation;
  confirmation = null;
  if (dialog.returnValue === 'ok') callback?.();
});
main.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (button && !button.disabled) actions[button.dataset.action]?.(button.dataset.value);
});
main.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.target;
  if (form.id === 'exam-form') {
    const paper = new FormData(form).get('paper');
    requestSession(questions.filter(q => q.paper === paper), { title: `${papers[paper]} full exam`, minutes: 90 });
  }
  if (form.id === 'custom-form') {
    const values = new FormData(form);
    const area = values.get('area');
    const focus = values.get('focus');
    const label = areas[area] || (focus === 'hr' ? 'HRM focus' : focus) || values.get('format') || 'Category';
    requestSession(adaptive(matching(form), Number(values.get('length'))), { title: `${label} drill` });
  }
});
main.addEventListener('input', event => {
  if (event.target.form?.id === 'bank-filters') { bankPage = 0; renderBank(); }
  if (event.target.form?.id === 'custom-form') renderCustom();
});

document.addEventListener('keydown', event => {
  if (currentRoute() !== 'quiz' || !state.active || dialog.open || event.defaultPrevented || event.repeat || event.isComposing
    || event.ctrlKey || event.altKey || event.metaKey || event.target.closest('input, textarea, select, [contenteditable]')) return;
  const key = event.key.toLowerCase();
  const index = /^[1-4]$/.test(key) ? Number(key) - 1 : /^[a-d]$/.test(key) ? letters.indexOf(key.toUpperCase()) : -1;
  if (index >= 0) { event.preventDefault(); chooseAnswer(index); }
  if (key === 'f') { event.preventDefault(); actions['save-current'](); }
  if (key === 'arrowleft' || key === 'arrowright') { event.preventDefault(); setPosition(state.active.index + (key === 'arrowleft' ? -1 : 1)); }
  if (key === 'enter' && main.contains(event.target) && !event.target.closest('a, summary, button:not([data-action="choose"]):not([data-action="check"]):not([data-action="next"])')) {
    if (event.target.dataset.action === 'next') return;
    event.preventDefault();
    if (state.active.clock || state.active.checked[quizQuestion().id]) nextQuestion();
    else checkAnswer();
  }
});

window.addEventListener('hashchange', () => {
  window.scrollTo(0, 0);
  if (!checkDeadline()) render();
  main.focus({ preventScroll: true });
});
window.addEventListener('storage', event => {
  if (event.key === storageKey && event.newValue) {
    Object.assign(state, readStorage(storageKey, {}));
    lastResult = null;
    render();
  }
});

renderTheme();
persist();
if (!checkDeadline()) render();
setInterval(tick, 1000);
