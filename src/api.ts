import { Product, Rental, User, Client, Transaction, AdminAccount, PromoCode } from './types';
import { PRODUCTS, MOCK_CLIENTS } from './constants';

const TOKEN_KEY = 'blazerent_token';
let _authPending: Promise<void> | null = null;

function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
  _authPending = null;
}

async function ensureAuth(): Promise<void> {
  if (getToken()) return;
  if (_authPending) return _authPending;

  const initData = (window as any).Telegram?.WebApp?.initData;
  if (!initData) return;

  _authPending = fetch('/api/auth/telegram', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ init_data: initData }),
  })
    .then(async (res) => {
      if (!res.ok) return;
      const data = await res.json();
      if (data?.access_token) {
        localStorage.setItem(TOKEN_KEY, data.access_token);
      }
    })
    .catch(() => {})
    .finally(() => {
      _authPending = null;
    });

  return _authPending;
}

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  await ensureAuth();
  const token = getToken();
  const res = await fetch(`/api${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers ?? {}),
    },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`API ${res.status} ${path}: ${text}`);
  }
  if (res.status === 204) return undefined as unknown as T;
  return res.json() as Promise<T>;
}

const get  = <T>(path: string) => apiFetch<T>(path);
const post = <T>(path: string, body?: unknown) =>
  apiFetch<T>(path, { method: 'POST', body: body != null ? JSON.stringify(body) : undefined });

// ── Backend response types ─────────────────────────────────────────────────

/** Shape returned by GET /api/auth/me */
export interface ApiUser {
  id: string;
  name: string;
  phone: string;
  balance: number;
  tier: 'bronze' | 'silver' | 'gold';
  language: string;
  tg_chat_id: string | null;
  is_admin: boolean;
  created_at: string | null;
  referral_code: string;
}

/** Shape returned by GET /api/catalog */
export interface ApiGameCatalog {
  id: string;
  name: string;
  mode: string;
  description: string;
  descriptionUz: string;
  pricePerHour: number;
  hasCover: boolean;
  availableCount: number;
}

/** Shape returned by GET /api/admin/accounts */
export interface ApiSteamAccount {
  id: string;
  catalogId: string | null;
  game: string;
  mode: string;
  login: string;
  password: string;
  email: string;
  imapHost: string;
  imapPort: number;
  imapUser: string;
  imapPass: string;
  /** Frontend status values as returned by backend */
  status: 'free' | 'reserved' | 'rented' | 'kick_error' | 'error' | 'inactive';
  price: number;
  note: string;
  kickRequestedAt: string | null;
  clubId: string | null;
  clubAssignedAt: string | null;
  sessions: number;
  revenue: number;
  reliability: number;
  lastError: any | null;
  liveSession: any | null;
  reservation: any | null;
}

/** Shape returned by GET /api/rent/orders */
export interface ApiOrder {
  id: string;
  status: 'pending_payment' | 'active' | 'completed' | 'expired' | 'cancelled';
  hours: number;
  amount: number;
  currency: string;
  game: string;
  mode: string;
  price_per_hour: number;
  login: string;
  password: string;
  guard_code: string | null;
  started_at: string;
  ends_at: string;
  created_at: string;
  promo_code: string | null;
  discount: number;
}

/** Shape returned by GET /api/wallet/transactions */
export interface ApiWalletTransaction {
  id: string;
  type: 'topup' | 'rental' | 'refund' | 'compensation' | 'bonus' | 'referral' | 'promo' | 'cashback';
  title: string;
  note: string;
  amount: number;
  balance_before: number;
  balance_after: number;
  date: string;
  order_ref: string | null;
  order_game: string | null;
  order_mode: string | null;
  order_hours: number | null;
  promo_code: string | null;
  status: 'done' | 'pending' | 'failed';
}

/** Shape returned by GET /api/admin/clients */
export interface ApiClient {
  id: string;
  tg_id: string | null;
  username: string | null;
  name: string;
  phone: string;
  lang: string;
  registered_at: string;
  last_active_at: string;
  ref_source: string | null;
  balance: number;
  ltv: number;
  orders_count: number;
  avg_check: number;
  flags: { vip: boolean; blocked: boolean; risk: boolean };
  is_new: boolean;
  active_week: boolean;
  inactive_week: boolean;
}

/** Shape returned by GET /api/admin/promos */
export interface ApiPromo {
  code: string;
  type: 'percent' | 'flat' | 'free_hours';
  value: string;
  max_uses: number;
  used_count: number;
  max_uses_per_user: number;
  expires_at: string | null;
  is_paused: boolean;
  note: string | null;
  created_at: string;
}

/** Shape returned by GET /api/admin/clubs */
export interface ApiClub {
  id: string;
  name: string;
  contact_name: string | null;
  contact_phone: string | null;
  commission_type: 'referral_percent' | 'account_percent';
  commission_value: string;
  status: 'active' | 'inactive';
  deleted_at: string | null;
  created_at: string;
}

/** Shape returned by GET /api/admin/stats */
export interface ApiStats {
  orders_total: number;
  revenue: number;
  cash_in: number;
  avg_check: number;
  liabilities: number;
  clients_total: number;
  clients_vip: number;
  clients_blocked: number;
  accounts_total: number;
  accounts_free: number;
  accounts_rented: number;
  clubs_total: number;
}

// ── API methods ────────────────────────────────────────────────────────────

export const api = {
  getMe:             () => get<ApiUser>('/auth/me'),
  getCatalog:        () => get<ApiGameCatalog[]>('/catalog'),
  getMyOrders:       () => get<ApiOrder[]>('/rent/orders'),
  getMyTransactions: (limit = 100) => get<ApiWalletTransaction[]>(`/wallet/transactions?limit=${limit}`),

  // Admin endpoints
  getUsers:     (params?: { page?: number; limit?: number }) => {
    const q = new URLSearchParams();
    if (params?.page)  q.set('page',  String(params.page));
    if (params?.limit) q.set('limit', String(params.limit));
    return get<ApiClient[]>(`/admin/clients${q.size ? '?' + q : ''}`);
  },
  blockUser:   (id: string) => post<void>(`/admin/clients/${id}/flags`, { is_blocked: true }),
  unblockUser: (id: string) => post<void>(`/admin/clients/${id}/flags`, { is_blocked: false }),

  getAccounts: (params?: { status?: string; club_id?: string }) => {
    const q = new URLSearchParams();
    if (params?.status)  q.set('status',  params.status);
    if (params?.club_id) q.set('club_id', params.club_id);
    return get<ApiSteamAccount[]>(`/admin/accounts${q.size ? '?' + q : ''}`);
  },

  getOrders:        () => get<ApiOrder[]>('/rent/orders'),
  getTransactions:  () => get<any[]>('/admin/finance/transactions'),
  getPromos:        () => get<ApiPromo[]>('/admin/promos'),
  getClubs:         () => get<ApiClub[]>('/admin/clubs'),
  getStats:         () => get<ApiStats>('/admin/stats'),

  cancelOrder: (id: string) => post<void>(`/rent/orders/${id}/end`),
};

// ── Type mappers: backend → frontend ──────────────────────────────────────

const TIER_MAP = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold' } as const;

const ACCOUNT_STATUS_MAP: Record<ApiSteamAccount['status'], AdminAccount['status']> = {
  free:       'available',
  reserved:   'rented',
  rented:     'rented',
  kick_error: 'cooldown',
  error:      'blocked',
  inactive:   'blocked',
};

const ORDER_STATUS_MAP: Record<ApiOrder['status'], Rental['status']> = {
  pending_payment: 'active',
  active:          'active',
  completed:       'expired',
  expired:         'expired',
  cancelled:       'terminated',
};

const TX_TYPE_MAP: Record<ApiWalletTransaction['type'], Transaction['type']> = {
  topup:       'topup',
  rental:      'rent',
  refund:      'refund',
  compensation: 'adjustment',
  bonus:       'bonus',
  referral:    'bonus',
  promo:       'bonus',
  cashback:    'bonus',
};

const TX_STATUS_MAP: Record<ApiWalletTransaction['status'], Transaction['status']> = {
  done:    'success',
  pending: 'pending',
  failed:  'rejected',
};

function normLang(l: unknown): User['language'] {
  return (['en', 'ru', 'uz'].includes(l as string) ? l : 'ru') as User['language'];
}

export function mapApiUserToUser(u: ApiUser): User {
  return {
    id:       u.id,
    name:     u.name,
    balance:  u.balance,
    role:     u.is_admin ? 'admin' : 'user',
    language: normLang(u.language),
    notifications: { started: true, expiring: true, expired: true },
    favDuration:   2,
    totalSpent:    0,
    totalRentedHours: 0,
    loyalty: {
      tier:           TIER_MAP[u.tier] ?? 'Bronze',
      points:         0,
      nextTierPoints: 5000,
    },
    referral: {
      code:         u.referral_code ?? '',
      invitedCount: 0,
      earnings:     0,
    },
    stats: {
      avgSession:     0,
      longestSession: 0,
      mostActiveDay:  '—',
    },
    partnerStatus: 'none',
  };
}

export function mapApiUserToClient(u: ApiUser): Client {
  const base = mapApiUserToUser(u);
  return {
    ...base,
    email:          u.phone,
    phone:          u.phone,
    registeredAt:   u.created_at ? new Date(u.created_at).getTime() : Date.now(),
    status:         'active',
    riskScore:      10,
    bonusesReceived: 0,
    lastActiveAt:   Date.now(),
    referralSource: '—',
    ltv:            u.balance,
    failedPayments: 0,
    notes:          '',
    type:           'User',
  };
}

export function mapApiClientToClient(u: ApiClient): Client {
  return {
    id:       u.id,
    name:     u.username ? `@${u.username}` : u.name,
    balance:  u.balance,
    role:     'user',
    language: normLang(u.lang),
    notifications: { started: true, expiring: true, expired: true },
    favDuration:   2,
    totalSpent:    u.ltv - u.balance,
    totalRentedHours: 0,
    loyalty: { tier: 'Bronze', points: 0, nextTierPoints: 5000 },
    referral: { code: '', invitedCount: 0, earnings: 0 },
    stats: { avgSession: 0, longestSession: 0, mostActiveDay: '—' },
    partnerStatus: 'none',
    email:          u.phone,
    phone:          u.phone,
    registeredAt:   Date.now(),
    status:         u.flags.blocked ? 'banned' : 'active',
    riskScore:      u.flags.risk ? 75 : 10,
    bonusesReceived: 0,
    lastActiveAt:   Date.now(),
    referralSource: u.ref_source ?? '—',
    ltv:            u.ltv,
    failedPayments: 0,
    notes:          '',
    type:           'User',
  };
}

export function mapCatalogToProduct(c: ApiGameCatalog): Product {
  return {
    id:              c.id,
    name:            c.name,
    description:     c.description || c.mode,
    benefits:        [c.mode, 'Platform Verified', 'Steam Ready'].filter(Boolean) as string[],
    price:           c.pricePerHour,
    icon:            c.hasCover ? `/api/catalog/${c.id}/cover` : `https://picsum.photos/seed/${c.id}/200/200`,
    stock:           c.availableCount,
    durationOptions: [1, 2, 3, 5],
    trustFactor:     'Medium',
    matches:         0,
  };
}

