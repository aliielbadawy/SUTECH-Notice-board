export const UNIVERSITY_NAME = 'SUTech';
export const APP_NAME = 'SUTech Course Notice Board';
export const FACULTY_NAME = 'Faculty of Engineering Technology';

/** Mirrors backend/src/validators/announcement.validator.js */
export const PRIORITIES = Object.freeze([
  { value: 'normal', label: 'Normal', description: 'General course information' },
  { value: 'important', label: 'Important', description: 'Students should read soon' },
  { value: 'urgent', label: 'Urgent', description: 'Requires immediate attention' },
]);

export const PRIORITY_LABELS = Object.freeze({ normal: 'Normal', important: 'Important', urgent: 'Urgent' });
export const PRIORITY_RANK = Object.freeze({ urgent: 0, important: 1, normal: 2 });

/** Mirrors backend validation limits exactly. */
export const LIMITS = Object.freeze({
  title: { min: 3, max: 200 },
  description: { min: 1, max: 5000 },
  courseCode: { min: 2, max: 20 },
  courseName: { min: 2, max: 150 },
});

export const ROLE_LABELS = Object.freeze({ instructor: 'Instructor', student: 'Student' });
