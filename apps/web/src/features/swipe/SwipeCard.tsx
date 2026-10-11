import { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, useAnimationControls, useMotionValue, useTransform, type PanInfo } from 'framer-motion';
import { BedDouble, Building2, Info, MapPin, Ruler, Sparkles, TrendingDown } from 'lucide-react';
import type { FeedCard } from '@proptech/shared';
import { formatNumber, formatPrice } from '../../lib/format';
import { useLocalizedName } from '../../lib/queries';
import { cn, haptic } from '../../lib/utils';
import { floorLabel } from './PropertyFacts';

export type SwipeDirection = 'like' | 'pass';
export interface SwipeCardHandle {
  fling: (dir: SwipeDirection) => Promise<void>;
}

const THRESHOLD = 110;
const VELOCITY = 650;

export const SwipeCard = forwardRef<
  SwipeCardHandle,
  { card: FeedCard; depth: number; onSwiped: (dir: SwipeDirection) => void; onInfo: () => void }
>(function SwipeCard({ card, depth, onSwiped, onInfo }, ref) {
  const { t } = useTranslation();
  const localized = useLocalizedName();
  const [photo, setPhoto] = useState(0);
  const [crossed, setCrossed] = useState<SwipeDirection | null>(null);
  const controls = useAnimationControls();
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-240, 240], [-14, 14]);
  const likeOpacity = useTransform(x, [24, THRESHOLD], [0, 1]);
  const passOpacity = useTransform(x, [-THRESHOLD, -24], [1, 0]);
  const isTop = depth === 0;

  useEffect(() => {
    void controls.start({
      scale: 1 - depth * 0.05,
      y: depth * 14,
      opacity: depth > 2 ? 0 : 1,
      transition: { type: 'spring', stiffness: 300, damping: 28 },
    });
  }, [controls, depth]);

  const fling = async (dir: SwipeDirection) => {
    haptic(dir === 'like' ? [12, 30, 18] : 10);
    await controls.start({
      x: dir === 'like' ? 640 : -640,
      rotate: dir === 'like' ? 22 : -22,
      opacity: 0,
      transition: { duration: 0.32, ease: [0.4, 0, 1, 1] },
    });
    onSwiped(dir);
  };
  useImperativeHandle(ref, () => ({ fling }));

  const onDrag = (_: unknown, info: PanInfo) => {
    const dir = info.offset.x > THRESHOLD ? 'like' : info.offset.x < -THRESHOLD ? 'pass' : null;
    if (dir !== crossed) {
      if (dir) haptic(6);
      setCrossed(dir);
    }
  };

  const onDragEnd = (_: unknown, info: PanInfo) => {
    setCrossed(null);
    if (info.offset.x > THRESHOLD || info.velocity.x > VELOCITY) void fling('like');
    else if (info.offset.x < -THRESHOLD || info.velocity.x < -VELOCITY) void fling('pass');
    else void controls.start({ x: 0, rotate: 0, transition: { type: 'spring', stiffness: 420, damping: 30 } });
  };

  const images = card.images.length ? card.images : [''];
  const isRent = card.dealType === 'rent';
  const floor = floorLabel(t, card.floor, card.totalFloors);

  return (
    <motion.article
      className={cn('absolute inset-0 select-none overflow-hidden rounded-[2rem] bg-ink-900 shadow-lift', isTop ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none')}
      style={{ x, rotate, zIndex: 10 - depth, touchAction: 'pan-y' }}
      initial={{ scale: 0.9, y: 24, opacity: 0 }}
      animate={controls}
      drag={isTop ? 'x' : false}
      dragElastic={0.9}
      dragMomentum={false}
      onDrag={onDrag}
      onDragEnd={onDragEnd}
      whileDrag={{ scale: 1.02 }}
      aria-label={`${card.streetName}, ${localized(card.city)}`}
    >
      <div className="absolute inset-0" onPointerUp={(e) => {
        if (!isTop || Math.abs(x.get()) > 4) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const fraction = (e.clientX - rect.left) / rect.width;
        if (fraction > 0.66) setPhoto((p) => Math.min(images.length - 1, p + 1));
        else if (fraction < 0.33) setPhoto((p) => Math.max(0, p - 1));
      }}>
        {images.map((src, i) =>
          src ? (
            <img
              key={src + i}
              src={src}
              alt=""
              draggable={false}
              loading={depth === 0 || i === 0 ? 'eager' : 'lazy'}
              className={cn('absolute inset-0 size-full object-cover transition-opacity duration-300', i === photo ? 'opacity-100' : 'opacity-0')}
            />
          ) : (
            <div key="placeholder" className="bg-hero absolute inset-0" />
          ),
        )}
      </div>

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-950/95 via-ink-950/10 to-ink-950/40" />

      {images.length > 1 && (
        <div className="pointer-events-none absolute inset-x-4 top-3 flex gap-1" dir="ltr">
          {images.map((_, i) => (
            <span key={i} className={cn('h-1 flex-1 rounded-full transition-colors', i === photo ? 'bg-white' : 'bg-white/35')} />
          ))}
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-4 top-7 flex items-start justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-sm font-bold text-ink-900 shadow-soft">
          <Sparkles className="size-4 text-coral-500" />
          {t('discover.matchScore', { score: card.matchScore })}
        </span>
        {card.goodDeal && (
          <span className="inline-flex items-center gap-1 rounded-full bg-mint-500 px-3 py-1.5 text-xs font-bold text-white shadow-soft">
            <TrendingDown className="size-3.5" />
            {t('discover.goodDeal')}
          </span>
        )}
      </div>

      <motion.div style={{ opacity: likeOpacity }} className="pointer-events-none absolute left-6 top-24 -rotate-12 rounded-2xl border-4 border-mint-500 px-4 py-1 text-3xl font-black uppercase tracking-wider text-mint-500">
        {t('discover.like')}
      </motion.div>
      <motion.div style={{ opacity: passOpacity }} className="pointer-events-none absolute right-6 top-24 rotate-12 rounded-2xl border-4 border-coral-500 px-4 py-1 text-3xl font-black uppercase tracking-wider text-coral-500">
        {t('discover.pass')}
      </motion.div>

      <div className="absolute inset-x-0 bottom-0 p-5 text-white">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5">
              <span className="tabular text-[2rem] font-black leading-none tracking-tight">{formatPrice(card.askingPrice)}</span>
              {isRent && <span className="text-sm text-ink-200">{t('common.perMonth')}</span>}
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-[15px] font-semibold">
              <MapPin className="size-4 shrink-0 text-coral-400" />
              <span className="truncate">
                {card.streetName}, {localized(card.city)}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onInfo();
            }}
            onPointerUp={(e) => e.stopPropagation()}
            aria-label={t('discover.details')}
            className="pointer-events-auto flex size-11 shrink-0 items-center justify-center rounded-full bg-white/20 backdrop-blur-md transition hover:bg-white/30"
          >
            <Info className="size-5" />
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-[13px] font-semibold">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 backdrop-blur-md">
            <BedDouble className="size-4" />
            {formatNumber(card.rooms)} {t('common.roomsShort')}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 backdrop-blur-md">
            <Ruler className="size-4" />
            {card.sqftBuilt} {t('common.sqm')}
          </span>
          {floor && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 backdrop-blur-md">
              <Building2 className="size-4" />
              {floor}
            </span>
          )}
        </div>
      </div>
    </motion.article>
  );
});
