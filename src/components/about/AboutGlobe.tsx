import * as React from 'react';
import { geoDistance, geoGraticule10, geoOrthographic, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';

/**
 * About page hero globe: drag (or swipe sideways) to spin it, and hover or tap a dot to see who's
 * there. It drifts on its own when nobody is touching it. The people are illustrative examples of
 * the kind of professionals on ISO, and the caption says so.
 */

type Person = { name: string; job: string; city: string; path: string; ll: [number, number] };

const PEOPLE: Person[] = [
  { name: 'Malik', job: 'Software Engineer', city: 'New York', path: 'Builder', ll: [-74.0, 40.7] },
  { name: 'Zara', job: 'Startup Founder', city: 'Denver', path: 'Founder', ll: [-105.0, 39.7] },
  { name: 'Ravi', job: 'Chip Designer', city: 'Austin', path: 'Builder', ll: [-97.7, 30.3] },
  { name: 'Noah', job: 'Game Developer', city: 'Seattle', path: 'Builder', ll: [-122.3, 47.6] },
  { name: 'Aisha', job: 'Policy Analyst', city: 'Washington, DC', path: 'Reformer', ll: [-77.0, 38.9] },
  { name: 'Nia', job: 'UX Researcher', city: 'Atlanta', path: 'Builder', ll: [-84.4, 33.7] },
  { name: 'Leila', job: 'Biomedical Engineer', city: 'Toronto', path: 'Healer', ll: [-79.4, 43.7] },
  { name: 'Diego', job: 'Restaurant Founder', city: 'Mexico City', path: 'Founder', ll: [-99.1, 19.4] },
  { name: 'Sofia', job: 'Product Designer', city: 'São Paulo', path: 'Builder', ll: [-46.6, -23.5] },
  { name: 'Mateo', job: 'Physical Therapist', city: 'Buenos Aires', path: 'Warrior', ll: [-58.4, -34.6] },
  { name: 'Tom', job: 'Mechanical Engineer', city: 'London', path: 'Builder', ll: [-0.1, 51.5] },
  { name: 'Ana', job: 'Surgeon', city: 'Lisbon', path: 'Healer', ll: [-9.1, 38.7] },
  { name: 'Elena', job: 'Architect', city: 'Madrid', path: 'Builder', ll: [-3.7, 40.4] },
  { name: 'Lucas', job: 'Aerospace Engineer', city: 'Toulouse', path: 'Builder', ll: [1.4, 43.6] },
  { name: 'Jonas', job: 'Climate Engineer', city: 'Berlin', path: 'Builder', ll: [13.4, 52.5] },
  { name: 'Fatima', job: 'Pharmacist', city: 'Casablanca', path: 'Healer', ll: [-7.6, 33.6] },
  { name: 'Amara', job: 'Civil Engineer', city: 'Lagos', path: 'Builder', ll: [3.4, 6.5] },
  { name: 'Kwame', job: 'Electrical Engineer', city: 'Accra', path: 'Builder', ll: [-0.2, 5.6] },
  { name: 'Yusuf', job: 'Energy Engineer', city: 'Istanbul', path: 'Builder', ll: [29.0, 41.0] },
  { name: 'Ibrahim', job: 'Community Leader', city: 'Cairo', path: 'Seeker', ll: [31.2, 30.0] },
  { name: 'Grace', job: 'Nurse Practitioner', city: 'Nairobi', path: 'Healer', ll: [36.8, -1.3] },
  { name: 'Omar', job: 'Structural Engineer', city: 'Dubai', path: 'Builder', ll: [55.3, 25.2] },
  { name: 'Priya', job: 'Data Scientist', city: 'Bengaluru', path: 'Builder', ll: [77.6, 12.97] },
  { name: 'Mei', job: 'Product Manager', city: 'Singapore', path: 'Builder', ll: [103.8, 1.35] },
  { name: 'Hana', job: 'ML Researcher', city: 'Seoul', path: 'Builder', ll: [127.0, 37.6] },
  { name: 'Kenji', job: 'Robotics Engineer', city: 'Tokyo', path: 'Builder', ll: [139.7, 35.7] },
  { name: 'Chloe', job: 'Lawyer', city: 'Sydney', path: 'Reformer', ll: [151.2, -33.9] },
  { name: 'Tama', job: 'Rugby Coach', city: 'Auckland', path: 'Warrior', ll: [174.8, -36.8] },
];

const ORANGE = '200,135,58';
const INK = '242,238,232';

export function AboutGlobe() {
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const tipRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const wrap = wrapRef.current!;
    const canvas = canvasRef.current!;
    const tip = tipRef.current!;
    const ctx = canvas.getContext('2d')!;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const proj = geoOrthographic().clipAngle(90).precision(0.6);
    const path = geoPath(proj, ctx);
    const grat = geoGraticule10();
    let land: any = null;
    let disposed = false;

    // rotation: start over the Atlantic so the Americas, Europe and Africa all show
    let lam = 40;
    let phi = -18;
    let vLam = 0;
    let vPhi = 0;
    let size = 0;
    let dpr = 1;
    let hover = -1;
    let pinned = -1;
    let lastTouch = 0;
    let dragging = false;
    let visible = true;
    let raf = 0;
    let last = performance.now();
    const pings = PEOPLE.map((_, i) => ({ t: -1e9 - i }));

    fetch('/iso/data/world-110m.json')
      .then((r) => r.json())
      .then((w) => {
        if (!disposed) land = feature(w, w.objects.land);
      })
      .catch(() => {});

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      const s = Math.round(Math.min(r.width, r.height));
      const nd = Math.min(2, window.devicePixelRatio || 1);
      if (s === size && nd === dpr) return;
      size = s;
      dpr = nd;
      canvas.width = s * dpr;
      canvas.height = s * dpr;
      canvas.style.width = s + 'px';
      canvas.style.height = s + 'px';
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const front = (ll: [number, number]) => geoDistance(ll, [-lam, -phi]) < Math.PI / 2 - 0.05;

    function showTip(i: number) {
      if (i < 0) {
        tip.classList.remove('on');
        return;
      }
      const p = PEOPLE[i];
      (tip.querySelector('b') as HTMLElement).textContent = p.name;
      (tip.querySelector('.j') as HTMLElement).textContent = p.job;
      (tip.querySelector('.c') as HTMLElement).textContent = `${p.city} · ${p.path}`;
      tip.classList.add('on');
    }
    function placeTip(i: number) {
      const xy = proj(PEOPLE[i].ll);
      if (!xy || !front(PEOPLE[i].ll)) {
        tip.classList.remove('on');
        return;
      }
      const flip = xy[0] > size * 0.6;
      tip.style.transform = `translate(${xy[0] + (flip ? -14 : 14)}px, ${xy[1] - 12}px) translateX(${flip ? '-100%' : '0'})`;
    }

    function draw(now: number) {
      const s = size;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, s, s);
      // the globe leaves room inside the canvas for its glow, so the glow never gets clipped square
      const R = s * 0.38;
      const cx = s / 2;
      const cy = s / 2;
      proj.translate([cx, cy]).scale(R).rotate([lam, phi]);

      const halo = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.3);
      halo.addColorStop(0, `rgba(${ORANGE},.16)`);
      halo.addColorStop(1, `rgba(${ORANGE},0)`);
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.3, 0, Math.PI * 2);
      ctx.fill();

      const sea = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.05, cx, cy, R);
      sea.addColorStop(0, '#1d1d22');
      sea.addColorStop(1, '#0d0d0f');
      ctx.fillStyle = sea;
      ctx.beginPath();
      path({ type: 'Sphere' } as any);
      ctx.fill();
      ctx.strokeStyle = `rgba(${ORANGE},.3)`;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.strokeStyle = `rgba(${INK},.05)`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      path(grat);
      ctx.stroke();
      if (land) {
        ctx.fillStyle = '#2a2a31';
        ctx.beginPath();
        path(land);
        ctx.fill();
      }

      // the people
      const active = pinned >= 0 ? pinned : hover;
      PEOPLE.forEach((p, i) => {
        if (!front(p.ll)) return;
        const xy = proj(p.ll);
        if (!xy) return;
        const [x, y] = xy;
        // a few dots ping now and then so the globe feels alive
        const age = (now - pings[i].t) / 1600;
        if (age >= 0 && age < 1) {
          ctx.strokeStyle = `rgba(${ORANGE},${(1 - age) * 0.7})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(x, y, 4 + age * 18, 0, Math.PI * 2);
          ctx.stroke();
        }
        const on = i === active;
        const g = ctx.createRadialGradient(x, y, 0, x, y, on ? 20 : 12);
        g.addColorStop(0, `rgba(${ORANGE},${on ? 0.7 : 0.45})`);
        g.addColorStop(1, `rgba(${ORANGE},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, on ? 20 : 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = on ? '#fff3e3' : '#F6D9B4';
        ctx.beginPath();
        ctx.arc(x, y, on ? 4.5 : 3, 0, Math.PI * 2);
        ctx.fill();
      });
      if (active >= 0) placeTip(active);
    }

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      if (!visible) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const idle = !dragging && hover < 0 && pinned < 0 && now - lastTouch > 2500;
      if (!dragging) {
        // coast after a fling, then settle back into the slow drift
        lam += vLam * dt;
        phi = Math.max(-45, Math.min(45, phi + vPhi * dt));
        vLam *= Math.pow(0.08, dt);
        vPhi *= Math.pow(0.08, dt);
        if (idle && !reduce) lam += 7 * dt;
      }
      if (!reduce && Math.random() < dt * 0.9) {
        const i = Math.floor(Math.random() * PEOPLE.length);
        if (front(PEOPLE[i].ll)) pings[i].t = now;
      }
      draw(now);
    }
    raf = requestAnimationFrame(frame);

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      last = performance.now();
    });
    io.observe(wrap);

    const pick = (ev: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      const mx = ev.clientX - r.left;
      const my = ev.clientY - r.top;
      let best = -1;
      let bd = ev.pointerType === 'touch' ? 26 : 16;
      PEOPLE.forEach((p, i) => {
        if (!front(p.ll)) return;
        const xy = proj(p.ll);
        if (!xy) return;
        const d = Math.hypot(xy[0] - mx, xy[1] - my);
        if (d < bd) {
          bd = d;
          best = i;
        }
      });
      return best;
    };

    let sx = 0;
    let sy = 0;
    let lx = 0;
    let ly = 0;
    let lt = 0;
    let moved = false;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      moved = false;
      sx = lx = e.clientX;
      sy = ly = e.clientY;
      lt = performance.now();
      vLam = vPhi = 0;
      lastTouch = lt;
      canvas.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (dragging) {
        const dx = e.clientX - lx;
        const dy = e.clientY - ly;
        if (!moved && Math.hypot(e.clientX - sx, e.clientY - sy) > 5) {
          moved = true;
          wrap.classList.add('dragging');
        }
        if (moved) {
          const k = 180 / (size * 0.38 * Math.PI);
          lam += dx * k;
          phi = Math.max(-45, Math.min(45, phi - dy * k));
          const t = performance.now();
          const dtm = Math.max(1, t - lt) / 1000;
          vLam = (dx * k) / dtm;
          vPhi = (-dy * k) / dtm;
          lt = t;
          if (pinned >= 0) {
            pinned = -1;
            showTip(-1);
          }
        }
        lx = e.clientX;
        ly = e.clientY;
        return;
      }
      if (e.pointerType === 'mouse') {
        const i = pick(e);
        if (i !== hover) {
          hover = i;
          canvas.style.cursor = i >= 0 ? 'pointer' : 'grab';
          if (pinned < 0) showTip(i);
        }
      }
    };
    const onUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      wrap.classList.remove('dragging');
      lastTouch = performance.now();
      if (!moved) {
        // a tap: pin that person's card (tap again or elsewhere to close)
        vLam = vPhi = 0;
        const i = pick(e);
        pinned = i === pinned ? -1 : i;
        showTip(pinned >= 0 ? pinned : hover);
      }
    };
    const onLeave = () => {
      hover = -1;
      if (pinned < 0) showTip(-1);
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('pointerleave', onLeave);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return (
    <div className="ab-globe">
      <div className="ab-globe-stage" ref={wrapRef}>
        <canvas ref={canvasRef} aria-hidden="true" />
        <div className="ab-globe-tip" ref={tipRef} aria-hidden="true">
          <b />
          <span className="j" />
          <span className="c" />
        </div>
      </div>
      <p className="ab-globe-cap">Spin the globe · example professionals</p>
      <ul className="ab-sr">
        {PEOPLE.map((p) => (
          <li key={p.name + p.city}>
            {p.name}, {p.job}, {p.city}
          </li>
        ))}
      </ul>
    </div>
  );
}
