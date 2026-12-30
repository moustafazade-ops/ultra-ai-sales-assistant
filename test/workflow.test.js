const test = require('node:test');
const assert = require('node:assert/strict');
const flow = require('../workflow/ultra.json');
const nodes = Object.fromEntries(flow.nodes.map(n => [n.name,n]));

test('all nodes connect to one of the two entry points', () => {
  const seen = new Set(['Telegram Trigger','Refresh from Drive']);
  const edges = [];
  for (const [from, ports] of Object.entries(flow.connections)) {
    for (const [port, branches] of Object.entries(ports)) {
      for (const edge of branches.flat()) {
        assert.ok(nodes[from] && nodes[edge.node]);
        assert.equal(edge.type, port);
        edges.push(port === 'main' ? [from, edge.node] : [edge.node, from]);
      }
    }
  }
  for (const name of seen) for (const [a,b] of edges) if (name === a) seen.add(b);
  assert.equal(seen.size, flow.nodes.length);
  assert.deepEqual(flow.connections['Manager command'].main.map(branch => branch[0].node),
    ['Request manager', 'AI Agent']);
  assert.equal(flow.connections['Send a text message'], undefined);
});

test('private message filter and explicit handoff command', () => {
  const run = new Function('$input', nodes['Private text'].parameters.jsCode);
  const parse = (text, type='private') => run({first: () => ({json:{message:{chat:{type},text}}})});
  assert.deepEqual(parse('hi','group'), []);
  assert.deepEqual(parse(undefined), []);
  assert.equal(parse('please /manager')[0].json.handoff, false);
  assert.equal(parse('/managerial')[0].json.handoff, false);
  assert.equal(parse('/manager')[0].json.handoff, true);
  assert.equal(parse('/manager Friday')[0].json.preference, 'Friday');
});

test('retrieval and ingestion agree with SQL and memory uses chat ID', () => {
  const sql = require('node:fs').readFileSync('workflow/schema.sql','utf8');
  const search = nodes['Search handbook'].parameters;
  assert.ok(sql.includes('function public.' + search.options.queryName + '('));
  assert.ok(sql.includes('table public.' + search.tableName.value + ' ('));
  assert.deepEqual(search.tableName, nodes['Index handbook'].parameters.tableName);
  assert.equal(nodes['Embed question'].parameters.model,nodes['Embed passages'].parameters.model);
  assert.match(nodes['Postgres Chat Memory'].parameters.sessionKey, /message\.chat\.id/);
});

test('export is inactive and contains no bindings or execution samples', () => {
  assert.equal(flow.active, false);
  assert.doesNotMatch(JSON.stringify(flow), /"credentials"|"pinData"|"webhookId"|https?:\/\/|"instanceId"/);
});
