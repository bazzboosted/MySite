(function () {
  const input = document.getElementById('input');
  const b3= document.getElementById('block3');
  const b2 = document.getElementById('block2');
  const red = document.getElementById('red');

  let dict = {};
  let meta = {};
  let order3 = [];// отсортированный порядок ключей (исходный порядок блока 3)
  let order2 = [];// текущий порядок ключей в блоке 2
  let shown  = [];// ключи, слова которых показаны в красном поле
  let dragKey = null;

  const isNum = s => /^-?\d+([.,]\d+)?$/.test(s);
  const toNum = s => parseFloat(s.replace(',', '.'));
  const isUpper = s => { const c = s.charAt(0); return c !== c.toLowerCase() && c === c.toUpperCase(); };
  const randColor = () =>
    `hsl(${Math.floor(Math.random() * 360)}, ${42 + Math.floor(Math.random() * 16)}%, ${22 + Math.floor(Math.random() * 6)}%)`;

  function parse() {
    const parts = input.value.split(/\s*[-–—]\s*/).map(s => s.trim()).filter(Boolean);

    const lower = [], upper = [], nums = [];
    parts.forEach(w => {
      if (isNum(w)) nums.push(w);
      else if (isUpper(w)) upper.push(w);
      else lower.push(w);
    });
    const cmp = (x, y) => x.localeCompare(y, 'ru');
    lower.sort(cmp);
    upper.sort(cmp);
    nums.sort((x, y) => toNum(x) - toNum(y));

    dict = {}; meta = {}; order3 = []; order2 = []; shown = [];
    const add = (arr, prefix) => arr.forEach((w, i) => {
      const k = prefix + (i + 1);
      dict[k] = w;
      meta[k] = { color: randColor(), loc: 3 };
      order3.push(k);
    });
    add(lower, 'a');
    add(upper, 'b');
    add(nums, 'n');
    render();
  }

  function makeChip(k, withKey) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'chip';
    el.draggable = true;
    el.dataset.key = k;
    el.style.background = meta[k].color;
    el.textContent = withKey ? `${k} ${dict[k]}` : dict[k];

        el.addEventListener('dragstart', e => { 
      dragKey = k; 
      e.dataTransfer.effectAllowed = 'move'; 
      e.dataTransfer.setData('text/plain', k); 

     
      const ghost = el.cloneNode(true); 
      ghost.style.position = 'absolute'; 
      ghost.style.top = '-1000px'; 
      ghost.style.left = '-1000px'; 
      document.body.appendChild(ghost); 
      e.dataTransfer.setDragImage(ghost, ghost.offsetWidth / 2, ghost.offsetHeight / 2); 
      setTimeout(() => ghost.remove(), 0); 

      setTimeout(() => el.classList.add('dragging'), 0); 
    }); 
    el.addEventListener('dragend', () => { 
      dragKey = null; 
      el.classList.remove('dragging'); 
    }); 


    if (meta[k].loc === 2) {
      el.addEventListener('click', () => {
        shown.push(k);
        renderRed();
      });
    } else {
      el.addEventListener('click', () => moveToBlock2(k));
    }
    return el;
  }

  function render() {
    b3.innerHTML = '';
    order3.filter(k => meta[k].loc === 3).forEach(k => b3.appendChild(makeChip(k, true)));

    b2.innerHTML = '';
    order2.forEach(k => b2.appendChild(makeChip(k, false)));

    renderRed();
  }

  function renderRed() {
  shown = shown.filter(k => meta[k] && meta[k].loc === 2);
  red.innerHTML = '';
  shown.forEach(k => {
    const w = document.createElement('span');
    w.className = 'word';
    w.style.background = meta[k].color;
    w.textContent = dict[k];
    red.appendChild(w);
  });
}
  

  function insertBefore2(x, y) {
    const items = [...b2.querySelectorAll('.chip:not(.dragging)')];
    for (const it of items) {
      const r = it.getBoundingClientRect();
      const sameRow = y >= r.top && y <= r.bottom;
      if (y < r.top || (sameRow && x < r.left + r.width / 2)) return it.dataset.key;
    }
    return null;
  }

  function allowDrop(zone) {
    zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('over'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('over'));
  }
  allowDrop(b2);
  allowDrop(b3);

  function moveToBlock2(k, before = null) {
    order2 = order2.filter(x => x !== k);
    const idx = before ? order2.indexOf(before) : order2.length;
    order2.splice(idx, 0, k);
    meta[k].loc = 2;
    render();
  }

  b2.addEventListener('drop', e => {
    e.preventDefault();
    b2.classList.remove('over');
    if (dragKey) moveToBlock2(dragKey, insertBefore2(e.clientX, e.clientY));
  });

  b3.addEventListener('drop', e => {
    e.preventDefault();
    b3.classList.remove('over');
    if (!dragKey) return;
    const k = dragKey;
    if (meta[k].loc === 2) {
      order2 = order2.filter(x => x !== k);
      meta[k].loc = 3;
      render();
    }
  });

  document.getElementById('parseBtn').addEventListener('click', parse);
})();