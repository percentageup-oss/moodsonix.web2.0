import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { MoodsonixLogo } from './MoodsonixLogo';

export const WelcomeSplash: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setFading(true);
      const finishTimer = setTimeout(() => {
        localStorage.setItem('moodsonix_visited', 'true');
        onComplete();
      }, 500);
      return () => clearTimeout(finishTimer);
    }, 1800);

    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#070A08] text-[#F3F7F4] transition-opacity duration-500 overflow-hidden ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Ambient Brand & Accent Radial Glow */}
      <div
        className="absolute w-[420px] h-[420px] rounded-full blur-3xl opacity-30 pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgba(61, 255, 143, 0.35), transparent 70%)' }}
      />

      <div className="relative flex flex-col items-center text-center px-6">
        <div className="relative mb-5 flex items-center justify-center">
          <div className="absolute -inset-3 rounded-[32px] bg-[#3DFF8F]/12 animate-ping opacity-30" />
          <MoodsonixLogo size="lg" showWordmark={false} animated />
        </div>

        <h1 className="font-serif text-3xl font-semibold tracking-tight lowercase text-[#F3F7F4] mb-1.5 flex items-center gap-2">
          <span>moodsonix</span>
          <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#3DFF8F] text-[#070A08] font-mono font-semibold">
            2.0
          </span>
        </h1>
        <p className="text-[11px] text-[#8A9A90] font-mono uppercase tracking-[0.18em] flex items-center gap-1.5 mt-1">
          <Sparkles className="w-3.5 h-3.5 text-[#3DFF8F]" />
          <span>AI-Powered Music Discovery</span>
        </p>
      </div>
    </div>
  );
};