export function mapAccountToAdminAccount(a: ApiSteamAccount): AdminAccount {
  return {
    id:           a.id,
    login:        a.login,
    pass:         '',
    guardSecret:  '',
    status:       ACCOUNT_STATUS_MAP[a.status] ?? 'blocked',
    trust:        a.reliability >= 80 ? 'High' : a.reliability >= 50 ? 'Medium' : 'Low',
    usageHours:   0,
    pricePerHour: a.price,
    notes:        a.note || '',
    healthScore:  a.reliability,
    riskLevel:    a.reliability >= 80 ? 'Low' : a.reliability >= 50 ? 'Medium' : 'High',
    ownerType:    a.clubId ? 'Partner' : 'Platform',
    ownerId:      a.clubId ?? undefined,
    totalRevenue: a.revenue,
    avgRentTime:  0,
  };
}

export function mapOrderToRental(o: ApiOrder): Rental {
  return {
    id:          o.id,
    productId:   o.id,
    productName: `${o.game} — ${o.mode}`,
    icon:        `https://picsum.photos/seed/${o.id}/200/200`,
    startTime:   o.started_at ? new Date(o.started_at).getTime() : Date.now(),
    endTime:     o.ends_at    ? new Date(o.ends_at).getTime()    : Date.now() + o.hours * 3_600_000,
    status:      ORDER_STATUS_MAP[o.status],
    credentials: o.login
      ? { login: o.login, pass: o.password, guardCode: o.guard_code ?? undefined }
      : undefined,
    accessLogs: [],
    ownerType:  'Platform',
  };
}

