import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Settings } from 'lucide-react';
import '../../styles/coach-perks.css';

/**
 * "What coaches get": a scroll story. The coach card stays pinned on the left while the six perks
 * scroll past on the right. Perks that are tied to the Overall raise it on the card as they come
 * into view, so the link between showing up and what you unlock is visible. The story ends by
 * turning the example card into a blank one and handing off to Build your card.
 */

export type Perk = { title: string; body: string };

type Rank = 'bronze' | 'silver' | 'gold';

/** What the card shows while each perk is in view, plus the line tying the perk to the Overall. */
const STATES: Array<{ ovr: number; rank: Rank; tag: string; rises?: boolean }> = [
  { ovr: 60, rank: 'bronze', tag: 'Every coach starts at Bronze 60' },
  { ovr: 79, rank: 'silver', tag: 'Every ISO you host raises your Overall', rises: true },
  { ovr: 79, rank: 'silver', tag: 'Every coach, from day one' },
  { ovr: 89, rank: 'gold', tag: 'Unlocks at Gold', rises: true },
  { ovr: 89, rank: 'gold', tag: 'Gifts go to top coaches' },
  { ovr: 92, rank: 'gold', tag: 'Grows with your streak', rises: true },
];

const RANK_LABEL: Record<Rank, string> = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold' };

