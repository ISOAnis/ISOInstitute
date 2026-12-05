import { useCallback, useEffect, useRef, useState } from 'react';
import { CoachCardViewer, type CardData } from './CoachCardViewer';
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
  card: CardData;
};

const SEATS = 4;
const TABLES: Table[] = [
  {
    id: 'ahmed', first: 'Ahmed', name: 'Ahmed Ahmed', role: 'Product Manager · Datadog',
    avatar: '/claimaseat/ahmed-avatar.jpg', when: 'Thu, Dec 10 · 7 PM', area: 'SoHo',
    end: '2026-12-11T01:00:00Z', form: 'https://tally.so/r/4ar5Wk', x: 38, y: 34,
    card: { name: 'Ahmed Ahmed', tier: 'bronze', ovr: 60, path: 'Builder', sub: 'Product Manager · Datadog',
      photo: '/claimaseat/ahmed.webp', photoTop: '5.5%', avatar: '/claimaseat/ahmed-avatar.jpg',
      boxes: [['Datadog', 'Product mgr'], ['Waterloo', 'CS alum'], ['7x intern', 'Microsoft, Amazon']],
      tags: ['NSBE', 'Software', 'Product'], now: ['Associate Product Manager', 'Datadog · New York'],
      prev: [['Software Engineer intern', 'Amazon'], ['Product Manager intern', 'Microsoft'], ['Product Manager intern', 'Datadog']],
      open: ['Software', 'Product', 'Everything in between'] },
  },
  {
    id: 'dominic', first: 'Dominic', name: 'Dominic Parker', role: 'Software Engineer · Meta',
    avatar: '/claimaseat/dominic-avatar.jpg', when: 'Sat, Dec 19 · 11 AM', area: 'Lower Manhattan',
    end: '2026-12-19T17:00:00Z', form: 'https://tally.so/r/rDA5aR', x: 55, y: 21,
    card: { name: 'Dominic Parker', tier: 'bronze', ovr: 60, path: 'Builder', sub: 'Software Engineer · Meta',
      photo: '/claimaseat/dominic.webp', avatar: '/claimaseat/dominic-avatar.jpg',
      boxes: [['Meta', 'SWE'], ['John Deere', 'Prev SWE'], ['NSBE', 'Region 6 chair']],
      tags: ['NSBE', 'MLT', 'ColorStack'], now: ['Software Engineer', 'Meta · New York'],
      prev: [['Software Engineer intern', 'Meta'], ['Software Engineer', 'John Deere'], ['Region 6 Collegiate Chair', 'NSBE']],
      open: ['Big tech internships', 'Software engineering', 'Resume review'] },
  },
  {
    id: 'mohamed', first: 'Mohamed', name: 'Mohamed Wagiealla', role: 'Manufacturing Engineer · Blue Origin',
    avatar: '/claimaseat/mohamed-avatar.jpg', when: 'Sun, Dec 20 · 1 PM', area: 'Downtown Brooklyn',
    end: '2026-12-20T19:00:00Z', form: 'https://tally.so/r/Z968oe', x: 71.9, y: 80,
    card: { name: 'Mohamed Wagiealla', tier: 'bronze', ovr: 60, path: 'Builder', sub: 'Manufacturing Engineer · Blue Origin',
      photo: '/claimaseat/mohamed.webp', avatar: '/claimaseat/mohamed-avatar.jpg',
      boxes: [['Blue Origin', 'Mfg engineer'], ['Apple', '2x MDE'], ['NYU', 'MS MechE']],
      tags: ['Manufacturing', 'Hardware', 'Mech E'], now: ['Manufacturing Engineer', 'Blue Origin'],
      prev: [['Manufacturing Design Engineer, 2x', 'Apple · Brittles team'], ['Durability intern', 'Pratt & Whitney'], ['MS Mechanical Engineering', 'NYU']],
      open: ['Manufacturing', 'Hardware', 'Internships'] },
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
  const [viewing, setViewing] = useState<string | null>(null);
  const closeCard = useCallback(() => setViewing(null), []);
  const listRef = useRef<HTMLDivElement>(null);
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 899px)').matches);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 899px)');
    const on = () => setPhone(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  // phone: the cards are a swipe row; the card in view picks the pin
  const onSwipe = () => {
    const el = listRef.current;
    if (!phone || !el) return;
    const cards = Array.from(el.querySelectorAll<HTMLElement>('.ot-card'));
    const mid = el.scrollLeft + el.clientWidth / 2;
    let best = 0;
    cards.forEach((c, i) => {
      if (Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid) < Math.abs(cards[best].offsetLeft + cards[best].offsetWidth / 2 - mid)) best = i;
    });
    const id = tables[best]?.id;
    if (id && id !== sel) setSel(id);
  };
  const pick = (id: string) => {
    setSel(id);
    const el = listRef.current;
    const i = tables.findIndex((t) => t.id === id);
    const card = el?.querySelectorAll<HTMLElement>('.ot-card')[i];
    if (phone && el && card) el.scrollTo({ left: card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2, behavior: 'smooth' });
  };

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
            <div className="ot-canvas">
            <img src="/claimaseat/nyc-home.webp" alt="" width={800} height={1003} loading="lazy" decoding="async" />
            {tables.map((t) => (
              <button
                key={t.id}
                type="button"
                className={'ot-pin' + (t.id === cur.id ? ' on' : '') + (left(t) === 0 ? ' full' : '')}
                style={{ left: `${t.x}%`, top: `${t.y}%` }}
                aria-pressed={t.id === cur.id}
                aria-label={`${t.name}, ${t.area}`}
                onClick={() => pick(t.id)}
              >
                <img src={t.avatar} alt="" width={44} height={44} loading="lazy" />
                <span>{t.first}</span>
              </button>
            ))}
            </div>
          </div>

          <div className="ot-list" ref={listRef} onScroll={onSwipe}>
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
                  {(on || phone) && (
                    <div className="ot-body">
                      <div className="ot-facts">
                        <span><em>When</em>{t.when}</span>
                        <span><em>Where</em>{t.area}</span>
                      </div>
                      <div className="ot-btns">
                        {full ? (
                          <a className="btn ghost" href="/claimaseat">Table full · see others</a>
                        ) : (
                          <a className="btn" href={t.form} target="_blank" rel="noopener noreferrer">
                            Claim a seat with {t.first}
                          </a>
                        )}
                        <button type="button" className="btn ghost" onClick={() => setViewing(t.id)}>
                          View coach card
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {phone && tables.length > 1 && (
            <div className="ot-dots" aria-hidden="true">
              {tables.map((t) => <i key={t.id} className={t.id === cur.id ? 'on' : ''} />)}
            </div>
          )}
          <a className="ot-all" href="/claimaseat">See coach cards and all tables →</a>
        </div>
        {viewing && <CoachCardViewer card={tables.find((x) => x.id === viewing)!.card} onClose={closeCard} />}
        <p className="ot-note">The exact coffee shop is texted to you 24 hours before. Up to {SEATS} seats per table.</p>
      </div>
    </section>
  );
}
