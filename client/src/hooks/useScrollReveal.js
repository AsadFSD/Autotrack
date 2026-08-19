import { useEffect } from 'react';

// Hook to add scroll reveal behavior to elements with [data-reveal]
// Adds class 'active' when element is intersecting; removes when leaving (reverse transition).
export default function useScrollReveal(options = {}) {
  useEffect(() => {
    const selector = '[data-reveal]';
    const els = Array.from(document.querySelectorAll(selector));
    if (!els.length) return;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const el = entry.target;
        if (entry.isIntersecting) {
          el.classList.add('active');
        } else {
          el.classList.remove('active');
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px', ...options });

    els.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, [options]);
}
