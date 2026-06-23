import { Product, Rental, User, Client, Transaction, AdminAccount, PromoCode } from './types';
import { PRODUCTS, MOCK_CLIENTS } from './constants';

const API_BASE = '/api';

// ── Telegram WebApp auth header ────────────────────────────────────────────

function authHeaders(): HeadersInit {
  const tg = (window as any).Telegram?.WebApp;
  return tg?.initData ? { 'X-Telegram-Init-Data': tg.initData } : {};
}

// ── HTTP helpers ───────────────────────────────────────────────────────────

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...authHeaders(), ...options?.headers },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`API ${res.status} ${path}: ${text}`);
  }
  return res.json() as Promise<T>;
}

const get  = <T>(path: string) => apiFetch<T>(path);
const post = <T>(path: string, body?: unknown) =>
  apiFetch<T>(path, { method: 'POST', body: body != null ? JSON.stringify(body) : undefined });

// ── Backend response types (mirrors models.py) ─────────────────────────────

export interface ApiUser {
  id: string;
  tg_user_id: number | null;
  phone: string;
  name: string;
  balance: string;
  language: string;
  tier: 'bronze' | 'silver' | 'gold';
  role: 'client' | 'manager' | 'admin';
  is_vip: boolean;
  is_blocked: boolean;
  is_risk: boolean;
  tg_username: string | null;
  ref_source: string | null;
  referral_code: string | null;
  referred_by_id: string | null;
  referred_club_code: string | null;
  last_active_at: string | null;
  created_at: string;
}

