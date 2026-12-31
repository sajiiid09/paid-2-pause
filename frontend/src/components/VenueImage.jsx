import React, { useState } from 'react';
import { resolveApiUrl } from '../services/api.js';

const CAT_FALLBACK = {
  food: ['#FEF6DF', '#704A00'],
  gaming: ['#FDEBF0', '#9E1E48'],
  sports: ['#E4F5F8', '#095663'],
  creative: ['#FDEBF0', '#9E1E48'],
  outdoor: ['#E6F5EC', '#0F4D2C'],
};

/**
 * Renders a venue's direct Google Maps photo with no-referrer policy and graceful fallback.
 */
export default function VenueImage({
  src,
  alt,
  category = 'food',
  className = '',
  eager = false,
}) {
  const [failed, setFailed] = useState(false);
  const [bg, fg] = CAT_FALLBACK[category] || CAT_FALLBACK.food;

  if (src && !failed) {
    return (
      <img
        src={src.startsWith('/api/') ? resolveApiUrl(src) : src}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`object-cover bg-[var(--color-paper-3)] ${className}`}
      />
    );
  }

  return (
    <div
      className={`flex items-end p-2.5 select-none ${className}`}
      style={{ backgroundColor: bg, color: fg }}
      aria-hidden="true"
    >
      <span className="brand-display text-xl leading-none opacity-80">
        {String(alt || 'P2P')
          .replace(/[^A-Za-z0-9ঀ-৿]/g, '')
          .slice(0, 2)
          .toUpperCase()}
      </span>
    </div>
  );
}