export function mapApiTransaction(t: ApiWalletTransaction): Transaction {
  return {
    id:          t.id,
    amount:      t.amount,
    type:        TX_TYPE_MAP[t.type] ?? 'bonus',
    date:        t.date ? new Date(t.date).getTime() : Date.now(),
    status:      TX_STATUS_MAP[t.status],
    userName:    '',
    referenceId: t.order_ref ?? undefined,
    note:        t.note || undefined,
  };
}

export function mapApiPromo(p: ApiPromo): PromoCode {
  const expired = p.expires_at ? new Date(p.expires_at) < new Date() : false;
  return {
    id:           p.code,
    code:         p.code,
    discount:     p.type === 'percent'    ? parseFloat(p.value) : 0,
    bonusMinutes: p.type === 'free_hours' ? parseFloat(p.value) * 60 : 0,
    usageCount:   p.used_count,
    maxUsage:     p.max_uses,
    expiry:       p.expires_at ? new Date(p.expires_at).getTime() : Date.now() + 86400000 * 365,
    status:       p.is_paused || expired ? 'expired' : 'active',
  };
}

// ── Fallback helpers ───────────────────────────────────────────────────────
// Used when the API is unavailable to keep the UI functional in development.

export const fallback = {
  products:     (): Product[]      => PRODUCTS,
  clients:      (): Client[]       => MOCK_CLIENTS.map(c => ({ ...c, type: c.partnerStatus !== 'none' ? 'Partner' : 'User' }) as Client),
  rentals:      (): Rental[]       => [],
  transactions: (): Transaction[]  => [],
  accounts:     (): AdminAccount[] => [],
  promos:       (): PromoCode[]    => [],
};
