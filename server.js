const express = require('express');
const { google } = require('googleapis');
const NodeCache = require('node-cache');
const path = require('path');

const app = express();
const cache = new NodeCache({ stdTTL: 60 });

const SPREADSHEET_ID = '1Mr6-_zuiXThf1u1XipEvIN-fOMQrYhYkVfZ4GQnA9vQ';
const CREDS_FILE = path.join(__dirname, '../finapp-credentials.json');

const authConfig = process.env.GOOGLE_CREDENTIALS_JSON
  ? { credentials: JSON.parse(process.env.GOOGLE_CREDENTIALS_JSON), scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] }
  : { keyFile: CREDS_FILE, scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] };

const auth = new google.auth.GoogleAuth(authConfig);
app.use(express.static(__dirname));

// ─── Sheets reader (deduplicates headers, strips secrets) ────────────────────
async function getSheetData(range) {
  const cached = cache.get(range);
  if (cached) return cached;

  const sheets = google.sheets({ version: 'v4', auth });
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range,
    valueRenderOption: 'FORMATTED_VALUE',
  });

  const values = res.data.values || [];
  if (values.length < 2) { cache.set(range, []); return []; }

  const [rawHeaders, ...rows] = values;
  const seen = {};
  const headers = rawHeaders.map(h => {
    const k = h.trim();
    if (seen[k] !== undefined) { seen[k]++; return `${k}_${seen[k]}`; }
    seen[k] = 0; return k;
  });

  const data = rows.map(row => {
    const obj = Object.fromEntries(headers.map((h, i) => [h, row[i] ?? null]));
    // Never expose credentials
    delete obj.password; delete obj.steam_password; delete obj.imap_pass;
    return obj;
  });

  cache.set(range, data);
  return data;
}

async function getTabNames() {
  const cached = cache.get('__tabs__');
  if (cached) return cached;
  const sheets = google.sheets({ version: 'v4', auth });
  const meta = await sheets.spreadsheets.get({ spreadsheetId: SPREADSHEET_ID });
  const tabs = meta.data.sheets.map(s => s.properties.title);
  cache.set('__tabs__', tabs, 300);
  return tabs;
}

async function resolveTab(candidates) {
  const tabs = await getTabNames();
  for (const name of candidates) {
    const match = tabs.find(t => t.toLowerCase() === name.toLowerCase());
    if (match) return match;
  }
  return null;
}

