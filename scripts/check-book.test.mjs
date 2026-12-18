import assert from 'node:assert/strict';
import test from 'node:test';
import { differences } from './check-book.mjs';

const web = { stores: [{ id: 'a', name: 'A', address: 'North' }, { id: 'b', name: 'B', address: 'South' }], tags: ['one', 'two'] };

test('only the bookstore order matters', () => {
  assert.deepEqual(differences(web, { ...web, tags: ['two', 'one'] }), []);
  const moved = differences(web, { ...web, stores: [...web.stores].reverse() });
  assert.match(moved[0], /#1 id.*"a".*"b"/);
});

test('changes identify the address and the missing tag in either direction', () => {
  const other = structuredClone(web);
  other.stores[1].address = 'West';
  other.tags.pop();
  const issues = differences(web, other);
  assert.equal(issues.length, 2);
  assert.match(issues[0], /#2 address.*South.*West/);
  assert.equal(issues[1], 'Missing from Pluma — two');
  assert.equal(differences(other, web)[1], 'Missing from Web — two');
});
