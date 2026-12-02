import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import '../../styles/waitlist.css';

/**
 * The site's own waitlist (replaces the Tally form). Any link to "#join" opens it over the
 * current page, so isoapp.co/#join is a shareable link too. "#join?role=coach&pathway=Builder&name=…"
 * prefills it (Build your card's Claim button uses that). Sign-ups go to /api/waitlist.
 */

type Role = 'player' | 'coach' | 'partner';

const ROLES: Array<{ id: Role; title: string; line: string }> = [
  { id: 'player', title: 'Player', line: 'I want to meet people on my path' },
  { id: 'coach', title: 'Coach', line: 'I want to give back' },
  { id: 'partner', title: 'Partner spot', line: 'I want to host ISOs' },
];

const CITIES = ['NYC', 'Denver', 'Other'];
const HEARD = ['NSBE', 'A friend', 'SHPE', 'Instagram', 'LinkedIn', 'TikTok', 'An event', 'Other'];
const PATHWAYS: Array<[string, string]> = [
  ['Builder', 'Engineering & tech'],
  ['Founder', 'Entrepreneurship & business'],
  ['Healer', 'Medicine & health'],
  ['Reformer', 'Law, policy & public service'],
  ['Warrior', 'Athletics & fitness'],
  ['Seeker', 'Faith & community'],
];
const STAGES = ['High school', 'College', 'Recent grad', 'Working professional', 'Switching careers'];

type Values = {
  first_name: string;
  email: string;
  joining_as: Role | '';
  city: string;
  city_other: string;
  heard_from: string;
  pathway: string;
  stage: string;
  role_company: string;
  linkedin: string;
  business_name: string;
  business_area: string;
  feedback: string;
  website: string; // honeypot
};

const EMPTY: Values = {
  first_name: '',
  email: '',
  joining_as: '',
  city: '',
  city_other: '',
  heard_from: '',
  pathway: '',
  stage: '',
  role_company: '',
  linkedin: '',
  business_name: '',
  business_area: '',
  feedback: '',
  website: '',
};

const EMAIL = /^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/;

/** Opens the waitlist from code (e.g. a button that isn't a link). */
export function openWaitlist(query = '') {
  window.dispatchEvent(new CustomEvent('iso:waitlist', { detail: query }));
}

function parsePrefill(query: string): Partial<Values> {
  const q = new URLSearchParams(query.replace(/^\?/, ''));
  const out: Partial<Values> = {};
  const role = q.get('role');
  if (role === 'coach' || role === 'player' || role === 'partner') out.joining_as = role;
  const pw = q.get('pathway');
  if (pw && PATHWAYS.some(([p]) => p === pw)) out.pathway = pw;
  const name = (q.get('name') || '').trim().split(/\s+/)[0];
  if (name) out.first_name = name.slice(0, 60);
  const city = q.get('city');
  if (city && CITIES.includes(city)) out.city = city;
  return out;
}

function Chips({
  label,
  options,
  value,
  onPick,
  error,
  optional,
}: {
  label: string;
  options: Array<string | [string, string]>;
  value: string;
  onPick: (v: string) => void;
  error?: string;
  optional?: boolean;
}) {
  return (
    <fieldset className="wl-field">
      <legend>
        {label}
        {optional && <span className="wl-opt">Optional</span>}
      </legend>
      <div className="wl-chips">
        {options.map((o) => {
          const [v, sub] = Array.isArray(o) ? o : [o, ''];
          return (
            <button
              type="button"
              key={v}
              className={`wl-chip${value === v ? ' on' : ''}${sub ? ' tall' : ''}`}
              aria-pressed={value === v}
              onClick={() => onPick(value === v && optional ? '' : v)}
            >
              <b>{v}</b>
              {sub && <span>{sub}</span>}
            </button>
          );
        })}
      </div>
      {error && <p className="wl-err">{error}</p>}
    </fieldset>
  );
}

