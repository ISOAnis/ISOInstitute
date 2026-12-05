import { useEffect, useRef, useState } from 'react';
import { Settings } from 'lucide-react';
import '../../styles/coach-card-viewer.css';

// The same flippable coach card as /claimaseat, opened over the page.
export type CardData = {
  name: string;
  tier: string;
  ovr: number;
  path: string;
  sub: string;
  photo: string;
  photoTop?: string;
  avatar: string;
  boxes: [string, string][];
  tags: string[];
  now: [string, string];
  prev: [string, string][];
  open: string[];
};

function FlipIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16m0 5v-5h5" />
    </svg>
  );
}

export function CoachCardViewer({ card, onClose }: { card: CardData; onClose: () => void }) {
  const [flipped, setFlipped] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const t = card;
  return (
    <div
      className="ocm"
      role="dialog"
      aria-modal="true"
      aria-label={`${t.name} coach card`}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="ocm-h">Tap the card to flip</div>
      <button
        type="button"
        className="flip"
        aria-pressed={flipped}
        aria-label={`${t.name} coach card. Tap to flip.`}
        onClick={() => setFlipped((f) => !f)}
      >
        <div className="inner">
          <div className={`face front tier-${t.tier}`}>
            <div className="body">
              <div className="topbar" />
              <div className="wm">{t.path.toUpperCase()}</div>
              <img className="cut" src={t.photo} alt="" style={t.photoTop ? { top: t.photoTop } : undefined} />
              <div className="ovr">
                <b>{t.ovr}</b>
                <span>{t.tier.toUpperCase()}</span>
              </div>
              <div className="mark"><Settings /></div>
              <div className="tapflip"><FlipIcon />Tap to flip</div>
              <div className="info">
                <div className="cpath">{t.path.toUpperCase()}</div>
                <div className="name">{t.name}</div>
                <div className="sub">{t.sub}</div>
                <div className="rule" />
                <div className="boxes">
                  {t.boxes.map(([b, s]) => (
                    <div className="box" key={b}><b>{b}</b><span>{s}</span></div>
                  ))}
                </div>
                <div className="tags">{t.tags.map((x) => <span key={x}>{x}</span>)}</div>
              </div>
            </div>
          </div>
          <div className={`face back tier-${t.tier}`}>
            <div className="body backbody">
              <div className="topbar" />
              <div className="bhead">
                <img className="av" src={t.avatar} alt="" />
                <div>
                  <div className={'bname' + (t.name.length > 15 ? ' long' : '')}>{t.name}</div>
                  <div className="bpath">{t.path} · New York</div>
                </div>
                <div className="bmark"><Settings /></div>
              </div>
              <div className="now">
                <div className="sec">NOW</div>
                <b>{t.now[0]}</b>
                <span>{t.now[1]}</span>
              </div>
              <div className="hr" />
              <div>
                <div className="sec">PREVIOUSLY</div>
                <ul className="steps2">
                  {t.prev.map(([a, b]) => (
                    <li key={a + b}><i /><div><b>{a}</b><span>{b}</span></div></li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="sec">OPEN TO</div>
                <div className="opento">{t.open.map((x) => <span key={x}>{x}</span>)}</div>
              </div>
            </div>
          </div>
        </div>
      </button>
      <button type="button" className="ocm-x" ref={closeRef} onClick={onClose}>Close</button>
    </div>
  );
}
