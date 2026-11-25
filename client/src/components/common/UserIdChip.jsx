import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';

const UserIdChip = ({ user }) => {
  const [copied, setCopied] = useState(false);
  if (!user) return null;

  const rawUsername = user.username 
    ? user.username.replace(/^@/, '') 
    : (user.email ? user.email.split('@')[0] : (user.name ? user.name.toLowerCase().replace(/\s+/g, '') : (user.id ? user.id.slice(0, 8) : 'user')));

  const displayHandle = `@${rawUsername}`;

  const handleCopy = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(displayHandle).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={`Click to copy username: ${displayHandle}`}
      aria-label={`Copy username ${displayHandle}`}
      className="group relative inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold bg-slate-100/90 hover:bg-blue-50 border border-slate-200/90 hover:border-blue-300 text-slate-700 hover:text-blue-700 transition-all cursor-pointer shadow-2xs select-none max-w-[125px] sm:max-w-[170px]"
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span className="text-emerald-700 font-bold text-[11px] sm:text-xs">Copied!</span>
        </>
      ) : (
        <>
          <span className="truncate font-mono font-medium text-[11px] sm:text-xs text-slate-700 group-hover:text-blue-700">
            {displayHandle}
          </span>
          <Copy className="w-3 h-3 text-slate-400 group-hover:text-blue-600 shrink-0 transition-colors" />
        </>
      )}
    </button>
  );
};

export default UserIdChip;

