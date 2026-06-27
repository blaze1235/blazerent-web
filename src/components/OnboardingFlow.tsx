import React, { useState, useEffect } from 'react';
import { Zap, Clock, Handshake, ChevronRight, X, Image as ImageIcon } from 'lucide-react';
import { User } from '../types';

interface OnboardingFlowProps {
  user: User;
  onComplete: (userUpdate?: Partial<User>) => void;
  onDismiss: () => void;
}

const STEPS = [
  {
    title: "Welcome to BlazeRent",
    description: "The premium destination for instant Counter-Strike 2 Prime asset deployments.",
    icon: <Zap size={48} className="text-blue-500" />
  },
  {
    title: "Instant Delivery",
    description: "No waiting. Secure transmission protocol ensures you get access the second you need it.",
    icon: <Clock size={48} className="text-purple-500" />
  },
  {
    title: "Partner Program",
    description: "Monetize your own assets. Share revenue and track your impact on our global ledger.",
    icon: <Handshake size={48} className="text-yellow-500" />
  },
  {
    title: "Your Identity",
    description: "Set up your node profile before you enter the marketplace.",
    icon: <ImageIcon size={48} className="text-white" />
  }
];

const OnboardingFlow: React.FC<OnboardingFlowProps> = ({ user, onComplete, onDismiss }) => {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(user.name);
  const [bio, setBio] = useState(user.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl || '');

  const handleNext = () => {
    if (step < STEPS.length - 1) {
      setStep(step + 1);
    } else {
      onComplete({ name, bio, avatarUrl });
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const url = URL.createObjectURL(e.target.files[0]);
      setAvatarUrl(url);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-xl flex items-center justify-center p-4 animate-in fade-in duration-300">
      <div className="absolute top-6 right-6">
        <button onClick={onDismiss} className="p-3 bg-white/5 rounded-full text-slate-400 hover:text-white transition-colors">
          <X size={24} />
        </button>
      </div>

      <div className="w-full max-w-md bg-[#0F172A] border border-white/10 rounded-[3rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-500 flex flex-col relative">
        <div className="flex h-1 gap-1 px-8 pt-8">
          {STEPS.map((_, i) => (
            <div key={i} className={`flex-1 h-full rounded-full transition-colors duration-300 ${i <= step ? 'bg-blue-500' : 'bg-white/10'}`} />
          ))}
        </div>

        <div className="p-8 sm:p-10 flex-1 flex flex-col items-center text-center space-y-6">
          <div className="h-32 w-32 bg-[#090E1A] rounded-full border border-white/5 shadow-2xl flex items-center justify-center mb-4 relative overflow-hidden">
            {step === 3 && avatarUrl ? (
              <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
            ) : (
              STEPS[step].icon
            )}
            {step === 3 && (
              <label className="absolute inset-0 bg-black/50 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer">
                <ImageIcon size={24} className="text-white" />
                <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
              </label>
            )}
          </div>

          <h2 className="text-3xl font-black uppercase italic tracking-tighter text-white">
            {STEPS[step].title}
          </h2>
          <p className="text-slate-400 text-sm font-medium tracking-wide">
            {STEPS[step].description}
          </p>

          {step === 3 && (
            <div className="w-full space-y-4 pt-4 text-left">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest pl-4 block">Callsign (Display Name)</label>
                <input 
                  type="text" 
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-black/20 border border-white/10 rounded-2xl p-4 text-sm font-bold text-white outline-none focus:border-blue-500/50 transition-colors"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest pl-4 block">Bio (Optional)</label>
                <textarea 
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Tell us about your rank or playstyle..."
                  className="w-full bg-black/20 border border-white/10 rounded-2xl p-4 text-sm font-bold text-white outline-none focus:border-blue-500/50 transition-colors resize-none h-24"
                />
              </div>
            </div>
          )}
        </div>

        <div className="p-8 pb-10 bg-gradient-to-t from-black/20 to-transparent">
          <button 
            onClick={handleNext} 
            className="w-full py-5 bg-blue-600 rounded-[2rem] font-black text-sm uppercase tracking-widest shadow-xl shadow-blue-600/20 active:scale-95 transition-all text-white flex items-center justify-center gap-2"
          >
            {step === STEPS.length - 1 ? 'Complete Setup' : 'Continue'}
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default OnboardingFlow;
