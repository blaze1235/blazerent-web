
export type Language = 'en' | 'ru' | 'uz';
export type UserRole = 'user' | 'admin';
export type AppMode = 'user' | 'admin';
export type LoyaltyTier = 'Bronze' | 'Silver' | 'Gold' | 'Elite';
export type PartnerStatus = 'none' | 'pending' | 'approved' | 'declined';

export interface Product {
  id: string;
  name: string;
  description: string;
  benefits: string[];
  price: number; // default hourly rate
  icon: string;
  stock: number;
  durationOptions: number[];
  trustFactor: 'High' | 'Medium' | 'Low';
  matches: number;
}

export interface Rental {
  id: string;
  productId: string;
  productName: string;
  icon: string;
  startTime: number;
  endTime: number;
  status: 'active' | 'expired' | 'terminated';
  credentials?: {
    login: string;
    pass: string;
    guardCode?: string;
  };
  accessLogs?: number[]; // Timestamps of when credentials were viewed
  ownerType?: 'Platform' | 'Partner';
}

export interface PartnerStats {
  totalRevenue: number;
  pendingPayout: number;
  activeRentals: number;
  totalRentals: number;
  accountHealth: number;
  platformShare?: number;
  partnerShare?: number;
}

export interface User {
  id: string;
  name: string;
  avatarUrl?: string; // Add avatar URL
  bio?: string;       // Add bio
  balance: number;
  role: UserRole;
  language: Language;
  notifications: {
    started: boolean;
    expiring: boolean;
    expired: boolean;
  };
  favDuration: number;
  totalSpent: number;
  totalRentedHours: number;
  loyalty: {
    tier: LoyaltyTier;
    points: number;
    nextTierPoints: number;
  };
  referral: {
    code: string;
    invitedCount: number;
    earnings: number;
  };
  stats: {
    avgSession: number; // in hours
    longestSession: number;
    mostActiveDay: string;
  };
  partnerStatus: PartnerStatus;
  partnerStats?: PartnerStats;
  partnerRequestNote?: string; // Reason if declined
}

export interface Client extends User {
  email: string;
  phone?: string;
  registeredAt: number;
  status: 'active' | 'suspended' | 'banned';
  riskScore: number; // 0-100
  bonusesReceived: number;
  lastActiveAt: number;
  referralSource: string;
  ltv: number;
  failedPayments: number;
  notes: string;
  type: 'User' | 'Partner' | 'Both';
}

export interface Transaction {
  id: string;
  amount: number;
  type: 'topup' | 'rent' | 'bonus' | 'adjustment' | 'refund' | 'payout';
  date: number;
  status: 'success' | 'pending' | 'rejected';
  userName: string;
  referenceId?: string; // ID of rental or top-up request
  note?: string;
}

export interface AdminAccount {
  id: string;
  login: string;
  pass: string;
  guardSecret: string;
  status: 'available' | 'rented' | 'blocked' | 'cooldown';
  trust: 'High' | 'Medium' | 'Low';
  usageHours: number;
  pricePerHour: number;
  notes?: string;
  healthScore: number; // 0-100
  riskLevel: 'Low' | 'Medium' | 'High';
  ownerId?: string; // If null, platform owned. If set, partner owned.
  ownerType: 'Platform' | 'Partner';
  totalRevenue: number;
  avgRentTime: number;
}

export interface PartnerRequest {
  id: string;
  userId: string;
  userName: string;
  telegramId: string;
  accounts: { login: string; pass: string; price: number }[];
  status: PartnerStatus;
  submittedAt: number;
  notes?: string;
  declineReason?: string;
}

export interface SystemLog {
  id: string;
  adminId: string;
  action: string;
  target?: string;
  timestamp: number;
  details: string;
  severity: 'info' | 'warning' | 'critical';
}

export interface PromoCode {
  id: string;
  code: string;
  discount: number; // percentage
  bonusMinutes: number;
  usageCount: number;
  maxUsage: number;
  expiry: number;
  status: 'active' | 'expired';
}

export interface Feedback {
  id: string;
  userId: string;
  type: 'bug' | 'feedback';
  message: string;
  rating?: number;
  timestamp: number;
}

export type UserView = 'home' | 'marketplace' | 'my-rentals' | 'wallet' | 'profile' | 'detail' | 'success' | 'partner-apply' | 'partner-dashboard' | 'feedback';
export type AdminView = 'dashboard' | 'clients' | 'analytics' | 'accounts' | 'rentals' | 'finance' | 'operations' | 'settings' | 'profile' | 'partners';
