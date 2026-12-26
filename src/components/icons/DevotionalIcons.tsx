import React from 'react';

export interface DevotionalIconProps {
  className?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
}

const baseProps = (props: DevotionalIconProps) => ({
  viewBox: '0 0 24 24',
  fill: 'none',
  xmlns: 'http://www.w3.org/2000/svg',
  className: props.className ?? 'w-6 h-6',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': props['aria-hidden'] ?? true,
});

/** Sacred Panchang-inspired calendar with top sun/tithi crest & clean date grid. */
export const PanchangCalendarIcon: React.FC<DevotionalIconProps> = (props) => (
  <svg {...baseProps(props)}>
    <rect x="3.5" y="5.5" width="17" height="15" rx="3" fill="currentColor" fillOpacity="0.08" />
    <path d="M8 3.5v3.5M16 3.5v3.5" />
    <path d="M3.5 10h17" />
    {/* Subtle Panchang crescent + tilak dot */}
    <path d="M12 12.2a2.1 2.1 0 1 0 1.9 2.9 1.65 1.65 0 1 1-1.9-2.9Z" fill="currentColor" strokeWidth="0.4" />
    <circle cx="8" cy="14" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="16" cy="14" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="8" cy="17.3" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="12" cy="17.3" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="16" cy="17.3" r="0.9" fill="currentColor" stroke="none" />
  </svg>
);

/** Traditional hanging temple bell (घंटा) for festivals & utsava. */
export const TempleBellIcon: React.FC<DevotionalIconProps> = (props) => (
  <svg {...baseProps(props)}>
    <path d="M12 3v2" />
    <circle cx="12" cy="5.8" r="1.2" fill="currentColor" fillOpacity="0.2" />
    <path
      d="M12 7c-3.1 0-5.1 2.3-5.3 5.7-.2 2.4-1.2 3.9-2.2 4.8h15c-1-.9-2-2.4-2.2-4.8C17.1 9.3 15.1 7 12 7Z"
      fill="currentColor"
      fillOpacity="0.12"
    />
    <path d="M7.5 13.5h9" strokeOpacity="0.45" />
    <path d="M10.2 17.5a1.8 1.8 0 0 0 3.6 0" />
    <path d="M4.2 8.2c.6-.7 1.3-1.2 2-1.5M19.8 8.2c-.6-.7-1.3-1.2-2-1.5" strokeOpacity="0.55" />
  </svg>
);

/** Traditional sacred tied manuscript pothi (पोथी) for Stotra & Granth Sangrah. */
export const SacredPothiIcon: React.FC<DevotionalIconProps> = (props) => (
  <svg {...baseProps(props)}>
    <rect x="2.8" y="6.2" width="18.4" height="11.6" rx="2.4" fill="currentColor" fillOpacity="0.1" />
    <path d="M2.8 10h18.4" strokeOpacity="0.5" />
    <path d="M2.8 14h18.4" strokeOpacity="0.35" />
    {/* Tied cloth band & diamond clasp */}
    <path d="M10.3 6.2v11.6M13.7 6.2v11.6" />
    <path d="M12 10.2l1.6 1.8-1.6 1.8-1.6-1.8Z" fill="currentColor" fillOpacity="0.45" strokeWidth="1.2" />
    {/* Subtle scroll edges */}
    <path d="M5.5 17.8v1.2a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-1.2" strokeOpacity="0.65" />
  </svg>
);

/** Traditional oil lamp / deep (दीप) for Nitya Seva navigation. */
export const SacredDiyaIcon: React.FC<DevotionalIconProps> = (props) => (
  <svg {...baseProps(props)}>
    {/* Sacred flame */}
    <path
      d="M12 3.2c1.4 2.1 2.7 3.7 2.7 5.4a2.7 2.7 0 0 1-5.4 0c0-1.7 1.3-3.3 2.7-5.4Z"
      fill="currentColor"
      fillOpacity="0.28"
    />
    <path d="M12 8.2v2.2" strokeOpacity="0.65" />
    {/* Wide brass diya bowl */}
    <path
      d="M3.5 13.5c2.2 0 4.5-1.2 8.5-1.2s6.3 1.2 8.5 1.2c-1 3.7-4 6-8.5 6s-7.5-2.3-8.5-6Z"
      fill="currentColor"
      fillOpacity="0.12"
    />
    <path d="M7.5 19.8h9" />
  </svg>
);

