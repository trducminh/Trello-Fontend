import { useState } from 'react';
import s from '../admin.module.scss';

export interface Bar {
  label: string;
  value: number;
}

export function BarChart({ title, bars }: { title: string; bars: Bar[] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...bars.map((b) => b.value));
  const total = bars.reduce((sum, b) => sum + b.value, 0);
  const hover = active === null ? undefined : bars[active];
  const center = active === null ? 0 : ((active + 0.5) / bars.length) * 100;

  return (
    <figure className={s.chart}>
      <figcaption>{title}</figcaption>
      <div className={s.plot} role="img" aria-label={`${title}: ${bars.length} mốc, cao nhất ${total ? max : 0}. Xem số liệu ở bảng bên dưới.`} onMouseLeave={() => setActive(null)}>
        <span className={s.axisMax}>{total ? max : 0}</span>
        <div className={s.bars}>
          {bars.map((b, i) => (
            <div key={b.label} className={s.barSlot} onMouseEnter={() => setActive(i)}>
              {b.value > 0 && <div className={i === active ? s.barActive : s.bar} style={{ height: `${(b.value / max) * 100}%` }} />}
            </div>
          ))}
        </div>
        {hover && (
          <div className={s.tooltip} style={{ left: `${center}%`, transform: `translateX(-${center}%)` }}>
            <strong>{hover.value}</strong> {hover.label}
          </div>
        )}
      </div>
      <div className={s.axisX} aria-hidden="true">
        <span>{bars[0]?.label}</span>
        {bars.length > 1 && <span>{bars[bars.length - 1].label}</span>}
      </div>
    </figure>
  );
}
