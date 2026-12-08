'use strict';

/**
 * /api/announcements - every route requires a valid JWT.
 * Write operations are restricted to instructors (ownership checked in SQL).
 */

const { Router } = require('express');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const controller = require('../controllers/announcements.controller');

const router = Router();
const instructorOnly = requireRole('instructor');

router.use(authenticate);

router.get('/', controller.list);
router.get('/:id', controller.getOne);
router.post('/', instructorOnly, controller.create);
router.put('/:id', instructorOnly, controller.update);
router.patch('/:id/publish', instructorOnly, controller.setPublished);
router.delete('/:id', instructorOnly, controller.remove);

module.exports = router;