/** A dropdown for the longer lists, so the step doesn't turn into a wall of cards. */
function Select({
  label,
  options,
  value,
  onPick,
  error,
  optional,
}: {
  label: string;
  options: Array<string | [string, string]>;
  value: string;
  onPick: (v: string) => void;
  error?: string;
  optional?: boolean;
}) {
  return (
    <label className="wl-field">
      <span className="wl-label">
        {label}
        {optional && <span className="wl-opt">Optional</span>}
      </span>
      <select
        className={`wl-select${error ? ' bad' : ''}${value ? '' : ' empty'}`}
        value={value}
        onChange={(e) => onPick(e.target.value)}
        aria-invalid={!!error}
      >
        <option value="">Choose one</option>
        {options.map((o) => {
          const [v, sub] = Array.isArray(o) ? o : [o, ''];
          return (
            <option key={v} value={v}>
              {sub ? `${v}: ${sub}` : v}
            </option>
          );
        })}
      </select>
      {error && <span className="wl-err">{error}</span>}
    </label>
  );
}

function Text({
  label,
  value,
  onChange,
  error,
  optional,
  ...rest
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  optional?: boolean;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
  inputMode?: 'email' | 'text' | 'url';
  maxLength?: number;
  autoFocus?: boolean;
}) {
  return (
    <label className="wl-field">
      <span className="wl-label">
        {label}
        {optional && <span className="wl-opt">Optional</span>}
      </span>
      <input
        className={error ? 'bad' : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error}
        {...rest}
      />
      {error && <span className="wl-err">{error}</span>}
    </label>
  );
}

