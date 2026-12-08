/**
 * Client-side validation that mirrors the backend rules
 * (backend/src/validators/*.js). The backend remains the source of truth and
 * its field errors are displayed as well.
 */

import { LIMITS, PRIORITIES } from './constants';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COURSE_CODE_PATTERN = /^[A-Z0-9][A-Z0-9 -]*$/;
const PRIORITY_VALUES = PRIORITIES.map((p) => p.value);

/** Same normalisation as the backend: trim, collapse spaces, upper-case. */
export function normalizeCourseCode(code = '') {
  return code.trim().replace(/\s+/g, ' ').toUpperCase();
}

export function validateLogin({ email, password }) {
  const errors = {};
  const trimmed = email.trim();
  if (!trimmed) errors.email = 'Enter your email address.';
  else if (!EMAIL_PATTERN.test(trimmed) || trimmed.length > 255) errors.email = 'Enter a valid email address.';
  if (!password) errors.password = 'Enter your password.';
  else if (password.length > 200) errors.password = 'Password is too long.';
  return errors;
}

function checkLength(errors, field, label, value) {
  const { min, max } = LIMITS[field];
  if (!value) errors[field] = `${label} is required.`;
  else if (value.length < min || value.length > max) {
    errors[field] = `${label} must be between ${min} and ${max} characters.`;
  }
}

/** Builds the exact payload the backend expects (PUT body; POST adds `publish`). */
export function toAnnouncementPayload(values) {
  return {
    title: values.title.trim(),
    description: values.description.trim(),
    courseCode: normalizeCourseCode(values.courseCode),
    courseName: values.courseName.trim(),
    priority: values.priority,
  };
}

/** @returns {Record<string,string>} field -> message (empty object when valid) */
export function validateAnnouncement(values) {
  const payload = toAnnouncementPayload(values);
  const errors = {};
  checkLength(errors, 'title', 'Title', payload.title);
  checkLength(errors, 'description', 'Description', payload.description);
  checkLength(errors, 'courseCode', 'Course code', payload.courseCode);
  checkLength(errors, 'courseName', 'Course name', payload.courseName);
  if (!errors.courseCode && !COURSE_CODE_PATTERN.test(payload.courseCode)) {
    errors.courseCode = 'Use only letters, digits, spaces and hyphens (e.g. CET322).';
  }
  if (!PRIORITY_VALUES.includes(payload.priority)) errors.priority = 'Choose a priority.';
  return errors;
}
