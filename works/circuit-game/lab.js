// Coordinates are in the notebook's common schematic grid. All labels are course data.
function notebookExperiment(kind) {
  const panel = document.createElement('figure');
  panel.className = 'notebook-lab';
  const picture = document.createElement('div');
  const controls = document.createElement('div');
  controls.className = 'lab-controls';
  const output = document.createElement('figcaption');
  output.setAttribute('aria-live', 'polite');
  const state = {};
  const wire = d => '<path class="lab-wire" d="' + d + '"/>';
  const label = (x, y, value) => '<text x="' + x + '" y="' + y + '">' + value + '</text>';
  const group = (x, y, content) => '<g transform="translate(' + x + ' ' + y + ')">' + content + '</g>';
  const lamp = (x, y, lit) => group(x, y, '<g class="' + (lit ? 'lab-lit' : '') + '"><circle r="13"/>' + wire('M-9 -9L9 9M-9 9L9 -9') + '</g>');
  const resistor = (x, y, name) => group(x, y, '<rect x="-18" y="-7" width="36" height="14"/>' + label(0, -15, name));
  const contact = (x, y, closed) => group(x, y, wire(closed ? 'M0 0H30' : 'M0 0l27 -14') + '<circle r="2.5"/><circle cx="30" r="2.5"/>');
  const junction = (x, y) => '<circle class="lab-dot" cx="' + x + '" cy="' + y + '" r="3"/>';
  const meter = (x, y, letter) => group(x, y, '<circle r="13"/>' + label(0, 5, letter));
  const battery = voltage => wire('M38 52V87M38 98V148M24 87H52M31 98H45') + label(16, 86, '+') + label(17, 107, '−') + label(40, 174, voltage);
  const led = (x, y) => group(x, y, wire('M-12 -9L4 0L-12 9ZM5 -10V10M-4 -14l7 -8m-5 0h5v5M6 -14l7 -8m-5 0h5v5'));
  const box = (caption, options) => {
    const field = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = caption;
    field.append(legend);
    state[caption] = 0;
    options.forEach((value, i) => {
      const control = document.createElement('button');
      control.type = 'button';
      control.textContent = value;
      control.setAttribute('aria-pressed', String(i === 0));
      control.addEventListener('click', () => {
        state[caption] = i;
        field.querySelectorAll('button').forEach((item, n) => item.setAttribute('aria-pressed', String(n === i)));
        paint();
      });
      field.append(control);
    });
    controls.append(field);
  };
  const branchDemo = ['branches', 'controls', 'fuse'].includes(kind);
  const diodeDemo = ['led', 'diagnose'].includes(kind);
  if (kind === 'loop') box('Ключ', ['Разомкнут', 'Замкнут']);
  if (kind === 'meters') box('Прибор', ['Амперметр', 'Вольтметр']);
  if (kind === 'ohm' || kind === 'diagnose') box('Резистор', kind === 'ohm' ? ['150 Ом', '300 Ом', '600 Ом'] : ['400 Ом', '200 Ом']);
  if (kind === 'series') box('Перемычка', ['Разомкнута', 'Замкнута']);
  if (kind === 'led') box('Падение на LED', ['2 В', '3 В']);
  if (kind === 'controls') box('Общий ключ', ['Замкнут', 'Разомкнут']);
  if (kind === 'branches' || kind === 'controls') box('Местный ключ', ['Замкнут', 'Разомкнут']);
  if (kind === 'fuse') box('Режим стенда', ['Одна нагрузка', 'Подключить вторую']);
  function paint() {
    let diagram = battery(kind === 'led' ? '5 В' : '6 В');
    let reading;
    if (branchDemo) {
      const trip = kind === 'fuse' && state['Режим стенда'] === 1;
      const main = !trip && !state['Общий ключ'];
      const local = kind === 'fuse' ? Boolean(state['Режим стенда']) : !state['Местный ключ'];
      diagram += wire('M38 52H79M109 52H142V113M142 52H162M192 52H237M263 52H292V148H38M142 113H237M263 113H292');
      diagram += contact(162, 52, local) + lamp(250, 52, main && local) + lamp(250, 113, main);
      diagram += label(176, 29, 'Ключ ветви') + label(252, 29, 'L₁') + label(252, 92, 'L₂') + junction(142, 52) + junction(292, 113);
      if (kind === 'controls') diagram += contact(79, 52, main) + label(93, 30, 'Общий');
      else if (kind === 'fuse') diagram += (trip ? wire('M79 52h7m16 0h7') : wire('M79 52h30')) + '<rect class="lab-outline" x="80" y="46" width="28" height="12"/>' + label(94, 29, '60 мА');
      else diagram += wire('M79 52h30');
      reading = kind === 'fuse'
        ? (trip ? '80 мА превысили порог 60 мА. Вставка разорвана, теперь ток 0 мА. Выбери «Одна нагрузка», чтобы сбросить опыт.' : 'Горит L₂. Через общую защиту идут 40 мА при пороге 60 мА.')
        : (!main ? 'Общий ключ разомкнут. Обе лампы погасли.' : local ? 'Оба пути замкнуты. Горят L₁ и L₂.' : 'Ключ в ветви L₁ разомкнут. Нижняя лампа L₂ продолжает гореть.');
    } else {
      diagram += wire('M292 52V148H38');
      if (kind === 'loop') {
        const closed = Boolean(state['Ключ']);
        diagram += wire('M38 52H102M132 52H213M239 52H292') + contact(102, 52, closed) + lamp(226, 52, closed);
        diagram += junction(213, 52) + junction(239, 52) + label(226, 28, 'Лампа') +
          wire('M213 61l-11 13m37 -13l11 13') + label(226, 91, 'Два контакта лампы');
        reading = closed ? 'Ключ замкнут. От плюса путь идёт через ключ, оба контакта и нить лампы, затем обратно к минусу. Лампа светится.' : 'В ключе виден разрыв. Один контакт лампы соединён с минусом, а путь от другого контакта к плюсу разомкнут. Лампа погашена.';
      } else if (kind === 'series') {
        const bypass = Boolean(state['Перемычка']);
        diagram += wire('M38 52H89M125 52H197M233 52H292M165 52V100H192M222 100H261V52') +
          resistor(107, 52, 'Первый · 150 Ом') + resistor(215, 52, 'Второй · 150 Ом') +
          contact(192, 100, bypass) + junction(165, 52) + junction(261, 52) + label(210, 126, 'Перемычка');
        reading = bypass ? 'Ток батарейки — 40 мА. Через первый резистор идут все 40 мА. На втором напряжение 0 В, через него течёт 0 мА. Обратный путь проходит через перемычку.' : 'Ток батарейки — 20 мА. Через первый и второй резисторы идут те же 20 мА. На каждом из них напряжение 3 В. Через разомкнутую перемычку ток не течёт.';
      } else if (diodeDemo) {
        const drop = kind === 'led' ? [2, 3][state['Падение на LED']] : 2;
        const r = kind === 'led' ? (5 - drop) * 100 : [400, 200][state['Резистор']];
        diagram += wire('M38 52H90M126 52H206M223 52H292') + resistor(108, 52, r + ' Ом') + led(218, 52) + label(218, 83, drop + ' В');
        reading = kind === 'led' ? 'На резисторе ' + (5 - drop) + ' В. Для тока 10 мА подходит ' + r + ' Ом.'
          : 'На резисторе 4 В. Ток индикатора равен ' + (4000 / r) + ' мА.';
      } else {
        const volt = Boolean(state['Прибор']);
        const r = kind === 'ohm' ? [150, 300, 600][state['Резистор']] : 300;
        diagram += wire('M38 52H186M222 52H292') + resistor(204, 52, r + ' Ом');
        if (volt) diagram += wire('M162 52V105H191M217 105H246V52') + meter(204, 105, 'V') + junction(162, 52) + junction(246, 52);
        else diagram += meter(107, 52, 'A');
        reading = volt ? 'Вольтметр подключён параллельно резистору. Показание 6 В.' : 'Амперметр включён последовательно. Показание ' + (6000 / r) + ' мА.';
      }
    }
    picture.innerHTML = '<svg viewBox="0 0 320 192" role="img" aria-label="Учебная схема">' + diagram + '</svg>';
    picture.firstElementChild.setAttribute('aria-label', 'Учебная схема. ' + reading);
    output.textContent = reading;
  }
  panel.append(picture, controls, output);
  paint();
  return panel;
}
