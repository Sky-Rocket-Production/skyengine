import test from 'node:test';
import assert from 'node:assert';
import { push, pop, top } from '../src/lib/navstack.js';

test('top: empty stack means top menu', () => {
  assert.equal(top([]), 'top');
  assert.equal(top(undefined), 'top');
});

test('push: last element is the shown page, capped at 10', () => {
  let st = [];
  st = push(st, 'top');
  st = push(st, 'cs');
  st = push(st, 'result');
  assert.equal(top(st), 'result');
  for (let i = 0; i < 20; i++) st = push(st, 'x');
  assert.equal(st.length, 10);
});

test('pop: removes the shown page; back lands on the invoker', () => {
  let st = push(push(push([], 'top'), 'cs'), 'result');
  st = pop(st);
  assert.equal(top(st), 'cs');
  st = pop(st);
  assert.equal(top(st), 'top');
  st = pop(st);
  assert.equal(top(st), 'top'); // empty stack still reads as top
});