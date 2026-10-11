import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { Heart, Keyboard, RotateCcw, SearchX, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import type { FeedCard, SwipeResponse } from '@proptech/shared';
import { Button, EmptyState, IconButton, Logo, Sheet } from '../../design';
import { ApiError, api } from '../../lib/api';
import { formatPrice } from '../../lib/format';
import { useLocalizedName } from '../../lib/queries';
import { cn, errorMessage } from '../../lib/utils';
import { PropertyFacts } from './PropertyFacts';
import { SwipeCard, type SwipeCardHandle, type SwipeDirection } from './SwipeCard';

const PAGE = 10;
const REFILL_AT = 3;
const HINT_KEY = 'hm_swipe_hint_seen';

export default function DiscoverPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const localized = useLocalizedName();
  const [deck, setDeck] = useState<FeedCard[]>([]);
  const [exhausted, setExhausted] = useState(false);
  const [lastPass, setLastPass] = useState<{ card: FeedCard; request: Promise<unknown> } | null>(null);
  const [details, setDetails] = useState<FeedCard | null>(null);
  const [showHint, setShowHint] = useState(() => !localStorage.getItem(HINT_KEY));
  const swiped = useRef(new Set<string>());
  const viewed = useRef(new Set<string>());
  const topRef = useRef<SwipeCardHandle>(null);
  const busy = useRef(false);

  const feed = useQuery({
    queryKey: ['feed'],
    queryFn: () => api<FeedCard[]>(`/feed?limit=${PAGE}`),
    refetchOnWindowFocus: false,
    staleTime: 0,
    retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
  });

  const deckRef = useRef(deck);
  deckRef.current = deck;

  // Keyed on dataUpdatedAt: an identical refetch keeps the same `data` reference but must still mark the feed exhausted.
  useEffect(() => {
    if (!feed.data) return;
    const known = new Set(deckRef.current.map((c) => c.id));
    const fresh = feed.data.filter((c) => !known.has(c.id) && !swiped.current.has(c.id));
    setExhausted(fresh.length === 0);
    if (fresh.length) setDeck((current) => [...current, ...fresh.filter((c) => !current.some((x) => x.id === c.id))]);
  }, [feed.dataUpdatedAt]);

  const refill = feed.refetch;
  useEffect(() => {
    if (deck.length < REFILL_AT && !exhausted && feed.isSuccess && !feed.isFetching) void refill();
  }, [deck.length, exhausted, feed.isSuccess, feed.isFetching, refill]);

  const top = deck[0];
  useEffect(() => {
    if (!top || viewed.current.has(top.id)) return;
    viewed.current.add(top.id);
    api(`/properties/${top.id}/view`, { method: 'POST' }).catch(() => undefined);
  }, [top]);

  const dismissHint = useCallback(() => {
    if (!showHint) return;
    localStorage.setItem(HINT_KEY, '1');
    setShowHint(false);
  }, [showHint]);

  const onSwiped = async (card: FeedCard, dir: SwipeDirection) => {
    dismissHint();
    swiped.current.add(card.id);
    setDeck((d) => d.filter((c) => c.id !== card.id));
    const request = api<SwipeResponse>('/swipes', { method: 'POST', body: { propertyId: card.id, action: dir } });

    if (dir === 'pass') {
      setLastPass({ card, request });
      request.catch((err) => toast.error(errorMessage(t, err)));
      return;
    }

    setLastPass(null);
    try {
      const res = await request;
      if (res.matchId) navigate(`/match/${res.matchId}`, { state: { card } });
    } catch (err) {
      swiped.current.delete(card.id);
      setDeck((d) => [card, ...d]);
      toast.error(errorMessage(t, err));
    }
  };

  const act = async (dir: SwipeDirection) => {
    if (!topRef.current || busy.current) return;
    busy.current = true;
    try {
      await topRef.current.fling(dir);
    } finally {
      busy.current = false;
    }
  };

  const undo = async () => {
    if (!lastPass) return;
    const { card, request } = lastPass;
    setLastPass(null);
    try {
      await request;
      await api(`/swipes/${card.id}`, { method: 'DELETE' });
      swiped.current.delete(card.id);
      viewed.current.add(card.id);
      setDeck((d) => [card, ...d.filter((c) => c.id !== card.id)]);
    } catch (err) {
      toast.error(errorMessage(t, err));
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (details || e.target instanceof HTMLInputElement) return;
      if (e.key === 'ArrowRight') void act('like');
      else if (e.key === 'ArrowLeft') void act('pass');
      else if (e.key === 'Backspace') void undo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (feed.error instanceof ApiError && feed.error.code === 'preferences_required') {
    return <Navigate to="/preferences" replace />;
  }

  const loading = feed.isPending || (deck.length === 0 && feed.isFetching && !exhausted);
  const empty = !loading && deck.length === 0;
  const solo = empty && !lastPass;

  return (
    <main className="mx-auto flex h-dvh w-full max-w-lg flex-col pb-nav pt-safe lg:max-w-6xl lg:px-4 lg:pt-4">
      <header className="flex items-center justify-between px-5 pb-3 pt-4 lg:pb-6">
        <Logo className="lg:hidden" />
        <h1 className="hidden text-3xl font-extrabold tracking-tight lg:block">{t('discover.title')}</h1>
        <IconButton label={t('discover.editPrefs')} onClick={() => navigate('/preferences')} className="bg-white shadow-soft">
          <SlidersHorizontal className="size-5" />
        </IconButton>
      </header>

      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col lg:grid lg:grid-rows-[minmax(0,1fr)] lg:gap-10 lg:px-5',
          solo ? 'lg:grid-cols-[minmax(0,28rem)] lg:justify-center' : 'lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]',
        )}
      >
        <div className="flex min-h-0 flex-1 flex-col">
          <section className="relative mx-4 flex-1 lg:mx-0" aria-live="polite">
            {loading && <div className="skeleton absolute inset-0 rounded-[2rem]" />}

            {feed.isError && !loading && deck.length === 0 && !(feed.error instanceof ApiError && feed.error.code === 'preferences_required') && (
              <EmptyState
                icon={<SearchX className="size-7" />}
                title={t('common.somethingWrong')}
                description={errorMessage(t, feed.error)}
                action={<Button onClick={() => void feed.refetch()}>{t('common.retry')}</Button>}
              />
            )}

            {empty && !feed.isError && (
              <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="flex h-full items-center">
                <EmptyState
                  icon={<Heart className="size-7" />}
                  title={t('discover.emptyTitle')}
                  description={t('discover.emptyDesc')}
                  action={
                    <div className="flex flex-col gap-2">
                      <Button onClick={() => navigate('/preferences')} icon={<SlidersHorizontal className="size-4" />}>
                        {t('discover.editPrefs')}
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => {
                          setExhausted(false);
                          void feed.refetch();
                        }}
                      >
                        {t('discover.refresh')}
                      </Button>
                    </div>
                  }
                />
              </motion.div>
            )}

            <AnimatePresence>
              {deck
                .slice(0, 3)
                .map((card, depth) => (
                  <SwipeCard
                    key={card.id}
                    ref={depth === 0 ? topRef : undefined}
                    card={card}
                    depth={depth}
                    onSwiped={(dir) => void onSwiped(card, dir)}
                    onInfo={() => setDetails(card)}
                  />
                ))
                .reverse()}
            </AnimatePresence>

            <AnimatePresence>
              {showHint && top && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="pointer-events-none absolute inset-x-0 top-1/2 z-20 flex justify-center"
                >
                  <span className="rounded-full bg-ink-900/85 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md">{t('discover.swipeHint')}</span>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          <div className={cn('flex items-center justify-center gap-5 px-5 py-4', solo && 'lg:hidden')} dir="ltr">
            <RoundAction label={t('discover.undo')} onClick={() => void undo()} disabled={!lastPass} size="sm">
              <RotateCcw className="size-5 text-amber-500" />
            </RoundAction>
            <RoundAction label={t('discover.pass')} onClick={() => void act('pass')} disabled={!top}>
              <X className="size-8 text-coral-500" strokeWidth={3} />
            </RoundAction>
            <RoundAction label={t('discover.like')} onClick={() => void act('like')} disabled={!top} tone="like">
              <Heart className="size-8 fill-white text-white" />
            </RoundAction>
          </div>
        </div>

        <aside
          className={cn('hidden min-h-0 overflow-y-auto rounded-[2rem] bg-white p-7 shadow-soft', !solo && 'lg:block')}
          aria-label={t('discover.details')}
        >
          <AnimatePresence mode="wait">
            {top ? (
              <motion.div key={top.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="text-2xl font-extrabold tracking-tight">
                      {top.streetName}, {localized(top.city)}
                    </h2>
                    <p className="mt-1 text-3xl font-black tabular">
                      {formatPrice(top.askingPrice)}
                      {top.dealType === 'rent' && <span className="ms-1 text-base font-medium text-ink-500">{t('common.perMonth')}</span>}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-coral-50 px-3 py-1.5 text-sm font-bold text-coral-700">
                    <Sparkles className="size-4" />
                    {t('discover.matchScore', { score: top.matchScore })}
                  </span>
                </div>
                <div className="mt-6">
                  <PropertyFacts card={top} />
                </div>
                <p className="mt-6 flex items-center gap-2 border-t border-line pt-5 text-sm text-ink-500">
                  <Keyboard className="size-4 shrink-0" />
                  {t('discover.keyboardHint')}
                </p>
              </motion.div>
            ) : (
              <div className="flex h-full items-center justify-center text-ink-300">
                <Heart className="size-16" />
              </div>
            )}
          </AnimatePresence>
        </aside>
      </div>

      <Sheet
        open={!!details}
        onOpenChange={(open) => !open && setDetails(null)}
        title={details ? `${details.streetName}, ${localized(details.city)}` : ''}
      >
        {details && (
          <>
            <p className="-mt-2 mb-4 text-2xl font-black tabular">
              {formatPrice(details.askingPrice)}
              {details.dealType === 'rent' && <span className="ms-1 text-sm font-medium text-ink-500">{t('common.perMonth')}</span>}
            </p>
            <PropertyFacts card={details} />
            <div className="sticky bottom-0 mt-6 flex gap-3 bg-white pb-2 pt-3">
              <Button
                variant="secondary"
                block
                icon={<X className="size-5" />}
                onClick={() => {
                  setDetails(null);
                  setTimeout(() => void act('pass'), 250);
                }}
              >
                {t('discover.pass')}
              </Button>
              <Button
                block
                icon={<Heart className="size-5" />}
                onClick={() => {
                  setDetails(null);
                  setTimeout(() => void act('like'), 250);
                }}
              >
                {t('discover.like')}
              </Button>
            </div>
          </>
        )}
      </Sheet>
    </main>
  );
}

function RoundAction({
  label,
  onClick,
  disabled,
  children,
  size = 'lg',
  tone = 'plain',
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
  size?: 'sm' | 'lg';
  tone?: 'plain' | 'like';
}) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      whileTap={{ scale: 0.86 }}
      whileHover={{ scale: 1.05 }}
      className={cn(
        'flex items-center justify-center rounded-full shadow-lift transition-opacity disabled:opacity-40',
        size === 'lg' ? 'size-16' : 'size-12',
        tone === 'like' ? 'bg-gradient-to-br from-coral-400 to-coral-600' : 'bg-white',
      )}
    >
      {children}
    </motion.button>
  );
}
