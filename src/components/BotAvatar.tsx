import React from 'react';

interface BotAvatarProps {
  className?: string;
  isThinking?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const BotAvatar: React.FC<BotAvatarProps> = ({ className = '', isThinking = false, size = 'md' }) => {
  const sizeMap = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-12 h-12',
  };

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-xl bg-[#EA580C] border-2 border-[#0F172A] shadow-[2px_2px_0px_#0F172A] ${sizeMap[size]} ${className}`}
    >
      <div className="w-full h-full bg-[#FFFBEB] rounded-[8px] flex items-center justify-center overflow-hidden">
        <svg
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`w-3/4 h-3/4 transition-transform ${isThinking ? 'animate-bounce' : ''}`}
        >
          {/* Chat Bubble Body */}
          <path
            d="M6 10C6 7.79086 7.79086 6 10 6H26C28.2091 6 30 7.79086 30 10V20C30 22.2091 28.2091 24 26 24H16L10 29V24H10C7.79086 24 6 22.2091 6 20V10Z"
            fill="#EA580C"
            stroke="#0F172A"
            strokeWidth="1.5"
          />
          {/* Eyes */}
          <circle cx="13" cy="14" r="2" fill="#FFFFFF" className={isThinking ? 'animate-ping' : ''} />
          <circle cx="23" cy="14" r="2" fill="#FFFFFF" className={isThinking ? 'animate-ping' : ''} />
          {/* Witty Smile */}
          <path d="M14 18C14 18 16 20 18 20C20 20 22 18 22 18" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
      {isThinking && (
        <span className="absolute -top-1.5 -right-1.5 flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FACC15] opacity-75"></span>
          <span className="relative inline-flex rounded-full h-3 w-3 bg-[#FACC15] border border-[#0F172A]"></span>
        </span>
      )}
    </div>
  );
};
