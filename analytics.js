const NodeCache = require('node-cache');

// Raw query results are cached briefly so the dashboard can refresh without
// hammering Postgres. Call flushCache() (wired to POST /api/refresh) to clear.
const cache = new NodeCache({ stdTTL: 60 });

// Tashkent (+05:00) wall-clock is baked into created_at as a string so the
// date-slicing in computeAnalytics() is timezone-correct regardless of where
// the server runs.
const TASH_TS = (col) =>
  `to_char(${col} AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM-DD"T"HH24:MI:SS"+05:00"')`;

// ─── Data loader: Postgres → the shape computeAnalytics() expects ────────────
async function loadAll(pool) {
  const cached = cache.get('__pgdata__');
  if (cached) return cached;

  const [ordersR, customersR, kicksR, promosR] = await Promise.all([
    // ORDERS → orders. Map the new status vocabulary back to what the
    // analytics keys off: active/completed/expired count as realised revenue
    // ("completed"); pending_payment stays pending; cancelled is ignored.
    // Each order has a unique id, so every row is counted exactly once.
    pool.query(`
      SELECT
        CASE
          WHEN o.status IN ('active', 'completed', 'expired') THEN 'completed'
          WHEN o.status = 'pending_payment' THEN 'pending_payment'
          ELSE o.status::text
        END                       AS status,
        o.user_id                 AS customer_id,
        o.account_id              AS account_id,
        o.paid_amount             AS paid_amount,
        o.price                   AS price,
        o.hours                   AS hours,
        o.discount                AS discount,
        o.promo_code              AS promo_code,
        ${TASH_TS('o.created_at')} AS created_at
      FROM orders o
    `),

    // CUSTOMERS → users. is_admin is '' for real clients, '1' otherwise so the
    // realCustomers filter keeps working unchanged.
    pool.query(`
      SELECT
        u.id                      AS id,
        u.name                    AS name,
        CASE WHEN u.role = 'client' THEN '' ELSE '1' END AS is_admin,
        ${TASH_TS('u.created_at')} AS created_at
      FROM users u
    `),

    // KICK_LOG → kick_log
    pool.query(`
      SELECT
        k.result      AS result,
        k.reason_code AS reason_code,
        k.account_id  AS account_id
      FROM kick_log k
    `),

    // PROMOS → promos
    pool.query(`
      SELECT
        p.code                 AS code,
        p.type::text           AS type,
        p.value                AS value,
        p.used_count           AS used_count,
        p.max_uses             AS max_uses
      FROM promos p
    `),
  ]);

  const data = {
    orders:    ordersR.rows,
    customers: customersR.rows,
    kicks:     kicksR.rows,
    promos:    promosR.rows,
  };
  cache.set('__pgdata__', data);
  return data;
}

function flushCache() {
  cache.flushAll();
}