/** Traditional Indian temple shikhara (मंदिर) for Kendra & Darbar info. */
export const TempleIcon: React.FC<DevotionalIconProps> = (props) => (
  <svg {...baseProps(props)}>
    {/* Kalash & flag */}
    <path d="M12 2.5v3.2" />
    <path d="M12 3l3.2 1.2L12 5.4" fill="currentColor" fillOpacity="0.3" strokeWidth="1.2" />
    {/* Shikhara tiers */}
    <path d="M9.5 6.8h5l1.5 3.4H8l1.5-3.4Z" fill="currentColor" fillOpacity="0.14" />
    <path d="M6.5 10.2h11l1.2 3H5.3l1.2-3Z" fill="currentColor" fillOpacity="0.08" />
    {/* Sanctum walls & arched doorway */}
    <path d="M5.5 13.2v7.3h13v-7.3" />
    <path d="M10 20.5v-3.3a2 2 0 0 1 4 0v3.3" fill="currentColor" fillOpacity="0.22" />
    <path d="M3.2 20.5h17.6" />
  </svg>
);

/** Sacred Rudraksha Japa Mala (१०८ जपमाळ) with Meru bead and tassel. */
export const RudrakshaMalaIcon: React.FC<DevotionalIconProps> = (props) => (
  <svg {...baseProps(props)}>
    {/* Ring of beads */}
    <circle cx="12" cy="10.2" r="1.45" fill="currentColor" fillOpacity="0.2" />
    <circle cx="12" cy="3.6" r="1.2" fill="currentColor" fillOpacity="0.15" />
    <circle cx="16.4" cy="5.0" r="1.2" fill="currentColor" fillOpacity="0.15" />
    <circle cx="18.6" cy="9.0" r="1.2" fill="currentColor" fillOpacity="0.15" />
    <circle cx="17.6" cy="13.5" r="1.2" fill="currentColor" fillOpacity="0.15" />
    <circle cx="14.6" cy="16.3" r="1.2" fill="currentColor" fillOpacity="0.15" />
    <circle cx="9.4" cy="16.3" r="1.2" fill="currentColor" fillOpacity="0.15" />
    <circle cx="6.4" cy="13.5" r="1.2" fill="currentColor" fillOpacity="0.15" />
    <circle cx="5.4" cy="9.0" r="1.2" fill="currentColor" fillOpacity="0.15" />
    <circle cx="7.6" cy="5.0" r="1.2" fill="currentColor" fillOpacity="0.15" />
    {/* Outer subtle thread */}
    <circle cx="12" cy="10.2" r="6.6" strokeOpacity="0.32" strokeWidth="1" />
    {/* Meru bead & tassel */}
    <circle cx="12" cy="17.2" r="1.65" fill="currentColor" fillOpacity="0.32" />
    <path d="M12 18.9l-1.5 2.4M12 18.9v2.6M12 18.9l1.5 2.4" strokeWidth="1.4" />
  </svg>
);

/** Crisp, reverent Devanagari Om (ॐ) symbol for Mantra Vibhag. */
export const OmSymbolIcon: React.FC<DevotionalIconProps> = (props) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={props.className ?? 'w-6 h-6'}
    aria-hidden={props['aria-hidden'] ?? true}
  >
    <text
      x="12"
      y="18.2"
      textAnchor="middle"
      fontSize="19.5"
      fontWeight="700"
      fill="currentColor"
      fontFamily="'Poppins', 'Baloo 2', 'Noto Serif Devanagari', serif"
    >
      ॐ
    </text>
  </svg>
);

