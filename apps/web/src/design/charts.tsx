import { motion } from 'framer-motion';

/** Dual-series area chart (e.g. views + likes per day). Always drawn left-to-right in time. */
export function ActivityChart({
  data,
  height = 120,
  labels,
}: {
  data: { date: string; a: number; b: number }[];
  height?: number;
  labels: [string, string];
}) {
  const width = 320;
  const max = Math.max(1, ...data.map((d) => Math.max(d.a, d.b)));
  const x = (i: number) => (data.length <= 1 ? 0 : (i / (data.length - 1)) * width);
  const y = (v: number) => height - 8 - (v / max) * (height - 24);
  const line = (key: 'a' | 'b') => data.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(d[key])}`).join(' ');
  const area = (key: 'a' | 'b') => `${line(key)} L${width},${height} L0,${height} Z`;

  return (
    <div dir="ltr">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full overflow-visible" role="img" aria-label={labels.join(' / ')}>
        <defs>
          <linearGradient id="gA" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#31509a" stopOpacity="0.25" />
            <stop offset="1" stopColor="#31509a" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="gB" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#ff6b57" stopOpacity="0.3" />
            <stop offset="1" stopColor="#ff6b57" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1="0" x2={width} y1={height * f} y2={height * f} stroke="#e6e9f2" strokeDasharray="3 5" />
        ))}
        <path d={area('a')} fill="url(#gA)" />
        <path d={area('b')} fill="url(#gB)" />
        <motion.path d={line('a')} fill="none" stroke="#31509a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1 }} />
        <motion.path d={line('b')} fill="none" stroke="#f04e3e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, delay: 0.15 }} />
      </svg>
      <div className="mt-3 flex justify-center gap-5 text-xs font-medium text-ink-500" dir="auto">
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-ink-600" />{labels[0]}</span>
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-coral-500" />{labels[1]}</span>
      </div>
    </div>
  );
}

export function BarChart({ data, height = 140, format }: { data: { label: string; value: number }[]; height?: number; format: (v: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div dir="ltr" className="flex items-end gap-[3px]" style={{ height }}>
      {data.map((d, i) => (
        <div key={d.label} className="group relative flex h-full flex-1 items-end">
          <motion.div
            className="w-full rounded-t-md bg-gradient-to-t from-coral-600 to-coral-400"
            initial={{ height: 0 }}
            animate={{ height: `${Math.max(d.value ? 6 : 2, (d.value / max) * 100)}%` }}
            transition={{ delay: i * 0.015, type: 'spring', stiffness: 200, damping: 24 }}
            style={{ opacity: d.value ? 1 : 0.25 }}
          />
          <div className="pointer-events-none absolute -top-8 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink-900 px-2 py-1 text-[11px] font-semibold text-white group-hover:block">
            {d.label} · {format(d.value)}
          </div>
        </div>
      ))}
    </div>
  );
}
