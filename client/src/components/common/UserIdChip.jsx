import React, { useState } from 'react';


const UserIdChip = ({ user }) => {
  const [copied, setCopied] = useState(false);
  if (!user?.id) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(user.id).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  const short = user.id.slice(0, 8) + '…';

  return (
    <span
      className="user-id-chip"
      onClick={handleCopy}
      title={`Full ID: ${user.id} – click to copy`}
      aria-label="Copy user ID"
    >
      <span className="uid-label">UID:</span>
      <span>{copied ? '✓ Copied' : short}</span>
    </span>
  );
};

export default UserIdChip;
