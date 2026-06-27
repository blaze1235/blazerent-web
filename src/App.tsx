import * as React from 'react';
import { useState, useMemo, useEffect } from 'react';
import { 
  Plus, Wallet, ChevronRight, CheckCircle2, Zap, Clock, Bitcoin, 
  Shield, Bell, LogOut, Target, Trophy, Copy, LayoutDashboard, 
  Users, Database, DollarSign, XCircle, CheckCircle, 
  History, ListFilter, AlertTriangle, Search, Globe, MoreHorizontal,
  ArrowUpRight, ArrowDownRight, Activity, Settings2, BarChart3,
  ExternalLink, Edit3, Trash2, Ban, Eye, EyeOff, ShieldCheck, Home, 
  Gamepad2, Star, Sparkles, RefreshCw, Filter, Download, ArrowRight,
  ShieldAlert, Info, TrendingUp, Lock, Terminal, Server, Signal,
  Share2, Gift, Crown, Rocket, Radio, Power, PauseCircle, PlayCircle,
  FileText, UserPlus, CreditCard, PieChart, AlertCircle, Key, Calendar,
  TrendingDown, FileBarChart, Printer, Mail, Handshake, ChevronDown,
  User as UserIcon, Send, Check, AlertOctagon, HelpCircle, MessageSquare
} from 'lucide-react';
import {
  Product, Rental, User, Language, Transaction,
  AdminAccount, AppMode, UserView, AdminView, Client, SystemLog, PromoCode, PartnerRequest, PartnerStatus
} from './types';
import { PRODUCTS, TRANSLATIONS, MOCK_CLIENTS, MOCK_LOGS, MOCK_PROMOS } from './constants';
import {
  api,
  fallback,
  mapCatalogToProduct,
  mapAccountToAdminAccount,
  mapOrderToRental,
  mapApiTransaction,
  mapApiUserToUser,
  mapApiUserToClient,
  mapApiClientToClient,
} from './api';
import Layout from './components/Layout';
import ProductCard from './components/ProductCard';
import ActiveRentalCard from './components/ActiveRentalCard';
import FeedbackView from './components/FeedbackView';
import UserProfileView from './components/UserProfileView';
import OnboardingFlow from './components/OnboardingFlow';