// ─── Analytics computation (pure function over the loaded rows) ──────────────
function computeAnalytics({ orders, customers, kicks, promos }) {
  const num = v => parseFloat(v) || 0;

  // ── filter "is_admin" string leaking as customer_id ──────────────────────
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

  // ── Revenue: paid_amount only ────────────────────────────────────────────
  const totalRevenue   = finished.reduce((s, o) => s + num(o.paid_amount), 0);
  const totalListPrice = finished.reduce((s, o) => s + num(o.price), 0);
  const totalHours     = finished.reduce((s, o) => s + num(o.hours), 0);

  // actual foregone revenue = price − paid_amount (not the discount column,
  // which holds promo face value that can exceed the order price)
  const totalForgoneRevenue = finished.reduce(
    (s, o) => s + Math.max(0, num(o.price) - num(o.paid_amount)), 0
  );

  // ── Promo / paid split ───────────────────────────────────────────────────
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

  // only count IDs that exist in the users table as "active"
  const activeIds = new Set(
    finished.map(o => o.customer_id).filter(id => id && validCustIdSet.has(id))
  );
  const neverOrdered = realCustomers.filter(c => c.id && !activeIds.has(c.id)).length;

  // ── Per-customer stats (skip orphan IDs) ─────────────────────────────────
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

  // ── Monthly breakdown — slice key from raw ISO string (tz-safe) ──────────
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

  // ── Signups by month (same slice) ────────────────────────────────────────
  const signupsByMonth = {};
  realCustomers.forEach(c => {
    if (!c.created_at || c.created_at.length < 7) return;
    const key = c.created_at.slice(0, 7);
    signupsByMonth[key] = (signupsByMonth[key] || 0) + 1;
  });

  // ── Sort months ──────────────────────────────────────────────────────────
  const sortedMonths = Object.entries(monthly).sort(([a], [b]) => a.localeCompare(b));

  // ── revenue growth uses last COMPLETE month, not the partial current one ──
  const nowKey      = new Date().toISOString().slice(0, 7); // "2026-06"
  const fullMonths  = sortedMonths.filter(([k]) => k < nowKey);
  const firstRev    = fullMonths.length ? fullMonths[0][1].revenue : 1;
  const lastFullRev = fullMonths.length ? fullMonths[fullMonths.length - 1][1].revenue : 1;
  const peakRev     = fullMonths.length ? Math.max(...fullMonths.map(([, d]) => d.revenue)) : 1;
  const revenueGrowthLastFull = firstRev > 0 ? parseFloat((lastFullRev / firstRev).toFixed(1)) : 0;
  const revenueGrowthPeak     = firstRev > 0 ? parseFloat((peakRev / firstRev).toFixed(1)) : 0;
  const lastFullMonth = fullMonths.length ? fullMonths[fullMonths.length - 1][0] : null;

  // ── per-club baseline from actual full-month history ─────────────────────
  const HIST_CLUBS = 2;
  const fullMonthCount      = fullMonths.length || 1;
  const ordersInFull        = fullMonths.reduce((s, [, d]) => s + d.orders, 0);
  const signupsInFull       = fullMonths.reduce((s, [k]) => s + (signupsByMonth[k] || 0), 0);
  const ordersPerClubPerMonth  = Math.round(ordersInFull  / fullMonthCount / HIST_CLUBS);
  const signupsPerClubPerMonth = Math.round(signupsInFull / fullMonthCount / HIST_CLUBS);

  // ── Account utilization ──────────────────────────────────────────────────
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

  // ── Frequency distribution ───────────────────────────────────────────────
  const freq = { 0: 0, 1: 0, '2-4': 0, '5-9': 0, '10+': 0 };
  realCustomers.forEach(c => {
    const n = c.id ? (custOrders[c.id] || 0) : 0;
    if      (n === 0) freq[0]++;
    else if (n === 1) freq[1]++;
    else if (n <= 4)  freq['2-4']++;
    else if (n <= 9)  freq['5-9']++;
    else              freq['10+']++;
  });

  // ── Kick reliability ─────────────────────────────────────────────────────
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

  // ── Promo stats ──────────────────────────────────────────────────────────
  const promoStats = promos.map(p => ({
    code:     p.code,
    type:     p.type,
    value:    num(p.value),
    used:     num(p.used_count),
    maxUses:  num(p.max_uses),
    usagePct: p.max_uses ? Math.round(num(p.used_count) / num(p.max_uses) * 100) : 0,
  }));

  // ── hour distribution in Tashkent local time (slice HH from raw string) ──
  const hourDist = Array(24).fill(0);
  finished.forEach(o => {
    if (!o.created_at || o.created_at.length < 13) return;
    const h = parseInt(o.created_at.slice(11, 13), 10);
    if (!isNaN(h) && h >= 0 && h < 24) hourDist[h]++;
  });
  const peakHour = hourDist.indexOf(Math.max(...hourDist));

  // ── Day-of-week distribution (noon of date to avoid tz rollover) ─────────
  const dowDist = Array(7).fill(0);
  finished.forEach(o => {
    if (!o.created_at || o.created_at.length < 10) return;
    try { dowDist[new Date(o.created_at.slice(0, 10) + 'T12:00:00').getDay()]++; } catch {}
  });
  const peakDow = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dowDist.indexOf(Math.max(...dowDist))];

  // ── forecast baseline is last FULL month's revenue ───────────────────────
  const forecastBase = lastFullRev;

  // ── CURRENT-MONTH PROJECTIONS ────────────────────────────────────────────
  const nowUtc   = new Date();
  const tash     = new Date(nowUtc.getTime() + 5 * 3600 * 1000); // Tashkent via UTC getters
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

  const blendW = Math.max(0, Math.min(1, elapsedFrac / 0.5)); // trust run-rate past ~half month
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

  // ── INTERACTIVE CALCULATOR DEFAULTS (seed the Forecast Builder) ──────────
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

  return {
    fetchedAt: new Date().toISOString(),
    summary: {
      totalOrders:      finished.length,
      pendingOrders:    pending.length,
      totalRevenue,
      totalListPrice,
      totalForgoneRevenue,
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
      revenueGrowth:    revenueGrowthLastFull,
      revenueGrowthPeak,
      lastFullMonth,
      forecastBase,
      peakHour,
      peakDow,
      ordersPerClubPerMonth,
      signupsPerClubPerMonth,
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
  };
}

module.exports = { loadAll, flushCache, computeAnalytics };
