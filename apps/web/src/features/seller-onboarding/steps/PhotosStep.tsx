import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { Camera, ImagePlus, Star, Trash2 } from 'lucide-react';
import { ActionBar, Button, Spinner } from '../../../design';
import { cn, errorMessage } from '../../../lib/utils';
import type { StepProps } from '../shared';

export function PhotosStep({ property, mutations, next }: StepProps) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const images = property?.images ?? [];
  const uploading = mutations.upload.isPending;
  const pendingCount = uploading ? (mutations.upload.variables?.length ?? 0) : 0;

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    try {
      await mutations.upload.mutateAsync(Array.from(files).slice(0, 12 - images.length));
    } catch (err) {
      toast.error(errorMessage(t, err));
    } finally {
      if (input.current) input.current.value = '';
    }
  };

  const makeCover = (id: string) =>
    mutations.reorder.mutate([id, ...images.filter((i) => i.id !== id).map((i) => i.id)], {
      onError: (err) => toast.error(errorMessage(t, err)),
    });

  return (
    <div>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => onFiles(e.target.files)} />

      <motion.button
        type="button"
        whileTap={{ scale: 0.98 }}
        disabled={uploading || images.length >= 12}
        onClick={() => input.current?.click()}
        className="flex w-full flex-col items-center justify-center rounded-[1.75rem] border-2 border-dashed border-coral-200 bg-coral-50/60 px-6 py-8 text-center transition-colors hover:bg-coral-50 disabled:opacity-60"
      >
        <span className="flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-coral-400 to-coral-600 text-white shadow-glow">
          {uploading ? <Spinner className="size-6" /> : <ImagePlus className="size-6" />}
        </span>
        <span className="mt-3 font-bold text-ink-900">{uploading ? t('wizard.uploading') : t('wizard.addPhotos')}</span>
        <span className="mt-1 flex items-center gap-1.5 text-sm text-ink-500">
          <Camera className="size-4" />
          {t('wizard.addPhotosHint')}
        </span>
      </motion.button>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <AnimatePresence>
          {images.map((img, i) => (
            <motion.figure
              key={img.id}
              layout
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className={cn('group relative overflow-hidden rounded-3xl bg-ink-100 shadow-soft', i === 0 ? 'col-span-2 aspect-[16/10]' : 'aspect-square')}
            >
              <img src={img.url} alt="" className="size-full object-cover" loading="lazy" />
              {i === 0 && (
                <span className="absolute start-3 top-3 inline-flex items-center gap-1 rounded-full bg-ink-900/80 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">
                  <Star className="size-3.5 fill-current" />
                  {t('wizard.cover')}
                </span>
              )}
              <div className="absolute bottom-2 end-2 flex gap-1.5">
                {i > 0 && (
                  <button type="button" onClick={() => makeCover(img.id)} aria-label={t('wizard.makeCover')} className="flex size-9 items-center justify-center rounded-full bg-white/90 text-ink-800 shadow-soft backdrop-blur">
                    <Star className="size-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => mutations.removeImage.mutate(img.id, { onError: (err) => toast.error(errorMessage(t, err)) })}
                  aria-label={t('wizard.remove')}
                  className="flex size-9 items-center justify-center rounded-full bg-white/90 text-coral-600 shadow-soft backdrop-blur"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </motion.figure>
          ))}
          {Array.from({ length: pendingCount }, (_, i) => (
            <div key={`pending-${i}`} className="skeleton aspect-square rounded-3xl" />
          ))}
        </AnimatePresence>
      </div>

      <ActionBar>
        <Button size="lg" block disabled={images.length === 0 || uploading} onClick={next}>
          {t('common.next')}
        </Button>
      </ActionBar>
    </div>
  );
}
