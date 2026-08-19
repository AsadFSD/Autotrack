import React from 'react';

const Testimonial = ({ quote, name, role, active }) => {
  return (
    <blockquote className={`testimonial card ${active ? 'active' : ''}`}> 
      <p className="quote">“{quote}”</p>
      <div className="author">
        <div className="avatar" aria-hidden>👤</div>
        <div>
          <div className="name">{name}</div>
          <div className="role muted">{role}</div>
        </div>
      </div>
    </blockquote>
  );
};

export default Testimonial;
