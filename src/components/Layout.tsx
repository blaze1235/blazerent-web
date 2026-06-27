import React from 'react';
import { 
  Zap, Clock, Wallet, User as UserIcon, 
  LayoutDashboard, Settings2, ChevronLeft, ShieldCheck, Home,
  Database, Activity, DollarSign, Settings, Menu, Users, BarChart3, Radio, FileText, Handshake, MessageSquare
} from 'lucide-react';
import { AppMode, UserView, AdminView } from '../types';

interface LayoutProps {
  children: React.ReactNode;
  mode: AppMode;
  currentView: string;
  setView: (view: any) => void;
  onBack?: () => void;
  showBack?: boolean;
  t: any;
  userBalance: number;
}

const Layout: React.FC<LayoutProps> = ({ children, mode, currentView, setView, onBack, showBack, t, userBalance }) => {
  const isUser = mode === 'user';

  return (
    <div className="min-h-screen bg-[#090E1A] text-white flex flex-col lg:flex-row overflow-hidden font-sans selection:bg-blue-500/30">
      {/* Responsive Sidebar (Desktop Only) */}
      <aside className="hidden lg:flex flex-col w-72 h-screen glass border-r border-white/5 p-6 sticky top-0 shrink-0 z-50 overflow-y-auto custom-scrollbar">
        <div className="flex items-center gap-3 mb-12">
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center shadow-[0_0_20px_rgba(59,130,246,0.4)]">
            <Zap size={24} className="fill-white" />
          </div>
          <span className="font-black text-2xl tracking-tighter">
            <span className="text-blue-500 italic">BLAZE</span>
            <span className="text-white">RENT</span>
          </span>
        </div>

        <nav className="flex-1 space-y-2">
          {isUser ? (
            <>
              <SidebarButton active={currentView === 'home'} onClick={() => setView('home')} icon={<Home size={20} />} label="Home" />
              <SidebarButton active={currentView === 'marketplace' || currentView === 'detail'} onClick={() => setView('marketplace')} icon={<Zap size={20} />} label="Rent Account" />
              <SidebarButton active={currentView === 'my-rentals'} onClick={() => setView('my-rentals')} icon={<Clock size={20} />} label="My Rentals" />
              <SidebarButton active={currentView === 'wallet'} onClick={() => setView('wallet')} icon={<Wallet size={20} />} label="Wallet" />
              <SidebarButton active={currentView === 'profile'} onClick={() => setView('profile')} icon={<UserIcon size={20} />} label="Profile" />
              <SidebarButton active={currentView === 'feedback'} onClick={() => setView('feedback')} icon={<MessageSquare size={20} />} label="Feedback" />
            </>
          ) : (
            <>
              <div className="px-4 py-2 text-[10px] font-black uppercase text-slate-500 tracking-widest mt-2">Overview</div>
              <SidebarButton active={currentView === 'dashboard'} onClick={() => setView('dashboard')} icon={<LayoutDashboard size={20} />} label="Dashboard" />
              <SidebarButton active={currentView === 'analytics'} onClick={() => setView('analytics')} icon={<BarChart3 size={20} />} label="Analytics" />
              
              <div className="px-4 py-2 text-[10px] font-black uppercase text-slate-500 tracking-widest mt-6">Management</div>
              <SidebarButton active={currentView === 'clients'} onClick={() => setView('clients')} icon={<Users size={20} />} label="Clients" />
              <SidebarButton active={currentView === 'partners'} onClick={() => setView('partners')} icon={<Handshake size={20} />} label="Partners" />
              <SidebarButton active={currentView === 'accounts'} onClick={() => setView('accounts')} icon={<Database size={20} />} label="Inventory" />
              <SidebarButton active={currentView === 'rentals'} onClick={() => setView('rentals')} icon={<Activity size={20} />} label="Live Sessions" />
              
              <div className="px-4 py-2 text-[10px] font-black uppercase text-slate-500 tracking-widest mt-6">System</div>
              <SidebarButton active={currentView === 'finance'} onClick={() => setView('finance')} icon={<DollarSign size={20} />} label="Finance" />
              <SidebarButton active={currentView === 'operations'} onClick={() => setView('operations')} icon={<Radio size={20} />} label="Operations" />
              <SidebarButton active={currentView === 'settings'} onClick={() => setView('settings')} icon={<Settings size={20} />} label="Settings" />
            </>
          )}
        </nav>

        <div className="mt-8 pt-6 border-t border-white/5">
          <div className="glass p-4 rounded-2xl flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-[10px] text-slate-500 font-black uppercase tracking-widest">Balance</span>
              <span className="text-lg font-black text-blue-400">${userBalance.toFixed(2)}</span>
            </div>
            <button onClick={() => setView('wallet')} className="w-8 h-8 bg-blue-600/10 text-blue-500 rounded-lg flex items-center justify-center hover:bg-blue-600 hover:text-white transition-all">
              <Wallet size={16} />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 max-h-screen">
        {/* Top Header (Mobile focus) */}
        <header className="lg:hidden sticky top-0 z-40 px-6 py-4 glass flex items-center justify-between border-b border-white/5">
          <div className="flex items-center gap-4">
            {showBack && (
              <button onClick={onBack} className="p-1.5 hover:bg-white/10 rounded-full transition-colors">
                <ChevronLeft size={24} />
              </button>
            )}
            <span className="font-bold text-xl tracking-tighter flex items-center gap-2">
              <span className="text-blue-500 italic drop-shadow-[0_0_10px_rgba(59,130,246,0.3)]">BLAZE</span>
              {mode === 'admin' && (
                <span className="px-1.5 py-0.5 bg-red-500/10 text-red-500 text-[8px] font-black rounded-md border border-red-500/20 tracking-widest uppercase">Admin</span>
              )}
            </span>
          </div>
          
          <div className="flex items-center gap-4">
             {isUser && (
                <div className="text-right">
                  <span className="text-sm font-black text-blue-400">${userBalance.toFixed(2)}</span>
                </div>
             )}
             <div className="bg-blue-500/10 border border-blue-500/20 px-3 py-1.5 rounded-full flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse shadow-[0_0_8px_rgba(59,130,246,1)]"></div>
                <span className="text-[9px] font-black text-blue-400 uppercase tracking-widest">Live</span>
             </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden safe-bottom px-6 py-6 lg:py-12 lg:px-12 max-w-7xl mx-auto w-full custom-scrollbar">
          {children}
          {/* Spacer for mobile bottom nav */}
          <div className="h-24 lg:hidden" />
        </main>

        {/* Mobile Bottom Navbar (User / Admin) */}
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 px-2 pb-6 pt-2 glass safe-bottom flex items-center justify-around border-t border-white/5 shadow-2xl">
          {isUser ? (
            <>
              <NavButton active={currentView === 'home'} onClick={() => setView('home')} icon={<Home size={22} />} label="Home" />
              <NavButton active={currentView === 'marketplace'} onClick={() => setView('marketplace')} icon={<Zap size={22} />} label="Rent" />
              <NavButton active={currentView === 'my-rentals'} onClick={() => setView('my-rentals')} icon={<Clock size={22} />} label="Assets" />
              <NavButton active={currentView === 'wallet'} onClick={() => setView('wallet')} icon={<Wallet size={22} />} label="Wallet" />
              <NavButton active={currentView === 'profile'} onClick={() => setView('profile')} icon={<UserIcon size={22} />} label="Menu" />
            </>
          ) : (
            <>
              <NavButton active={currentView === 'dashboard'} onClick={() => setView('dashboard')} icon={<LayoutDashboard size={22} />} label="Dash" />
              <NavButton active={currentView === 'clients'} onClick={() => setView('clients')} icon={<Users size={22} />} label="Users" />
              <NavButton active={currentView === 'rentals'} onClick={() => setView('rentals')} icon={<Activity size={22} />} label="Live" />
              <NavButton active={currentView === 'finance'} onClick={() => setView('finance')} icon={<DollarSign size={22} />} label="$$$" />
              <NavButton active={currentView === 'settings' || currentView === 'profile'} onClick={() => setView('settings')} icon={<Settings size={22} />} label="Admin" />
            </>
          )}
        </nav>
      </div>
    </div>
  );
};

const SidebarButton = ({ active, onClick, icon, label }: any) => (
  <button 
    onClick={onClick}
    className={`w-full flex items-center gap-4 px-4 py-3 rounded-2xl transition-all duration-300 ${active ? 'bg-blue-600 text-white shadow-xl shadow-blue-600/30' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
  >
    <span className={`${active ? 'scale-110' : ''} transition-transform`}>{icon}</span>
    <span className="text-sm font-black uppercase tracking-widest">{label}</span>
  </button>
);

const NavButton = ({ active, onClick, icon, label }: any) => (
  <button 
    onClick={onClick}
    className={`flex flex-col items-center gap-1 shrink-0 px-4 py-1 transition-all duration-300 ${active ? 'text-blue-500 scale-110 font-black' : 'text-slate-500 hover:text-slate-300'}`}
  >
    {icon}
    <span className="text-[8px] uppercase font-black tracking-widest">{label}</span>
  </button>
);

export default Layout;