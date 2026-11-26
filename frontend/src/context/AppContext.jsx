import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../services/api.js';
import { UI_STRINGS } from '../i18n/translations.js';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [meta, setMeta] = useState({
    areas: [],
    campuses: [],
    categoryGroups: [],
    collections: [],
    budgetPresets: [100, 200, 300, 500, 1000, 1500, 2000],
    transportModes: [],
    stats: null,
  });
  const [metaLoading, setMetaLoading] = useState(true);

  const [lang, setLangState] = useState(() => {
    try {
      return localStorage.getItem('p2p_lang') === 'bn' ? 'bn' : 'en';
    } catch {
      return 'en';
    }
  });

  const [origin, setOrigin] = useState(() => {
    try {
      const saved = sessionStorage.getItem('p2p_origin');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [budgetBdt, setBudgetBdt] = useState(500);
  const [groupSize, setGroupSize] = useState(3);
  const [locationModalOpen, setLocationModalOpen] = useState(false);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem('p2p_lang', lang);
    } catch {}
  }, [lang]);

  useEffect(() => {
    let active = true;
    apiFetch('/api/public/meta')
      .then((res) => {
        if (active) setMeta(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setMetaLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const updateOrigin = (nextOrigin) => {
    setOrigin(nextOrigin);
    try {
      if (nextOrigin) sessionStorage.setItem('p2p_origin', JSON.stringify(nextOrigin));
      else sessionStorage.removeItem('p2p_origin');
    } catch {}
  };

  const t = UI_STRINGS[lang] || UI_STRINGS.en;

  const value = useMemo(
    () => ({
      meta,
      metaLoading,
      lang,
      setLang: setLangState,
      t,
      origin,
      setOrigin: updateOrigin,
      budgetBdt,
      setBudgetBdt,
      groupSize,
      setGroupSize,
      locationModalOpen,
      setLocationModalOpen,
    }),
    [meta, metaLoading, lang, t, origin, budgetBdt, groupSize, locationModalOpen]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
