import { useEffect, useState } from 'react';
import '../../styles/open-tables.css';

// Same tables as /claimaseat. Past tables drop off on their own (by `end`).
// x/y are % positions on /claimaseat/nyc-home.webp (a crop of the claim-a-seat map).
type Table = {
  id: string;
  first: string;
  name: string;
  role: string;
  avatar: string;
  when: string;
  area: string;
  end: string;
  form: string;
  x: number;
  y: number;
  taken?: number;
};

const SEATS = 4;
const TABLES: Table[] = [
  {
    id: 'ahmed', first: 'Ahmed', name: 'Ahmed Ahmed', role: 'Product Manager · Datadog',
    avatar: '/claimaseat/ahmed-avatar.jpg', when: 'Thu, Dec 10 · 7 PM', area: 'SoHo',
    end: '2026-12-11T01:00:00Z', form: 'https://tally.so/r/4ar5Wk', x: 38, y: 34,
  },
  {
    id: 'dominic', first: 'Dominic', name: 'Dominic Parker', role: 'Software Engineer · Meta',
    avatar: '/claimaseat/dominic-avatar.jpg', when: 'Sat, Dec 19 · 11 AM', area: 'Lower Manhattan',
    end: '2026-12-19T17:00:00Z', form: 'https://tally.so/r/rDA5aR', x: 55, y: 21,
  },
  {
    id: 'mohamed', first: 'Mohamed', name: 'Mohamed Wagiealla', role: 'Manufacturing Engineer · Blue Origin',
    avatar: '/claimaseat/mohamed-avatar.jpg', when: 'Sun, Dec 20 · 1 PM', area: 'Downtown Brooklyn',
    end: '2026-12-20T19:00:00Z', form: 'https://tally.so/r/Z968oe', x: 71.9, y: 80,
  },
];

const formId = (t: Table) => /tally\.so\/r\/([A-Za-z0-9]+)/.exec(t.form)?.[1] ?? '';
const left = (t: Table) => (typeof t.taken === 'number' ? Math.max(0, SEATS - t.taken) : null);
const seatLabel = (t: Table) => {
  const n = left(t);
  if (n === null) return 'Seats open';
  if (n === 0) return 'Full';
  return n === SEATS ? `${n} open` : `${n} left`;
};

export function OpenTables() {
  const now = Date.now();
  const [tables, setTables] = useState(() => TABLES.filter((t) => Date.parse(t.end) > now));
  const [sel, setSel] = useState(tables[0]?.id ?? '');

  // live seat counts, same source as /claimaseat; keeps the defaults if it fails
  useEffect(() => {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 6000);
    fetch('/api/seats', { signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.taken) return;
        setTables((ts) => ts.map((t) => (typeof d.taken[formId(t)] === 'number' ? { ...t, taken: d.taken[formId(t)] } : t)));
      })
      .catch(() => {})
      .finally(() => clearTimeout(timer));
    return () => ctl.abort();
  }, []);

  if (!tables.length) return null;
  const cur = tables.find((t) => t.id === sel) ?? tables[0];

  return (
    <section id="tables" className="ot">
      <div className="wrap">
        <div className="eyebrow">Open tables · NYC</div>
        <h2>Find your coach. Claim your seat.</h2>
        <p className="lede">Tap a pin. Seats are free while we test, and coffees are on us.</p>

        <div className="ot-grid">
          <div className="ot-map" role="group" aria-label="Map of open tables">
            <img src="/claimaseat/nyc-home.webp" alt="" width={800} height={1003} loading="lazy" decoding="async" />
            {tables.map((t) => (
              <button
                key={t.id}
                type="button"
                className={'ot-pin' + (t.id === cur.id ? ' on' : '') + (left(t) === 0 ? ' full' : '')}
                style={{ left: `${t.x}%`, top: `${t.y}%` }}
                aria-pressed={t.id === cur.id}
                aria-label={`${t.name}, ${t.area}`}
                onClick={() => setSel(t.id)}
              >
                <img src={t.avatar} alt="" width={44} height={44} loading="lazy" />
                <span>{t.first}</span>
              </button>
            ))}
          </div>

          <div className="ot-list">
            {tables.map((t) => {
              const on = t.id === cur.id;
              const full = left(t) === 0;
              return (
                <div key={t.id} className={'ot-card' + (on ? ' on' : '')}>
                  <button type="button" className="ot-head" aria-expanded={on} onClick={() => setSel(t.id)}>
                    <img src={t.avatar} alt="" width={48} height={48} loading="lazy" />
                    <span className="ot-who">
                      <b>{t.name}</b>
                      <small>{t.role}</small>
                    </span>
                    <span className={'ot-seats' + (full ? ' full' : '')}>{seatLabel(t)}</span>
                  </button>
                  {on && (
                    <div className="ot-body">
                      <div className="ot-facts">
                        <span><em>When</em>{t.when}</span>
                        <span><em>Where</em>{t.area}</span>
                      </div>
                      {full ? (
                        <a className="btn ghost" href="/claimaseat">Table full · see others</a>
                      ) : (
                        <a className="btn" href={t.form} target="_blank" rel="noopener noreferrer">
                          Claim a seat with {t.first}
                        </a>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            <a className="ot-all" href="/claimaseat">See coach cards and all tables →</a>
          </div>
        </div>
        <p className="ot-note">The exact coffee shop is texted to you 24 hours before. Up to {SEATS} seats per table.</p>
      </div>
    </section>
  );
}
