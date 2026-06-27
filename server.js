const express = require('express');
const path = require('path');
const { createPool } = require('./db');
const { createAnalyticsRouter } = require('./analytics-router');

// Standalone entry point: runs the analytics dashboard as its own service.
// (To embed the analytics into an existing admin panel instead, import
// createAnalyticsRouter from ./analytics-router and mount it on your own app —
// see README.md.)
const app = express();
const pool = createPool();

app.use('/api', createAnalyticsRouter(pool));
app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`BlazeRent Admin API → http://localhost:${PORT}`));