export function WaitlistHost() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [v, setV] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState('');
  const openedAt = useRef(0);
  const returnFocus = useRef<HTMLElement | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  const show = useCallback((query: string) => {
    returnFocus.current = document.activeElement as HTMLElement | null;
    setV((cur) => ({ ...cur, ...parsePrefill(query) }));
    setErrors({});
    setFailed('');
    setStep((s) => (s === 2 ? 0 : s));
    openedAt.current = Date.now();
    setOpen(true);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    if (window.location.hash.startsWith('#join')) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    returnFocus.current?.focus?.({ preventScroll: true });
  }, []);

  // any link to #join opens the form; so does landing on /#join and openWaitlist()
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href^="#join"]') as HTMLAnchorElement | null;
      if (!a) return;
      e.preventDefault();
      e.stopPropagation();
      const href = a.getAttribute('href') || '#join';
      history.replaceState(null, '', '#join');
      show(href.slice('#join'.length));
    };
    const fromHash = () => {
      const h = window.location.hash;
      if (h.startsWith('#join')) show(h.slice('#join'.length));
    };
    const onEvent = (e: Event) => show(String((e as CustomEvent).detail || ''));
    document.addEventListener('click', onClick, true);
    window.addEventListener('hashchange', fromHash);
    window.addEventListener('iso:waitlist', onEvent);
    fromHash();
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('hashchange', fromHash);
      window.removeEventListener('iso:waitlist', onEvent);
    };
  }, [show]);

  // lock the page behind, close on Escape, keep Tab inside the sheet
  useEffect(() => {
    if (!open) return;
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key !== 'Tab' || !sheetRef.current) return;
      const f = [...sheetRef.current.querySelectorAll<HTMLElement>('button, input, textarea, a[href]')].filter(
        (el) => !el.hasAttribute('disabled') && el.offsetParent !== null,
      );
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.documentElement.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [open, close]);

  // focus the first field of each step
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      const el = sheetRef.current?.querySelector<HTMLElement>('[data-first]') ?? sheetRef.current?.querySelector<HTMLElement>('input, button.wl-chip');
      el?.focus({ preventScroll: true });
      sheetRef.current?.querySelector('.wl-body')?.scrollTo({ top: 0 });
    }, 40);
    return () => window.clearTimeout(t);
  }, [open, step]);

  const set = (k: keyof Values) => (val: string) => {
    setV((cur) => ({ ...cur, [k]: val }));
    setErrors((cur) => {
      if (!cur[k]) return cur;
      const next = { ...cur };
      delete next[k];
      return next;
    });
  };

  const role = v.joining_as;
  const asPlayer = role === 'player';
  const asCoach = role === 'coach';
  const asPartner = role === 'partner';

  const next = (e: FormEvent) => {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (!v.first_name.trim()) err.first_name = 'Add your first name.';
    if (!EMAIL.test(v.email.trim())) err.email = 'That email doesn’t look right.';
    if (!role) err.joining_as = 'Pick one.';
    setErrors(err);
    if (!Object.keys(err).length) setStep(1);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (!v.city) err.city = 'Pick your city.';
    if (v.city === 'Other' && !v.city_other.trim()) err.city_other = 'Which city?';
    if (asPlayer && !v.pathway) err.pathway = 'Pick one, or “Not sure yet.”';
    if (asCoach && !v.pathway) err.pathway = 'Pick your pathway.';
    if (asCoach && !v.role_company.trim()) err.role_company = 'Add your role and company.';
    if (asPartner && !v.business_name.trim()) err.business_name = 'Add your business name.';
    if (asPartner && !v.business_area.trim()) err.business_area = 'Add a neighborhood or address.';
    setErrors(err);
    if (Object.keys(err).length) {
      sheetRef.current?.querySelector('.wl-err')?.closest('.wl-field')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    setSending(true);
    setFailed('');
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...v,
          email: v.email.trim(),
          first_name: v.first_name.trim(),
          city_other: v.city === 'Other' ? v.city_other.trim() : '',
          source: window.location.pathname + (window.location.hash.startsWith('#join') ? '' : window.location.hash),
          elapsed: Date.now() - openedAt.current,
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setStep(2);
    } catch (_) {
      setFailed('Something went wrong on our end. Try again in a moment.');
    } finally {
      setSending(false);
    }
  };

  if (!open) return null;

  const cta = asCoach ? 'I’m in' : asPartner ? 'Count us in' : 'I got next';
  let body: ReactNode;

  if (step === 0) {
    body = (
      <form className="wl-form" onSubmit={next} noValidate>
        <p className="wl-eyebrow">ISO waitlist</p>
        <h2 id="wl-title">You’re not lost. You’re in search of.</h2>
        <p className="wl-lede">Be the first to know when ISO drops in your city.</p>
        <Text
          label="First name"
          value={v.first_name}
          onChange={set('first_name')}
          error={errors.first_name}
          placeholder="Your first name"
          autoComplete="given-name"
          maxLength={60}
        />
        <Text
          label="Email"
          type="email"
          inputMode="email"
          value={v.email}
          onChange={set('email')}
          error={errors.email}
          placeholder="you@email.com"
          autoComplete="email"
          maxLength={200}
        />
        <fieldset className="wl-field">
          <legend>I’m joining as…</legend>
          <div className="wl-roles">
            {ROLES.map((r) => (
              <button
                type="button"
                key={r.id}
                className={`wl-role${role === r.id ? ' on' : ''}`}
                aria-pressed={role === r.id}
                onClick={() => set('joining_as')(r.id)}
              >
                <b>{r.title}</b>
                <span>{r.line}</span>
              </button>
            ))}
          </div>
          {errors.joining_as && <p className="wl-err">{errors.joining_as}</p>}
        </fieldset>
        {/* bot trap: hidden from people, and named so browsers and password managers don't autofill it */}
        <input
          className="wl-hp"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          data-1p-ignore
          data-lpignore="true"
          aria-hidden="true"
          name="iso_hp_x"
          value={v.website}
          onChange={(e) => set('website')(e.target.value)}
        />
        <div className="wl-actions">
          <button className="wl-btn" type="submit">
            Next
          </button>
        </div>
      </form>
    );
  } else if (step === 1) {
    body = (
      <form className="wl-form" onSubmit={submit} noValidate>
        <p className="wl-eyebrow">
          {ROLES.find((r) => r.id === role)?.title} · {v.first_name.trim()}
        </p>
        <h2 id="wl-title">{asPartner ? 'Tell us about your spot.' : asCoach ? 'Tell us about your path.' : 'A little about you.'}</h2>
        <Chips label="City" options={CITIES} value={v.city} onPick={set('city')} error={errors.city} />
        {v.city === 'Other' && (
          <Text
            label="Which city?"
            value={v.city_other}
            onChange={set('city_other')}
            error={errors.city_other}
            placeholder="e.g. Chicago"
            autoComplete="address-level2"
            maxLength={80}
            autoFocus
          />
        )}
        {asPlayer && (
          <>
            <Select
              label="What are you in search of?"
              options={[...PATHWAYS, ['Not sure yet', 'Still exploring']]}
              value={v.pathway}
              onPick={set('pathway')}
              error={errors.pathway}
            />
            <Select label="Where are you right now?" options={STAGES} value={v.stage} onPick={set('stage')} optional />
          </>
        )}
        {asCoach && (
          <>
            <Select label="Your pathway" options={PATHWAYS} value={v.pathway} onPick={set('pathway')} error={errors.pathway} />
            <Text
              label="Role and company"
              value={v.role_company}
              onChange={set('role_company')}
              error={errors.role_company}
              placeholder="e.g. Software Engineer at Meta"
              maxLength={160}
            />
            <Text
              label="LinkedIn"
              value={v.linkedin}
              onChange={set('linkedin')}
              placeholder="linkedin.com/in/yourname"
              inputMode="url"
              autoComplete="url"
              maxLength={200}
              optional
            />
          </>
        )}
        {asPartner && (
          <>
            <Text
              label="Coffee shop name"
              value={v.business_name}
              onChange={set('business_name')}
              error={errors.business_name}
              placeholder="Your business"
              maxLength={120}
            />
            <Text
              label="Neighborhood or address"
              value={v.business_area}
              onChange={set('business_area')}
              error={errors.business_area}
              placeholder="e.g. SoHo, NYC"
              maxLength={160}
            />
          </>
        )}
        <Select label="How’d you hear about ISO?" options={HEARD} value={v.heard_from} onPick={set('heard_from')} optional />
        <label className="wl-field">
          <span className="wl-label">
            Anything you want us to know?<span className="wl-opt">Optional</span>
          </span>
          <textarea
            rows={3}
            maxLength={1000}
            value={v.feedback}
            onChange={(e) => set('feedback')(e.target.value)}
            placeholder="Feedback, requests, a coach you want to see…"
          />
        </label>
        {failed && (
          <p className="wl-err wl-fail" role="alert">
            {failed}
          </p>
        )}
        <div className="wl-actions">
          <button className="wl-back" type="button" onClick={() => setStep(0)}>
            Back
          </button>
          <button className="wl-btn" type="submit" disabled={sending}>
            {sending ? 'Saving…' : cta}
          </button>
        </div>
      </form>
    );
  } else {
    const nyc = v.city === 'NYC';
    body = (
      <div className="wl-done">
        <div className="wl-pin" aria-hidden="true">
          📍
        </div>
        <p className="wl-eyebrow">You’re on the list</p>
        <h2 id="wl-title">You got next, {v.first_name.trim()}.</h2>
        {nyc ? (
          <p className="wl-lede">Pins are live in NYC right now. Check your inbox, or grab a seat at a table before they fill up.</p>
        ) : (
          <p className="wl-lede">
            We’ll hit your inbox when seats open near you. Pins are live in NYC right now, and{' '}
            {v.city === 'Denver' ? 'Denver is next.' : 'more cities are on the way.'}
          </p>
        )}
        <div className="wl-actions wl-actions-done">
          {nyc ? (
            <a className="wl-btn" href="/claimaseat">
              See the pins
            </a>
          ) : (
            <a className="wl-btn" href="https://discord.gg/BAWsBevUaw" target="_blank" rel="noopener noreferrer">
              Join the Discord
            </a>
          )}
          <button className="wl-back" type="button" onClick={close}>
            Done
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="wl" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="wl-sheet" role="dialog" aria-modal="true" aria-labelledby="wl-title" ref={sheetRef}>
        <div className="wl-top">
          <div className="wl-steps" aria-hidden="true">
            <i className={step >= 0 ? 'on' : ''} />
            <i className={step >= 1 ? 'on' : ''} />
            <i className={step >= 2 ? 'on' : ''} />
          </div>
          <button className="wl-x" type="button" onClick={close} aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="wl-body">{body}</div>
      </div>
    </div>
  );
}
