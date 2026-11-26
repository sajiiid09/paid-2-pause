import React from 'react';
import { CheckCircle2, FileCheck2, HelpCircle, Info, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';

export default function PriceStatusBadge({ status = 'UNKNOWN' }) {
  const { t } = useApp();

  const map = {
    VERIFIED: {
      label: t.statusVerified,
      icon: CheckCircle2,
      bg: 'var(--status-verified-bg)',
      color: 'var(--status-verified-ink)',
      border: 'var(--status-verified-border)',
    },
    PUBLISHED: {
      label: t.statusPublished,
      icon: FileCheck2,
      bg: 'var(--status-published-bg)',
      color: 'var(--status-published-ink)',
      border: 'var(--status-published-border)',
    },
    FREE: {
      label: t.statusFree,
      icon: Sparkles,
      bg: 'var(--status-verified-bg)',
      color: 'var(--status-verified-ink)',
      border: 'var(--status-verified-border)',
    },
    ESTIMATED: {
      label: t.statusEstimated,
      icon: Info,
      bg: 'var(--status-estimated-bg)',
      color: 'var(--status-estimated-ink)',
      border: 'var(--status-estimated-border)',
    },
    UNVERIFIED: {
      label: t.statusEstimated,
      icon: HelpCircle,
      bg: 'var(--status-estimated-bg)',
      color: 'var(--status-estimated-ink)',
      border: 'var(--status-estimated-border)',
    },
    UNKNOWN: {
      label: t.statusUnknown,
      icon: HelpCircle,
      bg: 'var(--status-unknown-bg)',
      color: 'var(--status-unknown-ink)',
      border: 'var(--status-unknown-border)',
    },
  };

  const cfg = map[status] || map.UNKNOWN;
  const Icon = cfg.icon;

  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap"
      style={{
        backgroundColor: cfg.bg,
        color: cfg.color,
        border: `1px solid ${cfg.border}`,
      }}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
