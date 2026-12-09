import React from 'react';

/**
 * Crisp, flat hand-drawn style GTA-inspired Dhaka doodles for the light hero strip.
 * Zero gradients — pure ink outlines + flat Vice/San Andreas accent fills.
 */
export default function HeroDoodles() {
  return (
    <div
      className="hidden md:flex items-center gap-3 select-none pointer-events-none shrink-0"
      aria-hidden="true"
    >
      {/* Taka Cash Coin Doodle */}
      <svg width="46" height="46" viewBox="0 0 48 48" fill="none">
        <circle cx="24" cy="24" r="19" fill="#FEF6DF" stroke="#14181F" strokeWidth="2.2" />
        <circle cx="24" cy="24" r="14.5" stroke="#E59F12" strokeWidth="1.6" strokeDasharray="3 3" />
        <text
          x="24"
          y="30"
          textAnchor="middle"
          fontSize="19"
          fontWeight="800"
          fill="#1B7F4B"
          fontFamily="Inter, sans-serif"
        >
          ৳
        </text>
      </svg>

      {/* Pizza / Street Food Slice Doodle */}
      <svg width="48" height="46" viewBox="0 0 50 48" fill="none">
        <path
          d="M8 15C18 8 32 8 42 15L25 42L8 15Z"
          fill="#FEF6DF"
          stroke="#14181F"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M9.5 14.5C18.5 9.5 31.5 9.5 40.5 14.5"
          stroke="#E59F12"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <circle cx="21" cy="22" r="2.7" fill="#E04372" stroke="#14181F" strokeWidth="1.4" />
        <circle cx="29.5" cy="23.5" r="2.5" fill="#E04372" stroke="#14181F" strokeWidth="1.4" />
        <circle cx="25" cy="31" r="2.3" fill="#1B7F4B" stroke="#14181F" strokeWidth="1.4" />
      </svg>

      {/* Dhaka Rickshaw Hood Doodle */}
      <svg width="62" height="46" viewBox="0 0 64 48" fill="none">
        <path
          d="M14 28V16C14 10.5 19 7 26 7H34L38 20H48L51 28H14Z"
          fill="#FDEBF0"
          stroke="#14181F"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M22 7V20M30 7V20" stroke="#E04372" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="20" cy="34" r="7.5" fill="#FFFDF9" stroke="#14181F" strokeWidth="2.2" />
        <circle cx="20" cy="34" r="2.2" fill="#E59F12" />
        <circle cx="46" cy="34" r="7.5" fill="#FFFDF9" stroke="#14181F" strokeWidth="2.2" />
        <circle cx="46" cy="34" r="2.2" fill="#0D8A9E" />
        <path d="M27.5 34H38.5" stroke="#14181F" strokeWidth="2" strokeLinecap="round" />
      </svg>

      {/* Vice Palm Tree + Star Doodle */}
      <svg width="50" height="46" viewBox="0 0 52 48" fill="none">
        <path
          d="M27 42C26 33 27 25 30 18"
          stroke="#14181F"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M30 18C23 13 15 14 10 19C16 18 22 18 28 20"
          fill="#E6F5EC"
          stroke="#1B7F4B"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M30 18C29 10 22 6 16 7C21 10 25 13 29 18"
          fill="#E4F5F8"
          stroke="#0D8A9E"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M30 18C37 13 44 15 47 20C41 19 36 19 30 20"
          fill="#E6F5EC"
          stroke="#1B7F4B"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M11 8L12.6 11.4L16.3 11.8L13.5 14.3L14.2 18L11 16.1L7.8 18L8.5 14.3L5.7 11.8L9.4 11.4L11 8Z"
          fill="#E59F12"
          stroke="#14181F"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