/** Sacred Swami Paduka (पादुका) pair for Tarak Mantra. */
export const SwamiPadukaIcon: React.FC<DevotionalIconProps> = (props) => (
  <svg {...baseProps(props)}>
    {/* Left paduka */}
    <path
      d="M7.5 4.2c1.9 0 3.1 1.6 2.9 3.9-.2 2.2-.8 3.6-.5 5.4.3 2-.5 6.3-2.4 6.3-1.9 0-2.7-4.3-2.4-6.3.3-1.8-.3-3.2-.5-5.4-.2-2.3 1-3.9 2.9-3.9Z"
      fill="currentColor"
      fillOpacity="0.14"
    />
    <circle cx="7.5" cy="7.5" r="1" fill="currentColor" stroke="none" />
    {/* Right paduka */}
    <path
      d="M16.5 4.2c1.9 0 3.1 1.6 2.9 3.9-.2 2.2-.8 3.6-.5 5.4.3 2-.5 6.3-2.4 6.3-1.9 0-2.7-4.3-2.4-6.3.3-1.8-.3-3.2-.5-5.4-.2-2.3 1-3.9 2.9-3.9Z"
      fill="currentColor"
      fillOpacity="0.14"
    />
    <circle cx="16.5" cy="7.5" r="1" fill="currentColor" stroke="none" />
    {/* Subtle halo dot above pair */}
    <path d="M9.5 2.5h5" strokeOpacity="0.4" strokeWidth="1.2" />
  </svg>
);

/** Traditional brass five-flame Pancharti (पंचारती) for Aarti Sangrah. */
export const PanchartiIcon: React.FC<DevotionalIconProps> = (props) => (
  <svg {...baseProps(props)}>
    {/* 5 small flames along the curved arc */}
    <path d="M5.2 10.6c0-1 .7-1.9 1-2.4.3.5 1 1.4 1 2.4a1 1 0 0 1-2 0Z" fill="currentColor" fillOpacity="0.35" strokeWidth="1" />
    <path d="M8.1 8.5c0-1 .7-1.9 1-2.4.3.5 1 1.4 1 2.4a1 1 0 0 1-2 0Z" fill="currentColor" fillOpacity="0.35" strokeWidth="1" />
    <path d="M11 7.2c0-1.2.7-2.2 1-2.8.3.6 1 1.6 1 2.8a1 1 0 0 1-2 0Z" fill="currentColor" fillOpacity="0.45" strokeWidth="1" />
    <path d="M13.9 8.5c0-1 .7-1.9 1-2.4.3.5 1 1.4 1 2.4a1 1 0 0 1-2 0Z" fill="currentColor" fillOpacity="0.35" strokeWidth="1" />
    <path d="M16.8 10.6c0-1 .7-1.9 1-2.4.3.5 1 1.4 1 2.4a1 1 0 0 1-2 0Z" fill="currentColor" fillOpacity="0.35" strokeWidth="1" />
    {/* Lamp tray & pedestal */}
    <path d="M4 12.2c2.2 2 5 3.1 8 3.1s5.8-1.1 8-3.1l-1.5 2.7a9.4 9.4 0 0 1-13 0L4 12.2Z" fill="currentColor" fillOpacity="0.16" />
    <path d="M12 16v3.6M8.5 20.2h7" />
  </svg>
);

