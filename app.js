// ============================================================
//  健身记录 - Fitness Tracker PWA
//  Pure vanilla JS, data stored in localStorage
// ============================================================

// ---- Default exercise library ----
const DEFAULT_EXERCISES = [
  '卧推', '上斜卧推', '哑铃飞鸟',
  '深蹲', '腿举', '腿弯举',
  '硬拉', '划船', '引体向上',
  '推举', '侧平举', '前平举',
  '弯举', '锤式弯举', '臂屈伸',
  '卷腹', '平板支撑', '俯卧撑',
  '跑步', '单车', '椭圆机'
];

const STORAGE_KEY = 'fitness_tracker_data';

// ---- State ----
let data = loadData();
let currentExercises = []; // [{ name, sets: [{ weight, reps, done }] }]

// ---- DOM refs ----
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

const tabTrain    = $('#tab-train');
const tabHistory  = $('#tab-history');
const tabExercises= $('#tab-exercises');
const workoutDate = $('#workout-date');
const currentWorkoutEl = $('#current-workout');
const historyList = $('#history-list');
const exerciseLib = $('#exercise-library');
const modalOverlay = $('#modal-overlay');
const modalList   = $('#modal-exercise-list');
const modalSearch = $('#exercise-search');
const modalCreate = $('#modal-create');
const btnCreateEx = $('#btn-create-exercise');
const btnCloseModal = $('#btn-close-modal');
const confirmOverlay = $('#confirm-overlay');
const confirmTitle = $('#confirm-title');
const confirmMsg   = $('#confirm-message');
const confirmOk    = $('#confirm-ok');
const confirmCancel= $('#confirm-cancel');

// ---- Data persistence ----
function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) { /* ignore */ }
  return { exercises: [...DEFAULT_EXERCISES], workouts: {} };
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// ---- Date helpers ----
function todayStr() {
  const d = new Date();
  return d.getFullYear() + '-' +
    String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0');
}

function formatDate(str) {
  const d = new Date(str + 'T00:00:00');
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
  return `${d.getMonth() + 1}月${d.getDate()}日 周${weekdays[d.getDay()]}`;
}

// ---- Confirm dialog (returns Promise) ----
function confirmDialog(title, message) {
  return new Promise((resolve) => {
    confirmTitle.textContent = title;
    confirmMsg.textContent = message;
    confirmOverlay.classList.remove('hidden');

    const cleanup = () => {
      confirmOverlay.classList.add('hidden');
      confirmOk.onclick = null;
      confirmCancel.onclick = null;
    };

    confirmOk.onclick = () => { cleanup(); resolve(true); };
    confirmCancel.onclick = () => { cleanup(); resolve(false); };
  });
}

// ============================================================
//  TRAIN TAB
// ============================================================

