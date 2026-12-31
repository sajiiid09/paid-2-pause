import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calculator,
  ExternalLink,
  MapPin,
  MessageSquarePlus,
  Navigation,
  Star,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { apiFetch } from '../services/api.js';
import {
  formatNum,
  formatTaka,
  translateArea,
  translatePriceHeadline,
} from '../i18n/translations.js';
import PriceStatusBadge from '../components/PriceStatusBadge.jsx';
import InteractiveMap from '../components/InteractiveMap.jsx';
import VenueCard from '../components/VenueCard.jsx';
import VenueImage from '../components/VenueImage.jsx';

export default function VenueDetailPage() {
  const { slug } = useParams();
  const { meta, lang, t, origin, groupSize, setGroupSize, setLocationModalOpen } = useApp();

  const [venue, setVenue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [routeMode, setRouteMode] = useState('rickshaw');
  const [routeInfo, setRouteInfo] = useState(null);

  // No-login community spend & review state
  const [firstName, setFirstName] = useState('');
  const [spendBdt, setSpendBdt] = useState('');
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [reportedIds, setReportedIds] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewSuccess, setReviewSuccess] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setReviewError('');
    setReviewSuccess('');
    const q = new URLSearchParams();
    if (origin) {
      q.set('lat', String(origin.lat));
      q.set('lng', String(origin.lng));
    }

    apiFetch(`/api/public/venues/${encodeURIComponent(slug)}?${q.toString()}`)
      .then((res) => {
        if (!active) return;
        setVenue(res.venue);
        document.title = `${res.venue.name} - Paid to Pause`;
      })
      .catch((err) => {
        if (active) setError(err.message || 'Not found');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, origin]);

  useEffect(() => {
    if (!origin || !venue?.latitude || !venue?.longitude) {
      setRouteInfo(null);
      return undefined;
    }
    let active = true;
    apiFetch('/api/geo/routes', {
      method: 'POST',
      body: {
        origin: { lat: origin.lat, lng: origin.lng },
        destination: { lat: venue.latitude, lng: venue.longitude },
        modeId: routeMode,
        groupSize,
      },
    })
      .then((res) => {
        if (active) setRouteInfo(res);
      })
      .catch(() => {
        if (active) setRouteInfo(null);
      });

    return () => {
      active = false;
    };
  }, [origin, venue?.venue_id, routeMode, groupSize]);

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setReviewError('');
    setReviewSuccess('');

    const trimmedName = firstName.trim();
    if (!trimmedName || trimmedName.includes(' ')) {
      setReviewError(
        lang === 'bn'
          ? 'শুধু আপনার প্রথম নাম লিখুন (এক শব্দে)।'
          : 'Enter a single first name only (no spaces).'
      );
      return;
    }

    const numSpend = Number(spendBdt);
    if (spendBdt === '' || !Number.isFinite(numSpend) || numSpend < 0 || numSpend > 100000) {
      setReviewError(
        lang === 'bn'
          ? 'জনপ্রতি খরচ (৳) সঠিকভাবে লিখুন।'
          : 'Enter a valid BDT amount per person.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch(`/api/public/venues/${encodeURIComponent(venue.slug)}/reviews`, {
        method: 'POST',
        body: {
          first_name: trimmedName,
          spend_bdt: Math.round(numSpend),
          rating: rating > 0 ? rating : null,
          comment: comment.trim(),
          accepted_terms: acceptedTerms,
        },
      });
      const isLive = res.review.status === 'published';
      setVenue((prev) =>
        prev && isLive
          ? {
              ...prev,
              reviews: [res.review, ...(prev.reviews || [])],
              community_spend: res.community_spend,
            }
          : prev
      );
      setFirstName('');
      setSpendBdt('');
      setRating(0);
      setComment('');
      setReviewSuccess(
        lang === 'bn'
          ? 'ধন্যবাদ! আপনার খরচের তথ্য যোগ হয়েছে।'
          : 'Thanks! Your spend report is live.'
      );
    } catch (err) {
      setReviewError(err.message || 'Could not submit review');
    } finally {
      setSubmitting(false);
    }
  };

  const reportReview = async (reviewId) => {
    try {
      await apiFetch('/api/public/reports', {
        method: 'POST',
        body: { target_type: 'review', target_id: reviewId, reason: 'offensive' },
      });
      setReportedIds((prev) => [...prev, reviewId]);
    } catch (err) {
      setReviewError(err.message || 'Could not send the report');
    }
  };

  if (loading) {
    return (
      <div className="p2p-container py-8">
        <div className="p2p-card h-64 animate-pulse p-6" />
      </div>
    );
  }

  if (error || !venue) {
    return (
      <div className="p2p-container py-10">
        <div className="p2p-card p-6 text-center space-y-3">
          <h1 className="text-lg font-bold">{error || 'Not found'}</h1>
          <Link to="/" className="p2p-btn-primary text-xs">{t.backToMap}</Link>
        </div>
      </div>
    );
  }

  const mapsDirUrl = venue.google_maps_url
    ? venue.google_maps_url
    : venue.google_place_id
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue.name)}&query_place_id=${encodeURIComponent(venue.google_place_id)}`
      : venue.latitude && venue.longitude
        ? `https://www.google.com/maps/dir/?api=1&destination=${venue.latitude},${venue.longitude}`
        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${venue.name} ${venue.area} Dhaka`)}`;

  const community = venue.community_spend || { count: 0, avg_bdt: null, min_bdt: null, max_bdt: null };
  const reviews = venue.reviews || [];

  return (
    <div className="p2p-container py-6 space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
        style={{ color: 'var(--color-ink-2)' }}
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t.backToMap}</span>
      </Link>

      {/* Top Summary Card with Real Cover Photo */}
      <div className="p2p-card overflow-hidden">
        <div className="relative h-52 sm:h-64 w-full" style={{ borderBottom: '1.5px solid var(--color-rule)' }}>
          <VenueImage
            src={venue.cover_image_url}
            alt={venue.name}
            category={venue.category}
            className="h-full w-full"
            eager
          />
          {venue.google_rating ? (
            <span
              className="absolute bottom-3 left-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
              style={{
                backgroundColor: 'var(--color-paper-2)',
                color: 'var(--color-ink)',
                border: '1.5px solid var(--color-ink)',
                boxShadow: '2px 2px 0 var(--color-ink)',
              }}
            >
              <Star className="h-3.5 w-3.5 shrink-0" fill="#E59F12" stroke="#E59F12" aria-hidden="true" />
              <span>{Number(venue.google_rating).toFixed(1)}</span>
              {venue.google_reviews ? (
                <span style={{ color: 'var(--color-muted)' }}>({formatNum(venue.google_reviews, lang)})</span>
              ) : null}
            </span>
          ) : null}
        </div>

        <div className="p-5 grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <PriceStatusBadge status={venue.price_status} />
              {venue.opening_hours ? (
                <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
                  {venue.opening_hours}
                </span>
              ) : null}
            </div>

            <h1 className="brand-display text-3xl sm:text-4xl tracking-wide">{venue.name}</h1>

            <p className="flex items-center gap-1.5 text-sm" style={{ color: 'var(--color-ink-2)' }}>
              <MapPin className="h-4 w-4 shrink-0" style={{ color: 'var(--color-brand-coral)' }} aria-hidden="true" />
              <span>{venue.address || translateArea(venue.area, lang)}</span>
            </p>

            <p className="text-sm" style={{ color: 'var(--color-ink-2)' }}>
              {venue.description}
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href={mapsDirUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p2p-btn-primary text-xs"
              >
                <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.directions}</span>
              </a>
              <Link
                to={`/calculator?venue=${encodeURIComponent(venue.slug)}`}
                className="p2p-btn-secondary text-xs"
              >
                <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.navCalc}</span>
              </Link>
              {venue.website ? (
                <a
                  href={venue.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p2p-btn-secondary text-xs"
                >
                  <span>Source</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : null}
            </div>
          </div>

          <div className="lg:col-span-5 p2p-well flex flex-col justify-between gap-3">
            <div>
              <div className="font-taka text-2xl font-bold" style={{ color: 'var(--color-accent-strong-ink)' }}>
                {translatePriceHeadline(venue, lang)}
              </div>
              {community.count > 0 && community.avg_bdt !== null ? (
                <p className="mt-1 text-xs font-semibold" style={{ color: 'var(--color-brand-coral)' }}>
                  {lang === 'bn'
                    ? `ভিজিটর গড় খরচ: ${formatTaka(community.avg_bdt, lang)} / জন (${formatNum(community.count, lang)}টি রিপোর্ট)`
                    : `Community avg: ${formatTaka(community.avg_bdt, lang)} / person (${community.count} ${community.count === 1 ? 'report' : 'reports'})`}
                </p>
              ) : null}
              <div className="mt-3 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span style={{ color: 'var(--color-ink-2)' }}>{t.entryCharge}</span>
                  <span className="font-taka font-semibold">
                    {venue.entry_fee_bdt === 0
                      ? t.freeEntry
                      : venue.entry_fee_bdt
                        ? formatTaka(venue.entry_fee_bdt, lang)
                        : t.noEntryFee}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: 'var(--color-ink-2)' }}>{t.friends}</span>
                  <span className="font-taka font-semibold">
                    {formatNum(venue.suitable_group_min, lang)} to {formatNum(venue.suitable_group_max, lang)}
                  </span>
                </div>
              </div>
            </div>

            {/* Inline Route Estimator */}
            <div className="pt-3 space-y-2" style={{ borderTop: '1px solid var(--color-rule)' }}>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold">{t.routeTitle}</span>
                <button
                  type="button"
                  onClick={() => setLocationModalOpen(true)}
                  className="underline cursor-pointer font-semibold"
                  style={{ color: 'var(--color-accent)' }}
                >
                  {origin ? translateArea(origin.label, lang) : t.pickStartBtn}
                </button>
              </div>
              {origin ? (
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={routeMode}
                    onChange={(e) => setRouteMode(e.target.value)}
                    className="p2p-input text-xs py-1 min-h-[32px]"
                    aria-label={t.transport}
                  >
                    {meta.transportModes.map((m) => (
                      <option key={m.id} value={m.id}>{m.label}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={groupSize}
                    onChange={(e) => setGroupSize(Math.max(1, Number(e.target.value || 1)))}
                    className="p2p-input font-taka text-xs py-1 min-h-[32px]"
                    aria-label={t.friends}
                  />
                </div>
              ) : null}
              {origin && routeInfo ? (
                <div className="flex flex-wrap justify-between gap-2 text-xs pt-1">
                  <span>
                    {formatNum(routeInfo.distanceKm, lang)} km ({formatNum(routeInfo.durationMinutes, lang)} min)
                  </span>
                  <span className="font-taka font-bold" style={{ color: 'var(--color-accent-strong-ink)' }}>
                    {formatTaka(routeInfo.roundTripFareEstimate.perPersonCostBdt, lang)} {t.perPerson}
                  </span>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* No-Login Community Spend & Review Section */}
      <section className="p2p-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold flex items-center gap-2">
              <MessageSquarePlus className="h-5 w-5" style={{ color: 'var(--color-brand-coral)' }} aria-hidden="true" />
              <span>{lang === 'bn' ? 'আপনার কত খরচ হয়েছে? (লগইন লাগবে না)' : 'What did it cost you? (No login needed)'}</span>
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--color-ink-2)' }}>
              {lang === 'bn'
                ? 'শুধু আপনার প্রথম নাম ও জনপ্রতি খরচ লিখুন — অন্যদের বাজেট ঠিক করতে সাহায্য করুন।'
                : 'Drop your first name and how much you spent per person to help others budget.'}
            </p>
          </div>
          {community.count > 0 && community.avg_bdt !== null ? (
            <span
              className="p2p-brand-badge font-taka"
              style={{ backgroundColor: 'var(--color-brand-gold-soft)', color: '#704a00' }}
            >
              {lang === 'bn'
                ? `গড় ${formatTaka(community.avg_bdt, lang)} · ${formatNum(community.count, lang)} জন`
                : `Avg ${formatTaka(community.avg_bdt, lang)}/person · ${community.count}`}
            </span>
          ) : null}
        </div>

        <form onSubmit={handleReviewSubmit} className="grid gap-3 sm:grid-cols-12 items-end">
          <div className="sm:col-span-3 space-y-1">
            <label htmlFor="rev-name" className="block text-xs font-semibold">
              {lang === 'bn' ? 'প্রথম নাম (এক শব্দ)' : 'First name'}
            </label>
            <input
              id="rev-name"
              type="text"
              required
              maxLength={30}
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder={lang === 'bn' ? 'যেমন: সজিদ' : 'e.g. Sajid'}
              className="p2p-input text-sm"
            />
          </div>

          <div className="sm:col-span-3 space-y-1">
            <label htmlFor="rev-spend" className="block text-xs font-semibold">
              {lang === 'bn' ? 'জনপ্রতি খরচ (৳ BDT)' : 'Spend per person (৳ BDT)'}
            </label>
            <input
              id="rev-spend"
              type="number"
              required
              min="0"
              max="100000"
              step="10"
              value={spendBdt}
              onChange={(e) => setSpendBdt(e.target.value)}
              placeholder={lang === 'bn' ? 'যেমন: 450' : 'e.g. 450'}
              className="p2p-input font-taka text-sm"
            />
          </div>

          <div className="sm:col-span-4 space-y-1">
            <label htmlFor="rev-note" className="block text-xs font-semibold">
              {lang === 'bn' ? 'ছোট মন্তব্য (ঐচ্ছিক)' : 'Short note (optional)'}
            </label>
            <input
              id="rev-note"
              type="text"
              maxLength={280}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={lang === 'bn' ? 'কী অর্ডার করেছিলেন বা কেমন ছিল' : 'What you ordered or quick tip'}
              className="p2p-input text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="p2p-btn-primary w-full text-sm"
            >
              {submitting
                ? (lang === 'bn' ? 'পাঠানো হচ্ছে…' : 'Posting…')
                : (lang === 'bn' ? 'সাবমিট' : 'Submit')}
            </button>
          </div>

          <label className="sm:col-span-12 flex items-start gap-2 text-xs cursor-pointer">
            <input type="checkbox" required checked={acceptedTerms} onChange={(e) => setAcceptedTerms(e.target.checked)} className="mt-0.5" />
            <span>
              {lang === 'bn' ? 'আমি ' : 'I agree to the '}
              <a href="/terms" target="_blank" rel="noopener" className="underline">{lang === 'bn' ? 'ব্যবহারের শর্ত' : 'terms and review rules'}</a>
              {lang === 'bn' ? ' মেনে নিচ্ছি' : ''}
            </span>
          </label>
          <div className="sm:col-span-12 flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1 text-xs">
              <span className="font-semibold mr-1" style={{ color: 'var(--color-ink-2)' }}>
                {lang === 'bn' ? 'রেটিং (ঐচ্ছিক):' : 'Rating (optional):'}
              </span>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating((prev) => (prev === star ? 0 : star))}
                  aria-label={`${star} star`}
                  className="p-0.5 cursor-pointer"
                >
                  <Star
                    className="h-4 w-4"
                    fill={star <= rating ? '#E59F12' : 'none'}
                    stroke={star <= rating ? '#E59F12' : '#5b6370'}
                  />
                </button>
              ))}
            </div>
            {reviewError ? (
              <p className="text-xs font-semibold" style={{ color: 'var(--color-error)' }}>
                {reviewError}
              </p>
            ) : null}
            {reviewSuccess ? (
              <p className="text-xs font-semibold" style={{ color: 'var(--color-accent-strong-ink)' }}>
                {reviewSuccess}
              </p>
            ) : null}
          </div>
        </form>

        {reviews.length > 0 ? (
          <div className="space-y-2 pt-2" style={{ borderTop: '1px solid var(--color-rule)' }}>
            {reviews.map((rev) => (
              <div
                key={rev.review_id}
                className="p2p-well flex flex-wrap items-center justify-between gap-2 text-sm"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold">{rev.first_name}</span>
                    {rev.rating ? (
                      <span className="inline-flex items-center gap-0.5 text-xs font-semibold" style={{ color: '#704a00' }}>
                        <Star className="h-3.5 w-3.5" fill="#E59F12" stroke="#E59F12" aria-hidden="true" />
                        {rev.rating}/5
                      </span>
                    ) : null}
                    <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
                      {String(rev.created_at || '').slice(0, 10)}
                    </span>
                    <button
                      type="button"
                      disabled={reportedIds.includes(rev.review_id)}
                      onClick={() => reportReview(rev.review_id)}
                      className="text-xs underline cursor-pointer"
                      style={{ color: 'var(--color-muted)' }}
                    >
                      {reportedIds.includes(rev.review_id)
                        ? (lang === 'bn' ? 'রিপোর্ট করা হয়েছে' : 'Reported')
                        : (lang === 'bn' ? 'রিপোর্ট' : 'Report')}
                    </button>
                  </div>
                  {rev.comment ? (
                    <p className="text-xs" style={{ color: 'var(--color-ink-2)' }}>{rev.comment}</p>
                  ) : null}
                </div>
                <span
                  className="font-taka font-bold text-sm px-2.5 py-1 rounded-full shrink-0"
                  style={{
                    backgroundColor: 'var(--color-accent-soft)',
                    color: 'var(--color-accent-strong-ink)',
                    border: '1px solid var(--color-accent-border)',
                  }}
                >
                  {formatTaka(rev.spend_bdt, lang)} / {lang === 'bn' ? 'জন' : 'person'}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
            {lang === 'bn'
              ? 'এখনো কেউ খরচ শেয়ার করেনি — প্রথম রিপোর্টটি দিন!'
              : 'No community spend reports yet — be the first to drop one.'}
          </p>
        )}
      </section>

      {/* Map */}
      <InteractiveMap venues={[venue]} origin={origin} height="300px" />

      {/* Activities */}
      {venue.activities?.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">{t.activitiesTitle}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {venue.activities.map((act) => (
              <div key={act.activity_id} className="p2p-card p-4 flex flex-col justify-between gap-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold">{act.activity_name}</span>
                  <span className="font-taka text-sm font-bold shrink-0" style={{ color: 'var(--color-accent-strong-ink)' }}>
                    {act.pricing_unit === 'free'
                      ? formatTaka(0, lang)
                      : act.min_price !== null
                        ? formatTaka(act.min_price, lang)
                        : t.statusEstimated}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs" style={{ color: 'var(--color-muted)' }}>
                  <span>{act.pricing_unit.replace(/_/g, ' ')}</span>
                  <PriceStatusBadge status={act.price_status} />
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Menu */}
      {venue.menu_items?.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">{t.menuTitle}</h2>
          <div className="p2p-card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead style={{ backgroundColor: 'var(--color-paper-3)', borderBottom: '1px solid var(--color-rule)' }}>
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Item</th>
                  <th className="px-4 py-2.5 font-semibold">Serving</th>
                  <th className="px-4 py-2.5 font-semibold">BDT</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {venue.menu_items.map((item) => (
                  <tr key={item.item_id} style={{ borderBottom: '1px solid var(--color-rule)' }}>
                    <td className="px-4 py-2.5 font-medium">{item.item_name}</td>
                    <td className="px-4 py-2.5 text-xs" style={{ color: 'var(--color-ink-2)' }}>{item.serving_size}</td>
                    <td className="px-4 py-2.5 font-taka font-semibold">
                      {item.price !== null ? formatTaka(item.price, lang) : t.statusEstimated}
                    </td>
                    <td className="px-4 py-2.5">
                      <PriceStatusBadge status={item.price_status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {venue.nearby_attractions?.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">{t.nearbyTitle}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {venue.nearby_attractions.map((v) => (
              <VenueCard key={v.venue_id} venue={v} compact />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
