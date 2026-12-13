import test from 'node:test';
import assert from 'node:assert/strict';
import { canManage, assignmentFor } from '../src/lib/assignment.js';

test('only creator can manage an existing assignment', () => {
  const task = { created_by_id: 'owner', created_by: 'owner@example.com', assignee_user_id: 'receiver' };
  assert.equal(canManage(task, { id: 'receiver', email: 'receiver@example.com', role: 'user' }), false);
  assert.equal(canManage(task, { id: 'stranger', role: 'user' }), false);
  assert.equal(canManage(task, { id: 'owner', role: 'user' }), true);
  assert.equal(canManage(task, { id: 'admin', role: 'admin' }), false);
  assert.equal(canManage(task, null), false);
  assert.equal(canManage({ created_by_id: 'other' }, { id: 'receiver' }), false);
});

test('changing from account to manual member clears account access', () => {
  assert.equal(assignmentFor({ id: 'a', name: 'Account', user_id: 'u1' }).assignee_user_id, 'u1');
  assert.deepEqual(assignmentFor({ id: 'b', name: 'Manual', email: 'someone@example.com' }), {
    assignee_member_id: 'b', assignee_user_id: '', assignee_name: 'Manual',
  });
  assert.deepEqual(assignmentFor(null), { assignee_member_id: '', assignee_user_id: '', assignee_name: '' });
});

