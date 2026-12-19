const express = require('express');
const mongoose = require('mongoose');
const env = require('../config/env');

const router = express.Router();

const DB_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

/**
 * GET /api/health
 * Confirms the Express server is running and reports the live MongoDB status.
 */
router.get('/', (req, res) => {
  const readyState = mongoose.connection.readyState;
  const databaseStatus = DB_STATES[readyState] || 'unknown';

  res.status(200).json({
    status: 'ok',
    service: 'ahara-server',
    message: 'AHARA backend server is running.',
    environment: env.nodeEnv,
    database: databaseStatus,
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
