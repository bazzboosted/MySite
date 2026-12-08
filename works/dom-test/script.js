const questions = [
  {
    text: 'Если человека назвали мордофиля, то это…',
    answers: [
      {
        text: 'Значит, что он тщеславный.',
        correct: true,
        note: 'Ну зачем же вы так... В Этимологическом словаре русского языка Макса Фасмера поясняется, что мордофилей называют чванливого человека. Ну а «чванливый» — это высокомерный, тщеславный.'
      },
      { text: 'Значит, что у него лицо как у хряка.' },
      { text: 'Значит, что чумазый.' }
    ]
  },
  {
    text: '«Да этот Ярополк — фуфлыга!» Что не так с Ярополком?',
    answers: [
      {
        text: 'Он маленький и невзрачный.',
        correct: true,
        note: 'Точно! Словарь Даля говорит, что фуфлыгой называют невзрачного малорослого человека. А еще так называют прыщи.'
      },
      { text: 'Он тот еще алкоголик.' },
      { text: 'Он не держит свое слово.' }
    ]
  },
  {
    text: 'Если человека прозвали пятигузом, значит, он…',
    answers: [
      {
        text: 'Не держит слово.',
        correct: true,
        note: 'Может сесть сразу на пять стульев. Согласно Этимологическому словарю русского языка Макса Фасмера, пятигуз — это ненадежный, непостоянный человек.'
      },
      { text: 'Изменяет жене.' },
      { text: 'Без гроша в кармане.' }
    ]
  },
  {
    text: 'Кто такой шлындра?',
    answers: [
      { text: 'Обманщик.' },
      { text: 'Нытик.' },
      {
        text: 'Бродяга.',
        correct: true,
        note: 'Да! В Словаре русского арго «шлындрать» означает бездельничать, шляться.'
      }
    ]
  },
  {
    text: 'В каком случае про человека можно сказать, что он охренел (в смысле «обнаглел, перешёл границы»), а не просто удивился?',
    answers: [
      {
        text: 'Он без спроса берёт твои вещи и делает вид, что так и надо.',
        correct: true,
        note: 'Правильно. Слово «охренел» многозначно, оно означает «обнаглел, потерял совесть».'
      },
      {
        text: 'Он в наглую лезет без очереди и ещё возмущается, что его не пропускают.',
        correct: true,
        note: 'Правильно. Слово «охренел» многозначно, оно означает «обнаглел, потерял совесть».'
      },
      { text: 'Он съел много хрена и искренне удивился: «Какой жгучий, вот это да!»' },
      { text: 'В осеннем лесу наблюдается завихрение листьев.' }
    ]
  }
];

const area = document.getElementById('area');
const notice = document.getElementById('notice');
const scoreLine = document.getElementById('score');
const progress = document.getElementById('progress');
const restartButton = document.getElementById('restart');
let pool, answered, correct, busy, finished;

function mix(list) {
  const indices = [];
  while (indices.length < list.length) {
    const index = Math.floor(Math.random() * list.length);
    if (!indices.includes(index)) {
      indices.push(index);
    }
  }
  return indices.map((index) => list[index]);
}

