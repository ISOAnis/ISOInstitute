import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Settings } from 'lucide-react';
import { BuildCardEditor, BuildCardSide } from './BuildYourCard';
import { initBuildCard } from './buildCard';
import '../../styles/coach-perks.css';

/**
 * "What coaches get": a scroll story. The coach card stays pinned on the left while the six perks
 * scroll past on the right. Perks that are tied to the Overall raise it on the card as they come
 * into view, so the link between showing up and what you unlock is visible. Then the example card
 * turns blank ("See yourself on a card"), and one more scroll turns it into the card editor
 * (formerly the separate Build your card section).
 */

export type Perk = { title: string; body: string };

type Rank = 'bronze' | 'silver' | 'gold' | 'platinum';

/** Overall bands: 60-69 Bronze, 70-79 Silver, 80-89 Gold, 90-99 Platinum. */
const rankOf = (ovr: number): Rank => (ovr >= 90 ? 'platinum' : ovr >= 80 ? 'gold' : ovr >= 70 ? 'silver' : 'bronze');
const RANK_LABEL: Record<Rank, string> = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', platinum: 'Platinum' };

/** The Overall on the card while each perk is in view (stays below Platinum), plus the line tying the perk to it. */
const STATES: Array<{ ovr: number; tag: string; rises?: boolean }> = [
  { ovr: 60, tag: 'Every coach starts at Bronze 60' },
  { ovr: 72, tag: 'Every ISO you host raises your Overall', rises: true },
  { ovr: 72, tag: 'Every coach, from day one' },
  { ovr: 84, tag: 'Unlocks at Gold', rises: true },
  { ovr: 84, tag: 'Gifts go to top coaches' },
  { ovr: 88, tag: 'Grows with your streak', rises: true },
];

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

/** Meter runs 60 to 99, with a mark where each rank starts. */
const M0 = 60;
const M1 = 99;
const at = (v: number) => `${((v - M0) / (M1 - M0)) * 100}%`;

const NARROW = '(max-width: 860px)';
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function useNarrow() {
  const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW).matches);
  useEffect(() => {
    const mq = window.matchMedia(NARROW);
    const fn = () => setNarrow(mq.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, []);
  return narrow;
}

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

function goToEditor(e: MouseEvent<HTMLAnchorElement>) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  history.replaceState(null, '', '#build-card');
  document.getElementById('build-card')?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' });
}

export function CoachPerks({ perks, intro }: { perks: Perk[]; intro: string }) {
  // 0..5 are the perks, 6 is "See yourself on a card", 7 is the editor
  const [active, setActive] = useState(0);
  const sectionRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const [delta, setDelta] = useState<{ n: number; key: number } | null>(null);
  const prevOvr = useRef(STATES[0].ovr);
  const narrow = useNarrow();
  const editRef = useRef<HTMLDivElement>(null);

  const BLANK_STEP = perks.length;
  const EDIT_STEP = perks.length + 1;
  const isYou = active >= BLANK_STEP;
  const editing = active >= EDIT_STEP;
  const target = isYou ? 60 : STATES[active].ovr;
  const shown = useCountUp(target);
  const rank = rankOf(shown);
  const who = isYou ? BLANK : RENAT;

  // the editor lives in the pinned column on wide screens and inline in the last frame on phones,
  // so it is wired up again whenever it moves
  useEffect(() => {
    if (!sectionRef.current) return;
    return initBuildCard(sectionRef.current);
  }, [narrow]);

  // the pinned editor can't be tabbed into until it's showing
  useEffect(() => {
    if (editRef.current) editRef.current.inert = !editing;
  }, [editing, narrow]);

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

  // a "+12" floats off the Overall whenever it climbs
  useEffect(() => {
    const d = target - prevOvr.current;
    prevOvr.current = target;
    if (d > 0) setDelta({ n: d, key: Date.now() });
  }, [target]);

  const meter = Math.max(0, Math.min(1, (shown - M0) / (M1 - M0)));

  return (
    <section id="coach-perks" className={`cp-sec${editing ? ' is-editing' : ''}`} ref={sectionRef}>
      <div className="wrap">
        <div className="cp-head">
          <div className="eyebrow">What coaches get</div>
          <h2>Paid in impact. Celebrated for it.</h2>
          <p className="lede">{intro}</p>
        </div>

        <div className="cp">
          <div className="cp-left">
            <div className="cp-show" aria-hidden={editing}>
              <div className="cp-cardbox">
                <div
                  className={`bc-card cp-card${isYou ? ' is-you' : ''}`}
                  data-path="Builder"
                  data-rank={rank === 'bronze' ? undefined : rank}
                  aria-label={
                    isYou
                      ? 'A blank Bronze 60 coach card, ready for your name'
                      : `Example coach card: Renat Mohamed, Builder, Overall ${target}, ${RANK_LABEL[rankOf(target)]}`
                  }
                  role="img"
                >
                  <span className="bc-water" aria-hidden="true">
                    Builder
                  </span>
                  <div className="bc-top" aria-hidden="true">
                    <span className="bc-ovr">{shown}</span>
                    <span className="bc-ovl">{RANK_LABEL[rank]}</span>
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
                    {shown} <em>{RANK_LABEL[rank]}</em>
                  </b>
                </div>
                <div className="cp-bar">
                  <i style={{ width: `${meter * 100}%` }} />
                  <s style={{ left: at(70) }} />
                  <s style={{ left: at(80) }} />
                  <s style={{ left: at(90) }} />
                </div>
                <div className="cp-bar-ticks">
                  <span style={{ left: at(65) }}>Bronze</span>
                  <span style={{ left: at(75) }}>Silver</span>
                  <span style={{ left: at(85) }}>Gold</span>
                  <span style={{ left: at(94.5) }}>Platinum</span>
                </div>
              </div>
            </div>
            {!narrow && (
              <div className="cp-edit" ref={editRef}>
                <BuildCardEditor />
              </div>
            )}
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
            <li data-i={BLANK_STEP} className={`cp-you${active === BLANK_STEP ? ' on' : ''}`}>
              <span className="cp-n">Your turn</span>
              <h3>See yourself on a card.</h3>
              <p>Every coach starts at Bronze 60. Keep scrolling and make it yours.</p>
              <a className="cp-down" href="#build-card" onClick={goToEditor}>
                Make yours
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                  <path
                    d="M7 3v8M4 8l3 3 3-3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </a>
            </li>
            <li id="build-card" data-i={EDIT_STEP} className={`cp-build${editing ? ' on' : ''}`}>
              <span className="cp-n">Build your card</span>
              <h3>Make it yours.</h3>
              <p>Players find coaches by their card. Make yours in a minute and see what comes with it.</p>
              {narrow && <BuildCardEditor />}
              <BuildCardSide />
            </li>
          </ol>
        </div>
      </div>
    </section>
  );
}
