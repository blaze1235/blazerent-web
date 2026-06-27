import React, { useState } from 'react';
import { MessageSquare, Bug, Send, CheckCircle2 } from 'lucide-react';
import { Feedback } from '../types';

interface FeedbackViewProps {
  userId: string;
  onClose: () => void;
}

const FeedbackView: React.FC<FeedbackViewProps> = ({ userId, onClose }) => {
  const [type, setType] = useState<'feedback' | 'bug'>('feedback');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = () => {
    if (!message.trim()) return;

    const newFeedback: Feedback = {
      id: `fb_${Date.now()}`,
      userId,
      type,
      message,
      timestamp: Date.now(),
    };

    const existingFeedback = JSON.parse(localStorage.getItem('user_feedback') || '[]');
    localStorage.setItem('user_feedback', JSON.stringify([...existingFeedback, newFeedback]));

    setSubmitted(true);
    setTimeout(() => {
        onClose();
    }, 2000);
  };

  if (submitted) {
    return (
      <div className="flex flex-col items-center justify-center h-full space-y-6 animate-in fade-in duration-500">
        <div className="w-24 h-24 bg-green-500/20 rounded-full flex items-center justify-center text-green-500">
          <CheckCircle2 size={48} />
        </div>
        <h2 className="text-3xl font-black uppercase italic tracking-tighter text-white">Thank You!</h2>
        <p className="text-slate-400 text-sm font-bold uppercase tracking-widest">Your feedback has been recorded.</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-8 animate-in slide-in-from-bottom duration-500 pb-12">
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-black uppercase italic tracking-tighter text-white">
          User Feedback
        </h1>
        <p className="text-slate-500 text-xs font-black uppercase tracking-widest">
          Help us improve the platform
        </p>
      </div>

      <div className="glass p-8 rounded-[3rem] border border-white/5 shadow-2xl space-y-8">
        <div className="flex justify-center gap-4">
          <button
            onClick={() => setType('feedback')}
            className={`flex-1 py-4 rounded-2xl flex flex-col items-center gap-2 transition-all border ${
              type === 'feedback'
                ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-600/20'
                : 'bg-white/5 border-white/5 text-slate-500 hover:bg-white/10'
            }`}
          >
            <MessageSquare size={24} />
            <span className="text-[10px] font-black uppercase tracking-widest">General Feedback</span>
          </button>
          <button
            onClick={() => setType('bug')}
            className={`flex-1 py-4 rounded-2xl flex flex-col items-center gap-2 transition-all border ${
              type === 'bug'
                ? 'bg-red-500 border-red-400 text-white shadow-lg shadow-red-500/20'
                : 'bg-white/5 border-white/5 text-slate-500 hover:bg-white/10'
            }`}
          >
            <Bug size={24} />
            <span className="text-[10px] font-black uppercase tracking-widest">Report Bug</span>
          </button>
        </div>

        <div className="space-y-2">
          <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest pl-4">
            Your Message
          </label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={type === 'bug' ? "Describe the issue you encountered..." : "Share your thoughts or suggestions..."}
            className="w-full h-48 bg-black/20 border border-white/10 rounded-[2rem] p-6 text-sm font-bold text-white outline-none focus:border-blue-500/50 transition-colors resize-none"
          />
        </div>

        <button
          onClick={handleSubmit}
          disabled={!message.trim()}
          className="w-full py-5 bg-white text-black rounded-[2rem] font-black text-sm uppercase tracking-widest shadow-xl hover:bg-slate-200 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          <Send size={18} />
          Submit Feedback
        </button>
      </div>
    </div>
  );
};

export default FeedbackView;
