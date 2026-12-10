(() => {
  const app = document.querySelector('#circuit-app');
  const sessionKey = 'the-site.circuits.tab.v2';
  let player = null;
  let run = null;
  let pickedPart = null;
  let boardObserver = null;
  let timerOutput = null;
  let storageWarning = false;

  const siteHeader = document.querySelector('.site-header');
  new ResizeObserver(() => {
    app.closest('main').style.setProperty('--circuit-header-height', siteHeader.offsetHeight + 'px');
  }).observe(siteHeader);

  try {
    player = JSON.parse(sessionStorage.getItem(sessionKey));
    run = player?.courseRun ?? null;
    if (player && !player.taskBest) {
      player.taskBest = {};
      for (const saved of [run, ...Object.values(player.stationDrafts)]) {
        saved?.results.forEach(({ points }, i) => {
          recordBest(player.taskBest, LEVELS[saved.level].tasks[i].id, points);
        });
        if (saved && saved.results.length === LEVELS[saved.level].tasks.length) {
          recordBest(player.courseBest, saved.level, saved.points);
        }
      }
      save();
    }
  } catch {
    storageWarning = true;
  }

  function el(tag, className = '', text = '') {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function button(label, action, className = 'circuit-button') {
    const node = el('button', className, label);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }

  function save() {
    try {
      if (player) {
        player.courseRun = run;
        sessionStorage.setItem(sessionKey, JSON.stringify(player));
      } else {
        sessionStorage.removeItem(sessionKey);
      }
    } catch {
      storageWarning = true;
    }
  }

  function focusHeading() {
    const target = app.querySelector('h1, h2');
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'nearest' });
  }

  function heading(text, tag = 'h2') {
    const node = el(tag, '', text);
    if (tag === 'h1' || tag === 'h2') node.tabIndex = -1;
    return node;
  }

  function currentTask() {
    return LEVELS[run.level].tasks[run.index];
  }

  function recordBest(records, id, points) {
    records[id] = Math.max(records[id] ?? 0, points);
  }

  function recordLabel(points) {
    return points === undefined ? 'Рекорд —' : 'Рекорд: ' + points + ' очк.';
  }

  function secondsLeft() {
    return Math.max(0, Math.ceil((run.deadline - Date.now()) / 1000));
  }

  function clockLabel(seconds) {
    return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  }

  function tick() {
    if (!player || run?.phase !== 'practice' || run.status !== 'active') return;
    const remaining = secondsLeft();
    if (timerOutput) {
      timerOutput.textContent = clockLabel(remaining);
      timerOutput.classList.toggle('circuit-warning', remaining <= 15);
    }
    if (remaining === 0) finishStage(false, 'Время вышло');
  }

  function openStage(index) {
    const level = LEVELS[run.level];
    run.phase = 'practice';
    run.index = index;
    run.status = 'active';
    const task = currentTask();
    run.duration = task.seconds ?? level.seconds;
    run.deadline = Date.now() + run.duration * 1000;
    run.attempts = level.tries;
    if (task.type === 'select') run.answer = [];
    else if (['circuit', 'tower'].includes(task.type)) run.answer = {};
    else run.answer = '';
    run.feedback = '';
    pickedPart = null;
    save();
    render();
    focusHeading();
  }

  function startLesson(level) {
    const drafts = player.stationDrafts;
    run = drafts[level] ?? { level, chapter: 0, phase: 'theory', index: 0, points: 0, results: [] };
    if (run.remaining !== undefined) {
      run.deadline = Date.now() + run.remaining * 1000;
      delete run.remaining;
    }
    delete drafts[level];
    save();
    render();
    focusHeading();
  }

  function finishStage(correct, reason, remaining = 0) {
    if (run.status !== 'active') return;
    const points = correct ? 100 + Math.floor(30 * remaining / run.duration) : 0;
    run.status = correct ? 'success' : 'failed';
    run.feedback = reason;
    run.points += points;
    run.results.push({ points, correct, answer: run.answer });
    recordBest(player.taskBest, currentTask().id, points);
    if (run.results.length === LEVELS[run.level].tasks.length) {
      recordBest(player.courseBest, run.level, run.points);
    }
    pickedPart = null;
    save();
    render();
    (app.querySelector('.assembly-review-title') ?? app.querySelector('[data-next]')).focus();
  }

  function leaveLesson() {
    if (run.phase !== 'complete' || !run.results.at(-1)?.correct) {
      if (run.phase === 'practice' && run.status === 'active') run.remaining = secondsLeft();
      const drafts = player.stationDrafts;
      drafts[run.level] = run;
    }
    run = null;
    pickedPart = null;
    save();
    render();
    focusHeading();
  }

  function advance() {
    const level = LEVELS[run.level];
    if (run.index + 1 < level.tasks.length) {
      openStage(run.index + 1);
      return;
    }
    run.phase = 'complete';
    const completed = player.completedStations;
    if (run.results.at(-1)?.correct && !completed.includes(run.level)) completed.push(run.level);
    save();
    render();
    focusHeading();
  }

  function nameForm() {
    const panel = el('section', 'circuit-panel circuit-login');
    panel.append(heading('Электрические схемы', 'h1'));
    const form = el('form', 'circuit-login-form');
    const nameLabel = el('label', '', 'Имя игрока');
    const name = el('input', 'circuit-input');
    name.name = 'player';
    name.autocomplete = 'off';
    name.maxLength = 24;
    name.required = true;
    nameLabel.append(name);

    const submit = el('button', 'circuit-button primary', 'Войти');
    submit.type = 'submit';
    form.append(nameLabel, submit);
    name.addEventListener('input', () => name.setCustomValidity(''));
    form.addEventListener('submit', event => {
      event.preventDefault();
      const nickname = name.value.trim();
      if (!nickname) {
        name.setCustomValidity('Введи имя.');
        name.reportValidity();
        return;
      }
      player = { nickname, courseBest: {}, taskBest: {}, completedStations: [], stationDrafts: {} };
      save();
      render();
      focusHeading();
    });
    panel.append(form);
    return panel;
  }

  function profileBar() {
    const header = el('div', 'circuit-profile');
    if (run) header.append(button('← Карта маршрута', leaveLesson, 'circuit-button quiet route-back'));
    const logout = button('Завершить сеанс', () => {
      player = null;
      run = null;
      pickedPart = null;
      save();
      render();
      focusHeading();
    }, 'circuit-button quiet');
    header.append(el('span', '', player.nickname), logout);
    return header;
  }

  function levelPicker() {
    const panel = el('section', 'circuit-panel route-panel');
    const done = player.completedStations;
    const keys = Object.keys(LEVELS);
    panel.append(heading('Карта маршрута'), el('p', 'circuit-muted', 'Пройди три станции от фонарика до распределительного щита. Рабочая сборка в конце станции открывает следующую.'));
    const map = el('ol', 'station-map');
    const track = el('div', 'map-field');
    keys.forEach((key, index) => {
      const level = LEVELS[key];
      const draft = player.stationDrafts[key];
      const finished = done.includes(key);
      const locked = !finished && !draft && index > 0 && !done.includes(keys[index - 1]);
      const row = el('li', 'route-stop');
      if (!locked) row.classList.add('reached');
      if (finished) row.classList.add('completed');
      const option = button('', () => startLesson(key), 'station-button');
      option.disabled = locked;
      if (finished) option.classList.add('visited');
      const marker = el('span', 'station-marker', finished ? '✓' : '0' + (index + 1));
      marker.setAttribute('aria-hidden', 'true');
      const sign = el('span', 'station-sign');
      const status = locked ? 'После станции ' + index : draft ? 'Продолжить' : finished ? 'Пройдено · повторить' : 'Начать';
      sign.append(el('small', '', 'Станция 0' + (index + 1) + ' · ' + level.station),
        el('strong', '', level.title.slice(3)), el('span', 'station-record', recordLabel(player.courseBest[key])),
        el('span', 'station-state', status));
      option.append(marker, sign);
      row.append(option);
      map.append(row);
    });
    track.append(map);
    panel.append(track, el('p', 'route-progress', 'Станций пройдено: ' + done.length + ' из ' + keys.length));
    return panel;
  }

  function lessonReview() {
    const notes = el('div', 'review-chapters');
    for (const chapter of LESSONS[run.level]) {
      const section = el('details');
      section.append(el('summary', '', chapter.title));
      chapter.paragraphs.forEach(body => section.append(el('p', '', body)));
      notes.append(section);
    }
    return notes;
  }

  function theoryPanel() {
    const level = LEVELS[run.level];
    const chapters = LESSONS[run.level];
    const index = run.chapter ?? 0;
    const chapter = chapters[index];
    const panel = el('section', 'circuit-panel circuit-theory');
    panel.append(el('p', 'circuit-lesson-label', level.station + ' / Блок ' + (index + 1) + ' из ' + chapters.length), heading(chapter.title));
    const steps = el('ol', 'chapter-progress');
    chapters.forEach((item, i) => {
      const step = el('li', i <= index ? 'read' : '');
      step.title = item.title;
      step.setAttribute('aria-label', item.title);
      if (i === index) step.setAttribute('aria-current', 'step');
      steps.append(step);
    });
    panel.append(steps);
    const spread = el('div', 'notebook-spread');
    const page = el('div', 'notebook-copy');
    for (const paragraph of chapter.paragraphs) page.append(el('p', '', paragraph));
    const lab = el('div', 'notebook-bench');
    lab.append(heading('Опыт на стенде', 'h3'), el('p', 'lab-question', chapter.explore), notebookExperiment(chapter.lab));
    spread.append(page, lab);
    panel.append(spread);
    function turn(to) {
      run.chapter = to;
      save();
      render();
      focusHeading();
    }
    const actions = el('div', 'circuit-actions notebook-nav');
    if (index > 0) actions.append(button('← Предыдущий блок', () => turn(index - 1), 'circuit-button quiet'));
    if (index < chapters.length - 1) actions.append(button('Следующий блок →', () => turn(index + 1), 'circuit-button primary'));
    else {
      panel.append(el('p', 'circuit-muted practice-rules', 'Практических заданий — ' + level.tasks.length + '. На каждое есть три попытки. Верное решение приносит 100 очков и до 30 за скорость.'));
      actions.append(button('Начать практику →', () => openStage(0), 'circuit-button primary'));
    }
    panel.append(actions);
    return panel;
  }

  function scoreboard() {
    const level = LEVELS[run.level];
    const aside = el('aside', 'circuit-panel circuit-sidebar');
    aside.append(heading('Задание ' + (run.index + 1) + ' из ' + level.tasks.length, 'h3'), el('p', 'circuit-level-name', level.title));
    const metrics = el('dl', 'circuit-metrics');
    for (const [label, value, className] of [
      ['Очки', String(run.points), ''],
      ['Время', run.status === 'active' ? clockLabel(secondsLeft()) : '—', 'timer'],
      ['Попытки', String(run.attempts), ''],
    ]) {
      const term = el('dt', '', label);
      const output = el('dd', className, value);
      if (className === 'timer') timerOutput = output;
      metrics.append(term, output);
    }

    const order = el('ol', 'circuit-steps');
    for (const [index, task] of level.tasks.entries()) {
      const item = el('li', '', task.title);
      if (run.results[index]) {
        const result = run.results[index];
        item.append(el('span', result.correct ? 'circuit-good' : 'circuit-muted', result.correct ? '+' + result.points : '0 очк.'));
      }
      if (index === run.index) item.setAttribute('aria-current', 'step');
      order.append(item);
    }
    aside.append(metrics, order);
    return aside;
  }

  function component(key, showDetails = true, closed = false) {
    const info = COMPONENTS[key];
    const fragment = document.createDocumentFragment();
    const mark = closed && info.kind === 'switch' ? '•━•' : info.mark;
    const symbol = el('span', info.color ? 'circuit-led' : 'circuit-symbol', mark);
    symbol.setAttribute('aria-hidden', 'true');
    if (info.color) symbol.style.setProperty('--led', info.color);
    fragment.append(symbol, el('span', 'circuit-part-name', showDetails ? info.label : info.short || info.label));
    if (showDetails && info.detail) fragment.append(el('small', '', info.detail));
    return fragment;
  }

  function choices(task) {
    const panel = el('div');
    panel.append(el('p', 'circuit-instruction', task.prompt));
    if (task.checklist) {
      const checklist = el('ul', 'circuit-checklist');
      for (const item of task.checklist) checklist.append(el('li', '', item));
      panel.append(checklist);
    }
    const multi = task.type === 'select';
    const group = el('div', multi ? 'circuit-options parts-options' : 'circuit-options');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', multi ? 'Выбор деталей' : 'Варианты ответа');
    task.options.forEach((value, index) => {
      const option = button(multi ? '' : value, () => {
        if (multi) {
          const selected = run.answer.indexOf(value);
          if (selected === -1) run.answer.push(value);
          else run.answer.splice(selected, 1);
          option.setAttribute('aria-pressed', String(selected === -1));
        } else {
          run.answer = index;
          group.querySelectorAll('button').forEach(node => node.setAttribute('aria-pressed', String(node === option)));
        }
        save();
      }, 'circuit-choice');
      if (multi) option.append(component(value));
      const selected = multi ? run.answer.includes(value) : run.answer === index;
      option.disabled = run.status !== 'active';
      option.setAttribute('aria-pressed', String(selected));
      group.append(option);
    });
    panel.append(group);
    return panel;
  }

  function drawWires(board, canvas, nodes, spec, layout, carriesCurrent) {
    const rect = board.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    const ctx = canvas.getContext('2d');
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    const centers = nodes.map(node => {
      const item = node.getBoundingClientRect();
      return [item.left - rect.left + item.width / 2, item.top - rect.top + item.height / 2];
    });
    spec.wires.forEach(([a, b]) => {
      const [x1, y1] = centers[a];
      const [x2, y2] = centers[b];
      const present = index => !spec.slots[index][2] || layout[index];
      const connected = present(a) && present(b);
      ctx.strokeStyle = carriesCurrent(a, b) ? '#95e3ae' : connected ? '#bd9865' : '#544b3e';
      ctx.setLineDash(connected ? [] : [4, 6]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    });
  }

  function dropTarget(node, action) {
    node.addEventListener('dragover', event => {
      if (!event.dataTransfer.types.includes('application/x-circuit-part')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
    });
    node.addEventListener('drop', event => {
      const key = event.dataTransfer.getData('application/x-circuit-part');
      if (!key) return;
      event.preventDefault();
      action(key);
    });
  }

  function draggable(node, key) {
    node.draggable = true;
    node.addEventListener('dragstart', event => {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('application/x-circuit-part', key);
    });
  }

  function movePart(key, target, bank) {
    if (run.status !== 'active' || !bank.includes(key)) return;
    const layout = run.answer;
    const old = Object.keys(layout).find(index => layout[index] === key);
    if (target !== null && old !== undefined && String(target) === old) return;
    if (old !== undefined) {
      if (target !== null && layout[target]) layout[old] = layout[target];
      else delete layout[old];
    }
    if (target !== null) layout[target] = key;
    pickedPart = null;
    save();
    renderPuzzle(target === null ? 'bank-' + key : 'slot-' + target);
  }

  function selectPart(key, focusId) {
    pickedPart = pickedPart === key ? null : key;
    renderPuzzle(focusId);
  }

  function renderPuzzle(focusId) {
    const host = app.querySelector('.circuit-task-content');
    const task = currentTask();
    boardObserver?.disconnect();
    host.replaceChildren(task.type === 'circuit' ? circuitTask(task) : towerTask(task));
    if (focusId) {
      const controls = host.querySelectorAll('[data-focus]');
      Array.from(controls).find(node => node.dataset.focus === focusId)?.focus({ preventScroll: true });
    }
  }

  function slotAction(index, bank) {
    if (pickedPart) {
      if (run.answer[index] === pickedPart) selectPart(pickedPart, 'slot-' + index);
      else movePart(pickedPart, index, bank);
    } else if (run.answer[index]) {
      selectPart(run.answer[index], 'slot-' + index);
    }
  }

  function circuitBoard(spec, bank, observation, layout) {
    const lit = run.status !== 'active';
    const open = new Set();
    const liveRows = new Set();
    function carriesCurrent(a, b) {
      if (!liveRows.size) return false;
      if (!spec.rails) return true;
      const rowA = spec.slots[a][1];
      const rowB = spec.slots[b][1];
      if (rowA === rowB) return rowA === spec.size[1] || liveRows.has(rowA);
      return Math.min(rowA, rowB) >= Math.min(...liveRows);
    }
    const board = el('div', 'circuit-board' + (lit ? ' powered' : ''));
    const canvas = el('canvas', 'circuit-wires');
    canvas.setAttribute('aria-hidden', 'true');
    board.style.setProperty('--columns', spec.size[0]);
    board.style.setProperty('--rows', spec.size[1]);
    if (spec.rails) {
      board.classList.add('with-rails');
      board.style.setProperty('--inner-columns', spec.size[0] - 2);
    }
    board.append(canvas);
    if (spec.rowLabels) {
      board.classList.add('labeled-rows');
      spec.rowLabels.forEach((text, i) => {
        const label = el('span', 'board-row-label', text);
        label.style.gridArea = (2 * i + 1) + ' / 2 / auto / -2';
        board.append(label);
      });
    }
    let slotNumber = 0;
    const nodes = spec.slots.map(([col, row, expected, fixed], index) => {
      const key = layout[index];
      const interactive = expected && !fixed && run.status === 'active';
      const testControl = lit && key && (COMPONENTS[key].kind === 'switch' || key === spec.removablePart);
      const node = interactive
        ? button('', () => slotAction(index, bank), 'circuit-slot')
        : testControl ? button('', () => {
          if (open.has(key)) open.delete(key);
          else open.add(key);
          updateLights();
          board.drawConnections();
        }, 'circuit-slot test-switch') : el('div', expected ? 'circuit-slot' : 'circuit-junction');
      node.style.gridArea = (spec.rowLabels ? 2 * row : row) + ' / ' + col;
      if (expected) {
        if (!fixed) slotNumber++;
        if (key) {
          node.dataset.component = key;
          node.dataset.kind = COMPONENTS[key].kind || '';
          node.title = COMPONENTS[key].label;
          node.append(component(key, false, lit));
        } else {
          node.append(el('span', 'circuit-slot-number', String(slotNumber)));
        }
        if (fixed) node.classList.add('fixed-slot');
        if (run.status === 'failed' && !fixed && key !== run.answer[index]) {
          node.classList.add('auto-filled');
          node.dataset.slot = String(slotNumber);
        }
      } else {
        node.setAttribute('aria-hidden', 'true');
      }
      if (interactive) {
        node.dataset.focus = 'slot-' + index;
        const rowName = spec.rowLabels ? spec.rowLabels[row - 1] + '. ' : '';
        node.setAttribute('aria-label', rowName + 'Гнездо ' + slotNumber + ': ' + (key ? COMPONENTS[key].label : 'пусто'));
        if (key) {
          node.setAttribute('aria-pressed', String(key === pickedPart));
          draggable(node, key);
        }
        dropTarget(node, part => movePart(part, index, bank));
      }
      board.append(node);
      return node;
    });
    if (!boardObserver) boardObserver = new ResizeObserver(entries => {
      for (const { target } of entries) target.drawConnections();
    });
    function updateLights() {
      liveRows.clear();
      const lights = [];
      layout.forEach((key, index) => {
        const kind = COMPONENTS[key]?.kind;
        const row = spec.slots[index][1];
        if (kind === 'switch') {
          nodes[index].setAttribute('aria-pressed', String(!open.has(key)));
          nodes[index].setAttribute('aria-label', COMPONENTS[key].label + (open.has(key) ? ', разомкнут' : ', замкнут'));
          nodes[index].replaceChildren(component(key, false, !open.has(key)));
        }
        if (kind !== 'lamp' && kind !== 'led') return;
        if (key === spec.removablePart) {
          const removed = open.has(key);
          nodes[index].setAttribute('aria-label', removed ? 'Вернуть светодиод' : 'Вынуть светодиод');
          nodes[index].title = nodes[index].getAttribute('aria-label');
          nodes[index].replaceChildren(removed ? el('span', 'circuit-part-name', 'Вернуть светодиод') : component(key, false));
        }
        const on = !open.has('switch') && !layout.some((part, i) => open.has(part) && spec.slots[i][1] === row);
        nodes[index].classList.toggle('glowing', on);
        if (on) {
          liveRows.add(row);
          lights.push(COMPONENTS[key].label);
        }
      });
      observation.textContent = lights.length ? 'Включено освещение: ' + lights.join(', ') + '.' : 'Все источники света погасли.';
    }
    if (lit) updateLights();
    board.drawConnections = () => {
      const connected = spec.removablePart && open.has(spec.removablePart)
        ? layout.map(key => key === spec.removablePart ? null : key) : layout;
      drawWires(board, canvas, nodes, spec, connected, carriesCurrent);
    };
    boardObserver.observe(board);
    return board;
  }

  function partBank(keys) {
    const panel = el('div', 'circuit-bank');
    const occupied = Object.values(run.answer);
    panel.append(heading('Доступные детали', 'h3'));
    const bank = el('div', 'circuit-options parts-options');
    const active = run.status === 'active';
    for (const key of keys) {
      if (occupied.includes(key)) continue;
      const option = button('', () => selectPart(key, 'bank-' + key), 'circuit-choice');
      option.append(component(key));
      option.setAttribute('aria-pressed', String(pickedPart === key));
      option.dataset.focus = 'bank-' + key;
      option.disabled = !active;
      if (active) draggable(option, key);
      bank.append(option);
    }
    if (!bank.childElementCount) bank.append(el('span', 'circuit-muted', 'Все детали на месте.'));
    panel.append(bank);
    if (active) {
      const remove = button('Вернуть выбранную деталь', () => movePart(pickedPart, null, keys), 'circuit-button quiet');
      remove.disabled = !occupied.includes(pickedPart);
      panel.append(remove);
      dropTarget(panel, key => movePart(key, null, keys));
    }
    return panel;
  }

  function completedLayout(spec, submitted) {
    const expected = spec.slots.map(slot => slot[2]);
    const layout = [...expected];
    for (const { rows } of spec.checks) {
      // Only equivalent branches may exchange functions. Fixed components stay on the board.
      // Each exercise has either one branch in a group or a pair of interchangeable branches.
      const orders = rows.length === 2 ? [rows, [rows[1], rows[0]]] : [rows];
      let bestMatches = -1;
      for (const order of orders) {
        const candidate = new Map();
        let matches = 0;
        for (const [i, targets] of rows.entries()) {
          const parts = order[i].map(index => expected[index]);
          const fixed = targets.filter(index => spec.slots[index][3]);
          if (fixed.some(index => !parts.includes(expected[index]))) break;
          for (const index of fixed) parts.splice(parts.indexOf(expected[index]), 1);
          const movable = targets.filter(index => !spec.slots[index][3]);
          for (const index of movable) {
            const pos = parts.indexOf(submitted[index]);
            if (pos >= 0) {
              candidate.set(index, parts.splice(pos, 1)[0]);
              matches++;
            }
          }
          for (const index of movable) {
            if (!candidate.has(index)) candidate.set(index, parts.shift());
          }
          if (i === rows.length - 1 && matches > bestMatches) {
            bestMatches = matches;
            for (const [index, key] of candidate) layout[index] = key;
          }
        }
      }
    }
    return layout;
  }

  function circuitTask(spec) {
    const task = el('div');
    task.append(el('p', 'circuit-instruction', spec.prompt));
    if (spec.requirements) {
      if (spec.rowLabels) task.append(heading('Как читать плату', 'h3'));
      const list = el(spec.rowLabels ? 'ol' : 'ul', 'circuit-checklist');
      spec.requirements.forEach(text => list.append(el('li', '', text)));
      task.append(list);
    }
    const inventoryIndex = LEVELS[run.level].tasks.findIndex(item => item.id === spec.inventory);
    const inventory = run.results[inventoryIndex];
    const bank = inventory?.correct ? spec.bank.filter(key => inventory.answer.includes(key)) : spec.bank;
    if (spec.inventory) task.append(el('p', 'circuit-inventory', inventory?.correct
      ? 'На столе лежат детали из твоего комплекта.' : 'На столе полный комплект, включая запасные детали.'));
    const observation = el('p', 'circuit-inventory');
    observation.setAttribute('role', 'status');
    const assisted = run.status === 'failed';
    const layout = assisted ? completedLayout(spec, run.answer)
      : spec.slots.map(([, , key, fixed], index) => fixed ? key : run.answer[index]);
    const title = heading(assisted ? 'Цепь собрана с помощью' : 'Монтажная плата', 'h3');
    if (assisted) {
      title.tabIndex = -1;
      title.className = 'assembly-review-title';
    }
    task.append(title, circuitBoard(spec, bank, observation, layout));
    if (assisted) {
      const notes = el('ul', 'circuit-checklist');
      let number = 0;
      spec.slots.forEach(([, , key, fixed], index) => {
        if (!key || fixed) return;
        number++;
        const part = layout[index];
        if (part === run.answer[index]) return;
        const label = COMPONENTS[part].label;
        const before = run.answer[index] ? COMPONENTS[run.answer[index]].label + ' → ' : '';
        notes.append(el('li', '', 'Гнездо ' + number + ' · ' + before + label + '. ' + spec.roles[part]));
      });
      task.append(el('p', 'assembly-help', notes.childElementCount
        ? 'Номерами отмечены детали, которые игра добавила или переставила.'
        : 'Все детали уже стояли правильно. Проверь действие ключей.'));
      if (notes.childElementCount) task.append(notes);
    }
    if (run.status !== 'active') {
      const instruction = spec.removablePart
        ? 'Нажми на светодиод, чтобы вынуть его. Горит ли лампа над столом? Верни светодиод и разомкни общий выключатель. Сравни, что погасло теперь.'
        : 'Нажимай на ключи прямо на плате и следи за светом.';
      task.append(el('p', 'assembly-help', instruction), observation);
    }
    if (run.status === 'active') task.append(el('p', 'assembly-help', 'Выбери деталь, затем гнездо. Детали можно перетаскивать и менять местами. Пунктир показывает проводку к пустым гнёздам.'), partBank(bank));
    return task;
  }

  function towerTask(spec) {
    const task = el('div');
    task.append(el('p', 'circuit-instruction', spec.prompt));
    task.append(el('p', 'circuit-muted', 'Перетащи светодиод на этаж или выбери его нажатием, затем укажи этаж.'));
    const area = el('div', 'circuit-tower-layout');
    const tower = el('ol', 'circuit-tower' + (run.status === 'success' ? ' powered' : ''));
    for (const [index] of spec.answer.entries()) {
      const key = run.answer[index];
      const item = el('li');
      const slot = button('', () => slotAction(index, spec.bank), 'circuit-tower-slot');
      slot.dataset.focus = 'slot-' + index;
      slot.append(el('span', 'circuit-slot-number', String(index + 1)), key ? component(key) : el('span', '', 'Пусто'));
      slot.disabled = run.status !== 'active';
      slot.setAttribute('aria-pressed', String(Boolean(key && key === pickedPart)));
      if (run.status === 'active') {
        if (key) draggable(slot, key);
        dropTarget(slot, part => movePart(part, index, spec.bank));
      }
      item.append(slot);
      tower.append(item);
    }
    area.append(tower);
    if (run.status === 'active') area.append(partBank(spec.bank));
    task.append(area);
    return task;
  }

  function calcTask(spec) {
    const panel = el('div');
    panel.append(el('p', 'circuit-instruction', spec.prompt));
    const label = el('label', 'circuit-calculation', 'Ответ, ' + spec.unit);
    const input = el('input', 'circuit-input');
    input.type = 'text';
    input.inputMode = 'decimal';
    input.maxLength = 32;
    input.autocomplete = 'off';
    input.value = run.answer;
    input.disabled = run.status !== 'active';
    input.addEventListener('input', () => {
      run.answer = input.value;
      save();
    });
    label.append(input);
    panel.append(label);
    return panel;
  }

  function failedCircuitCheck(task) {
    const expected = task.slots.map(slot => slot[2]);
    const actual = task.slots.map((slot, i) => slot[3] ? slot[2] : run.answer[i]);
    // Series order within a branch and the order of equivalent branches are interchangeable.
    const signature = (rows, layout) => rows.map(row => row.map(i => layout[i]).sort().join('+')).sort().join('|');
    return task.checks.find(({ rows }) => signature(rows, actual) !== signature(rows, expected));
  }

  function judge(task) {
    const value = run.answer;
    switch (task.type) {
      case 'select':
        if (!value.length) return null;
        return value.length === task.answer.length && task.answer.every(key => value.includes(key));
      case 'choice':
        return value === '' ? null : value === task.answer;
      case 'circuit': {
        if (task.slots.some(([, , key, fixed], i) => key && !fixed && !value[i])) return null;
        return !failedCircuitCheck(task);
      }
      case 'tower':
        if (Object.keys(value).length < task.answer.length) return null;
        return task.answer.every((key, index) => value[index] === key);
      case 'number': {
        const raw = value.trim().replace(',', '.');
        if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)) return null;
        return Math.abs(Number(raw) - task.answer) < 0.000001;
      }
    }
  }

  const emptyFeedback = {
    select: 'Выбери хотя бы одну деталь.',
    choice: 'Отметь вариант ответа.',
    circuit: 'Остались пустые гнёзда. Продолжи сборку или нажми «Дособрать и объяснить».',
    tower: 'Заполни все этажи перед проверкой.',
    number: 'Введи число.',
  };

  function checkAnswer(event, task, feedback) {
    event.preventDefault();
    if (run.status !== 'active') return;
    const remaining = secondsLeft();
    if (!remaining) {
      tick();
      return;
    }
    const result = judge(task);
    if (result === null) {
      feedback.textContent = emptyFeedback[task.type];
      return;
    }
    if (result) {
      const message = task.type === 'circuit' ? 'Цепь под напряжением' : task.type === 'tower' ? 'Башня зажглась' : 'Верно';
      finishStage(true, message, remaining);
      return;
    }
    run.attempts--;
    if (!run.attempts) {
      finishStage(false, 'Попытки закончились');
      return;
    }
    run.feedback = 'Пока неверно. ' + (task.type === 'circuit' ? failedCircuitCheck(task).hint : task.hint);
    save();
    feedback.textContent = run.feedback;
    app.querySelector('.circuit-metrics dd:last-child').textContent = String(run.attempts);
  }

  function taskPanel() {
    const level = LEVELS[run.level];
    const task = currentTask();
    const panel = el('section', 'circuit-panel circuit-workbench');
    panel.append(heading(task.title), el('p', 'task-record', recordLabel(player.taskBest[task.id])));
    const review = el('details', 'circuit-theory-review');
    review.append(el('summary', '', 'Вспомнить теорию'), lessonReview());
    panel.append(review);

    const actions = el('div', 'circuit-actions');
    const content = el('div', 'circuit-task-content');
    const build = { select: choices, choice: choices, circuit: circuitTask, tower: towerTask, number: calcTask };
    content.append(build[task.type](task));
    if (run.status === 'active') {
      const form = el('form');
      const feedback = el('p', 'circuit-message circuit-error', run.feedback);
      feedback.setAttribute('role', 'status');
      const check = el('button', 'circuit-button primary', 'Проверить');
      check.type = 'submit';
      const helpLabel = task.type === 'circuit' ? 'Дособрать и объяснить (0 очков)' : 'Завершить с разбором (0 очков)';
      const showSolution = button(helpLabel, () => finishStage(false, 'Разбор задания'), 'circuit-button quiet');
      actions.append(check, showSolution, feedback);
      form.addEventListener('submit', event => checkAnswer(event, task, feedback));
      form.append(content, actions);
      panel.append(form);
    } else {
      panel.append(content);
      const success = run.status === 'success';
      const feedback = el('div', 'circuit-result ' + (success ? 'success' : 'failed'));
      feedback.setAttribute('role', 'status');
      feedback.append(el('strong', '', run.feedback), el('p', '', task.explain));
      const next = button(run.index === level.tasks.length - 1 ? 'Итоги уровня' : 'Следующее задание', advance, 'circuit-button primary');
      next.dataset.next = '';
      panel.append(feedback, next);
    }
    return panel;
  }

  function summary() {
    const level = LEVELS[run.level];
    const panel = el('section', 'circuit-panel');
    const successful = run.results.filter(result => result.correct).length;
    panel.append(heading('Итоги уровня'), el('p', 'circuit-total', run.points + ' очк.'),
      el('p', 'circuit-muted', 'Верных ответов: ' + successful + ' из ' + level.tasks.length + '. Лучший результат: ' + player.courseBest[run.level] + ' очк.'));
    const scores = el('ol', 'circuit-steps');
    level.tasks.forEach(({ title }, index) => {
      const line = el('li', '', title);
      const result = run.results[index];
      line.append(el('span', result.correct ? 'circuit-good' : 'circuit-muted', result.points + ' очк.'));
      scores.append(line);
    });
    const actions = el('div', 'circuit-actions circuit-summary-actions');
    if (!run.results.at(-1)?.correct) {
      panel.append(el('p', 'circuit-muted', 'Схему помогла собрать игра. Чтобы пройти станцию самостоятельно, повтори только сборку. Очки за предыдущие задания сохранятся.'));
      actions.append(button('Повторить сборку', () => {
        run.points -= run.results.pop().points;
        openStage(run.index);
      }, 'circuit-button primary'));
    }
    actions.append(button('На карту маршрута →', leaveLesson, 'circuit-button primary'));
    panel.append(scores, actions);
    return panel;
  }

  function render() {
    boardObserver?.disconnect();
    timerOutput = null;
    app.replaceChildren();
    if (storageWarning) app.append(el('p', 'circuit-message circuit-error', 'Хранилище вкладки недоступно. Прогресс сохранится до обновления страницы.'));
    if (!player) {
      app.append(nameForm());
      return;
    }
    app.append(profileBar());
    if (!run) app.append(levelPicker());
    else if (run.phase === 'theory') app.append(theoryPanel());
    else if (run.phase === 'complete') app.append(summary());
    else {
      const game = el('div', 'circuit-layout');
      game.append(taskPanel(), scoreboard());
      app.append(game);
    }
  }

  render();
  tick();
  setInterval(tick, 250);
})();
