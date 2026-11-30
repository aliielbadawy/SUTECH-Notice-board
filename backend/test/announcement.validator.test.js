'use strict';

/**
 * Unit tests for announcement validation (no database required).
 * Run with:  npm test
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  validateAnnouncementInput,
  validatePublishInput,
  validateListQuery,
  parseId,
} = require('../src/validators/announcement.validator');

const valid = {
  title: 'Midterm exam room change',
  description: 'The midterm exam will be held in Hall B.',
  courseCode: ' cet  322 ',
  courseName: 'Introduction to Cloud Computing',
};

test('accepts a valid announcement and normalises fields', () => {
  const { value, errors } = validateAnnouncementInput(valid, { allowPublish: true });
  assert.equal(errors, null);
  assert.equal(value.courseCode, 'CET 322');
  assert.equal(value.priority, 'normal');
  assert.equal(value.publish, false);
});

test('rejects missing required fields', () => {
  const { errors } = validateAnnouncementInput({});
  assert.ok(errors.title && errors.description && errors.courseCode && errors.courseName);
});

test('handles an undefined body without throwing', () => {
  const { errors } = validateAnnouncementInput(undefined);
  assert.ok(errors);
});

test('rejects an unknown priority and accepts a valid one case-insensitively', () => {
  assert.ok(validateAnnouncementInput({ ...valid, priority: 'critical' }).errors.priority);
  assert.equal(validateAnnouncementInput({ ...valid, priority: 'URGENT' }).value.priority, 'urgent');
});

test('rejects invalid course code characters', () => {
  assert.ok(validateAnnouncementInput({ ...valid, courseCode: 'CET;322' }).errors.courseCode);
});

test('rejects a non-boolean publish flag on create', () => {
  assert.ok(validateAnnouncementInput({ ...valid, publish: 'yes' }, { allowPublish: true }).errors.publish);
});

test('validatePublishInput requires a boolean', () => {
  assert.equal(validatePublishInput({ published: true }).errors, null);
  assert.ok(validatePublishInput({ published: 'true' }).errors);
});

test('validateListQuery applies defaults and bounds', () => {
  const ok = validateListQuery({});
  assert.equal(ok.errors, null);
  assert.deepEqual(ok.value, { course: null, priority: null, scope: 'all', limit: 50, offset: 0 });

  assert.ok(validateListQuery({ limit: '0' }).errors.limit);
  assert.ok(validateListQuery({ limit: '101' }).errors.limit);
  assert.ok(validateListQuery({ offset: '-1' }).errors.offset);
  assert.ok(validateListQuery({ scope: 'everything' }).errors.scope);
  assert.equal(validateListQuery({ course: 'cet322' }).value.course, 'CET322');
});

test('parseId accepts only positive 32-bit integers', () => {
  assert.equal(parseId('42'), 42);
  assert.equal(parseId('0'), null);
  assert.equal(parseId('-1'), null);
  assert.equal(parseId('1.5'), null);
  assert.equal(parseId('abc'), null);
  assert.equal(parseId('99999999999'), null);
});
