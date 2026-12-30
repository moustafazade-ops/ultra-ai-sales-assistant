const select = selector => document.querySelector(selector);
const thread = select('#thread');
const field = select('input');
const context = select('#context');
let assistant = createAssistant();

function element(parent, tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.append(node);
  return node;
}

const sources = handbook.map(({title, text}) => {
  const item = element(select('#sources'), 'div', '');
  item.tabIndex = -1;
  element(item, 'b', title);
  element(item, 'p', text);
  return item;
});

function showSources(ids) {
  sources.forEach((item, id) => item.classList.toggle('match', ids.includes(id)));
  const panel = select('aside');
  panel.scrollTop = 0;
  if (ids.length && panel.scrollHeight > panel.clientHeight) {
    const item = sources[ids.at(-1)];
    panel.scrollTop = Math.max(0, item.getBoundingClientRect().bottom - panel.getBoundingClientRect().bottom + 16);
  }
}

function send(question) {
  if (!question.trim()) return;
  const result = assistant.ask(question);
  select('#welcome').hidden = true;
  const log = select('#messages');
  element(log, 'p', question).className = 'question';
  const message = element(log, 'article', '');
  element(message, 'b', 'ULTRA');
  element(message, 'p', result.text);
  for (const id of result.ids) {
    const cite = element(message, 'button', handbook[id].title);
    cite.addEventListener('click', () => {
      showSources([id]);
      sources[id].focus({preventScroll:true});
      sources[id].scrollIntoView({block:'nearest'});
    });
  }
  context.textContent = [result.event, result.plan && 'Remembered · ' + result.plan].filter(Boolean).join('   /   ');
  showSources(result.ids);
  field.value = '';
  field.focus();
  thread.scrollTop = thread.scrollHeight;
}

select('form').onsubmit = event => {
  event.preventDefault();
  send(field.value);
};
for (const button of document.querySelectorAll('#examples button')) {
  button.onclick = () => send(button.textContent);
}
select('#reset').onclick = () => {
  assistant = createAssistant();
  select('#messages').replaceChildren();
  select('#welcome').hidden = false;
  showSources([]);
  context.textContent = field.value = '';
  field.focus();
};
