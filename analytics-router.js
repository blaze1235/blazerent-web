const express = require('express');
const { loadAll, flushCache, computeAnalytics } = require('./analytics');

// Returns an Express router exposing the analytics API. Mount it wherever the
// admin panel wants the page to live, e.g.:
//
//   const { createAnalyticsRouter } = require('blazerent-analytics');
//   app.use('/admin/analytics/api', createAnalyticsRouter(pool));
//
// `pool` is a node-postgres Pool already connected to the steam-rent database.
function createAnalyticsRouter(pool) {
  const router = express.Router();

  router.get('/meta', (req, res) => {
    res.json({ source: 'postgres', tables: ['orders', 'users', 'kick_log', 'promos'] });
  });

  router.get('/data', async (req, res) => {
    try {
      const data = await loadAll(pool);
      res.json(computeAnalytics(data));
    } catch (e) {
      console.error('[analytics /data]', e.message);
      res.status(500).json({ error: e.message });
    }
  });

  router.post('/refresh', (req, res) => {
    flushCache();
    res.json({ ok: true });
  });

  return router;
}

module.exports = { createAnalyticsRouter };