const App: React.FC = () => {
  // --- Core State ---
  const [appMode, setAppMode] = useState<AppMode>('user');
  const [userView, setUserView] = useState<UserView>('home');
  const [adminView, setAdminView] = useState<AdminView>('dashboard');
  
  // UI State: Drawers/Modals
  const [activeCredentialRental, setActiveCredentialRental] = useState<Rental | null>(null);
  const [activeTransactionDetail, setActiveTransactionDetail] = useState<Transaction | null>(null);
  const [activeClientDetail, setActiveClientDetail] = useState<Client | null>(null);
  const [activePartnerDetail, setActivePartnerDetail] = useState<Client | null>(null);
  
  // Admin Module States
  const [clients, setClients] = useState<Client[]>(MOCK_CLIENTS.map(c => ({...c, type: c.partnerStatus !== 'none' ? 'Partner' : 'User'})));
  const [logs, setLogs] = useState<SystemLog[]>(MOCK_LOGS);
  const [partnerRequests, setPartnerRequests] = useState<PartnerRequest[]>([
    { id: 'req_001', userId: 'USR-1002', userName: 'SniperElite', telegramId: '@sniper_cs', accounts: [{ login: 'test1', pass: 'pass1', price: 0.5 }], status: 'pending', submittedAt: Date.now() - 3600000 },
    { id: 'req_002', userId: 'USR-1005', userName: 'ProGamer99', telegramId: '@progamer99', accounts: [{ login: 'test2', pass: 'pass2', price: 0.6 }], status: 'pending', submittedAt: Date.now() - 7200000 }
  ]);
  const [partnerApplicationForm, setPartnerApplicationForm] = useState({
    telegramId: '',
    accounts: [{ login: '', pass: '', price: 0.45 }]
  });
  
  const [clientSearch, setClientSearch] = useState('');
  const [clientFilterType, setClientFilterType] = useState<'All' | 'User' | 'Partner'>('All');
  
  const [financeTab, setFinanceTab] = useState<'overview' | 'analytics' | 'transactions' | 'partners'>('overview');
  const [revenueInterval, setRevenueInterval] = useState<'hourly' | 'daily' | 'weekly'>('daily');

  // System Config State
  const [systemStatus, setSystemStatus] = useState({
    maintenance: false,
    registrations: true,
    newRentals: true,
    autoSecurity: true
  });

  const [products, setProducts] = useState<Product[]>(PRODUCTS);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedAccount, setSelectedAccount] = useState<AdminAccount | null>(null);
  const [selectedDuration, setSelectedDuration] = useState<number>(1);
  const [isLoading, setIsLoading] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    const hasCompleted = localStorage.getItem('blaze_onboarding_completed');
    if (!hasCompleted) {
      setShowOnboarding(true);
    }
  }, []);

  // ── Bootstrap: load user-facing data from the real backend ─────────────
  useEffect(() => {
    // Current user profile
    api.getMe()
      .then(u => setUser(mapApiUserToUser(u)))
      .catch(() => {}); // keep mock user on error

    // Marketplace products (game catalog)
    api.getCatalog()
      .then(data => setProducts(data.map(mapCatalogToProduct)))
      .catch(() => setProducts(fallback.products()));

    // User's active / past rentals
    api.getMyOrders()
      .then(data => setRentals(data.map(mapOrderToRental)))
      .catch(() => setRentals(fallback.rentals()));

    // User's transaction history
    api.getMyTransactions()
      .then(data => setTransactions(data.map(mapApiTransaction)))
      .catch(() => {}); // keep mock transactions on error
  }, []);

  // ── Admin data: reload whenever the operator switches to admin mode ───────
  useEffect(() => {
    if (appMode !== 'admin') return;

    api.getUsers()
      .then(data => setClients(data.map(u => ({ ...mapApiClientToClient(u), type: 'User' as const }))))
      .catch(() => setClients(fallback.clients()));

    api.getAccounts()
      .then(data => setAccounts(data.map(mapAccountToAdminAccount)))
      .catch(() => setAccounts(fallback.accounts()));

    // Refresh all orders for admin monitor view
    api.getOrders()
      .then(data => setRentals(data.map(mapOrderToRental)))
      .catch(() => {});

    // All transactions for finance panel
    api.getTransactions()
      .then(data => setTransactions(data.map(mapApiTransaction)))
      .catch(() => {});
  }, [appMode]);

  const handleOnboardingComplete = (updates?: Partial<User>) => {
    if (updates) {
      setUser(prev => ({ ...prev, ...updates }));
    }
    localStorage.setItem('blaze_onboarding_completed', 'true');
    setShowOnboarding(false);
  };

  const handleOnboardingDismiss = () => {
    localStorage.setItem('blaze_onboarding_completed', 'true');
    setShowOnboarding(false);
  };

  // --- Mock Databases ---
  const [user, setUser] = useState<User>({
    id: 'user_777',
    name: 'Blaze_Warrior',
    balance: 145.50,
    role: 'admin', 
    language: 'en',
    notifications: { started: true, expiring: true, expired: true },
    favDuration: 2,
    totalSpent: 1245.00,
    totalRentedHours: 340,
    loyalty: {
      tier: 'Gold',
      points: 3450,
      nextTierPoints: 5000
    },
    referral: {
      code: 'BLAZE-777',
      invitedCount: 12,
      earnings: 24.50
    },
    stats: {
      avgSession: 3.5,
      longestSession: 12,
      mostActiveDay: 'Friday'
    },
    partnerStatus: 'none',
    partnerStats: {
      totalRevenue: 0,
      pendingPayout: 0,
      activeRentals: 0, totalRentals: 0, accountHealth: 100
    }
  });

  const [rentals, setRentals] = useState<Rental[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([
    { id: 'tx_001', amount: 50.00, type: 'topup', date: Date.now() - 3600000, status: 'success', userName: 'Blaze_Warrior' },
    { id: 'tx_002', amount: 0.90, type: 'rent', date: Date.now() - 7200000, status: 'success', userName: 'Blaze_Warrior' },
    { id: 'tx_003', amount: 12.50, type: 'rent', date: Date.now() - 12000000, status: 'success', userName: 'Blaze_Warrior' },
    { id: 'tx_004', amount: 5.00, type: 'rent', date: Date.now() - 86400000, status: 'success', userName: 'Blaze_Warrior' }
  ]);
  
  const [accounts, setAccounts] = useState<AdminAccount[]>(
    Array.from({ length: 25 }, (_, i) => ({
      id: `BLZ-${100 + i}`,
      login: `cs2_prime_${i + 1}`,
      pass: `pass_${Math.random().toString(36).substr(2, 5)}`,
      guardSecret: `GUA${100 + i}`,
      status: i < 3 ? 'rented' : i > 22 ? 'blocked' : 'available',
      trust: i % 4 === 0 ? 'High' : 'Medium',
      usageHours: Math.floor(Math.random() * 2000),
      pricePerHour: i % 5 === 0 ? 0.75 : 0.45,
      notes: '',
      healthScore: Math.floor(Math.random() * (100 - 60) + 60),
      riskLevel: i % 10 === 0 ? 'High' : i % 5 === 0 ? 'Medium' : 'Low',
      ownerType: i % 10 === 0 ? 'Partner' : 'Platform',
      ownerId: i % 10 === 0 ? 'USR-1002' : undefined,
      totalRevenue: Math.floor(Math.random() * 500),
      avgRentTime: parseFloat((Math.random() * 4 + 1).toFixed(1))
    }))
  );

  const t = useMemo(() => TRANSLATIONS[user.language], [user.language]);
  
  const currentTotalCost = useMemo(() => {
    if (!selectedProduct && !selectedAccount) return 0;
    const rate = selectedAccount ? selectedAccount.pricePerHour : (selectedProduct?.price || 0);
    return rate * selectedDuration;
  }, [selectedProduct, selectedAccount, selectedDuration]);

  const revenueStats = useMemo(() => {
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;
    const today = transactions.filter(t => t.type === 'rent' && t.date > now - day).reduce((sum, t) => sum + t.amount, 0);
    const total = transactions.filter(t => t.type === 'rent').reduce((sum, t) => sum + t.amount, 0);
    return { today, total };
  }, [transactions]);

  const timelineData = useMemo(() => {
    const intervals = 12;
    const now = Date.now();
    const step = revenueInterval === 'hourly' ? 3600000 : revenueInterval === 'daily' ? 86400000 : 86400000 * 7;
    
    return Array.from({ length: intervals }).map((_, i) => {
      const end = now - (i * step);
      const start = end - step;
      const amount = transactions
        .filter(t => t.type === 'rent' && t.date >= start && t.date < end)
        .reduce((sum, t) => sum + t.amount, 0);
      
      const dateLabel = revenueInterval === 'hourly' 
        ? `${new Date(end).getHours()}:00` 
        : revenueInterval === 'daily' 
          ? new Date(end).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })
          : `W${Math.ceil(new Date(end).getDate() / 7)}`;

      return { start, end, amount, label: dateLabel };
    }).reverse();
  }, [transactions, revenueInterval]);

  // --- Handlers ---
  const handleSwitchMode = (mode: AppMode) => {
    setAppMode(mode);
    if (mode === 'admin') setAdminView('dashboard');
    else setUserView('home');
  };

  const handleRentIntent = (p: Product) => {
    setSelectedProduct(p);
    const acc = accounts.find(a => a.status === 'available' && a.trust === p.trustFactor);
    setSelectedAccount(acc || accounts.find(a => a.status === 'available') || null);
    setSelectedDuration(user.favDuration || 2);
    setUserView('detail');
  };

  const processRentalPayment = () => {
    if (user.balance < currentTotalCost) {
      setUserView('wallet');
      return;
    }
    setIsLoading(true);
    setTimeout(() => {
      const newRental: Rental = {
        id: `rent_${Date.now()}`,
        productId: selectedAccount?.id || 'unknown',
        productName: selectedProduct?.name || 'Prime Account',
        icon: selectedProduct?.icon || 'https://picsum.photos/seed/cs/200/200',
        startTime: Date.now(),
        endTime: Date.now() + (selectedDuration * 3600000),
        status: 'active',
        credentials: { 
          login: selectedAccount?.login || 'admin_test', 
          pass: selectedAccount?.pass || 'secret', 
          guardCode: 'G-' + Math.floor(10000 + Math.random() * 90000) 
        },
        accessLogs: [],
        ownerType: selectedAccount?.ownerType || 'Platform'
      };
      
      if (selectedAccount) {
        setAccounts(prev => prev.map(a => a.id === selectedAccount.id ? { ...a, status: 'rented' } : a));
      }
      setRentals([newRental, ...rentals]);
      setUser(prev => ({ 
        ...prev, 
        balance: prev.balance - currentTotalCost,
        totalSpent: prev.totalSpent + currentTotalCost,
        totalRentedHours: prev.totalRentedHours + selectedDuration
      }));
      setTransactions([{ 
        id: `tx_${Date.now()}`, 
        amount: currentTotalCost, 
        type: 'rent', 
        date: Date.now(), 
        status: 'success', 
        userName: user.name,
        referenceId: newRental.id 
      }, ...transactions]);
      setIsLoading(false);
      setUserView('success');
    }, 1200);
  };

  const handlePartnerApply = () => {
    setIsLoading(true);
    setTimeout(() => {
      const newRequest: PartnerRequest = {
        id: `req_${Date.now()}`,
        userId: user.id,
        userName: user.name,
        telegramId: partnerApplicationForm.telegramId,
        accounts: partnerApplicationForm.accounts,
        status: 'pending',
        submittedAt: Date.now()
      };
      setPartnerRequests([newRequest, ...partnerRequests]);
      setUser(prev => ({ ...prev, partnerStatus: 'pending' }));
      setIsLoading(false);
      setUserView('home');
    }, 1000);
  };

  const handlePartnerApprove = (reqId: string) => {
    const req = partnerRequests.find(r => r.id === reqId);
    if (req) {
      setPartnerRequests(prev => prev.map(r => r.id === reqId ? { ...r, status: 'approved' } : r));
      const newAccounts: AdminAccount[] = req.accounts.map((acc, i) => ({
        id: `PRT-${Math.floor(Math.random() * 10000)}`,
        login: acc.login,
        pass: acc.pass,
        guardSecret: 'PENDING',
        status: 'available', trust: 'Medium', usageHours: 0, pricePerHour: acc.price, notes: `Partner: ${req.userName}`, healthScore: 100, riskLevel: 'Low', ownerId: req.userId, ownerType: 'Partner', totalRevenue: 0, avgRentTime: 0
      }));
      setAccounts(prev => [...prev, ...newAccounts]);
      setClients(prev => prev.map(c => c.id === req.userId ? { ...c, partnerStatus: 'approved', type: 'Partner' } : c));
      if (req.userId === user.id) {
        setUser(prev => ({ ...prev, partnerStatus: 'approved', partnerStats: { totalRevenue: 0, pendingPayout: 0, activeRentals: 0, totalRentals: 0, accountHealth: 100 }}));
      }
    }
  };

  const handlePartnerDecline = (reqId: string) => {
    setPartnerRequests(prev => prev.map(r => r.id === reqId ? { ...r, status: 'declined', declineReason: 'Security check failed' } : r));
    const req = partnerRequests.find(r => r.id === reqId);
    if (req && req.userId === user.id) {
      setUser(prev => ({ ...prev, partnerStatus: 'declined', partnerRequestNote: 'Security check failed' }));
    }
  };

  const addAccountToForm = () => {
    setPartnerApplicationForm(prev => ({
      ...prev,
      accounts: [...prev.accounts, { login: '', pass: '', price: 0.45 }]
    }));
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  // --- SaaS Components ---
  const RevenueAreaChart = () => {
    const points = timelineData.map(d => d.amount > 0 ? d.amount : 5);
    const max = Math.max(...points, 10);
    const width = 100;
    const height = 50;
    const polylinePoints = points.map((p, i) => `${(i / (points.length - 1)) * width},${height - (p / max) * height}`).join(' ');
    const areaPoints = `${polylinePoints} ${width},${height} 0,${height}`;

    return (
      <div className="w-full h-64 relative group">
        <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="w-full h-full overflow-visible">
          <defs><linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3b82f6" stopOpacity="0.3" /><stop offset="100%" stopColor="#3b82f6" stopOpacity="0" /></linearGradient></defs>
          <polygon points={areaPoints} fill="url(#chartGradient)" />
          <polyline points={polylinePoints} fill="none" stroke="#3b82f6" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
    );
  };

  const FinancialKPI = ({ label, value, trend, trendVal, icon, isNeutral }: any) => (
    <div className="glass p-6 rounded-[2rem] border border-white/5 space-y-3 hover:border-blue-500/20 transition-all cursor-pointer group">
       <div className="flex justify-between items-start">
          <div><span className="text-[10px] font-black uppercase tracking-widest text-slate-500">{label}</span><h3 className="text-2xl font-black italic tracking-tighter text-white mt-1">{value}</h3></div>
          <div className={`p-2 rounded-xl ${isNeutral ? 'bg-slate-800 text-slate-400' : trend === 'up' ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>{icon}</div>
       </div>
       <div className="flex items-center gap-2">{trendVal && <span className={`text-[9px] font-black px-1.5 py-0.5 rounded ${trend === 'up' ? 'text-green-400 bg-green-500/10' : 'text-red-400 bg-red-500/10'}`}>{trend === 'up' ? '+' : ''}{trendVal}</span>}<span className="text-[9px] text-slate-600">vs last period</span></div>
    </div>
  );

  const HealthRow = ({ label, amount, percent, trend, isMain, isProfit }: any) => (
     <tr className="hover:bg-white/[0.02] transition-colors">
        <td className={`px-6 py-4 text-[10px] font-black uppercase tracking-widest ${isMain || isProfit ? 'text-white text-xs' : 'text-slate-400'}`}>{label}</td>
        <td className={`px-6 py-4 font-mono font-bold ${isProfit ? 'text-green-400' : amount.startsWith('-') ? 'text-red-400' : 'text-white'}`}>{amount}</td>
        <td className="px-6 py-4 text-[10px] font-bold text-slate-500">{percent}</td>
        <td className="px-6 py-4 text-right"><span className={`px-2 py-1 rounded text-[9px] font-black uppercase ${trend.includes('+') ? 'bg-green-500/10 text-green-500' : trend.includes('-') ? 'bg-red-500/10 text-red-500' : 'bg-slate-800 text-slate-500'}`}>{trend}</span></td>
     </tr>
  );

  const renderUserWallet = () => (
    <div className="space-y-10 animate-in fade-in duration-500 pb-12">
       <div className="flex justify-between items-end">
          <div><h1 className="text-4xl font-black uppercase italic tracking-tighter text-white">Digital Vault</h1><p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em] mt-1">Transaction Matrix • Secure Ledger</p></div>
          <div className="bg-blue-600/10 px-4 py-2 rounded-2xl flex items-center gap-2 border border-blue-600/20"><div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></div><span className="text-[10px] font-black text-blue-400 uppercase tracking-widest">Connected</span></div>
       </div>
       <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1 space-y-6">
             <div className="glass p-10 rounded-[3rem] border border-blue-500/10 bg-gradient-to-br from-blue-600/5 to-transparent shadow-2xl space-y-6"><span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block">Liquid Balance</span><div className="flex items-baseline gap-2"><span className="text-5xl font-black italic tracking-tighter text-white tabular-nums">${user.balance.toFixed(2)}</span><span className="text-blue-500 font-black italic text-sm">USD</span></div><div className="h-px bg-white/5 w-full"></div><div className="flex justify-between items-center text-[10px] font-black uppercase text-slate-500"><span>Bonus Balance</span><span className="text-green-400">$12.50</span></div></div>
             <div className="glass p-8 rounded-[2.5rem] border border-white/5 space-y-6"><h3 className="text-xs font-black uppercase tracking-widest text-slate-500 pl-2">Top-up Protocol</h3><div className="space-y-3"><button className="w-full flex items-center justify-between p-4 glass rounded-2xl hover:bg-white/5 transition-all border border-white/5 group"><div className="flex items-center gap-4"><div className="p-2 bg-orange-500/10 text-orange-500 rounded-xl group-hover:rotate-12 transition-transform"><Bitcoin size={20} /></div><span className="text-[10px] font-black uppercase tracking-widest">Bitcoin / Lightning</span></div><ChevronRight size={16} className="text-slate-700" /></button><button className="w-full flex items-center justify-between p-4 glass rounded-2xl hover:bg-white/5 transition-all border border-white/5 group"><div className="flex items-center gap-4"><div className="p-2 bg-blue-500/10 text-blue-500 rounded-xl group-hover:rotate-12 transition-transform"><CreditCard size={20} /></div><span className="text-[10px] font-black uppercase tracking-widest">Card / Apple Pay</span></div><ChevronRight size={16} className="text-slate-700" /></button></div></div>
          </div>
          <div className="lg:col-span-2 glass rounded-[3rem] border border-white/5 flex flex-col shadow-2xl overflow-hidden">
             <div className="p-8 border-b border-white/5 flex justify-between items-center bg-white/5"><div className="flex items-center gap-3"><div className="p-2 bg-blue-600 rounded-xl shadow-lg shadow-blue-600/20"><History size={18} /></div><h3 className="text-sm font-black uppercase italic tracking-tighter text-white">Recent Activity</h3></div><button className="text-[9px] font-black uppercase text-slate-500 hover:text-white flex items-center gap-1"><Filter size={12} /> Filter</button></div>
             <div className="flex-1 overflow-y-auto max-h-[500px] custom-scrollbar">
                {transactions.length > 0 ? (<div className="divide-y divide-white/5">{transactions.map(tx => (<div key={tx.id} onClick={() => setActiveTransactionDetail(tx)} className="p-6 flex items-center justify-between hover:bg-white/[0.02] cursor-pointer transition-colors group"><div className="flex items-center gap-4"><div className={`p-3 rounded-2xl ${tx.type === 'topup' ? 'bg-green-500/10 text-green-500' : 'bg-blue-500/10 text-blue-500'}`}>{tx.type === 'topup' ? <ArrowUpRight size={18} /> : <ArrowDownRight size={18} />}</div><div><span className="font-black text-sm block italic uppercase text-white">{tx.type}</span><span className="text-[9px] text-slate-500 font-black uppercase tracking-widest">{new Date(tx.date).toLocaleDateString()}</span></div></div><div className="text-right flex items-center gap-4"><div className="text-right"><span className={`text-base font-black italic tracking-tighter ${tx.type === 'topup' ? 'text-green-500' : 'text-white'} tabular-nums`}>{tx.type === 'topup' ? '+' : '-'}${tx.amount.toFixed(2)}</span><span className="text-[9px] text-slate-600 font-black uppercase block tracking-widest">ID: {tx.id}</span></div><button className="p-2 glass rounded-xl text-slate-500 hover:text-white hover:bg-white/10" title="Download Invoice"><Download size={16} /></button></div></div>))}</div>) : (<div className="py-24 text-center opacity-30 flex flex-col items-center gap-4"><History size={48} className="text-slate-700" /><span className="text-[10px] font-black uppercase tracking-widest text-slate-500">No transactions recorded</span></div>)}
             </div>
          </div>
       </div>
    </div>
  );

  const renderPartnerApplication = () => (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-2xl mx-auto py-12">
       <div className="text-center space-y-4 mb-12"><h1 className="text-4xl font-black uppercase italic tracking-tighter text-transparent bg-clip-text bg-gradient-to-br from-yellow-400 to-amber-600">Partner Program</h1><p className="text-slate-400 text-xs font-black uppercase tracking-widest">Share Revenue • Track Stats • Passive Income</p></div>
       {user.partnerStatus === 'none' || user.partnerStatus === 'declined' ? (
          <div className="glass p-10 rounded-[3rem] border border-yellow-500/20 shadow-2xl relative overflow-hidden">
             {user.partnerStatus === 'declined' && (<div className="mb-8 p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center gap-3"><AlertCircle size={20} className="text-red-500" /><div><span className="text-[10px] font-black text-red-500 uppercase tracking-widest block">Application Declined</span><span className="text-xs text-white">{user.partnerRequestNote || 'Criteria not met.'}</span></div></div>)}
             <div className="space-y-6">
                <div className="space-y-2"><label className="text-[10px] font-black uppercase text-slate-500 tracking-widest pl-2">Telegram ID</label><input type="text" placeholder="@username" className="w-full bg-black/20 border border-white/10 rounded-2xl p-4 text-sm font-bold text-white outline-none" value={partnerApplicationForm.telegramId} onChange={(e) => setPartnerApplicationForm({ ...partnerApplicationForm, telegramId: e.target.value })} /></div>
                <div className="space-y-4">
                   <div className="flex justify-between items-end"><label className="text-[10px] font-black uppercase text-slate-500 tracking-widest pl-2">Accounts</label><button onClick={addAccountToForm} className="text-[9px] font-black uppercase text-yellow-500 flex items-center gap-1"><Plus size={12} /> Add</button></div>
                   {partnerApplicationForm.accounts.map((acc, i) => (<div key={i} className="flex gap-2"><input type="text" placeholder="Login" className="flex-1 bg-black/20 border border-white/10 rounded-2xl p-3 text-xs font-bold text-white outline-none" value={acc.login} onChange={(e) => { const newAccs = [...partnerApplicationForm.accounts]; newAccs[i].login = e.target.value; setPartnerApplicationForm({ ...partnerApplicationForm, accounts: newAccs }); }} /><input type="password" placeholder="Pass" className="flex-1 bg-black/20 border border-white/10 rounded-2xl p-3 text-xs font-bold text-white outline-none" value={acc.pass} onChange={(e) => { const newAccs = [...partnerApplicationForm.accounts]; newAccs[i].pass = e.target.value; setPartnerApplicationForm({ ...partnerApplicationForm, accounts: newAccs }); }} /><input type="number" placeholder="$/h" className="w-16 bg-black/20 border border-white/10 rounded-2xl p-3 text-xs font-bold text-white text-center" value={acc.price} onChange={(e) => { const newAccs = [...partnerApplicationForm.accounts]; newAccs[i].price = parseFloat(e.target.value); setPartnerApplicationForm({ ...partnerApplicationForm, accounts: newAccs }); }} /></div>))}
                </div>
                <button onClick={handlePartnerApply} disabled={isLoading} className="w-full bg-yellow-500 text-black py-5 rounded-[2rem] font-black text-sm uppercase tracking-widest shadow-xl active:scale-95">Submit Application</button>
             </div>
          </div>
       ) : (<div className="glass p-16 rounded-[3rem] text-center border border-white/5 space-y-6"><div className="w-24 h-24 bg-yellow-500/10 rounded-full flex items-center justify-center mx-auto text-yellow-500 animate-pulse"><Clock size={40} /></div><h2 className="text-2xl font-black uppercase italic tracking-tighter text-white">Application Pending</h2><button onClick={() => setUserView('home')} className="mt-8 text-xs font-bold text-slate-400">Return Home</button></div>)}
    </div>
  );

  const renderPartnerDashboard = () => (
    <div className="space-y-10 animate-in slide-in-from-bottom duration-500 pb-12">
       <div className="flex justify-between items-end">
          <div><h1 className="text-4xl font-black uppercase italic tracking-tighter text-yellow-500">Partner Hub</h1><p className="text-slate-500 text-[10px] font-black uppercase mt-1 tracking-widest">Manage Your Node Assets</p></div>
          <div className="bg-yellow-500/10 px-4 py-2 rounded-2xl flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse"></div><span className="text-[10px] font-black text-yellow-500 uppercase tracking-widest">Partner</span></div>
       </div>
       <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          <AdminKPI icon={<DollarSign size={24} className="text-yellow-500" />} label="Earnings" value={`$${user.partnerStats?.totalRevenue.toFixed(2)}`} trend="+12%" up />
          <AdminKPI icon={<Wallet size={24} className="text-green-500" />} label="Pending" value={`$${user.partnerStats?.pendingPayout.toFixed(2)}`} trend="Ready" />
          <AdminKPI icon={<Zap size={24} className="text-blue-500" />} label="Active" value={accounts.filter(a => a.ownerId === user.id && a.status === 'rented').length.toString()} trend="Now" />
          <AdminKPI icon={<Database size={24} className="text-slate-400" />} label="Node Accounts" value={accounts.filter(a => a.ownerId === user.id).length.toString()} trend="Active" />
       </div>
    </div>
  );

  const renderAdminPartners = () => (
    <div className="space-y-10 animate-in fade-in duration-500 pb-12">
       <div className="flex justify-between items-end">
          <h1 className="text-4xl font-black uppercase italic tracking-tighter text-yellow-500">Partners Hub</h1>
          <div className="glass p-1.5 pl-4 rounded-2xl flex items-center gap-2 w-64 border border-white/5"><Search size={16} className="text-slate-500" /><input type="text" placeholder="Search partners..." className="bg-transparent border-none outline-none text-xs font-bold text-white w-full" /></div>
       </div>
       
       {/* Requests Section */}
       {partnerRequests.filter(r => r.status === 'pending').length > 0 && (
         <div className="space-y-6">
            <h3 className="text-sm font-black uppercase tracking-widest text-slate-500">Pending Requests</h3>
            {partnerRequests.filter(r => r.status === 'pending').map(req => (
               <div key={req.id} className="glass p-8 rounded-[2.5rem] border border-white/5 flex flex-col lg:flex-row justify-between lg:items-center gap-8 shadow-xl">
                  <div className="flex items-start gap-6"><div className="w-16 h-16 rounded-2xl bg-yellow-500 text-black flex items-center justify-center font-black text-xl">{req.userName[0]}</div><div className="space-y-1"><h3 className="text-xl font-black uppercase italic tracking-tight">{req.userName}</h3><div className="flex gap-4 text-[10px] font-mono text-slate-400"><span>USR: {req.userId}</span><span className="text-blue-400">TG: {req.telegramId}</span></div></div></div>
                  <div className="flex gap-4"><button onClick={() => handlePartnerApprove(req.id)} className="px-8 py-3 bg-green-600 rounded-2xl font-black text-[10px] uppercase text-white shadow-lg flex items-center gap-2"><CheckCircle size={16} /> Approve</button><button onClick={() => handlePartnerDecline(req.id)} className="px-8 py-3 bg-white/5 rounded-2xl font-black text-[10px] uppercase text-red-500 flex items-center gap-2"><XCircle size={16} /> Decline</button></div>
               </div>
            ))}
         </div>
       )}

       {/* Active Partners Table */}
       <div className="glass rounded-[3rem] overflow-hidden border border-white/5 shadow-2xl">
          <table className="w-full text-left">
             <thead><tr className="bg-white/5 text-[9px] font-black uppercase tracking-widest text-slate-500"><th className="px-8 py-6">Partner</th><th className="px-8 py-6">Accounts</th><th className="px-8 py-6">Revenue</th><th className="px-8 py-6">Split</th><th className="px-8 py-6 text-right">Payout Due</th></tr></thead>
             <tbody className="divide-y divide-white/5">
                {clients.filter(c => c.partnerStatus === 'approved').map(p => (
                   <tr key={p.id} className="hover:bg-white/[0.02] cursor-pointer" onClick={() => setActivePartnerDetail(p)}>
                      <td className="px-8 py-6"><div className="flex items-center gap-3"><div className="w-8 h-8 rounded-lg bg-yellow-500/20 text-yellow-500 flex items-center justify-center font-bold">{p.name[0]}</div><span className="font-bold text-white text-xs">{p.name}</span></div></td>
                      <td className="px-8 py-6 text-[10px] font-mono">{accounts.filter(a => a.ownerId === p.id).length} nodes</td>
                      <td className="px-8 py-6 font-mono text-green-400">$1,420.50</td>
                      <td className="px-8 py-6 font-mono text-slate-400">50/50</td>
                      <td className="px-8 py-6 text-right font-black text-yellow-500">$710.25</td>
                   </tr>
                ))}
             </tbody>
          </table>
       </div>
    </div>
  );

  const renderAdminFinance = () => (
    <div className="space-y-8 animate-in fade-in duration-500 pb-12">
       <div className="flex flex-col xl:flex-row justify-between xl:items-end gap-6 sticky top-0 z-20 bg-[#090E1A]/80 backdrop-blur-xl py-4 -mx-4 px-4 border-b border-white/5">
          <div><h1 className="text-3xl font-black uppercase italic tracking-tighter text-white">Financial HQ</h1><p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em] mt-1">Revenue Intelligence • Partner Splits • Risk</p></div>
          <div className="flex items-center gap-3 overflow-x-auto pb-1 custom-scrollbar">
             <div className="glass p-1.5 rounded-xl flex shrink-0">
                {['Overview', 'Analytics', 'Transactions', 'Partners'].map(tab => (<button key={tab} onClick={() => setFinanceTab(tab.toLowerCase() as any)} className={`px-5 py-2 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${financeTab === tab.toLowerCase() ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-500 hover:text-white'}`}>{tab}</button>))}
             </div>
          </div>
       </div>

       {financeTab === 'overview' && (
          <div className="space-y-8">
             <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-4">
                <FinancialKPI label="Total Revenue" value="$42,590" trend="up" trendVal="12%" icon={<DollarSign size={18} />} />
                <FinancialKPI label="Today" value={`$${revenueStats.today.toFixed(2)}`} trend="up" trendVal="8%" icon={<TrendingUp size={18} />} />
                <FinancialKPI label="This Month" value="$28,450" trend="up" trendVal="24%" icon={<Calendar size={18} />} />
                <FinancialKPI label="ARPU" value="$14.50" trend="down" trendVal="2%" icon={<Users size={18} />} />
                <FinancialKPI label="Refunds" value="1.2%" trend="down" trendVal="0.5%" icon={<RefreshCw size={18} />} />
                <FinancialKPI label="Net Profit" value="$38,120" trend="up" trendVal="15%" icon={<Wallet size={18} />} isNeutral />
             </div>

             <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
                <div className="xl:col-span-2 glass p-8 rounded-[2.5rem] border border-white/5 space-y-6"><h3 className="text-lg font-black uppercase tracking-tight text-white flex items-center gap-2">Revenue Trend</h3><RevenueAreaChart /></div>
                <div className="glass p-8 rounded-[2.5rem] border border-white/5 flex flex-col justify-between">
                   <div className="flex justify-between items-start mb-6"><h3 className="text-lg font-black uppercase tracking-tight text-white">Source Split</h3><button className="text-slate-500 hover:text-white"><MoreHorizontal size={20}/></button></div>
                   <div className="flex items-center justify-center py-4 relative"><div className="w-48 h-48 rounded-full" style={{ background: 'conic-gradient(#3b82f6 0% 45%, #8b5cf6 45% 70%, #10b981 70% 90%, #f59e0b 90% 100%)' }}><div className="w-36 h-36 bg-[#0B1221] rounded-full absolute top-6 left-6 flex flex-col items-center justify-center"><span className="text-[10px] text-slate-500 font-black uppercase tracking-widest">Top Source</span><span className="text-2xl font-black italic text-blue-500">Rental</span></div></div></div>
                   <div className="grid grid-cols-2 gap-4 mt-6"><div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-blue-500"></div><span className="text-[10px] font-bold text-slate-400">Rentals (45%)</span></div><div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-purple-500"></div><span className="text-[10px] font-bold text-slate-400">Top-ups (25%)</span></div><div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-green-500"></div><span className="text-[10px] font-bold text-slate-400">Subs (20%)</span></div><div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-yellow-500"></div><span className="text-[10px] font-bold text-slate-400">Add-ons (10%)</span></div></div>
                </div>
             </div>

             {/* Financial Health Table */}
             <div className="glass rounded-[3rem] overflow-hidden border border-white/5 shadow-2xl p-8 space-y-6">
                <div className="flex justify-between items-center"><h3 className="text-sm font-black uppercase tracking-widest flex items-center gap-2"><FileBarChart size={18} className="text-slate-400" /> Financial Health Breakdown</h3></div>
                <div className="overflow-x-auto"><table className="w-full text-left"><thead><tr className="bg-white/5 text-[9px] font-black uppercase tracking-widest text-slate-500"><th className="px-6 py-4">Metric</th><th className="px-6 py-4">Amount</th><th className="px-6 py-4">% of Gross</th><th className="px-6 py-4 text-right">Trend</th></tr></thead><tbody className="divide-y divide-white/5"><HealthRow label="Gross Revenue" amount="$45,200.00" percent="100%" trend="+12%" isMain /><HealthRow label="Platform Fees" amount="-$2,100.00" percent="4.6%" trend="stable" /><HealthRow label="Refunds" amount="-$540.00" percent="1.2%" trend="-0.2%" /><HealthRow label="Chargebacks" amount="-$120.00" percent="0.3%" trend="stable" /><HealthRow label="Net Profit" amount="$42,440.00" percent="93.9%" trend="+14%" isProfit /></tbody></table></div>
             </div>
          </div>
       )}

       {financeTab === 'transactions' && (
          <div className="glass rounded-[3rem] overflow-hidden border border-white/5 shadow-2xl">
             <div className="p-8 border-b border-white/5 flex gap-4"><input type="text" placeholder="Search TX ID, User..." className="bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-xs font-bold text-white outline-none focus:border-blue-500 w-full" /><button className="px-4 py-2 bg-white/5 rounded-xl text-xs font-bold text-slate-400 hover:text-white"><Filter size={14} /></button></div>
             <div className="divide-y divide-white/5">
                {transactions.map(tx => (<div key={tx.id} className="flex items-center justify-between p-6 hover:bg-white/[0.02]"><div className="flex items-center gap-4"><div className={`p-3 rounded-2xl ${tx.type === 'topup' ? 'bg-green-500/10 text-green-500' : 'bg-blue-500/10 text-blue-500'}`}>{tx.type === 'topup' ? <ArrowDownRight size={18} /> : <ArrowUpRight size={18} />}</div><div><span className="text-sm font-bold block text-white capitalize">{tx.type}</span><span className="text-[9px] font-mono text-slate-500 uppercase">{tx.id} • {tx.userName}</span></div></div><div className="text-right"><span className={`text-sm font-bold block ${tx.type === 'topup' ? 'text-green-400' : 'text-white'}`}>{tx.type === 'topup' ? '+' : '-'}${tx.amount.toFixed(2)}</span><span className="text-[9px] font-black uppercase text-slate-600">{new Date(tx.date).toLocaleDateString()}</span></div></div>))}
             </div>
          </div>
       )}

       {financeTab === 'partners' && (
          <div className="space-y-8 animate-in slide-in-from-right duration-300">
             <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="glass p-6 rounded-[2rem] border border-white/5"><span className="text-[10px] font-black uppercase text-slate-500 tracking-widest block">Partner Revenue</span><h3 className="text-2xl font-black italic text-white mt-1">$12,450</h3></div>
                <div className="glass p-6 rounded-[2rem] border border-white/5"><span className="text-[10px] font-black uppercase text-slate-500 tracking-widest block">Platform Share (50%)</span><h3 className="text-2xl font-black italic text-blue-500 mt-1">$6,225</h3></div>
                <div className="glass p-6 rounded-[2rem] border border-white/5"><span className="text-[10px] font-black uppercase text-slate-500 tracking-widest block">Pending Payouts</span><h3 className="text-2xl font-black italic text-green-500 mt-1">$4,120</h3></div>
             </div>
             <div className="glass rounded-[3rem] overflow-hidden border border-white/5 shadow-2xl">
                <table className="w-full text-left">
                   <thead><tr className="bg-white/5 text-[9px] font-black uppercase tracking-widest text-slate-500"><th className="px-8 py-6">Partner</th><th className="px-8 py-6">Accounts</th><th className="px-8 py-6">Platform Share</th><th className="px-8 py-6">Partner Share</th><th className="px-8 py-6 text-right">Payouts</th></tr></thead>
                   <tbody className="divide-y divide-white/5">
                      {clients.filter(c => c.partnerStatus === 'approved').map(p => (<tr key={p.id} className="hover:bg-white/[0.02]"><td className="px-8 py-6 font-bold text-white text-xs">{p.name}</td><td className="px-8 py-6 text-[10px] font-mono">{accounts.filter(a => a.ownerId === p.id).length} nodes</td><td className="px-8 py-6 font-mono text-blue-400">$645.00</td><td className="px-8 py-6 font-mono text-white">$645.00</td><td className="px-8 py-6 text-right"><span className="text-[10px] font-black uppercase text-green-500">Ready</span></td></tr>))}
                   </tbody>
                </table>
             </div>
          </div>
       )}
    </div>
  );

  const renderAdminClients = () => (
    <div className="space-y-8 animate-in slide-in-from-right duration-500 pb-12">
       <div className="flex flex-col md:flex-row justify-between items-end gap-4">
          <h1 className="text-4xl font-black uppercase italic tracking-tighter text-white">Registry</h1>
          <div className="flex gap-3">
             <div className="glass p-1.5 pl-4 rounded-2xl flex items-center gap-2 w-64 border border-white/5"><Search size={16} className="text-slate-500" /><input type="text" placeholder="Search..." className="bg-transparent border-none outline-none text-xs font-bold text-white w-full" value={clientSearch} onChange={(e) => setClientSearch(e.target.value)} /></div>
             <div className="glass p-1.5 rounded-2xl flex"><button onClick={() => setClientFilterType('All')} className={`px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${clientFilterType === 'All' ? 'bg-white/10 text-white' : 'text-slate-500'}`}>All</button><button onClick={() => setClientFilterType('User')} className={`px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${clientFilterType === 'User' ? 'bg-blue-600 text-white' : 'text-slate-500'}`}>User</button><button onClick={() => setClientFilterType('Partner')} className={`px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${clientFilterType === 'Partner' ? 'bg-yellow-500 text-black' : 'text-slate-500'}`}>Partner</button></div>
          </div>
       </div>
       
       <div className="glass rounded-[3rem] overflow-hidden border border-white/5 shadow-2xl">
          <div className="overflow-x-auto">
             <table className="w-full text-left">
                <thead><tr className="bg-white/5 text-[9px] font-black uppercase tracking-widest text-slate-500"><th className="px-8 py-6">User / ID</th><th className="px-8 py-6">Spent</th><th className="px-8 py-6">Rent Time</th><th className="px-8 py-6">Risk</th><th className="px-8 py-6">Type</th><th className="px-8 py-6 text-right">Actions</th></tr></thead>
                <tbody className="divide-y divide-white/5">
                   {clients.filter(c => c.name.toLowerCase().includes(clientSearch.toLowerCase()) && (clientFilterType === 'All' || c.type === clientFilterType)).map(client => (
                      <tr key={client.id} className="hover:bg-white/[0.02] cursor-pointer" onClick={() => setActiveClientDetail(client)}>
                         <td className="px-8 py-6"><div className="flex items-center gap-3"><div className="w-8 h-8 rounded-lg bg-blue-600/20 text-blue-400 flex items-center justify-center font-bold">{client.name[0]}</div><div><span className="font-bold text-white text-xs block">{client.name}</span><span className="text-[8px] font-mono text-slate-500">{client.id}</span></div></div></td>
                         <td className="px-8 py-6 font-mono text-xs">${client.totalSpent}</td>
                         <td className="px-8 py-6 font-mono text-xs text-slate-400">{client.stats.avgSession}h avg</td>
                         <td className="px-8 py-6"><span className={`text-xs font-bold ${client.riskScore > 50 ? 'text-red-500' : 'text-green-500'}`}>{client.riskScore}%</span></td>
                         <td className="px-8 py-6"><span className={`px-2 py-1 rounded text-[8px] font-black uppercase ${client.type === 'Partner' ? 'bg-yellow-500/10 text-yellow-500' : 'bg-blue-500/10 text-blue-500'}`}>{client.type}</span></td>
                         <td className="px-8 py-6 text-right"><button className="p-2 glass rounded-xl text-slate-500 hover:text-white"><MoreHorizontal size={16}/></button></td>
                      </tr>
                   ))}
                </tbody>
             </table>
          </div>
       </div>
    </div>
  );

  const renderAdminAnalytics = () => (
    <div className="space-y-8 animate-in fade-in duration-500 pb-12">
       <div className="flex justify-between items-end">
          <div><h1 className="text-4xl font-black uppercase italic tracking-tighter text-white">System Analytics</h1><p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em] mt-1">Real-time Data • Trends • Projections</p></div>
          <div className="flex gap-2">
             <button onClick={() => setRevenueInterval('hourly')} className={`px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${revenueInterval === 'hourly' ? 'bg-blue-600 text-white' : 'glass text-slate-500'}`}>1H</button>
             <button onClick={() => setRevenueInterval('daily')} className={`px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${revenueInterval === 'daily' ? 'bg-blue-600 text-white' : 'glass text-slate-500'}`}>24H</button>
             <button onClick={() => setRevenueInterval('weekly')} className={`px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${revenueInterval === 'weekly' ? 'bg-blue-600 text-white' : 'glass text-slate-500'}`}>7D</button>
          </div>
       </div>

       <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 glass p-8 rounded-[2.5rem] border border-white/5 space-y-6">
             <h3 className="text-lg font-black uppercase tracking-tight text-white flex items-center gap-2">Traffic & Usage</h3>
             <RevenueAreaChart />
          </div>
          <div className="glass p-8 rounded-[2.5rem] border border-white/5 flex flex-col justify-between">
             <h3 className="text-lg font-black uppercase tracking-tight text-white mb-6">User Demographics</h3>
             <div className="space-y-4">
                <div className="flex justify-between items-center"><span className="text-xs font-bold text-slate-400">Desktop</span><div className="w-32 h-2 bg-white/5 rounded-full overflow-hidden"><div className="h-full bg-blue-600 w-[65%]"></div></div><span className="text-xs font-bold text-white">65%</span></div>
                <div className="flex justify-between items-center"><span className="text-xs font-bold text-slate-400">Mobile</span><div className="w-32 h-2 bg-white/5 rounded-full overflow-hidden"><div className="h-full bg-purple-600 w-[25%]"></div></div><span className="text-xs font-bold text-white">25%</span></div>
                <div className="flex justify-between items-center"><span className="text-xs font-bold text-slate-400">Tablet</span><div className="w-32 h-2 bg-white/5 rounded-full overflow-hidden"><div className="h-full bg-green-600 w-[10%]"></div></div><span className="text-xs font-bold text-white">10%</span></div>
             </div>
             <div className="mt-8 pt-8 border-t border-white/5 space-y-4">
                <h3 className="text-lg font-black uppercase tracking-tight text-white">Top Regions</h3>
                <div className="space-y-3">
                   <div className="flex justify-between items-center"><span className="text-xs font-bold text-slate-400">United States</span><span className="text-xs font-bold text-white">42%</span></div>
                   <div className="flex justify-between items-center"><span className="text-xs font-bold text-slate-400">Germany</span><span className="text-xs font-bold text-white">18%</span></div>
                   <div className="flex justify-between items-center"><span className="text-xs font-bold text-slate-400">Brazil</span><span className="text-xs font-bold text-white">12%</span></div>
                </div>
             </div>
          </div>
       </div>

       <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <FinancialKPI label="Active Users" value="1,240" trend="up" trendVal="5%" icon={<Users size={18} />} />
          <FinancialKPI label="Bounce Rate" value="24.5%" trend="down" trendVal="2%" icon={<Activity size={18} />} />
          <FinancialKPI label="Avg Session" value="42m" trend="up" trendVal="12%" icon={<Clock size={18} />} />
          <FinancialKPI label="Conversion" value="3.8%" trend="up" trendVal="0.5%" icon={<Target size={18} />} />
       </div>
    </div>
  );

  const renderAdminOperations = () => (
    <div className="space-y-10 animate-in slide-in-from-bottom duration-500 pb-12">
       <div className="flex justify-between items-end">
          <div><h1 className="text-4xl font-black uppercase italic tracking-tighter text-red-500">Core Engine</h1><p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em] mt-1">Live Management • Hard Controls</p></div>
          <button className="bg-red-600 px-8 py-4 rounded-2xl font-black text-xs uppercase tracking-widest text-white shadow-xl active:scale-95 flex items-center gap-2"><AlertOctagon size={16} /> EMERGENCY STOP</button>
       </div>
       <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="glass p-10 rounded-[3.5rem] border border-white/5 space-y-6">
             <h3 className="text-xl font-black uppercase italic tracking-tight text-white flex items-center gap-2"><Power size={20} className="text-blue-500" /> Control Matrix</h3>
             <ControlToggle label="Maintenance" active={systemStatus.maintenance} onToggle={() => setSystemStatus(p => ({...p, maintenance: !p.maintenance}))} color="yellow" description="Prevent new logins" />
             <ControlToggle label="Registrations" active={systemStatus.registrations} onToggle={() => setSystemStatus(p => ({...p, registrations: !p.registrations}))} color="blue" description="Allow new accounts" />
             <ControlToggle label="Rental Engine" active={systemStatus.newRentals} onToggle={() => setSystemStatus(p => ({...p, newRentals: !p.newRentals}))} color="green" description="Allow new rentals" />
             <ControlToggle label="Auto-Security" active={systemStatus.autoSecurity} onToggle={() => setSystemStatus(p => ({...p, autoSecurity: !p.autoSecurity}))} color="purple" description="Behavioral analysis" />
          </div>
          <div className="glass p-10 rounded-[3.5rem] border border-white/5 space-y-4 flex flex-col">
             <h3 className="text-lg font-black uppercase italic tracking-tight flex items-center gap-3"><Zap size={20} className="text-yellow-500" /> Quick Actions</h3>
             <button className="w-full py-5 glass rounded-2xl text-[10px] font-black uppercase tracking-widest text-white text-left px-8 hover:bg-white/5 flex items-center justify-between group"><span>Approve All Topups</span><ChevronRight size={16} className="text-slate-700 group-hover:text-blue-500" /></button>
             <button className="w-full py-5 glass rounded-2xl text-[10px] font-black uppercase tracking-widest text-white text-left px-8 hover:bg-white/5 flex items-center justify-between group"><span>Re-sync Inventory</span><ChevronRight size={16} className="text-slate-700 group-hover:text-blue-500" /></button>
             <button className="w-full py-5 glass rounded-2xl text-[10px] font-black uppercase tracking-widest text-white text-left px-8 hover:bg-white/5 flex items-center justify-between group"><span>Export Revenue PDF</span><ChevronRight size={16} className="text-slate-700 group-hover:text-blue-500" /></button>
             <button className="w-full py-5 glass rounded-2xl text-[10px] font-black uppercase tracking-widest text-white text-left px-8 hover:bg-white/5 flex items-center justify-between group"><span>Mass Message Users</span><ChevronRight size={16} className="text-slate-700 group-hover:text-blue-500" /></button>
          </div>
       </div>
    </div>
  );

  const renderAdminSettings = () => (
    <div className="space-y-10 animate-in fade-in duration-500 pb-12">
       <h1 className="text-4xl font-black uppercase italic tracking-tighter text-white">System Config</h1>
       <div className="glass rounded-[3rem] overflow-hidden border border-white/5 shadow-2xl divide-y divide-white/5">
          <div className="p-8 flex justify-between items-center">
             <div className="flex items-center gap-6"><Globe size={20} className="text-blue-500" /><span className="text-lg font-black uppercase italic tracking-tight text-white">Terminal Language</span></div>
             <div className="flex gap-2">
                {['EN', 'RU', 'UZ'].map(lang => (
                   <button key={lang} onClick={() => setUser(u => ({...u, language: lang.toLowerCase() as any}))} className={`px-4 py-2 rounded-xl text-[10px] font-black ${user.language === lang.toLowerCase() ? 'bg-blue-600 text-white' : 'glass text-slate-500'}`}>{lang}</button>
                ))}
             </div>
          </div>
          <div className="p-8 flex justify-between items-center">
             <div className="flex items-center gap-6"><Bell size={20} className="text-purple-500" /><span className="text-lg font-black uppercase italic tracking-tight text-white">System Notifications</span></div>
             <ControlToggle label="" active={user.notifications.started} onToggle={() => setUser(u => ({...u, notifications: {...u.notifications, started: !u.notifications.started}}))} color="purple" description="" />
          </div>
          <div className="p-8 flex justify-between items-center">
             <div className="flex items-center gap-6"><Shield size={20} className="text-green-500" /><span className="text-lg font-black uppercase italic tracking-tight text-white">Interface Mode</span></div>
             <div className="flex gap-2">
                <button onClick={() => handleSwitchMode('user')} className={`px-4 py-2 rounded-xl text-[10px] font-black ${appMode === 'user' ? 'bg-blue-600 text-white' : 'glass text-slate-500'}`}>User</button>
                <button onClick={() => handleSwitchMode('admin')} className={`px-4 py-2 rounded-xl text-[10px] font-black ${appMode === 'admin' ? 'bg-red-500 text-white' : 'glass text-slate-500'}`}>Admin</button>
             </div>
          </div>
       </div>
    </div>
  );

  const ControlToggle = ({ label, active, onToggle, color, description }: any) => (
     <div className="flex items-center justify-between p-5 bg-white/5 rounded-3xl border border-transparent hover:border-white/5 transition-all group cursor-pointer" onClick={onToggle}>
        <div>{label && <span className="text-sm font-black uppercase italic text-white block">{label}</span>}{description && <span className="text-[9px] text-slate-500 block mt-1">{description}</span>}</div>
        <div className={`w-12 h-6 rounded-full relative transition-colors ${active ? (color === 'yellow' ? 'bg-yellow-500' : color === 'blue' ? 'bg-blue-600' : color === 'green' ? 'bg-green-600' : 'bg-purple-600') : 'bg-slate-700'}`}><div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${active ? 'left-7' : 'left-1'}`} /></div>
     </div>
  );

  // --- Drawers ---
  const ClientDrawer = ({ client, onClose }: { client: Client; onClose: () => void }) => (
     <div className="fixed inset-0 z-50 flex justify-end animate-in fade-in duration-300">
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
        <div className="relative w-full max-w-lg bg-[#0F172A] h-full shadow-2xl border-l border-white/10 overflow-y-auto custom-scrollbar animate-in slide-in-from-right duration-300">
           <div className="p-8 space-y-8">
              <div className="flex justify-between items-start">
                 <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-blue-600/20 flex items-center justify-center font-black text-blue-400 text-xl">{client.name[0]}</div>
                    <div><h2 className="text-2xl font-black italic uppercase tracking-tighter">{client.name}</h2><span className="text-[10px] font-mono text-slate-500">{client.id}</span></div>
                 </div>
                 <button onClick={onClose} className="p-2 glass rounded-full"><XCircle size={20} /></button>
              </div>
              <div className="grid grid-cols-2 gap-4">
                 <button className="py-4 glass rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-600 hover:text-white transition-all">Profile</button>
                 <button className="py-4 glass rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-600 hover:text-white transition-all">Adjust Balance</button>
                 <button className="py-4 glass rounded-2xl text-[10px] font-black uppercase tracking-widest text-yellow-500 border-yellow-500/20 hover:bg-yellow-500 hover:text-black transition-all">Suspend</button>
                 <button className="py-4 glass rounded-2xl text-[10px] font-black uppercase tracking-widest text-red-500 border-red-500/20 hover:bg-red-500 hover:text-white transition-all">Terminate</button>
              </div>
              <div className="space-y-4">
                 <h3 className="text-xs font-black uppercase tracking-widest text-slate-500 border-b border-white/5 pb-2">Node Intelligence</h3>
                 <DetailRow label="Total Spend" value={`$${client.totalSpent}`} />
                 <DetailRow label="Risk Rating" value={`${client.riskScore}%`} />
                 <DetailRow label="Avg Session" value={`${client.stats.avgSession}h`} />
                 <DetailRow label="Joined" value={new Date(client.registeredAt).toLocaleDateString()} />
              </div>
           </div>
        </div>
     </div>
  );

  const CredentialDrawer = ({ rental, onClose }: { rental: Rental; onClose: () => void }) => {
     const [showPass, setShowPass] = useState(false);
     return (
        <div className="fixed inset-0 z-50 flex justify-end animate-in fade-in duration-300">
           <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
           <div className="relative w-full max-w-md bg-[#0F172A] h-full shadow-2xl border-l border-white/10 overflow-y-auto custom-scrollbar animate-in slide-in-from-right duration-300">
              <div className="p-8 space-y-8">
                 <div className="flex justify-between items-start">
                    <div><h2 className="text-3xl font-black italic uppercase tracking-tighter text-white">Access Protocol</h2><span className="text-[10px] font-black uppercase tracking-widest text-blue-500">Secure Transmission</span></div>
                    <button onClick={onClose} className="p-2 glass rounded-full hover:bg-white/10 transition-colors"><XCircle size={24} /></button>
                 </div>
                 
                 {/* Live Timer in Drawer */}
                 <div className="glass p-6 rounded-[2rem] border border-blue-500/20 bg-blue-500/5 text-center">
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-400 block mb-2">Time Remaining</span>
                    <span className="text-4xl font-black italic tracking-tighter text-white tabular-nums">01:59:42</span>
                 </div>

                 {rental.credentials && (
                    <div className="space-y-6">
                       <div className="space-y-2">
                          <label className="text-[9px] font-black uppercase text-slate-500 px-2 tracking-widest flex items-center gap-2"><UserIcon size={10} /> Steam Login</label>
                          <div className="glass p-5 rounded-3xl flex justify-between items-center group hover:border-blue-500/30 transition-all">
                             <span className="font-mono text-white font-bold text-lg">{rental.credentials.login}</span>
                             <button onClick={() => copyToClipboard(rental.credentials!.login)} className="p-2 glass rounded-xl text-slate-400 hover:text-white hover:bg-white/10 active:scale-95 transition-all"><Copy size={18} /></button>
                          </div>
                       </div>
                       <div className="space-y-2">
                          <label className="text-[9px] font-black uppercase text-slate-500 px-2 tracking-widest flex items-center gap-2"><Key size={10} /> Steam Password</label>
                          <div className="glass p-5 rounded-3xl flex justify-between items-center group hover:border-blue-500/30 transition-all">
                             <span className="font-mono text-white font-bold text-lg">{showPass ? rental.credentials.pass : '••••••••••••'}</span>
                             <div className="flex gap-2">
                                <button onClick={() => setShowPass(!showPass)} className="p-2 glass rounded-xl text-slate-400 hover:text-white hover:bg-white/10 active:scale-95 transition-all">{showPass ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                                <button onClick={() => copyToClipboard(rental.credentials!.pass)} className="p-2 glass rounded-xl text-slate-400 hover:text-white hover:bg-white/10 active:scale-95 transition-all"><Copy size={18} /></button>
                             </div>
                          </div>
                       </div>
                    </div>
                 )}

                 <div className="space-y-4 pt-4 border-t border-white/5">
                    <h3 className="text-xs font-black uppercase tracking-widest text-slate-500 flex items-center gap-2"><Info size={14} /> Connection Guide</h3>
                    <div className="glass p-6 rounded-3xl space-y-3">
                       <div className="flex gap-3 text-xs text-slate-300"><span className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center font-bold text-[10px]">1</span><span>Open Steam Client on your PC.</span></div>
                       <div className="flex gap-3 text-xs text-slate-300"><span className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center font-bold text-[10px]">2</span><span>Copy & Paste the credentials above.</span></div>
                       <div className="flex gap-3 text-xs text-slate-300"><span className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center font-bold text-[10px]">3</span><span>If Steam Guard is requested, use the code provided in the dashboard or auto-filled.</span></div>
                    </div>
                 </div>

                 <div className="grid grid-cols-2 gap-4">
                    <button className="py-4 glass rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-600 hover:text-white transition-all flex items-center justify-center gap-2"><RefreshCw size={14} /> Extend Time</button>
                    <button className="py-4 glass rounded-2xl text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-white hover:bg-white/10 transition-all flex items-center justify-center gap-2"><HelpCircle size={14} /> Report Issue</button>
                 </div>
              </div>
           </div>
        </div>
     );
  };

  const TransactionDrawer = ({ tx, onClose }: { tx: Transaction; onClose: () => void }) => (
     <div className="fixed inset-0 z-50 flex justify-end animate-in fade-in duration-300">
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
        <div className="relative w-full max-w-md bg-[#0F172A] h-full shadow-2xl border-l border-white/10 overflow-y-auto custom-scrollbar animate-in slide-in-from-right duration-300">
           <div className="p-8 space-y-8">
              <div className="flex justify-between items-start"><h2 className="text-2xl font-black italic uppercase tracking-tighter">Fiscal Record</h2><button onClick={onClose} className="p-2 glass rounded-full"><XCircle size={20} /></button></div>
              <div className="glass p-8 rounded-[3rem] text-center space-y-2 border border-white/5"><span className="text-[10px] font-black uppercase text-slate-500">Gross Transfer</span><h3 className={`text-5xl font-black italic tracking-tighter ${tx.type === 'topup' ? 'text-green-500' : 'text-white'}`}>{tx.type === 'topup' ? '+' : '-'}${tx.amount.toFixed(2)}</h3><span className="inline-block px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest mt-2 bg-green-500/10 text-green-500">{tx.status}</span></div>
           </div>
        </div>
     </div>
  );

  // --- Main Application Loop ---
  return (
    <Layout mode={appMode} currentView={appMode === 'user' ? userView : adminView} setView={appMode === 'user' ? setUserView : setAdminView} t={t} userBalance={user.balance}
      showBack={userView === 'detail' || userView === 'success' || userView === 'partner-apply' || (appMode === 'admin' && adminView !== 'dashboard')}
      onBack={() => { if (appMode === 'user') { if (userView === 'marketplace') setUserView('home'); else if (userView === 'detail') setUserView('marketplace'); else if (userView === 'partner-apply') setUserView('home'); else setUserView('home'); } else { setAdminView('dashboard'); } }}
    >
      {appMode === 'user' ? (
        <>
          {userView === 'home' && (
            <div className="space-y-12 animate-in fade-in slide-in-from-bottom duration-500 py-4 max-w-4xl mx-auto">
               <div className="glass p-8 rounded-[3rem] border border-yellow-500/20 bg-gradient-to-br from-yellow-500/5 to-transparent relative overflow-hidden">
                  <div className="absolute -right-10 -top-10 w-40 h-40 bg-yellow-500/10 rounded-full blur-3xl"></div>
                  <div className="flex justify-between items-center relative z-10">
                     <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-yellow-500/20 rounded-2xl flex items-center justify-center text-yellow-500 shadow-lg"><Crown size={24} /></div>
                        <div><span className="text-[10px] font-black uppercase tracking-widest text-yellow-500 mb-1 block">Status Rank</span><h2 className="text-2xl font-black italic uppercase tracking-tighter text-white">{user.loyalty.tier} Level</h2></div>
                     </div>
                     <div className="text-right"><span className="text-[10px] font-black uppercase text-slate-500 tracking-widest block mb-1">XP Points</span><span className="text-xl font-black italic tabular-nums text-white">{user.loyalty.points}</span></div>
                  </div>
               </div>
               <div className="flex flex-col items-center text-center space-y-4">
                 <h1 className="text-5xl md:text-7xl font-black uppercase italic tracking-tighter leading-none">Deploy Account <br /> <span className="text-blue-500">Instant Protocol</span></h1>
                 <p className="text-slate-500 text-xs md:text-sm font-black uppercase tracking-[0.2em] max-w-md">Instant battle-ready access for CS2 Prime assets.</p>
               </div>
               <div className="flex flex-col items-center gap-8">
                 <button onClick={() => setUserView('marketplace')} className="w-full max-w-lg py-10 bg-blue-600 rounded-[3rem] font-black text-3xl uppercase tracking-widest italic shadow-xl active:scale-95 transition-all border-t-2 border-white/20 group relative overflow-hidden"><span className="relative z-10 flex items-center justify-center gap-4"><Zap size={28} className="fill-white" /> RENT PROTOCOL</span></button>
                 <div className="grid grid-cols-3 gap-4 w-full max-w-lg">
                   <HomeStat icon={<Clock size={20} />} label="Usage" value={`${user.totalRentedHours}h`} onClick={() => setUserView('my-rentals')} />
                   <HomeStat icon={<Wallet size={20} />} label="Credits" value={`$${user.balance.toFixed(0)}`} onClick={() => setUserView('wallet')} />
                   <HomeStat icon={<Trophy size={20} />} label="XP" value="12m" onClick={() => setUserView('wallet')} />
                 </div>
               </div>
               <div className="flex justify-center w-full">
                  <button onClick={() => user.partnerStatus === 'approved' ? setUserView('partner-dashboard') : setUserView('partner-apply')} className="glass px-8 py-5 rounded-[2.5rem] flex items-center gap-4 hover:bg-white/5 transition-all group border border-yellow-500/10 hover:border-yellow-500/30">
                     <div className="p-3 bg-gradient-to-br from-yellow-500 to-amber-600 rounded-2xl text-black shadow-lg shadow-amber-500/20"><Handshake size={24} /></div>
                     <div className="text-left flex-1"><span className="text-[10px] font-black text-yellow-500 uppercase tracking-widest block">Partner Node</span><span className="text-sm font-bold text-white italic">Monetize Your Node</span></div>
                     <ChevronRight size={18} className="text-slate-700 group-hover:text-yellow-500 transition-colors" />
                  </button>
               </div>
            </div>
          )}
          {userView === 'marketplace' && (
            <div className="space-y-8 animate-in slide-in-from-right duration-500 pb-12">
               <h1 className="text-4xl font-black uppercase italic tracking-tighter">Prime Inventory</h1>
               <div className="grid grid-cols-1 md:grid-cols-2 gap-6">{products.map(p => <ProductCard key={p.id} product={p} onClick={handleRentIntent} />)}</div>
            </div>
          )}
          {userView === 'feedback' && (
            <FeedbackView userId={user.id} onClose={() => setUserView('home')} />
          )}
          {userView === 'detail' && selectedProduct && (
            <div className="space-y-8 animate-in zoom-in-95 duration-400 max-w-4xl mx-auto py-4">
               {/* Account Overview Card */}
               <div className="glass p-8 rounded-[3rem] border border-blue-500/10 flex flex-col md:flex-row items-center gap-8 relative overflow-hidden bg-gradient-to-r from-blue-900/10 to-transparent">
                  <div className="w-32 h-32 rounded-[2rem] overflow-hidden shadow-2xl border border-white/10 shrink-0">
                     <img src={selectedProduct.icon} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 text-center md:text-left space-y-3">
                     <div>
                        <h2 className="text-3xl font-black uppercase italic tracking-tighter">{selectedProduct.name}</h2>
                        <div className="flex flex-wrap gap-2 justify-center md:justify-start mt-2">
                           <span className="px-3 py-1 bg-green-500/10 text-green-500 rounded-lg text-[9px] font-black uppercase tracking-widest border border-green-500/20">{selectedProduct.trustFactor} Trust</span>
                           <span className="px-3 py-1 bg-blue-500/10 text-blue-400 rounded-lg text-[9px] font-black uppercase tracking-widest border border-blue-500/20">Platform Verified</span>
                           <span className="px-3 py-1 bg-white/5 text-slate-400 rounded-lg text-[9px] font-black uppercase tracking-widest border border-white/10">{selectedProduct.matches}+ Matches</span>
                        </div>
                     </div>
                     <p className="text-xs text-slate-400 max-w-md">{selectedProduct.description}</p>
                  </div>
                  <div className="text-center shrink-0 bg-white/5 p-4 rounded-3xl border border-white/5">
                     <span className="text-[9px] font-black uppercase text-slate-500 tracking-widest block">Rate</span>
                     <span className="text-2xl font-black italic text-white">${selectedProduct.price}</span>
                     <span className="text-[9px] font-bold text-slate-500 block">/ hour</span>
                  </div>
               </div>

               <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  {/* Duration Selector */}
                  <div className="lg:col-span-2 glass p-8 rounded-[2.5rem] border border-white/5 space-y-6">
                     <h3 className="text-sm font-black uppercase tracking-widest text-white flex items-center gap-2"><Clock size={16} className="text-blue-500" /> Select Duration</h3>
                     <div className="grid grid-cols-3 gap-4">
                        {[1, 2, 3, 6, 12, 24].map(h => (
                           <button 
                              key={h} 
                              onClick={() => setSelectedDuration(h)}
                              className={`py-6 rounded-2xl font-black text-lg transition-all border ${selectedDuration === h ? 'bg-blue-600 border-blue-500 text-white shadow-xl shadow-blue-600/20 scale-105' : 'bg-white/5 border-transparent text-slate-400 hover:bg-white/10 hover:text-white'}`}
                           >
                              {h}h
                           </button>
                        ))}
                     </div>
                     <div className="flex items-center gap-2 p-4 bg-blue-500/10 rounded-2xl border border-blue-500/20">
                        <Info size={16} className="text-blue-400 shrink-0" />
                        <p className="text-[10px] text-blue-300 font-medium">Longer sessions recommended for competitive matchmaking to avoid cooldowns.</p>
                     </div>
                  </div>

                  {/* Pricing Summary */}
                  <div className="glass p-8 rounded-[2.5rem] border border-white/5 space-y-6 flex flex-col h-full bg-white/[0.02]">
                     <h3 className="text-sm font-black uppercase tracking-widest text-slate-500">Summary</h3>
                     <div className="space-y-4 flex-1">
                        <div className="flex justify-between items-center text-xs">
                           <span className="text-slate-400">Duration</span>
                           <span className="font-bold text-white">{selectedDuration} Hours</span>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                           <span className="text-slate-400">Rate</span>
                           <span className="font-bold text-white">${selectedProduct.price.toFixed(2)}/h</span>
                        </div>
                        <div className="h-px bg-white/10 w-full my-2"></div>
                        <div className="flex justify-between items-center">
                           <span className="text-sm font-black uppercase text-white">Total Cost</span>
                           <span className="text-2xl font-black italic text-blue-400">${currentTotalCost.toFixed(2)}</span>
                        </div>
                        <div className={`p-3 rounded-xl border flex justify-between items-center ${user.balance < currentTotalCost ? 'bg-red-500/10 border-red-500/20' : 'bg-green-500/10 border-green-500/20'}`}>
                           <div className="flex flex-col">
                              <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Wallet Balance</span>
                              <span className={`text-sm font-bold ${user.balance < currentTotalCost ? 'text-red-400' : 'text-green-400'}`}>${user.balance.toFixed(2)}</span>
                           </div>
                           {user.balance < currentTotalCost && <span className="text-[9px] font-black uppercase text-red-500 bg-red-500/20 px-2 py-1 rounded">Low Funds</span>}
                        </div>
                     </div>
                     <button 
                        onClick={processRentalPayment} 
                        disabled={isLoading || user.balance < currentTotalCost} 
                        className={`w-full py-5 rounded-[2rem] font-black text-sm uppercase tracking-widest shadow-xl transition-all active:scale-95 flex items-center justify-center gap-2 ${user.balance < currentTotalCost ? 'bg-slate-700 text-slate-500 cursor-not-allowed' : 'bg-blue-600 text-white hover:bg-blue-500'}`}
                     >
                        {isLoading ? <RefreshCw className="animate-spin" size={18} /> : user.balance < currentTotalCost ? 'Top-up Required' : 'Confirm & Deploy'}
                        {!isLoading && user.balance >= currentTotalCost && <Zap size={18} className="fill-white" />}
                     </button>
                  </div>
               </div>
            </div>
          )}
          {userView === 'wallet' && renderUserWallet()}
          {userView === 'my-rentals' && (
            <div className="space-y-10 animate-in fade-in duration-500 pb-12">
               <h1 className="text-4xl font-black uppercase italic tracking-tighter">Deployed Assets</h1>
               {rentals.length > 0 ? (
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-6">{rentals.map(r => <ActiveRentalCard key={r.id} rental={r} onExtend={() => {}} onCredentials={() => setActiveCredentialRental(r)} />)}</div>
               ) : (
                 <div className="py-24 text-center opacity-30 flex flex-col items-center gap-4">
                    <Zap size={48} className="text-slate-700" />
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">No active assets</span>
                 </div>
               )}
            </div>
          )}
          {userView === 'profile' && (
            <UserProfileView 
               user={user} 
               onUpdateUser={(updates) => setUser(u => ({...u, ...updates}))} 
               onSwitchMode={handleSwitchMode} 
               onNavigate={setUserView} 
            />
          )}
          {userView === 'success' && <div className="flex flex-col items-center justify-center py-24 text-center gap-12 animate-in zoom-in-95 duration-500"><div className="w-36 h-36 bg-blue-600 rounded-full flex items-center justify-center shadow-xl shadow-blue-900/40"><CheckCircle2 size={84} className="text-white" /></div><div><h1 className="text-6xl font-black uppercase italic tracking-tighter text-white">READY</h1><p className="text-slate-500 text-xs font-black uppercase mt-6 max-w-sm tracking-[0.2em]">Deployment confirmed. Protocol initiated.</p></div><button onClick={() => setUserView('my-rentals')} className="w-full max-md bg-blue-600 py-8 rounded-[3rem] font-black text-2xl active:scale-95 uppercase tracking-widest text-white italic">ACCESS ASSET</button></div>}
          {userView === 'partner-apply' && renderPartnerApplication()}
          {userView === 'partner-dashboard' && renderPartnerDashboard()}
        </>
      ) : (
        <>
          {adminView === 'dashboard' && (
             <div className="space-y-10 animate-in fade-in duration-500 pb-12">
                <h1 className="text-4xl font-black uppercase italic tracking-tighter text-white">Admin Terminal</h1>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                   <AdminKPI icon={<Zap size={24} className="text-blue-500" />} label="Live Sessions" value={rentals.length.toString()} trend="+4 today" onClick={() => setAdminView('rentals')} />
                   <AdminKPI icon={<Users size={24} className="text-purple-500" />} label="Entity Registry" value={clients.length.toString()} trend="Active" onClick={() => setAdminView('clients')} />
                   <AdminKPI icon={<DollarSign size={24} className="text-green-500" />} label="Gross (24h)" value={`$${revenueStats.today.toFixed(2)}`} trend="+15%" up onClick={() => setAdminView('finance')} />
                   <AdminKPI icon={<ShieldAlert size={24} className="text-red-500" />} label="Alerts" value={partnerRequests.filter(r => r.status === 'pending').length.toString()} trend="Action Req" onClick={() => setAdminView('partners')} />
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                   <div className="lg:col-span-2 glass p-10 rounded-[3rem] border border-white/5 space-y-8 flex flex-col"><h3 className="text-lg font-black uppercase italic tracking-tight flex items-center gap-3"><Activity size={24} className="text-blue-500" /> System Stream</h3><div className="flex-1 space-y-4 overflow-y-auto max-h-48 custom-scrollbar">{logs.slice(0, 3).map(log => (<div key={log.id} className="flex items-center justify-between p-5 bg-white/5 rounded-3xl"><div><span className="font-bold text-sm block italic uppercase">{log.action}</span><span className="text-[10px] text-slate-500 font-black uppercase">{log.adminId}</span></div><span className="text-[11px] font-black text-blue-400 tabular-nums">{new Date(log.timestamp).toLocaleTimeString()}</span></div>))}</div></div>
                   <div className="lg:col-span-1 space-y-6"><div className="glass p-10 rounded-[3rem] border border-red-500/10 space-y-4 relative overflow-hidden"><div className="absolute top-0 right-0 p-6 opacity-20"><ShieldAlert size={64} className="text-red-500" /></div><h3 className="text-[11px] font-black uppercase tracking-widest text-red-500">Risk Radar</h3>{accounts.filter(a => a.riskLevel === 'High').slice(0, 2).map(acc => (<div key={acc.id} className="p-4 bg-red-500/10 rounded-2xl border border-red-500/20"><span className="text-[10px] font-black text-white">{acc.id}</span><span className="text-[9px] text-red-400 block mt-1">Failed login attempts.</span></div>))}</div></div>
                </div>
             </div>
          )}
          {adminView === 'clients' && renderAdminClients()}
          {adminView === 'analytics' && renderAdminAnalytics()}
          {adminView === 'operations' && renderAdminOperations()}
          {adminView === 'partners' && renderAdminPartners()}
          {adminView === 'finance' && renderAdminFinance()}
          {(adminView === 'settings' || adminView === 'profile') && renderAdminSettings()}
          {adminView === 'accounts' && (
             <div className="space-y-8 animate-in slide-in-from-right duration-500 pb-12">
                <div className="flex justify-between items-end"><h1 className="text-4xl font-black uppercase italic tracking-tighter">Core Assets</h1><button className="bg-blue-600 px-8 py-4 rounded-2xl font-black text-xs uppercase tracking-widest text-white shadow-xl"><Plus size={18} /> New core asset</button></div>
                <div className="glass rounded-[3rem] overflow-hidden border border-white/5 shadow-2xl"><div className="overflow-x-auto"><table className="w-full text-left"><thead><tr className="bg-white/5 text-[10px] font-black uppercase tracking-widest text-slate-400"><th className="px-8 py-6">ID / Name</th><th className="px-8 py-6">Status</th><th className="px-8 py-6">Revenue</th><th className="px-8 py-6">Owner</th><th className="px-8 py-6 text-right">Ops</th></tr></thead><tbody className="divide-y divide-white/5">{accounts.map(acc => (<tr key={acc.id} className="hover:bg-white/[0.03] transition-colors group"><td className="px-8 py-6"><span className="font-bold text-sm block italic text-white uppercase">{acc.login}</span><span className="text-[9px] font-mono text-slate-500 uppercase">{acc.id}</span></td><td className="px-8 py-6"><div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[9px] font-black uppercase ${acc.status === 'available' ? 'bg-green-500/10 text-green-500' : acc.status === 'rented' ? 'bg-blue-500/10 text-blue-400' : 'bg-red-500/10 text-red-500'}`}>{acc.status}</div></td><td className="px-8 py-6 font-mono text-xs text-green-400">${acc.totalRevenue}</td><td className="px-8 py-6 text-[10px] font-black uppercase text-slate-500 tracking-widest">{acc.ownerType}</td><td className="px-8 py-6 text-right"><button className="p-2 glass rounded-xl text-slate-600 hover:text-white"><Settings2 size={16}/></button></td></tr>))}</tbody></table></div></div>
             </div>
          )}
          {adminView === 'rentals' && (
            <div className="space-y-8 animate-in slide-in-from-right duration-500">
               <h1 className="text-4xl font-black uppercase italic tracking-tighter text-white">Live Monitor</h1>
               <div className="glass rounded-[3rem] overflow-hidden border border-white/5 shadow-2xl">
                  <table className="w-full text-left">
                     <thead><tr className="bg-white/5 text-[9px] font-black uppercase tracking-widest text-slate-500"><th className="px-8 py-6">Session</th><th className="px-8 py-6">Duration</th><th className="px-8 py-6">Owner</th><th className="px-8 py-6 text-right">Actions</th></tr></thead>
                     <tbody className="divide-y divide-white/5">
                        {accounts.filter(a => a.status === 'rented').map(acc => (
                           <tr key={acc.id} className="hover:bg-white/[0.03]">
                              <td className="px-8 py-6"><div className="flex items-center gap-4"><div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-500 flex items-center justify-center font-black italic">IP</div><div><span className="font-bold text-sm block italic uppercase text-white">{acc.login}</span><span className="text-[10px] text-slate-500 font-black uppercase">Active Entity</span></div></div></td>
                              <td className="px-8 py-6 font-mono text-blue-400">01:42:05</td>
                              <td className="px-8 py-6 text-[10px] font-black uppercase text-slate-500 tracking-widest">{acc.ownerType}</td>
                              <td className="px-8 py-6 text-right"><button className="px-4 py-2 bg-red-500/10 text-red-500 border border-red-500/20 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-500 hover:text-white transition-all">Stop</button></td>
                           </tr>
                        ))}
                     </tbody>
                  </table>
               </div>
            </div>
          )}
        </>
      )}

      {activeCredentialRental && <CredentialDrawer rental={activeCredentialRental} onClose={() => setActiveCredentialRental(null)} />}
      {activeTransactionDetail && <TransactionDrawer tx={activeTransactionDetail} onClose={() => setActiveTransactionDetail(null)} />}
      {activeClientDetail && <ClientDrawer client={activeClientDetail} onClose={() => setActiveClientDetail(null)} />}
      {activePartnerDetail && <ClientDrawer client={activePartnerDetail} onClose={() => setActivePartnerDetail(null)} />}
      
      {showOnboarding && (
         <OnboardingFlow 
            user={user} 
            onComplete={handleOnboardingComplete} 
            onDismiss={handleOnboardingDismiss} 
         />
      )}
    </Layout>
  );
};

