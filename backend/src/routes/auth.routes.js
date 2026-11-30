'use strict';

/**
 * /api/auth
 * There is intentionally no public registration endpoint: accounts are seeded.
 */

const { Router } = require('express');
const authenticate = require('../middleware/auth');
const controller = require('../controllers/auth.controller');

const router = Router();

router.post('/login', controller.login);
router.get('/me', authenticate, controller.me);

module.exports = router;