function create(tag, className, text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function answerBlock(answer) {
  const block = create('div', 'answer');
  block.append(create('div', 'answer-text', answer.text));
  block.dataset.correct = answer.correct ? 'true' : 'false';
  if (answer.correct) {
    const noteWrap = create('div', 'note-wrap');
    const noteClip = create('div', 'note-clip');
    noteClip.append(create('p', 'note', answer.note));
    noteWrap.append(noteClip);
    block.append(noteWrap);
  }
  return block;
}

function slide(blocks) {
  blocks.forEach((block, index) => {
    block.style.setProperty('--i', index);
    block.classList.add('slide');
  });
}

function checkAnswer(card, blocks) {
  busy = true;
  area.classList.add('busy');
  const selected = blocks.filter(block => block.getAttribute('aria-pressed') === 'true');
  const right = selected.every(block => block.dataset.correct === 'true');
  selected.forEach(block => {
    block.classList.add('picked', block.dataset.correct === 'true' ? 'right' : 'wrong');
    if (right) block.classList.add('open');
  });
  const others = blocks.filter(block => !selected.includes(block));


  const leaving = right ? others : blocks;
  const markerTime = 2800 + Math.max(0, leaving.length - 1) * 180;
  let closeTime = markerTime;
  if (right) {
    correct++;
    setTimeout(() => slide(selected), markerTime + 3000);
    closeTime += 3800 + (selected.length - 1) * 180;
  }
  setTimeout(() => slide(leaving), 2000);
  setTimeout(() => {
    const marker = card.querySelector('.marker');
    marker.textContent = right ? '✓' : '✕';
    marker.classList.add('show', right ? 'good' : 'bad');
  }, markerTime);
  setTimeout(() => card.querySelector('.answers-wrap').classList.add('closed'), closeTime);
  setTimeout(() => {
    card.querySelector('.answers-wrap').remove();
    answered++;
    busy = false;
    area.classList.remove('busy');
    nextQuestion();
  }, closeTime + 700);
}
function showAnswer(card, question) {
  if (!finished) return;
  const wrap = card.querySelector('.review-wrap');
  const wasOpen = wrap.classList.contains('open');
  area.querySelectorAll('.review-wrap').forEach(item => item.classList.remove('open'));
  if (wasOpen) return;
  const review = wrap.querySelector('.review');
  review.replaceChildren();
  question.answers.forEach(answer => {
    if (answer.correct) {
      const block = answerBlock(answer);
      block.classList.add('right', 'open');
      review.append(block);
    }
  });
  wrap.classList.add('open');
}

function nextQuestion() {
  progress.textContent = `Отвечено: ${answered} из ${questions.length}`;
  if (pool.length === 0) {
    finished = true;
    notice.hidden = false;
    scoreLine.textContent = `Правильных ответов: ${correct} из ${questions.length}`;
    area.classList.add('reviewable');
    area.querySelectorAll('.head').forEach(head => {
      head.tabIndex = 0;
      head.setAttribute('role', 'button');
    });
    notice.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  const question = pool.pop();
  const card = create('article', 'card');
  const head = create('div', 'head');
  head.append(create('span', 'num', answered + 1));
  head.append(create('h2', 'q', question.text));
  head.append(create('span', 'marker'));
  head.onclick = () => showAnswer(card, question);
  head.onkeydown = activateOnKey;

  const answersWrap = create('div', 'answers-wrap');
  const answersClip = create('div', 'answers-clip');
  const answers = create('div', 'answers');
  answersClip.append(answers);
  answersWrap.append(answersClip);

  const reviewWrap = create('div', 'review-wrap');
  const reviewClip = create('div', 'review-clip');
  reviewClip.append(create('div', 'review'));
  reviewWrap.append(reviewClip);
  card.append(head, answersWrap, reviewWrap);
  const required = question.answers.filter(answer => answer.correct).length;
  if (required > 1) answers.append(create('p', 'hint', 'Здесь два верных ответа. Выберите оба.'));
  

  const blocks = mix(question.answers).map(answer => answerBlock(answer));
  blocks.forEach(block => {
    block.tabIndex = 0;
    block.setAttribute('role', 'button');
    block.setAttribute('aria-pressed', 'false');
    block.onkeydown = activateOnKey;
    block.onclick = () => {
      if (busy || finished) return;
      block.classList.add('shake');
      block.onanimationend = () => block.classList.remove('shake');
      const selected = block.getAttribute('aria-pressed') === 'true';
      block.setAttribute('aria-pressed', String(!selected));
      const count = blocks.filter(item => item.getAttribute('aria-pressed') === 'true').length;
      if (count === required) checkAnswer(card, blocks);
    };
    answers.append(block);
  });
  area.append(card);
  card.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function activateOnKey(event) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    event.currentTarget.click();
  }
}

function start() {
  pool = mix(questions);
  answered = 0;
  correct = 0;
  busy = false;
  finished = false;
  area.replaceChildren();
  area.className = 'area';
  notice.hidden = true;
  nextQuestion();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

restartButton.onclick = start;
start();