function renderCurrentWorkout() {
  const date = workoutDate.value;
  currentExercises.forEach(ex => {
    if (ex._deleted) return;
    ex.sets = ex.sets.filter(s => !s._deleted);
  });
  currentExercises = currentExercises.filter(ex => !ex._deleted);

  if (!currentExercises.length) {
    currentWorkoutEl.innerHTML = `
      <div class="empty-state">
        <p class="empty-icon">+</p>
        <p>点击下方「添加动作」开始记录</p>
      </div>
    `;
    return;
  }

  let html = '';
  currentExercises.forEach((ex, ei) => {
    html += `
      <div class="exercise-card" data-exercise="${ei}">
        <div class="exercise-card-header">
          <h3>${escHtml(ex.name)}</h3>
          <button class="btn-icon danger" data-del-exercise="${ei}" title="移除动作">&times;</button>
        </div>
        <table class="set-table">
          <thead>
            <tr>
              <th class="col-num">组</th>
              <th class="col-weight">重量(kg)</th>
              <th class="col-reps">次数</th>
              <th class="col-done">完成</th>
              <th class="col-del"></th>
            </tr>
          </thead>
          <tbody>
            ${ex.sets.map((set, si) => `
              <tr>
                <td class="col-num">${si + 1}</td>
                <td class="col-weight">
                  <input type="number" class="set-input" min="0" step="0.5"
                    value="${set.weight}" data-ex="${ei}" data-set="${si}" data-field="weight"
                    inputmode="decimal" placeholder="0">
                </td>
                <td class="col-reps">
                  <input type="number" class="set-input" min="0" step="1"
                    value="${set.reps}" data-ex="${ei}" data-set="${si}" data-field="reps"
                    inputmode="numeric" placeholder="0">
                </td>
                <td class="col-done">
                  <input type="checkbox" class="set-checkbox"
                    ${set.done ? 'checked' : ''} data-ex="${ei}" data-set="${si}">
                </td>
                <td class="col-del">
                  <button class="btn-del-set" data-del-set="${ei}|${si}">&times;</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        <button class="btn-add-set" data-add-set="${ei}">+ 添加一组</button>
      </div>
    `;
  });

  currentWorkoutEl.innerHTML = html;

  // Event listeners for the current workout
  // Set input changes
  currentWorkoutEl.querySelectorAll('.set-input').forEach(inp => {
    inp.addEventListener('change', (e) => {
      const ex = parseInt(e.target.dataset.ex);
      const set = parseInt(e.target.dataset.set);
      const field = e.target.dataset.field;
      if (currentExercises[ex] && currentExercises[ex].sets[set]) {
        currentExercises[ex].sets[set][field] = e.target.value === '' ? '' : parseFloat(e.target.value);
        if (isNaN(currentExercises[ex].sets[set][field])) currentExercises[ex].sets[set][field] = '';
      }
    });
  });

  // Checkbox
  currentWorkoutEl.querySelectorAll('.set-checkbox').forEach(cb => {
    cb.addEventListener('change', (e) => {
      const ex = parseInt(e.target.dataset.ex);
      const set = parseInt(e.target.dataset.set);
      if (currentExercises[ex] && currentExercises[ex].sets[set]) {
        currentExercises[ex].sets[set].done = e.target.checked;
      }
    });
  });

  // Delete set
  currentWorkoutEl.querySelectorAll('.btn-del-set').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const [ex, set] = e.target.dataset.delSet.split('|').map(Number);
      if (currentExercises[ex]) {
        currentExercises[ex].sets.splice(set, 1);
        renderCurrentWorkout();
      }
    });
  });

  // Add set
  currentWorkoutEl.querySelectorAll('.btn-add-set').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const ex = parseInt(e.target.dataset.addSet);
      if (currentExercises[ex]) {
        currentExercises[ex].sets.push({ weight: '', reps: '', done: false });
        renderCurrentWorkout();
      }
    });
  });

  // Delete exercise
  currentWorkoutEl.querySelectorAll('[data-del-exercise]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const ex = parseInt(e.target.dataset.delExercise);
      currentExercises.splice(ex, 1);
      renderCurrentWorkout();
    });
  });
}

// ---- Save workout ----
function saveWorkout() {
  // Filter out empty exercises and sets
  const validExercises = currentExercises
    .map(ex => ({
      name: ex.name,
      sets: ex.sets
        .filter(s => s.weight !== '' && s.reps !== '')
        .map(s => ({
          weight: parseFloat(s.weight) || 0,
          reps: parseInt(s.reps) || 0,
          done: !!s.done
        }))
    }))
    .filter(ex => ex.sets.length > 0);

  if (!validExercises.length) {
    alert('请至少添加一组有效的动作（重量和次数都要填）');
    return;
  }

  const date = workoutDate.value;
  data.workouts[date] = {
    exercises: validExercises,
    savedAt: new Date().toISOString()
  };
  saveData();
  currentExercises = [];
  renderCurrentWorkout();
  renderHistory();
  alert('训练已保存！');
}

// ============================================================
//  HISTORY TAB
// ============================================================

function renderHistory() {
  const dates = Object.keys(data.workouts).sort((a, b) => b.localeCompare(a));

  if (!dates.length) {
    historyList.innerHTML = `
      <div class="empty-state">
        <p>还没有训练记录</p>
        <p>去「训练」页面记录你的第一次训练吧</p>
      </div>
    `;
    return;
  }

  let html = '';
  dates.forEach(date => {
    const w = data.workouts[date];
    if (!w) return;
    const totalSets = w.exercises.reduce((sum, ex) => sum + ex.sets.length, 0);
    const totalVolume = w.exercises.reduce((sum, ex) =>
      sum + ex.sets.reduce((s, set) => s + (parseFloat(set.weight) || 0) * (parseInt(set.reps) || 0), 0), 0);

    html += `
      <div class="history-item" data-date="${date}">
        <div class="history-header">
          <div>
            <div class="history-date">${formatDate(date)}</div>
            <div class="history-summary">${w.exercises.length} 个动作 · ${totalSets} 组 · 总容量 ${totalVolume} kg</div>
          </div>
          <span class="history-arrow">&gt;</span>
        </div>
        <div class="history-detail">
          ${w.exercises.map(ex => `
            <div class="history-exercise">
              <div class="history-exercise-name">${escHtml(ex.name)}</div>
              <div class="history-sets">
                ${ex.sets.map((s, i) =>
                  `${i + 1}. ${s.weight}kg × ${s.reps}${s.done ? ' ✓' : ''}`
                ).join(' | ')}
              </div>
            </div>
          `).join('')}
          <button class="history-del-btn" data-del-history="${date}">删除本次记录</button>
        </div>
      </div>
    `;
  });

  historyList.innerHTML = html;

  // Toggle detail
  historyList.querySelectorAll('.history-header').forEach(hdr => {
    hdr.addEventListener('click', (e) => {
      const item = hdr.closest('.history-item');
      item.classList.toggle('open');
    });
  });

  // Delete workout
  historyList.querySelectorAll('[data-del-history]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const date = e.target.dataset.delHistory;
      const ok = await confirmDialog('删除记录', `确定要删除 ${formatDate(date)} 的训练记录吗？`);
      if (ok) {
        delete data.workouts[date];
        saveData();
        renderHistory();
      }
    });
  });
}

// ============================================================
//  EXERCISE LIBRARY TAB
// ============================================================

function renderExerciseLibrary() {
  if (!data.exercises.length) {
    exerciseLib.innerHTML = `<div class="empty-state"><p>暂无动作，点击右上角新建</p></div>`;
    return;
  }

  exerciseLib.innerHTML = data.exercises.map((name, i) => `
    <div class="exercise-chip">
      <span>${escHtml(name)}</span>
      <button class="btn-del-chip" data-del-lib="${i}">&times;</button>
    </div>
  `).join('');

  exerciseLib.querySelectorAll('.btn-del-chip').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const idx = parseInt(e.target.dataset.delLib);
      const name = data.exercises[idx];
      // Check if exercise is used in any saved workouts
      const inUse = Object.values(data.workouts).some(w =>
        w.exercises.some(ex => ex.name === name)
      );
      if (inUse) {
        alert(`「${name}」已在训练记录中使用，不能删除`);
        return;
      }
      const ok = await confirmDialog('删除动作', `确定要删除「${name}」吗？`);
      if (ok) {
        data.exercises.splice(idx, 1);
        saveData();
        renderExerciseLibrary();
      }
    });
  });
}

// ============================================================
//  MODAL – Exercise Picker
// ============================================================

let modalResolve = null;

function openExerciseModal() {
  return new Promise((resolve) => {
    modalResolve = resolve;
    modalSearch.value = '';
    modalCreate.classList.add('hidden');
    renderModalList(data.exercises);
    modalOverlay.classList.remove('hidden');
    modalSearch.focus();
  });
}

function closeModal() {
  modalOverlay.classList.add('hidden');
  modalResolve = null;
  modalSearch.value = '';
  modalCreate.classList.add('hidden');
}

function renderModalList(list) {
  if (!list.length) {
    modalList.innerHTML = `<div style="text-align:center;padding:20px;color:var(--text-dim);">无匹配结果</div>`;
    return;
  }
  modalList.innerHTML = list.map(name => `
    <button class="modal-exercise-item" data-pick="${escHtml(name)}">${escHtml(name)}</button>
  `).join('');

  modalList.querySelectorAll('.modal-exercise-item').forEach(btn => {
    btn.addEventListener('click', () => {
      const name = btn.dataset.pick;
      const resolve = modalResolve;
      closeModal();
      if (resolve) resolve(name);
    });
  });
}

// ---- Modal: search / create ----
modalSearch.addEventListener('input', () => {
  const q = modalSearch.value.trim();
  if (!q) {
    modalCreate.classList.add('hidden');
    renderModalList(data.exercises);
    return;
  }
  const lower = q.toLowerCase();
  const matched = data.exercises.filter(e => e.toLowerCase().includes(lower));
  renderModalList(matched);

  const isNew = !data.exercises.some(e => e.toLowerCase() === lower);
  if (isNew) {
    modalCreate.classList.remove('hidden');
    btnCreateEx.textContent = `新建动作：「${q}」`;
    btnCreateEx.onclick = () => {
      data.exercises.push(q);
      saveData();
      renderExerciseLibrary();
      const resolve = modalResolve;
      closeModal();
      if (resolve) resolve(q);
    };
  } else {
    modalCreate.classList.add('hidden');
  }
});

btnCloseModal.addEventListener('click', closeModal);
modalOverlay.addEventListener('click', (e) => {
  if (e.target === modalOverlay) closeModal();
});

// ============================================================
//  TAB SWITCHING
// ============================================================

$$('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    $$('.tab-btn').forEach(b => b.classList.remove('active'));
    $$('.tab').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    const tabId = btn.dataset.tab;
    if (tabId === 'train') tabTrain.classList.add('active');
    if (tabId === 'history') { tabHistory.classList.add('active'); renderHistory(); }
    if (tabId === 'exercises') { tabExercises.classList.add('active'); renderExerciseLibrary(); }
  });
});

// ============================================================
//  EVENT BINDING
// ============================================================

// Add exercise (train tab)
$('#btn-add-exercise').addEventListener('click', async () => {
  const name = await openExerciseModal();
  if (!name) return;
  // Check if already added in current session
  if (currentExercises.some(ex => ex.name === name)) {
    // Just add a set to existing
    const existing = currentExercises.find(ex => ex.name === name);
    existing.sets.push({ weight: '', reps: '', done: false });
  } else {
    currentExercises.push({ name, sets: [{ weight: '', reps: '', done: false }] });
  }
  renderCurrentWorkout();
});

// Save workout
$('#btn-save').addEventListener('click', saveWorkout);

// Add exercise in library
$('#btn-add-lib-exercise').addEventListener('click', () => {
  const name = prompt('请输入新动作名称：');
  if (name && name.trim()) {
    const n = name.trim();
    if (data.exercises.includes(n)) {
      alert('该动作已存在');
      return;
    }
    data.exercises.push(n);
    saveData();
    renderExerciseLibrary();
  }
});

// ============================================================
//  SERVICE WORKER REGISTRATION
// ============================================================

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// ============================================================
//  INIT
// ============================================================

function init() {
  workoutDate.value = todayStr();
  renderCurrentWorkout();
  renderHistory();
  renderExerciseLibrary();
}

function escHtml(s) {
  const div = document.createElement('div');
  div.textContent = s;
  return div.innerHTML;
}

init();
