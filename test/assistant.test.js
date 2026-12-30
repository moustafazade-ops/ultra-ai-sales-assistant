const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { createAssistant, handbook } = require('../demo/assistant');

test('Drive fixture matches the offline catalog', () => {
  const actual = fs.readFileSync('workflow/handbook.txt', 'utf8').replaceAll('\r\n','\n');
  assert.equal(actual, handbook.map(s => s.title + '\n' + s.text).join('\n\n') + '\n');
});

test('comparison cites both original passages', () => {
  const result = createAssistant().ask('Compare the plans');
  assert.deepEqual(result.ids, [0,1]);
  for (const id of result.ids) assert.ok(result.text.includes(handbook[id].text));
});

test('follow-up retains selection across delivery and isolates sessions', () => {
  const first = createAssistant();
  first.ask('Tell me about Duo');
  assert.deepEqual(first.ask('When do you deliver?').ids, [2]);
  assert.deepEqual(first.ask('How much is it?').ids, [1]);
  assert.deepEqual(createAssistant().ask('How much is it?').ids, [0,1]);
  assert.equal(first.ask('Weekday instead').plan, 'Weekday plan');
});

test('unsupported questions have no invented source', () => {
  const assistant = createAssistant();
  for (const q of ['Weekend delivery?', 'Do you offer refunds?', 'Do you sell bicycles?'])
    assert.equal(assistant.ask(q).event, 'No match');
});

test('handoff needs confirmation and resets after one use', () => {
  const { ask } = createAssistant();
  assert.equal(ask('I want to order Duo').event, 'Buying intent');
  assert.equal(ask('yes').event, 'Simulated handoff');
  assert.equal(ask('yes').event, 'No match');
  ask('Contact a manager');
  ask('no');
  assert.equal(ask('yes').event, 'No match');
});
