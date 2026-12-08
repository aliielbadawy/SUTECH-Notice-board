'use strict';

/**
 * Input validation for announcements.
 * Every validator returns { value, errors } where `errors` is null when valid
 * and otherwise maps field name -> human-readable message.
 */

const PRIORITIES = Object.freeze(['normal', 'important', 'urgent']);
const SCOPES = Object.freeze(['all', 'mine']);

const LIMITS = Object.freeze({
  title: { min: 3, max: 200 },
  description: { min: 1, max: 5000 },
  courseCode: { min: 2, max: 20 },
  courseName: { min: 2, max: 150 },
});

// e.g. "CET322", "CET 322", "CS-101"
const COURSE_CODE_PATTERN = /^[A-Z0-9][A-Z0-9 -]*$/;

const result = (value, errors) => ({
  value,
  errors: Object.keys(errors).length > 0 ? errors : null,
});

/** Upper-case and collapse whitespace so "cet  322" and "CET 322" match. */
function normalizeCourseCode(code) {
  return code.trim().replace(/\s+/g, ' ').toUpperCase();
}

function checkText(errors, field, label, raw) {
  const { min, max } = LIMITS[field];
  if (typeof raw !== 'string' || raw.trim() === '') {
    errors[field] = `${label} is required.`;
    return '';
  }
  const value = raw.trim();
  if (value.length < min || value.length > max) {
    errors[field] = `${label} must be between ${min} and ${max} characters.`;
  }
  return value;
}

/**
 * Validates the editable fields of an announcement (create and full update).
 * `publish` (optional boolean) is only meaningful on create.
 */
function validateAnnouncementInput(body, { allowPublish = false } = {}) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = {};

  const title = checkText(errors, 'title', 'Title', input.title);
  const description = checkText(errors, 'description', 'Description', input.description);
  const courseName = checkText(errors, 'courseName', 'Course name', input.courseName);

  let courseCode = checkText(errors, 'courseCode', 'Course code', input.courseCode);
  if (courseCode) {
    courseCode = normalizeCourseCode(courseCode);
    if (!errors.courseCode && !COURSE_CODE_PATTERN.test(courseCode)) {
      errors.courseCode = 'Course code may contain only letters, digits, spaces and hyphens.';
    }
  }

  let priority = 'normal';
  if (input.priority !== undefined && input.priority !== null && input.priority !== '') {
    if (typeof input.priority === 'string' && PRIORITIES.includes(input.priority.toLowerCase())) {
      priority = input.priority.toLowerCase();
    } else {
      errors.priority = `Priority must be one of: ${PRIORITIES.join(', ')}.`;
    }
  }

  const value = { title, description, courseCode, courseName, priority };

  if (allowPublish) {
    if (input.publish === undefined) value.publish = false;
    else if (typeof input.publish === 'boolean') value.publish = input.publish;
    else errors.publish = 'publish must be true or false.';
  }

  return result(value, errors);
}

/** Validates body of PATCH /announcements/:id/publish -> { published: boolean } */
function validatePublishInput(body) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = {};
  if (typeof input.published !== 'boolean') errors.published = 'published must be true or false.';
  return result({ published: input.published }, errors);
}

function parseNonNegativeInt(raw, fallback) {
  if (raw === undefined || raw === '') return fallback;
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return NaN;
  return Number(raw);
}

/** Validates list query string: ?course=&priority=&scope=&limit=&offset= */
function validateListQuery(query) {
  const input = query && typeof query === 'object' ? query : {};
  const errors = {};
  const value = { course: null, priority: null, scope: 'all', limit: 50, offset: 0 };

  if (input.course !== undefined && input.course !== '') {
    if (typeof input.course !== 'string' || input.course.trim().length > LIMITS.courseCode.max) {
      errors.course = 'course filter is not valid.';
    } else {
      value.course = normalizeCourseCode(input.course);
    }
  }

  if (input.priority !== undefined && input.priority !== '') {
    if (typeof input.priority === 'string' && PRIORITIES.includes(input.priority.toLowerCase())) {
      value.priority = input.priority.toLowerCase();
    } else {
      errors.priority = `priority must be one of: ${PRIORITIES.join(', ')}.`;
    }
  }

  if (input.scope !== undefined && input.scope !== '') {
    if (SCOPES.includes(input.scope)) value.scope = input.scope;
    else errors.scope = `scope must be one of: ${SCOPES.join(', ')}.`;
  }

  const limit = parseNonNegativeInt(input.limit, 50);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) errors.limit = 'limit must be between 1 and 100.';
  else value.limit = limit;

  const offset = parseNonNegativeInt(input.offset, 0);
  if (!Number.isInteger(offset)) errors.offset = 'offset must be a non-negative integer.';
  else value.offset = offset;

  return result(value, errors);
}

/** Parses a route :id parameter. Returns a positive integer or null. */
function parseId(raw) {
  if (typeof raw !== 'string' || !/^\d{1,10}$/.test(raw)) return null;
  const id = Number(raw);
  return id >= 1 && id <= 2147483647 ? id : null;
}

module.exports = {
  PRIORITIES,
  validateAnnouncementInput,
  validatePublishInput,
  validateListQuery,
  parseId,
  normalizeCourseCode,
};
