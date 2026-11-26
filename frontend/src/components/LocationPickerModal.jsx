import React, { useState } from 'react';
import { LocateFixed, ShieldCheck, X } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { translateArea } from '../i18n/translations.js';

export default function LocationPickerModal() {
  const { meta, lang, t, origin, setOrigin, locationModalOpen, setLocationModalOpen } = useApp();
  const [gpsStatus, setGpsStatus] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);

  if (!locationModalOpen) return null;

  const requestBrowserGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('GPS unavailable on this browser.');
      return;
    }
    setGpsLoading(true);
    setGpsStatus('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        setOrigin({
          type: 'gps',
          label: lang === 'bn' ? 'আমার লোকেশন' : 'My GPS',
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        });
        setLocationModalOpen(false);
      },
      () => {
        setGpsLoading(false);
        setGpsStatus(lang === 'bn' ? 'লোকেশন পাওয়া যায়নি, নিচের তালিকা থেকে বেছে নিন।' : 'Permission declined. Choose an area below.');
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'var(--color-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="loc-modal-title"
    >
      <div className="p2p-card max-h-[85dvh] w-full max-w-xl overflow-y-auto p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="loc-modal-title" className="text-lg font-bold">
            {t.locModalTitle}
          </h2>
          <button
            type="button"
            onClick={() => setLocationModalOpen(false)}
            className="p2p-btn-secondary p-2"
            aria-label="Close"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p2p-well flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--color-ink-2)' }}>
            <ShieldCheck className="h-4 w-4 shrink-0" style={{ color: 'var(--color-accent)' }} aria-hidden="true" />
            <span>{t.locPrivacyShort}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={requestBrowserGps}
              disabled={gpsLoading}
              className="p2p-btn-primary text-xs"
            >
              <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{gpsLoading ? t.detectingGps : t.useGps}</span>
            </button>
            {origin ? (
              <button
                type="button"
                onClick={() => {
                  setOrigin(null);
                  setLocationModalOpen(false);
                }}
                className="p2p-btn-secondary text-xs"
              >
                {t.clearLocation}
              </button>
            ) : null}
          </div>
          {gpsStatus ? (
            <p className="w-full text-xs font-medium" style={{ color: 'var(--color-error)' }}>
              {gpsStatus}
            </p>
          ) : null}
        </div>

        <div>
          <p className="text-xs font-semibold mb-2" style={{ color: 'var(--color-ink-2)' }}>
            {t.campusesLabel}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {meta.campuses.map((c) => (
              <button
                key={c.campus_id}
                type="button"
                onClick={() => {
                  setOrigin({
                    type: 'campus',
                    slug: c.slug,
                    label: c.short_name,
                    lat: c.latitude,
                    lng: c.longitude,
                  });
                  setLocationModalOpen(false);
                }}
                className="p2p-chip"
              >
                {c.short_name}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold mb-2" style={{ color: 'var(--color-ink-2)' }}>
            {t.areasLabel}
          </p>
          <div className="max-h-56 overflow-y-auto grid grid-cols-2 gap-1.5 sm:grid-cols-3 pr-1">
            {meta.areas.map((a) => (
              <button
                key={a.area_id}
                type="button"
                onClick={() => {
                  setOrigin({
                    type: 'area',
                    areaId: a.area_id,
                    slug: a.slug,
                    label: a.name,
                    lat: a.center_lat,
                    lng: a.center_lng,
                  });
                  setLocationModalOpen(false);
                }}
                className="p2p-btn-secondary justify-start text-xs py-1.5 px-2.5"
              >
                {translateArea(a.name, lang)}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
