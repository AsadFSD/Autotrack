import React from 'react';

const OverdueBadge = ({ nextDueDate, className = '' }) => {
  if (!nextDueDate) return <span className={`badge badge-secondary ${className}`}>No Date</span>;

  const today = new Date();
  const due   = new Date(nextDueDate);
  const diff  = Math.ceil((due - today) / 86400000);

  if (diff < 0)  return <span className={`badge badge-danger ${className}`}>Overdue</span>;
  if (diff <= 7) return <span className={`badge badge-warning ${className}`}>Due in {diff}d</span>;
  return <span className={`badge badge-success ${className}`}>Scheduled</span>;
};

export default OverdueBadge;