// ─── /api/meta ────────────────────────────────────────────────────────────────
app.get('/api/meta', async (req, res) => {
  try { res.json({ tabs: await getTabNames() }); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── /api/data ────────────────────────────────────────────────────────────────
app.get('/api/data', async (req, res) => {
  try {
    const [ordersTab, custTab, kickTab, promoTab] = await Promise.all([
      resolveTab(['ORDERS', 'Orders', 'orders']),
      resolveTab(['CUSTOMERS', 'Customers', 'customers']),
      resolveTab(['KICK_LOG', 'kick_log']),
      resolveTab(['PROMOS', 'Promos', 'promos']),
    ]);

    const [orders, customers, kicks, promos] = await Promise.all([
      ordersTab ? getSheetData(`${ordersTab}!A:Z`) : Promise.resolve([]),
      custTab   ? getSheetData(`${custTab}!A:Z`)   : Promise.resolve([]),
      kickTab   ? getSheetData(`${kickTab}!A:Z`)   : Promise.resolve([]),
      promoTab  ? getSheetData(`${promoTab}!A:Z`)  : Promise.resolve([]),
    ]);

    const num = v => parseFloat(v) || 0;

    // ── BUG 7 FIX: filter "is_admin" string leaking as customer_id ────────────
    const finished = orders.filter(o => {
      const s = (o.status || '').toLowerCase();
      const validStatus = s === 'finished' || s === 'completed' || s === 'done' || s === '';
      const validCustId = o.customer_id && o.customer_id !== 'is_admin';
      return validStatus && validCustId;
    });
    const pending = orders.filter(o => {
      const s = (o.status || '').toLowerCase();
      return s === 'pending_payment' || s === 'pending';
    });

    // ── Revenue: paid_amount only ─────────────────────────────────────────────
    const totalRevenue   = finished.reduce((s, o) => s + num(o.paid_amount), 0);
    const totalListPrice = finished.reduce((s, o) => s + num(o.price), 0);
    const totalHours     = finished.reduce((s, o) => s + num(o.hours), 0);

    // ── BUG 5 FIX: actual foregone revenue = price − paid_amount (not discount col)
    // The discount col contains promo face value which can exceed the order price.
    // Real cost = money we would have received minus what we actually received.
    const totalForgoneRevenue = finished.reduce(
      (s, o) => s + Math.max(0, num(o.price) - num(o.paid_amount)), 0
    );

    // ── Promo / paid split ────────────────────────────────────────────────────
    const hasPromo    = o => o.promo_code && String(o.promo_code).trim() !== '';
    const promoOrders = finished.filter(hasPromo);
    const paidOrders  = finished.filter(o => !hasPromo(o));
    const revenueFromPaid  = paidOrders.reduce((s, o) => s + num(o.paid_amount), 0);
    const revenueFromPromo = promoOrders.reduce((s, o) => s + num(o.paid_amount), 0);

    // ── Customers ────────────────────────────────────────────────────────────
    const realCustomers = customers.filter(
      c => !c.is_admin || c.is_admin === '' || c.is_admin === '0' || c.is_admin === 'false'
    );
    const validCustIdSet = new Set(realCustomers.map(c => c.id).filter(Boolean));

    // ── BUG 6 FIX: only count IDs that exist in CUSTOMERS sheet as "active" ──
    const activeIds  = new Set(
      finished.map(o => o.customer_id).filter(id => id && validCustIdSet.has(id))
    );
    const neverOrdered = realCustomers.filter(c => c.id && !activeIds.has(c.id)).length;

    // ── Per-customer stats (skip orphan IDs) ──────────────────────────────────
    const custOrders = {}, custRevenue = {}, custHours = {};
    finished.forEach(o => {
      const id = o.customer_id;
      if (!id || !validCustIdSet.has(id)) return;
      custOrders[id]  = (custOrders[id]  || 0) + 1;
      custRevenue[id] = (custRevenue[id] || 0) + num(o.paid_amount);
      custHours[id]   = (custHours[id]   || 0) + num(o.hours);
    });
    const custNameMap = {};
    realCustomers.forEach(c => { if (c.id) custNameMap[c.id] = c.name || c.id; });

    const allStats = Object.keys(custOrders).map(id => ({
      name:    custNameMap[id] || id,
      orders:  custOrders[id],
      revenue: custRevenue[id],
      hours:   custHours[id] || 0,
    }));
    const topByOrders  = [...allStats].sort((a, b) => b.orders  - a.orders).slice(0, 10);
    const topByRevenue = [...allStats].sort((a, b) => b.revenue - a.revenue).slice(0, 10);

    // ── Monthly breakdown — BUG 4 FIX: slice key from raw ISO string ─────────
    // new Date(ts).getFullYear() etc. converts to server UTC (Railway = UTC),
    // which shifts Tashkent +05:00 timestamps back 5 hours and can cross midnight.
    // Slicing "YYYY-MM" directly from the raw string is always correct.
    const monthly = {};
    finished.forEach(o => {
      if (!o.created_at || o.created_at.length < 7) return;
      const key = o.created_at.slice(0, 7); // "2026-05"
      if (!monthly[key]) monthly[key] = { orders: 0, revenue: 0, hours: 0, promo: 0, paid: 0 };
      monthly[key].orders++;
      monthly[key].revenue += num(o.paid_amount);
      monthly[key].hours   += num(o.hours);
      if (hasPromo(o)) monthly[key].promo++;
      else             monthly[key].paid++;
    });

    // ── Signups by month (same fix) ───────────────────────────────────────────
    const signupsByMonth = {};
    realCustomers.forEach(c => {
      if (!c.created_at || c.created_at.length < 7) return;
      const key = c.created_at.slice(0, 7);
      signupsByMonth[key] = (signupsByMonth[key] || 0) + 1;
    });

    // ── Sort months ───────────────────────────────────────────────────────────
    const sortedMonths = Object.entries(monthly).sort(([a], [b]) => a.localeCompare(b));

    // ── BUG 2 FIX: revenue growth uses last COMPLETE month, not partial current
    const nowKey      = new Date().toISOString().slice(0, 7); // "2026-06"
    const fullMonths  = sortedMonths.filter(([k]) => k < nowKey);
    const firstRev    = fullMonths.length ? fullMonths[0][1].revenue : 1;
    const lastFullRev = fullMonths.length ? fullMonths[fullMonths.length - 1][1].revenue : 1;
    const peakRev     = fullMonths.length ? Math.max(...fullMonths.map(([, d]) => d.revenue)) : 1;
    // Growth from first to last full month; also expose peak-month growth (e.g. 14×)
    const revenueGrowthLastFull = firstRev > 0 ? parseFloat((lastFullRev / firstRev).toFixed(1)) : 0;
    const revenueGrowthPeak     = firstRev > 0 ? parseFloat((peakRev / firstRev).toFixed(1)) : 0;
    const lastFullMonth = fullMonths.length ? fullMonths[fullMonths.length - 1][0] : null;

    // ── BUG 1 FIX: per-club baseline from actual full-month history ───────────
    // Historical baseline: ~2 clubs over the full months recorded
    const HIST_CLUBS = 2;
    const fullMonthCount      = fullMonths.length || 1;
    const ordersInFull        = fullMonths.reduce((s, [, d]) => s + d.orders, 0);
    const signupsInFull       = fullMonths.reduce((s, [k]) => s + (signupsByMonth[k] || 0), 0);
    const ordersPerClubPerMonth  = Math.round(ordersInFull  / fullMonthCount / HIST_CLUBS);
    const signupsPerClubPerMonth = Math.round(signupsInFull / fullMonthCount / HIST_CLUBS);

    // ── Account utilization ───────────────────────────────────────────────────
    const acctSessions = {}, acctRevenue = {};
    finished.forEach(o => {
      const a = o.account_id;
      if (!a) return;
      acctSessions[a] = (acctSessions[a] || 0) + 1;
      acctRevenue[a]  = (acctRevenue[a]  || 0) + num(o.paid_amount);
    });
    const accountStats = Object.entries(acctSessions)
      .map(([name, sessions]) => ({ name, sessions, revenue: acctRevenue[name] || 0 }))
      .sort((a, b) => b.sessions - a.sessions);

    // ── Frequency distribution ────────────────────────────────────────────────
    const freq = { 0: 0, 1: 0, '2-4': 0, '5-9': 0, '10+': 0 };
    realCustomers.forEach(c => {
      const n = c.id ? (custOrders[c.id] || 0) : 0;
      if      (n === 0) freq[0]++;
      else if (n === 1) freq[1]++;
      else if (n <= 4)  freq['2-4']++;
      else if (n <= 9)  freq['5-9']++;
      else              freq['10+']++;
    });

    // ── Kick reliability ──────────────────────────────────────────────────────
    const kickSuccess  = kicks.filter(k => k.result === 'success').length;
    const kickFail     = kicks.length - kickSuccess;
    const kickByReason = {};
    kicks.filter(k => k.result !== 'success').forEach(k => {
      const r = k.reason_code || 'UNKNOWN';
      kickByReason[r] = (kickByReason[r] || 0) + 1;
    });
    const kickAcctSuccess = {}, kickAcctTotal = {};
    kicks.forEach(k => {
      const a = k.account_id;
      if (!a) return;
      kickAcctTotal[a] = (kickAcctTotal[a] || 0) + 1;
      if (k.result === 'success') kickAcctSuccess[a] = (kickAcctSuccess[a] || 0) + 1;
    });
    const accountReliability = Object.entries(kickAcctTotal)
      .map(([name, total]) => ({
        name, total,
        success:  kickAcctSuccess[name] || 0,
        failRate: Math.round((1 - (kickAcctSuccess[name] || 0) / total) * 100),
      }))
      .sort((a, b) => b.failRate - a.failRate)
      .slice(0, 10);

    // ── Promo stats ───────────────────────────────────────────────────────────
    const promoStats = promos.map(p => ({
      code:     p.code,
      type:     p.type,
      value:    num(p.value),
      used:     num(p.used_count),
      maxUses:  num(p.max_uses),
      usagePct: p.max_uses ? Math.round(num(p.used_count) / num(p.max_uses) * 100) : 0,
    }));

    // ── BUG 4 FIX: hour distribution in Tashkent local time ──────────────────
    // Slice HH directly from the raw ISO string "2026-05-01T22:30:00+05:00"
    //                                                        ↑↑ = index 11-12
    const hourDist = Array(24).fill(0);
    finished.forEach(o => {
      if (!o.created_at || o.created_at.length < 13) return;
      const h = parseInt(o.created_at.slice(11, 13), 10);
      if (!isNaN(h) && h >= 0 && h < 24) hourDist[h]++;
    });
    const peakHour = hourDist.indexOf(Math.max(...hourDist));

    // ── Day-of-week distribution ──────────────────────────────────────────────
    // Use noon of the date part to avoid any DST/tz boundary shift on day rollover
    const dowDist = Array(7).fill(0);
    finished.forEach(o => {
      if (!o.created_at || o.created_at.length < 10) return;
      try { dowDist[new Date(o.created_at.slice(0, 10) + 'T12:00:00').getDay()]++; } catch {}
    });
    const peakDow = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dowDist.indexOf(Math.max(...dowDist))];

    // ── BUG 3 FIX: forecast baseline is last FULL month's revenue ────────────
    const forecastBase = lastFullRev; // used by frontend to seed projections

    // ── CURRENT-MONTH PROJECTIONS ─────────────────────────────────────────────
    // Project where the current (partial) month will finish. Method: a
    // day-of-week-weighted run-rate (weekends are busier, so elapsed "share of
    // month" is weighted by historical DOW activity), blended with the last full
    // month as an anchor early in the month when the run-rate is still noisy.
    const nowUtc   = new Date();
    const tash     = new Date(nowUtc.getTime() + 5 * 3600 * 1000); // Tashkent wall-clock via UTC getters
    const curYear  = tash.getUTCFullYear();
    const curMonth = tash.getUTCMonth();            // 0-based
    const curDay   = tash.getUTCDate();
    const curHour  = tash.getUTCHours();
    const curMonthKey = `${curYear}-${String(curMonth + 1).padStart(2, '0')}`;
    const daysInMonth = new Date(Date.UTC(curYear, curMonth + 1, 0)).getUTCDate();

    // Day-of-week weights from historical activity (fallback to uniform)
    const dowTotalAll = dowDist.reduce((a, b) => a + b, 0) || 7;
    const dowWeight   = dowDist.map(x => (x / dowTotalAll) || (1 / 7));
    let elapsedWeight = 0, totalWeight = 0;
    for (let dd = 1; dd <= daysInMonth; dd++) {
      const wd = new Date(Date.UTC(curYear, curMonth, dd, 12)).getUTCDay();
      const w  = dowWeight[wd] || (1 / 7);
      totalWeight += w;
      if (dd < curDay)        elapsedWeight += w;
      else if (dd === curDay) elapsedWeight += w * Math.min(1, curHour / 24);
    }
    const elapsedFrac = totalWeight > 0 ? Math.min(1, elapsedWeight / totalWeight)
                                        : Math.min(1, curDay / daysInMonth);

    // Month-to-date actuals + last-full-month anchors
    const cm              = monthly[curMonthKey] || { orders: 0, revenue: 0, hours: 0 };
    const mtdSignups      = signupsByMonth[curMonthKey] || 0;
    const lastFullData    = fullMonths.length ? fullMonths[fullMonths.length - 1][1] : { orders: 0, revenue: 0, hours: 0 };
    const lastFullSignups = lastFullMonth ? (signupsByMonth[lastFullMonth] || 0) : 0;

    const blendW = Math.max(0, Math.min(1, elapsedFrac / 0.5)); // trust run-rate fully past ~half month
    const pctOf  = (proj, base) => base > 0 ? Math.round((proj / base - 1) * 100) : 0;
    const mkProj = (mtd, lastFull) => {
      const runRate   = elapsedFrac > 0 ? mtd / elapsedFrac : lastFull;
      const projected = elapsedFrac < 0.02
        ? Math.round(lastFull)
        : Math.round(runRate * blendW + lastFull * (1 - blendW));
      return {
        mtd:           Math.round(mtd),
        projected,
        runRate:       Math.round(runRate),
        lastFull:      Math.round(lastFull),
        vsLastFullPct: pctOf(projected, lastFull),
      };
    };

    // Daily cumulative for the current month (drives the trajectory chart)
    const dailyOrders  = Array(daysInMonth).fill(0);
    const dailyRevenue = Array(daysInMonth).fill(0);
    finished.forEach(o => {
      if (!o.created_at || o.created_at.slice(0, 7) !== curMonthKey) return;
      const d = parseInt(o.created_at.slice(8, 10), 10);
      if (d >= 1 && d <= daysInMonth) { dailyOrders[d - 1]++; dailyRevenue[d - 1] += num(o.paid_amount); }
    });
    let cumO = 0, cumR = 0;
    const cumOrders  = dailyOrders.map(v => (cumO += v));
    const cumRevenue = dailyRevenue.map(v => (cumR += v));

    const projections = {
      monthKey:      curMonthKey,
      daysInMonth,
      dayOfMonth:    curDay,
      daysElapsed:   curDay,
      daysRemaining: Math.max(0, daysInMonth - curDay),
      elapsedFrac:   parseFloat(elapsedFrac.toFixed(3)),
      confidence:    Math.round(Math.min(1, elapsedFrac) * 100),
      lastFullMonth,
      orders:  mkProj(cm.orders,  lastFullData.orders),
      revenue: mkProj(cm.revenue, lastFullData.revenue),
      hours:   mkProj(cm.hours,   lastFullData.hours),
      signups: mkProj(mtdSignups, lastFullSignups),
      daily: { cumOrders, cumRevenue, actualDays: curDay },
    };

    // ── INTERACTIVE CALCULATOR DEFAULTS (seed the Forecast Builder) ───────────
    const distinctAccounts   = accountStats.length || 1;
    const avgSessionHours    = finished.length ? totalHours / finished.length : 1.5;
    const revenuePerHour     = totalHours > 0 ? totalRevenue / totalHours : 0;
    const sessionsPerAcctDay = ordersInFull / fullMonthCount / Math.max(1, distinctAccounts) / 30;
    const calc = {
      accounts:                 distinctAccounts,
      clubs:                    HIST_CLUBS,
      pricePerHour:             Math.round(revenuePerHour),
      avgSessionHours:          parseFloat(avgSessionHours.toFixed(2)),
      sessionsPerAccountPerDay: parseFloat(Math.max(0.1, sessionsPerAcctDay).toFixed(2)),
      ordersPerClubPerMonth,
      operatingDays:            30,
      avgPricePerOrder:         Math.round(finished.length ? totalRevenue / finished.length : 0),
      promoRate:                parseFloat((finished.length ? promoOrders.length / finished.length : 0).toFixed(2)),
    };

    res.json({
      fetchedAt: new Date().toISOString(),
      summary: {
        totalOrders:      finished.length,
        pendingOrders:    pending.length,
        totalRevenue,                   // paid_amount — CORRECT
        totalListPrice,                 // for reference only
        totalForgoneRevenue,            // BUG 5 FIX: real revenue foregone
        totalHours,
        totalCustomers:   realCustomers.length,
        activeCustomers:  activeIds.size,
        neverOrdered,
        avgOrderValue:    finished.length ? totalRevenue / finished.length : 0,
        promoOrders:      promoOrders.length,
        paidOrders:       paidOrders.length,
        promoRate:        finished.length ? promoOrders.length / finished.length : 0,
        activationRate:   realCustomers.length ? activeIds.size / realCustomers.length : 0,
        paidOrderAvg:     paidOrders.length  ? revenueFromPaid  / paidOrders.length  : 0,
        promoOrderAvg:    promoOrders.length ? revenueFromPromo / promoOrders.length : 0,
        revenueFromPaid,
        revenueFromPromo,
        revenueGrowth:    revenueGrowthLastFull, // BUG 2 FIX: last full month vs first
        revenueGrowthPeak,                       // e.g. 14× (peak month vs first)
        lastFullMonth,
        forecastBase,                            // BUG 3 FIX: last full month revenue
        peakHour,                                // BUG 4 FIX: Tashkent local time
        peakDow,
        ordersPerClubPerMonth,                   // BUG 1 FIX: ~41, not 186
        signupsPerClubPerMonth,                  // BUG 1 FIX: ~21
      },
      monthly:     sortedMonths.map(([month, d]) => ({ month, ...d })),
      signups:     Object.entries(signupsByMonth).sort(([a], [b]) => a.localeCompare(b)).map(([month, count]) => ({ month, count })),
      topByOrders,
      topByRevenue,
      accounts:    accountStats,
      reliability: accountReliability,
      freqBuckets: [
        { label: 'Never ordered', value: freq[0]     },
        { label: '1 order',       value: freq[1]     },
        { label: '2–4 orders',    value: freq['2-4'] },
        { label: '5–9 orders',    value: freq['5-9'] },
        { label: '10+ orders',    value: freq['10+'] },
      ],
      promoStats,
      kickStats: {
        total:       kicks.length,
        success:     kickSuccess,
        fail:        kickFail,
        successRate: kicks.length ? Math.round(kickSuccess / kicks.length * 100) : 0,
        byReason:    kickByReason,
      },
      hourDist,
      dowDist,
      projections,
      calc,
    });

  } catch (e) {
    console.error('[/api/data]', e.message);
    res.status(500).json({ error: e.message });
  }
});

// ─── /api/refresh ─────────────────────────────────────────────────────────────
app.post('/api/refresh', (req, res) => {
  cache.flushAll();
  res.json({ ok: true });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`BlazeRent Admin API → http://localhost:${PORT}`));