const HomeStat = ({ icon, label, value, onClick }: any) => (
  <div onClick={onClick} className="glass p-6 rounded-[2.5rem] flex flex-col items-center text-center gap-2 border-white/5 shadow-xl hover:border-blue-500/20 transition-all cursor-pointer group">
    <div className="text-slate-500 group-hover:text-blue-500 transition-colors">{icon}</div>
    <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{label}</span>
    <span className="text-xl font-black text-white italic tracking-tighter tabular-nums">{value}</span>
  </div>
);

const MenuLink = ({ icon, label, value, onClick, isAction }: any) => (
   <div onClick={onClick} className={`p-8 flex justify-between items-center border-b border-white/5 last:border-0 hover:bg-white/[0.03] transition-all cursor-pointer ${isAction ? 'active:scale-98' : ''}`}>
      <div className="flex items-center gap-6">{icon}<span className={`text-lg font-black uppercase italic tracking-tight ${isAction ? 'text-white' : 'text-slate-300'}`}>{label}</span></div>
      <div className="flex items-center gap-3">{value && <span className="text-[11px] font-black uppercase text-slate-500 tracking-widest">{value}</span>}<ChevronRight size={20} className="text-slate-800" /></div>
   </div>
);

const AdminKPI = ({ icon, label, value, trend, up, onClick }: any) => (
  <div onClick={onClick} className="glass p-6 rounded-[2rem] border border-white/5 hover:border-blue-500/20 transition-all cursor-pointer group space-y-4 shadow-xl">
     <div className="flex justify-between items-start"><div className="p-3 bg-white/5 rounded-2xl text-slate-400 group-hover:text-white group-hover:bg-blue-600 transition-colors duration-300 shadow-lg group-hover:shadow-blue-600/30">{icon}</div>{trend && <div className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border ${up ? 'bg-green-500/10 text-green-500 border-green-500/20' : 'bg-white/5 text-slate-500 border-white/5'}`}>{trend}</div>}</div>
     <div><span className="text-[10px] font-black uppercase text-slate-500 tracking-widest block mb-1">{label}</span><span className="text-3xl font-black italic text-white tracking-tighter tabular-nums">{value}</span></div>
  </div>
);

const DetailRow = ({ label, value }: any) => (
    <div className="flex justify-between items-center text-[10px] font-black uppercase"><span className="text-slate-600 tracking-tighter">{label}</span><span className="text-slate-300">{value}</span></div>
);

export default App;