import { useDeferredValue, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { MapPin } from 'lucide-react';
import { Input } from '../../design';
import { useLocalizedName } from '../../lib/queries';
import { useStreets } from './api';

/** Street combobox. Picking a suggestion stores the canonical Hebrew name (used to match government deals). */
export function StreetAutocomplete({
  cityId,
  value,
  onChange,
  invalid,
}: {
  cityId: number | undefined;
  value: { streetId: number | null; streetName: string };
  onChange: (value: { streetId: number | null; streetName: string }) => void;
  invalid?: boolean;
}) {
  const { t } = useTranslation();
  const localized = useLocalizedName();
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(value.streetName);
  const deferred = useDeferredValue(text);
  const { data: streets = [] } = useStreets(cityId, deferred);

  const visible = open && cityId != null && streets.length > 0;

  return (
    <div className="relative">
      <Input
        role="combobox"
        aria-expanded={visible}
        aria-controls={listId}
        aria-autocomplete="list"
        value={text}
        disabled={!cityId}
        invalid={invalid}
        placeholder={t('wizard.streetPlaceholder')}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          onChange({ streetId: null, streetName: e.target.value });
        }}
      />
      <AnimatePresence>
        {visible && (
          <motion.ul
            id={listId}
            role="listbox"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="absolute inset-x-0 top-full z-20 mt-2 max-h-64 overflow-y-auto rounded-2xl border border-line bg-white p-1.5 shadow-lift"
          >
            {streets.map((s) => (
              <li key={s.id} role="option" aria-selected={value.streetId === s.id}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setText(localized(s));
                    setOpen(false);
                    onChange({ streetId: s.id, streetName: s.nameHe });
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start text-[15px] hover:bg-ink-50"
                >
                  <MapPin className="size-4 text-coral-500" />
                  {localized(s)}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
