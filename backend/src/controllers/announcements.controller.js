'use strict';

const HttpError = require('../utils/httpError');
const announcements = require('../services/announcement.service');
const {
  validateAnnouncementInput,
  validatePublishInput,
  validateListQuery,
  parseId,
} = require('../validators/announcement.validator');

function requireId(req) {
  const id = parseId(req.params.id);
  if (!id) throw new HttpError(400, 'Announcement id must be a positive integer.');
  return id;
}

/** Turns service ownership results into HTTP errors. */
function unwrap(result) {
  if (result === 'not_found') throw new HttpError(404, 'Announcement not found.');
  if (result === 'forbidden') throw new HttpError(403, 'You can only modify your own announcements.');
  return result;
}

/** GET /api/announcements */
async function list(req, res) {
  const { value, errors } = validateListQuery(req.query);
  if (errors) throw new HttpError(400, 'Invalid query parameters.', errors);
  res.json(await announcements.list(req.user, value));
}

/** GET /api/announcements/:id */
async function getOne(req, res) {
  const announcement = await announcements.findVisibleById(requireId(req), req.user);
  if (!announcement) throw new HttpError(404, 'Announcement not found.');
  res.json({ announcement });
}

/** POST /api/announcements  (instructor) */
async function create(req, res) {
  const { value, errors } = validateAnnouncementInput(req.body, { allowPublish: true });
  if (errors) throw new HttpError(400, 'Validation failed.', errors);
  const announcement = await announcements.create(req.user.id, value);
  res.status(201).json({ announcement });
}

/** PUT /api/announcements/:id  (owning instructor) */
async function update(req, res) {
  const id = requireId(req);
  const { value, errors } = validateAnnouncementInput(req.body);
  if (errors) throw new HttpError(400, 'Validation failed.', errors);
  const announcement = unwrap(await announcements.update(id, req.user.id, value));
  res.json({ announcement });
}

/** PATCH /api/announcements/:id/publish  (owning instructor) */
async function setPublished(req, res) {
  const id = requireId(req);
  const { value, errors } = validatePublishInput(req.body);
  if (errors) throw new HttpError(400, 'Validation failed.', errors);
  const announcement = unwrap(await announcements.setPublished(id, req.user.id, value.published));
  res.json({ announcement });
}

/** DELETE /api/announcements/:id  (owning instructor) */
async function remove(req, res) {
  unwrap(await announcements.remove(requireId(req), req.user.id));
  res.status(204).end();
}

module.exports = { list, getOne, create, update, setPublished, remove };
