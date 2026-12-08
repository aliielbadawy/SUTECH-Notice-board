'use strict';

/** /api/health - public, used by Kubernetes probes and deployment checks. */

const { Router } = require('express');
const controller = require('../controllers/health.controller');

const router = Router();

router.get('/', controller.liveness);
router.get('/db', controller.readiness);

module.exports = router;
