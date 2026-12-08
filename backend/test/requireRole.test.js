'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const requireRole = require('../src/middleware/requireRole');
const { validateLogin } = require('../src/validators/auth.validator');

function run(middleware, user) {
  let received;
  middleware({ user }, {}, (err) => {
    received = err;
  });
  return received;
}

test('requireRole allows a matching role', () => {
  assert.equal(run(requireRole('instructor'), { id: 1, role: 'instructor' }), undefined);
});

test('requireRole returns 403 for a different role', () => {
  assert.equal(run(requireRole('instructor'), { id: 2, role: 'student' }).status, 403);
});

test('requireRole returns 401 when unauthenticated', () => {
  assert.equal(run(requireRole('instructor'), undefined).status, 401);
});

test('validateLogin normalises email and requires both fields', () => {
  const ok = validateLogin({ email: '  Demo.Student@Example.com ', password: 'secret123' });
  assert.equal(ok.errors, null);
  assert.equal(ok.value.email, 'demo.student@example.com');

  const bad = validateLogin({});
  assert.ok(bad.errors.email && bad.errors.password);
});
