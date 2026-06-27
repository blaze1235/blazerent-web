
import React, { useState, useEffect } from 'react';
import { Rental } from '../types';
import { Zap, Clock, RefreshCw, Key } from 'lucide-react';

interface ActiveRentalCardProps {
  rental: Rental;
  onExtend: () => void;
  onCredentials: () => void;
}

const ActiveRentalCard: React.FC<ActiveRentalCardProps> = ({ rental, onExtend, onCredentials }) => {
  const [timeLeft, setTimeLeft] = useState<string>('');
  const [percent, setPercent] = useState<number>(100);

  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      const distance = rental.endTime - now;
      
      if (distance < 0) {
        setTimeLeft('Expired');
        setPercent(0);
        clearInterval(timer);
        return;
      }

      const totalDuration = rental.endTime - rental.startTime;
      setPercent(Math.max(0, (distance / totalDuration) * 100));

      const hours = Math.floor(distance / (1000 * 60 * 60));
      const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((distance % (1000 * 60)) / 1000);
      
      if (hours > 0) setTimeLeft(`${hours}h ${minutes}m`);
      else if (minutes > 0) setTimeLeft(`${minutes}m ${seconds}s`);
      else setTimeLeft(`${seconds}s`);
    }, 1000);

    return () => clearInterval(timer);
  }, [rental.endTime, rental.startTime]);

  return (
    <div className="glass p-6 rounded-[2.5rem] space-y-6 border border-white/5 hover:border-blue-500/20 transition-all shadow-xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl overflow-hidden border border-white/10">
            <img src={rental.icon} alt="" className="w-full h-full object-cover" />
          </div>
          <div>
            <h4 className="font-black text-base uppercase italic tracking-tighter">{rental.productName}</h4>
            <div className="flex items-center gap-1.5 text-[9px] font-black text-blue-400 uppercase tracking-widest">
              <Zap size={12} className="fill-blue-400" />
              <span>Session In Progress</span>
            </div>
          </div>
        </div>
        <div className="px-3 py-1 rounded-full bg-blue-500/10 text-blue-400 text-[10px] font-black border border-blue-500/20 shadow-[0_0_15px_rgba(59,130,246,0.2)]">
          LIVE
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex justify-between text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">
          <span>Deployment Remaining</span>
          <span className="text-white tabular-nums">{timeLeft}</span>
        </div>
        <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden shadow-inner">
          <div 
            className={`h-full transition-all duration-1000 shadow-[0_0_8px_rgba(0,0,0,0.5)] ${percent < 15 ? 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]' : 'bg-blue-600 shadow-[0_0_10px_rgba(59,130,246,0.5)]'}`}
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      <div className="flex gap-3">
        <button 
          onClick={onExtend}
          className="flex-1 bg-white/5 py-4 rounded-2xl flex items-center justify-center gap-2 transition-all hover:bg-white/10 active:scale-95 border border-white/5"
        >
          <RefreshCw size={16} className="text-slate-500" />
          <span className="text-[10px] font-black uppercase tracking-widest">Extend</span>
        </button>
        <button 
          onClick={onCredentials}
          className="flex-1 bg-blue-600 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest active:scale-95 transition-all shadow-xl shadow-blue-600/30 flex items-center justify-center gap-2"
        >
          <Key size={16} />
          Access
        </button>
      </div>
    </div>
  );
};

export default ActiveRentalCard;
