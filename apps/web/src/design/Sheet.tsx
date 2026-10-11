import type { ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion, type PanInfo } from 'framer-motion';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '../lib/utils';
import { useIsDesktop } from '../lib/useMediaQuery';

export function Sheet({
  open,
  onOpenChange,
  title,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const desktop = useIsDesktop();
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-ink-950/50 backdrop-blur-[2px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              />
            </Dialog.Overlay>
            <Dialog.Content asChild forceMount aria-describedby={undefined}>
              <motion.div
                className={cn(
                  'fixed z-50 overflow-y-auto bg-white shadow-lift outline-none',
                  desktop
                    ? 'inset-0 m-auto h-fit max-h-[85dvh] w-[min(40rem,calc(100vw-4rem))] rounded-[2rem] pb-4'
                    : 'inset-x-0 bottom-0 mx-auto max-h-[88dvh] max-w-lg rounded-t-[2rem] pb-safe',
                )}
                {...(desktop
                  ? {
                      initial: { opacity: 0, scale: 0.96, y: 16 },
                      animate: { opacity: 1, scale: 1, y: 0 },
                      exit: { opacity: 0, scale: 0.96, y: 16 },
                      transition: { type: 'spring', stiffness: 420, damping: 34 },
                    }
                  : {
                      initial: { y: '100%' },
                      animate: { y: 0 },
                      exit: { y: '100%' },
                      transition: { type: 'spring', stiffness: 380, damping: 38 },
                      drag: 'y' as const,
                      dragConstraints: { top: 0, bottom: 0 },
                      dragElastic: { top: 0, bottom: 0.5 },
                      onDragEnd: (_: unknown, info: PanInfo) => info.offset.y > 120 && onOpenChange(false),
                    })}
              >
                <div className="sticky top-0 z-10 bg-white/95 px-5 pb-3 pt-3 backdrop-blur lg:px-7 lg:pt-6">
                  {!desktop && <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-ink-200" />}
                  <div className="flex items-center justify-between">
                    <Dialog.Title className="text-lg font-bold">{title}</Dialog.Title>
                    <Dialog.Close className="flex size-9 items-center justify-center rounded-full bg-ink-50 text-ink-600" aria-label={t('common.close')}>
                      <X className="size-4.5" />
                    </Dialog.Close>
                  </div>
                </div>
                <div className="px-5 pb-4 lg:px-7">{children}</div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