export interface ApiGameCatalog {
  id: string;
  name: string;
  mode: string;
  description: string | null;
  description_uz: string | null;
  /** Stored as integer (UZS tiyin / cents). Divide by 100 for display. */
  price_per_hour: number;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export interface ApiSteamAccount {
  id: string;
  catalog_id: string | null;
  game: string | null;
  mode: string | null;
  steam_login: string;
  status: 'available' | 'reserved' | 'in_use' | 'cooldown' | 'blocked' | 'inactive';
  price_per_hour: number | null;
  note: string | null;
  total_orders_sum: string;
  first_order_date: string | null;
  kick_requested_at: string | null;
  last_order_id: string | null;
  club_id: string | null;
  created_at: string;
}

export interface ApiOrder {
  id: string;
  user_id: string;
  account_id: string;
  status: 'pending_payment' | 'active' | 'completed' | 'expired' | 'cancelled';
  hours: number;
  price: string;
  discount: string;
  paid_amount: string;
  currency: string;
  promo_code: string | null;
  steam_code: string | null;
  created_at: string;
  paid_at: string | null;
  start_at: string | null;
  end_at: string | null;
  early_end_notified: boolean;
  // joined fields the backend may include
  account_login?: string;
  user_name?: string;
}

export interface ApiTransaction {
  id: string;
  user_id: string;
  type: 'topup' | 'spend' | 'bonus' | 'refund' | 'adjustment';
  amount: string;
  order_id: string | null;
  status: 'pending' | 'done' | 'failed';
  note: string | null;
  created_at: string;
  // joined
  user_name?: string;
}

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

export interface ApiStats {
  active_orders: number;
  total_users: number;
  revenue_today: number;
  pending_complaints: number;
}

// ── API methods ────────────────────────────────────────────────────────────

export const api = {
  // Current user
  getMe: () => get<ApiUser>('/me'),

  // Game catalog (marketplace products)
  getCatalog: () => get<ApiGameCatalog[]>('/catalog'),

  // Steam accounts (admin inventory)
  getAccounts: (params?: { status?: string; club_id?: string }) => {
    const q = new URLSearchParams(params as Record<string, string> | undefined);
    return get<ApiSteamAccount[]>(`/accounts${q.size ? '?' + q : ''}`);
  },

  // Users / clients (admin)
  getUsers: (params?: { page?: number; limit?: number; role?: string }) => {
    const q = new URLSearchParams();
    if (params?.page)  q.set('page',  String(params.page));
    if (params?.limit) q.set('limit', String(params.limit));
    if (params?.role)  q.set('role',  params.role);
    return get<ApiUser[]>(`/users${q.size ? '?' + q : ''}`);
  },
  blockUser:   (id: string) => post<void>(`/users/${id}/block`),
  unblockUser: (id: string) => post<void>(`/users/${id}/unblock`),

  // Orders
  getOrders:   (params?: { status?: string; user_id?: string }) => {
    const q = new URLSearchParams(params as Record<string, string> | undefined);
    return get<ApiOrder[]>(`/orders${q.size ? '?' + q : ''}`);
  },
  getMyOrders: () => get<ApiOrder[]>('/orders/my'),
  createOrder: (body: { account_id: string; hours: number; promo_code?: string }) =>
    post<ApiOrder>('/orders', body),
  cancelOrder: (id: string) => post<void>(`/orders/${id}/cancel`),

  // Transactions
  getTransactions:   () => get<ApiTransaction[]>('/transactions'),
  getMyTransactions: () => get<ApiTransaction[]>('/transactions/my'),

  // Promos
  getPromos: () => get<ApiPromo[]>('/promos'),

  // Clubs / partners
  getClubs: () => get<ApiClub[]>('/clubs'),

  // Dashboard stats
  getStats: () => get<ApiStats>('/stats'),
};

// ── Type mappers: backend → frontend ──────────────────────────────────────

const TIER_MAP = {
  bronze: 'Bronze',
  silver: 'Silver',
  gold:   'Gold',
} as const;

const ACCOUNT_STATUS_MAP: Record<ApiSteamAccount['status'], AdminAccount['status']> = {
  available: 'available',
  reserved:  'rented',
  in_use:    'rented',
  cooldown:  'cooldown',
  blocked:   'blocked',
  inactive:  'blocked',
};

const ORDER_STATUS_MAP: Record<ApiOrder['status'], Rental['status']> = {
  pending_payment: 'active',
  active:          'active',
  completed:       'expired',
  expired:         'expired',
  cancelled:       'terminated',
};

const TX_TYPE_MAP: Record<ApiTransaction['type'], Transaction['type']> = {
  topup:      'topup',
  spend:      'rent',
  bonus:      'bonus',
  refund:     'refund',
  adjustment: 'adjustment',
};

const TX_STATUS_MAP: Record<ApiTransaction['status'], Transaction['status']> = {
  done:    'success',
  pending: 'pending',
  failed:  'rejected',
};

/** price_per_hour is stored as an integer (divide by 100 to get display value). */
function toCost(n: number | null | undefined): number {
  return n != null ? n / 100 : 0;
}

export function mapCatalogToProduct(c: ApiGameCatalog): Product {
  return {
    id:              c.id,
    name:            c.name,
    description:     c.description ?? c.mode,
    benefits:        [c.mode, 'Platform Verified', 'Steam Ready'].filter(Boolean) as string[],
    price:           toCost(c.price_per_hour),
    icon:            `https://picsum.photos/seed/${c.id}/200/200`,
    stock:           c.is_active ? 10 : 0,
    durationOptions: [1, 2, 3, 5],
    trustFactor:     'Medium',
    matches:         0,
  };
}

export function mapAccountToAdminAccount(a: ApiSteamAccount): AdminAccount {
  return {
    id:           a.id,
    login:        a.steam_login,
    pass:         '',           // credentials never returned from API
    guardSecret:  '',
    status:       ACCOUNT_STATUS_MAP[a.status],
    trust:        'Medium',
    usageHours:   0,
    pricePerHour: toCost(a.price_per_hour),
    notes:        a.note ?? '',
    healthScore:  80,
    riskLevel:    'Low',
    ownerType:    a.club_id ? 'Partner' : 'Platform',
    ownerId:      a.club_id ?? undefined,
    totalRevenue: parseFloat(a.total_orders_sum),
    avgRentTime:  0,
  };
}

export function mapOrderToRental(o: ApiOrder): Rental {
  return {
    id:          o.id,
    productId:   o.account_id,
    productName: o.account_login ?? o.account_id,
    icon:        `https://picsum.photos/seed/${o.account_id}/200/200`,
    startTime:   o.start_at ? new Date(o.start_at).getTime() : Date.now(),
    endTime:     o.end_at   ? new Date(o.end_at).getTime()   : Date.now() + o.hours * 3_600_000,
    status:      ORDER_STATUS_MAP[o.status],
    credentials: o.steam_code
      ? { login: o.account_login ?? '', pass: '', guardCode: o.steam_code }
      : undefined,
    accessLogs: [],
    ownerType:  'Platform',
  };
}

export function mapApiTransaction(t: ApiTransaction): Transaction {
  return {
    id:          t.id,
    amount:      parseFloat(t.amount),
    type:        TX_TYPE_MAP[t.type],
    date:        new Date(t.created_at).getTime(),
    status:      TX_STATUS_MAP[t.status],
    userName:    t.user_name ?? t.user_id,
    referenceId: t.order_id  ?? undefined,
    note:        t.note      ?? undefined,
  };
}

export function mapApiUserToUser(u: ApiUser): User {
  return {
    id:       u.id,
    name:     u.tg_username ? `@${u.tg_username}` : u.name,
    balance:  parseFloat(u.balance),
    role:     u.role === 'client' ? 'user' : 'admin',
    language: (['en', 'ru', 'uz'].includes(u.language) ? u.language : 'ru') as any,
    notifications: { started: true, expiring: true, expired: true },
    favDuration:   2,
    totalSpent:    0,
    totalRentedHours: 0,
    loyalty: {
      tier:           TIER_MAP[u.tier],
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
    partnerStats:  undefined,
  };
}

export function mapApiUserToClient(u: ApiUser): Client {
  const base = mapApiUserToUser(u);
  return {
    ...base,
    email:          u.phone,
    phone:          u.phone,
    registeredAt:   new Date(u.created_at).getTime(),
    status:         u.is_blocked ? 'banned' : 'active',
    riskScore:      u.is_risk ? 75 : 10,
    bonusesReceived: 0,
    lastActiveAt:   u.last_active_at ? new Date(u.last_active_at).getTime() : Date.now(),
    referralSource: u.ref_source ?? '—',
    ltv:            0,
    failedPayments: 0,
    notes:          '',
    type:           'User',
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

// ── Fallback helpers ──────────────────────────────────────────────────────
// Call these when the API is unavailable to keep the UI functional.

export const fallback = {
  products:     (): Product[]      => PRODUCTS,
  clients:      (): Client[]       => MOCK_CLIENTS.map(c => ({ ...c, type: c.partnerStatus !== 'none' ? 'Partner' : 'User' }) as Client),
  rentals:      (): Rental[]       => [],
  transactions: (): Transaction[]  => [],
  accounts:     (): AdminAccount[] => [],
  promos:       (): PromoCode[]    => [],
};