const RENAT = {
  name: 'Renat Mohamed',
  meta: 'Structural Design Engineer · Denver, CO',
  boxes: [
    ['JVA, Inc', 'Structural'],
    ['Texas Tech', 'Civil eng'],
    ['McNair', 'Scholar'],
  ],
};
const BLANK = {
  name: 'Your name',
  meta: 'Your role · Your city',
  boxes: [
    ['Company', 'Your role'],
    ['School', 'Major'],
    ['Group', 'Title'],
  ],
};

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function useCountUp(target: number) {
  const [value, setValue] = useState(target);
  const fromRef = useRef(target);
  useEffect(() => {
    const from = fromRef.current;
    if (from === target) return;
    if (reducedMotion()) {
      fromRef.current = target;
      setValue(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const dur = 900;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const v = Math.round(from + (target - from) * (1 - Math.pow(1 - t, 3)));
      fromRef.current = v;
      setValue(v);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return value;
}

function goToBuildCard(e: MouseEvent<HTMLAnchorElement>) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  history.replaceState(null, '', '#build-card');
  document.getElementById('build-card')?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
}

export function CoachPerks({ perks, intro }: { perks: Perk[]; intro: string }) {
  // 0..5 are the perks; 6 is the hand-off at the end
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLOListElement>(null);
  const [delta, setDelta] = useState<{ n: number; key: number } | null>(null);
  const prevOvr = useRef(STATES[0].ovr);

  const isYou = active >= perks.length;
  const state = isYou ? { ovr: 60, rank: 'bronze' as Rank } : STATES[active];
  const shown = useCountUp(state.ovr);
  const who = isYou ? BLANK : RENAT;

  useEffect(() => {
    const items = [...(listRef.current?.querySelectorAll<HTMLLIElement>(':scope > li') ?? [])];
    if (!items.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
        }
      },
      { rootMargin: '-48% 0px -48% 0px' },
    );
    items.forEach((li) => io.observe(li));
    return () => io.disconnect();
  }, []);

  // a "+19" chip floats off the Overall whenever it climbs
  useEffect(() => {
    const d = state.ovr - prevOvr.current;
    prevOvr.current = state.ovr;
    if (d > 0) setDelta({ n: d, key: Date.now() });
  }, [state.ovr]);

  const meter = Math.max(0, Math.min(1, (shown - 50) / 49));

  return (
    <section id="coach-perks" className="cp-sec">
      <div className="wrap">
        <div className="cp-head">
          <div className="eyebrow">What coaches get</div>
          <h2>Paid in impact. Celebrated for it.</h2>
          <p className="lede">{intro}</p>
        </div>

        <div className="cp">
          <div className="cp-left">
            <div className="cp-cardbox">
              <div
                className={`bc-card cp-card${isYou ? ' is-you' : ''}`}
                data-path="Builder"
                data-rank={state.rank === 'bronze' ? undefined : state.rank}
                aria-label={
                  isYou
                    ? 'A blank Bronze 60 coach card, ready for your name'
                    : `Example coach card: Renat Mohamed, Builder, Overall ${state.ovr}, ${RANK_LABEL[state.rank]}`
                }
                role="img"
              >
                <span className="bc-water" aria-hidden="true">
                  Builder
                </span>
                <div className="bc-top" aria-hidden="true">
                  <span className="bc-ovr">{shown}</span>
                  <span className="bc-ovl">{RANK_LABEL[state.rank]}</span>
                  {delta && (
                    <span className="cp-delta" key={delta.key}>
                      +{delta.n}
                    </span>
                  )}
                </div>
                <span className="bc-icon" aria-hidden="true">
                  <Settings data-i="Builder" size={20} strokeWidth={1.8} />
                </span>
                <div className="bc-photo-wrap" aria-hidden="true">
                  <div className={`bc-photo${isYou ? '' : ' has'}`}>
                    <img className="cp-photo" src="/iso/img/renat-cutout.webp" alt="" />
                    <span className="bc-add cp-add">
                      <svg
                        width="26"
                        height="26"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                        <circle cx="12" cy="13" r="3.5" />
                      </svg>
                      You?
                    </span>
                  </div>
                </div>
                <div className="bc-path-row" aria-hidden="true">
                  <p className="bc-path">Builder</p>
                </div>
                <p className="bc-name" aria-hidden="true">
                  {who.name}
                </p>
                <p className="bc-meta" aria-hidden="true">
                  {who.meta}
                </p>
                <div className="bc-boxes" aria-hidden="true">
                  {who.boxes.map(([b, s]) => (
                    <div className="bc-box" key={b + s}>
                      <b>{b}</b>
                      <span>{s}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="cp-meter" aria-hidden="true">
              <div className="cp-meter-top">
                <span>Overall</span>
                <b>
                  {shown} <em>{RANK_LABEL[state.rank]}</em>
                </b>
              </div>
              <div className="cp-bar">
                <i style={{ width: `${meter * 100}%` }} />
                <s style={{ left: `${((79 - 50) / 49) * 100}%` }} />
                <s style={{ left: `${((89 - 50) / 49) * 100}%` }} />
              </div>
              <div className="cp-bar-ticks">
                <span>Bronze</span>
                <span style={{ left: `${((79 - 50) / 49) * 100}%` }}>Silver</span>
                <span style={{ left: `${((89 - 50) / 49) * 100}%` }}>Gold</span>
              </div>
            </div>
          </div>

          <ol className="cp-steps" ref={listRef}>
            {perks.map((p, i) => (
              <li key={p.title} data-i={i} className={i === active ? 'on' : undefined}>
                <span className="cp-n">{String(i + 1).padStart(2, '0')}</span>
                <h3>{p.title}</h3>
                <p>{p.body}</p>
                <span className={`cp-tag${STATES[i].rises ? ' up' : ''}`}>
                  {STATES[i].rises && (
                    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                      <path d="M6 2l4 5H2z" fill="currentColor" />
                    </svg>
                  )}
                  {STATES[i].tag}
                </span>
              </li>
            ))}
            <li data-i={perks.length} className={`cp-end${isYou ? ' on' : ''}`}>
              <span className="cp-n">Your turn</span>
              <h3>See yourself on a card.</h3>
              <p>Every coach starts at Bronze 60. Build yours in a minute and see where it could go.</p>
              <a className="btn" href="#build-card" onClick={goToBuildCard}>
                Build your card
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                  <path
                    d="M3 7h8M8 4l3 3-3 3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </a>
            </li>
          </ol>
        </div>
      </div>
    </section>
  );
}
