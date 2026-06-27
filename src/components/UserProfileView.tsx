import React, { useState } from 'react';
import { Camera, Save, X, Edit3, ShieldCheck, LogOut, Bell, Globe, MessageSquare } from 'lucide-react';
import { User, AppMode, UserView } from '../types';

interface UserProfileViewProps {
  user: User;
  onUpdateUser: (updates: Partial<User>) => void;
  onSwitchMode: (mode: AppMode) => void;
  onNavigate: (view: UserView) => void;
}

const UserProfileView: React.FC<UserProfileViewProps> = ({ user, onUpdateUser, onSwitchMode, onNavigate }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(user.name);
  const [bio, setBio] = useState(user.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl || '');

  const handleSave = () => {
    onUpdateUser({ name, bio, avatarUrl });
    setIsEditing(false);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const url = URL.createObjectURL(e.target.files[0]);
      setAvatarUrl(url);
    }
  };

  const MenuLink = ({ icon, label, value, onClick, isAction }: any) => (
    <div onClick={onClick} className={`p-8 flex justify-between items-center border-b border-white/5 last:border-0 hover:bg-white/[0.03] transition-all cursor-pointer ${isAction ? 'active:scale-98' : ''}`}>
      <div className="flex items-center gap-6">{icon}<span className={`text-lg font-black uppercase italic tracking-tight ${isAction ? 'text-white' : 'text-slate-300'}`}>{label}</span></div>
      <div className="flex items-center gap-3">{value && <span className="text-[11px] font-black uppercase text-slate-500 tracking-widest">{value}</span>}</div>
    </div>
  );

  return (
    <div className="space-y-8 animate-in slide-in-from-bottom duration-500 max-w-2xl mx-auto py-8 pb-12">
      <div className="glass p-8 sm:p-12 rounded-[4rem] border border-blue-500/10 flex flex-col sm:flex-row items-center sm:items-start gap-8 shadow-2xl relative overflow-hidden group">
        <div className="relative">
          <div className="w-32 h-32 rounded-[2.5rem] bg-gradient-to-br from-blue-600 to-blue-950 flex items-center justify-center font-black text-5xl italic text-white shadow-2xl overflow-hidden shrink-0">
            {avatarUrl ? (
              <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
            ) : (
              user.name[0]
            )}
          </div>
          {isEditing && (
            <label className="absolute bottom-[-10px] right-[-10px] w-12 h-12 bg-white text-black rounded-2xl flex items-center justify-center shadow-xl cursor-pointer hover:scale-105 transition-transform">
              <Camera size={20} />
              <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
            </label>
          )}
        </div>

        <div className="flex-1 w-full text-center sm:text-left space-y-4">
          <div className="flex justify-between items-start">
            <div className="flex-1">
              {isEditing ? (
                <input 
                  type="text" 
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-transparent border-b-2 border-white/20 pb-2 text-3xl font-black italic uppercase tracking-tighter text-white outline-none focus:border-blue-500 transition-colors"
                />
              ) : (
                <h2 className="text-3xl font-black italic uppercase tracking-tighter text-white">{user.name}</h2>
              )}
              <span className="text-xs text-slate-500 font-black uppercase tracking-widest block mt-2">Global Identity</span>
            </div>

            {!isEditing ? (
              <button onClick={() => setIsEditing(true)} className="p-3 bg-white/5 rounded-2xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors">
                <Edit3 size={18} />
              </button>
            ) : (
              <div className="flex gap-2">
                <button onClick={() => { setIsEditing(false); setName(user.name); setBio(user.bio || ''); setAvatarUrl(user.avatarUrl || ''); }} className="p-3 bg-white/5 rounded-2xl text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors">
                  <X size={18} />
                </button>
                <button onClick={handleSave} className="p-3 bg-blue-600 rounded-2xl text-white shadow-lg shadow-blue-600/30 hover:bg-blue-500 transition-colors">
                  <Save size={18} />
                </button>
              </div>
            )}
          </div>

          <div className="w-full h-px bg-white/5 my-4" />

          {isEditing ? (
            <textarea 
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Write a short bio..."
              className="w-full bg-black/20 border border-white/5 rounded-2xl p-4 text-sm font-bold text-white outline-none focus:border-blue-500/50 transition-colors resize-none h-24"
            />
          ) : (
            <p className="text-sm font-medium text-slate-400 italic">
              {user.bio ? `"${user.bio}"` : "No bio provided yet."}
            </p>
          )}
        </div>
      </div>

      <div className="glass rounded-[3rem] overflow-hidden border border-white/5 shadow-2xl">
        <MenuLink icon={<Bell size={20} className="text-blue-500" />} label="Signal Notifications" value={user.notifications.started ? "Active" : "Off"} onClick={() => onUpdateUser({ notifications: { ...user.notifications, started: !user.notifications.started }})} />
        <MenuLink icon={<MessageSquare size={20} className="text-yellow-500" />} label="Send Feedback" onClick={() => onNavigate('feedback')} />
        {user.role === 'admin' && <MenuLink icon={<ShieldCheck size={20} className="text-red-500" />} label="Console Access" onClick={() => onSwitchMode('admin')} isAction />}
        <MenuLink icon={<Globe size={20} className="text-slate-500" />} label="Interface Language" value={user.language.toUpperCase()} />
      </div>

      <button className="w-full py-7 rounded-[3rem] glass border border-red-500/10 text-red-500 font-black text-xs uppercase tracking-widest flex items-center justify-center gap-3 active:scale-95 transition-all hover:bg-red-500/5">
        <LogOut size={20} /> Terminate Session
      </button>
    </div>
  );
};

export default UserProfileView;
