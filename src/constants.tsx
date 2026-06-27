
import { Product, Language, Client, SystemLog, PromoCode } from './types';

export const PRODUCTS: Product[] = [
  {
    id: 'cs2-prime-std',
    name: 'CS2 Prime Standard',
    description: 'Verified Prime status. Optimized for casual competitive play.',
    benefits: ['Prime Verified', 'Safe Usage', 'Competitive Ready'],
    price: 0.45,
    icon: 'https://picsum.photos/seed/cs-std-1/200/200',
    stock: 15,
    durationOptions: [1, 2, 3, 5],
    trustFactor: 'Medium',
    matches: 25
  },
  {
    id: 'cs2-prime-high',
    name: 'CS2 High Trust',
    description: 'Aged account with clean history and high trust status.',
    benefits: ['High Trust Factor', '5+ Years Old', 'Global Elite Ready'],
    price: 0.75,
    icon: 'https://picsum.photos/seed/cs-high-1/200/200',
    stock: 8,
    durationOptions: [1, 3, 5, 12],
    trustFactor: 'High',
    matches: 340
  }
];

export const MOCK_CLIENTS: Client[] = Array.from({ length: 20 }, (_, i) => ({
  id: `USR-${1000 + i}`,
  name: i === 0 ? 'Blaze_Warrior' : `User_${Math.random().toString(36).substr(2, 6)}`,
  email: `user${1000 + i}@example.com`,
  balance: Math.floor(Math.random() * 200),
  role: 'user',
  language: 'en',
  notifications: { started: true, expiring: true, expired: true },
  favDuration: 2,
  totalSpent: Math.floor(Math.random() * 1000),
  totalRentedHours: Math.floor(Math.random() * 500),
  loyalty: {
    tier: i % 5 === 0 ? 'Elite' : i % 3 === 0 ? 'Gold' : 'Bronze',
    points: Math.floor(Math.random() * 5000),
    nextTierPoints: 5000
  },
  referral: {
    code: `REF-${1000 + i}`,
    invitedCount: Math.floor(Math.random() * 10),
    earnings: Math.floor(Math.random() * 50)
  },
  stats: {
    avgSession: parseFloat((Math.random() * 5).toFixed(1)),
    longestSession: Math.floor(Math.random() * 12),
    mostActiveDay: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][Math.floor(Math.random() * 7)]
  },
  phone: `+1 555 01${i.toString().padStart(2, '0')}`,
  registeredAt: Date.now() - Math.floor(Math.random() * 10000000000),
  status: i === 4 ? 'suspended' : i === 12 ? 'banned' : 'active',
  riskScore: i === 12 ? 95 : i === 4 ? 65 : Math.floor(Math.random() * 30),
  bonusesReceived: Math.floor(Math.random() * 50),
  lastActiveAt: Date.now() - Math.floor(Math.random() * 100000000),
  referralSource: i % 2 === 0 ? 'Google' : 'Telegram',
  ltv: Math.floor(Math.random() * 1500),
  failedPayments: i === 12 ? 5 : 0,
  notes: i === 12 ? 'Multiple chargeback attempts.' : '',
  partnerStatus: 'none',
  // Fixed error: Added missing type property required by Client interface
  type: 'User'
}));

export const MOCK_LOGS: SystemLog[] = Array.from({ length: 15 }, (_, i) => ({
  id: `LOG-${Date.now() - i}`,
  adminId: 'ADMIN-001',
  action: ['User Banned', 'Price Updated', 'System Pause', 'Refund Processed', 'Settings Changed'][Math.floor(Math.random() * 5)],
  target: `USR-${1000 + i}`,
  timestamp: Date.now() - Math.floor(Math.random() * 86400000 * 3),
  details: 'Manual override performed via Admin Console.',
  severity: i % 5 === 0 ? 'critical' : i % 3 === 0 ? 'warning' : 'info'
}));

export const MOCK_PROMOS: PromoCode[] = [
  { id: 'p1', code: 'WELCOME20', discount: 20, bonusMinutes: 0, usageCount: 145, maxUsage: 500, expiry: Date.now() + 864000000, status: 'active' },
  { id: 'p2', code: 'WEEKEND_WARRIOR', discount: 0, bonusMinutes: 30, usageCount: 42, maxUsage: 100, expiry: Date.now() + 43200000, status: 'active' }
];

export const TRANSLATIONS: Record<Language, any> = {
  en: {
    rent: 'Rent',
    myRentals: 'Rentals',
    wallet: 'Wallet',
    profile: 'Profile',
    balance: 'Credits',
    topUp: 'Top Up',
    confirm: 'Rent Now',
    trustFactor: 'Trust',
    matches: 'Matches',
    language: 'Lang',
    notifications: 'Alerts',
    support: 'Help',
    history: 'Log',
    admin: 'Admin',
    mode: 'Mode'
  },
  ru: {
    rent: 'Аренда',
    myRentals: 'Аккаунты',
    wallet: 'Кошелек',
    profile: 'Профиль',
    balance: 'Баланс',
    topUp: 'Пополнить',
    confirm: 'Арендовать',
    trustFactor: 'Доверие',
    matches: 'Матчи',
    language: 'Язык',
    notifications: 'Уведомления',
    support: 'Помощь',
    history: 'История',
    admin: 'Админ',
    mode: 'Режим'
  },
  uz: {
    rent: 'Ijara',
    myRentals: 'Ijaralarim',
    wallet: 'Hamyon',
    profile: 'Profil',
    balance: 'Balans',
    topUp: "To'ldirish",
    confirm: 'Tasdiqlash',
    trustFactor: 'Ishonch',
    matches: "O'yinlar",
    language: 'Til',
    notifications: 'Bildirishnomalar',
    support: 'Yordam',
    history: 'Tarix',
    admin: 'Admin',
    mode: 'Rejim'
  }
};