/** Sacred Guru Charan (गुरुचरण) resting on subtle lotus petals for Charan Seva. */
export const GuruCharanIcon: React.FC<DevotionalIconProps> = (props) => (
  <svg {...baseProps(props)}>
    {/* Subtle lotus base arc */}
    <path d="M4 19.2c2.5-1.5 5.2-2.2 8-2.2s5.5.7 8 2.2" strokeOpacity="0.5" />
    <path d="M7 20.5c1.6-.9 3.3-1.3 5-1.3s3.4.4 5 1.3" strokeOpacity="0.35" />
    {/* Left sacred footprint */}
    <path
      d="M8.5 8.5c1.4 0 2.2 1.1 2 2.5-.2 1.2-.5 1.9-.3 2.8.1.9-.6 1.7-1.6 1.7-1.1 0-1.7-.9-1.6-1.8.1-.8-.3-1.5-.4-2.5-.2-1.5.5-2.7 1.9-2.7Z"
      fill="currentColor"
      fillOpacity="0.18"
    />
    <circle cx="7.2" cy="6.2" r="0.7" fill="currentColor" stroke="none" />
    <circle cx="8.6" cy="5.7" r="0.8" fill="currentColor" stroke="none" />
    <circle cx="10.0" cy="6.3" r="0.65" fill="currentColor" stroke="none" />
    {/* Right sacred footprint */}
    <path
      d="M15.5 8.5c-1.4 0-2.2 1.1-2 2.5.2 1.2.5 1.9.3 2.8-.1.9.6 1.7 1.6 1.7 1.1 0 1.7-.9 1.6-1.8-.1-.8.3-1.5.4-2.5.2-1.5-.5-2.7-1.9-2.7Z"
      fill="currentColor"
      fillOpacity="0.18"
    />
    <circle cx="14.0" cy="6.3" r="0.65" fill="currentColor" stroke="none" />
    <circle cx="15.4" cy="5.7" r="0.8" fill="currentColor" stroke="none" />
    <circle cx="16.8" cy="6.2" r="0.7" fill="currentColor" stroke="none" />
  </svg>
);

/** Traditional brass Taal / Manjira (टाळ / मंजीरा) cymbals for devotional music & bhajans. */
export const TaalManjiraIcon: React.FC<DevotionalIconProps> = (props) => (
  <svg {...baseProps(props)}>
    {/* Braided cord linking both cymbals */}
    <path d="M8 8.2C9.5 4 14.5 4 16 8.2" strokeOpacity="0.55" strokeWidth="1.4" />
    {/* Left cymbal */}
    <circle cx="7.8" cy="13.8" r="4.6" fill="currentColor" fillOpacity="0.12" />
    <circle cx="7.8" cy="13.8" r="1.5" fill="currentColor" fillOpacity="0.28" />
    {/* Right cymbal */}
    <circle cx="16.2" cy="13.8" r="4.6" fill="currentColor" fillOpacity="0.12" />
    <circle cx="16.2" cy="13.8" r="1.5" fill="currentColor" fillOpacity="0.28" />
    {/* Resonant sound ripple ticks */}
    <path d="M12 6.8v1.6M10.2 19.6c1.2.6 2.4.6 3.6 0" strokeOpacity="0.5" strokeWidth="1.4" />
  </svg>
);

/** Sacred Mangal Kalash (मंगल कलश) for Donation Seva. */
export const DaanKalashIcon: React.FC<DevotionalIconProps> = (props) => (
  <svg {...baseProps(props)}>
    {/* Mango leaves */}
    <path d="M9.5 7.2L6.8 5M14.5 7.2L17.2 5" />
    {/* Coconut on rim */}
    <path d="M9.2 7.5a2.8 2.8 0 0 1 5.6 0" fill="currentColor" fillOpacity="0.24" />
    {/* Neck & rounded pot */}
    <path d="M8.5 8.5h7l-.9 2.2H9.4l-.9-2.2Z" />
    <path
      d="M9.4 10.7C6.8 11.7 5.5 13.7 5.5 15.8c0 3 2.8 4.7 6.5 4.7s6.5-1.7 6.5-4.7c0-2.1-1.3-4.1-3.9-5.1"
      fill="currentColor"
      fillOpacity="0.14"
    />
    {/* Auspicious tilak dot */}
    <circle cx="12" cy="15.3" r="1.2" fill="currentColor" stroke="none" />
  </svg>
);

/** Stylized sacred cow emblem (गोसेवा). */
export const GosevaIcon: React.FC<DevotionalIconProps> = (props) => (
  <svg {...baseProps(props)}>
    {/* Curved horns */}
    <path d="M8.2 7.2C6.4 6 5.8 4.3 6.5 3.2" />
    <path d="M15.8 7.2C17.6 6 18.2 4.3 17.5 3.2" />
    {/* Ears */}
    <path d="M7.3 9.4L4.2 10.8c.5 1.4 1.6 2 2.9 1.8" />
    <path d="M16.7 9.4l3.1 1.4c-.5 1.4-1.6 2-2.9 1.8" />
    {/* Gentle face silhouette */}
    <path
      d="M8.2 7.2h7.6l.8 4.5-.8 4.7a4 4 0 0 1-7.6 0l-.8-4.7.8-4.5Z"
      fill="currentColor"
      fillOpacity="0.12"
    />
    {/* Tilak & eyes */}
    <path d="M12 8.7v1.8" strokeOpacity="0.7" />
    <circle cx="9.6" cy="12" r="0.6" fill="currentColor" stroke="none" />
    <circle cx="14.4" cy="12" r="0.6" fill="currentColor" stroke="none" />
    <path d="M9.8 16.4h4.4" strokeOpacity="0.65" />
    <circle cx="10.4" cy="17.8" r="0.5" fill="currentColor" stroke="none" />
    <circle cx="13.6" cy="17.8" r="0.5" fill="currentColor" stroke="none" />
  </svg>
);

/** Healing lotus & wellness symbol (आरोग्य मंदिर). */
export const ArogyaLotusIcon: React.FC<DevotionalIconProps> = (props) => (
  <svg {...baseProps(props)}>
    <path
      d="M12 4.2c2.1 2.4 2.8 5.2 2.8 7.5a2.8 2.8 0 0 1-5.6 0c0-2.3.7-5.1 2.8-7.5Z"
      fill="currentColor"
      fillOpacity="0.18"
    />
    <path d="M9.5 13.8C6.6 12.6 4.8 10.6 4.2 8.2c2.7.1 4.6 1.2 5.9 2.9" fill="currentColor" fillOpacity="0.1" />
    <path d="M14.5 13.8c2.9-1.2 4.7-3.2 5.3-5.6-2.7.1-4.6 1.2-5.9 2.9" fill="currentColor" fillOpacity="0.1" />
    <path d="M5.5 16.8c2 .7 4.2 1 6.5 1s4.5-.3 6.5-1" />
    {/* Subtle health cross inside lotus center */}
    <path d="M12 10.2v3M10.5 11.7h3" strokeWidth="1.5" />
  </svg>
);

/** Warm sacred Annadaan / Prasad vessel (रुग्ण अन्नदान सेवा). */
export const PrasadBowlIcon: React.FC<DevotionalIconProps> = (props) => (
  <svg {...baseProps(props)}>
    <path d="M9 6.5c0-1.1.8-1.4.8-2.5M12 6c0-1.1.8-1.4.8-2.5M15 6.5c0-1.1.8-1.4.8-2.5" strokeOpacity="0.55" strokeWidth="1.4" />
    <path
      d="M4 11h16c-.5 5-3.6 8.2-8 8.2S4.5 16 4 11Z"
      fill="currentColor"
      fillOpacity="0.14"
    />
    <path d="M6.5 19.6h11" />
    <path d="M7.5 11a4.5 4.5 0 0 1 9 0" strokeOpacity="0.45" />
  </svg>
);

/** Traditional ornate Darbar arch (दर्शन गॅलरी). */
export const DarshanArchIcon: React.FC<DevotionalIconProps> = (props) => (
  <svg {...baseProps(props)}>
    <path
      d="M4.5 20V11c0-3.5 3.6-5 7.5-7.5 3.9 2.5 7.5 4 7.5 7.5v9"
      fill="currentColor"
      fillOpacity="0.1"
    />
    <path d="M3 20h18" />
    {/* Radiant sun / darshan halo */}
    <circle cx="12" cy="13" r="3" fill="currentColor" fillOpacity="0.24" />
    <path d="M12 8.2v1M8.2 13h1M14.8 13h1M9.2 10.2l.7.7M14.8 10.2l-.7.7" strokeOpacity="0.6" strokeWidth="1.4" />
  </svg>
);
