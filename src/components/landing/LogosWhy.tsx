import { useEffect, useRef, useState } from 'react';
import '../../styles/logos-why.css';

// Current and past employers of ISO coaches (Anis, Ahmed, Dominic, Mohamed).
// One-color marks: simple-icons paths where they exist, typeset wordmarks otherwise.
const ICON = {"apple": "M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701", "meta": "M6.915 4.03c-1.968 0-3.683 1.28-4.871 3.113C.704 9.208 0 11.883 0 14.449c0 .706.07 1.369.21 1.973a6.624 6.624 0 0 0 .265.86 5.297 5.297 0 0 0 .371.761c.696 1.159 1.818 1.927 3.593 1.927 1.497 0 2.633-.671 3.965-2.444.76-1.012 1.144-1.626 2.663-4.32l.756-1.339.186-.325c.061.1.121.196.183.3l2.152 3.595c.724 1.21 1.665 2.556 2.47 3.314 1.046.987 1.992 1.22 3.06 1.22 1.075 0 1.876-.355 2.455-.843a3.743 3.743 0 0 0 .81-.973c.542-.939.861-2.127.861-3.745 0-2.72-.681-5.357-2.084-7.45-1.282-1.912-2.957-2.93-4.716-2.93-1.047 0-2.088.467-3.053 1.308-.652.57-1.257 1.29-1.82 2.05-.69-.875-1.335-1.547-1.958-2.056-1.182-.966-2.315-1.303-3.454-1.303zm10.16 2.053c1.147 0 2.188.758 2.992 1.999 1.132 1.748 1.647 4.195 1.647 6.4 0 1.548-.368 2.9-1.839 2.9-.58 0-1.027-.23-1.664-1.004-.496-.601-1.343-1.878-2.832-4.358l-.617-1.028a44.908 44.908 0 0 0-1.255-1.98c.07-.109.141-.224.211-.327 1.12-1.667 2.118-2.602 3.358-2.602zm-10.201.553c1.265 0 2.058.791 2.675 1.446.307.327.737.871 1.234 1.579l-1.02 1.566c-.757 1.163-1.882 3.017-2.837 4.338-1.191 1.649-1.81 1.817-2.486 1.817-.524 0-1.038-.237-1.383-.794-.263-.426-.464-1.13-.464-2.046 0-2.221.63-4.535 1.66-6.088.454-.687.964-1.226 1.533-1.533a2.264 2.264 0 0 1 1.088-.285z", "datadog": "M19.57 17.04l-1.997-1.316-1.665 2.782-1.937-.567-1.706 2.604.087.82 9.274-1.71-.538-5.794zm-8.649-2.498l1.488-.204c.241.108.409.15.697.223.45.117.97.23 1.741-.16.18-.088.553-.43.704-.625l6.096-1.106.622 7.527-10.444 1.882zm11.325-2.712l-.602.115L20.488 0 .789 2.285l2.427 19.693 2.306-.334c-.184-.263-.471-.581-.96-.989-.68-.564-.44-1.522-.039-2.127.53-1.022 3.26-2.322 3.106-3.956-.056-.594-.15-1.368-.702-1.898-.02.22.017.432.017.432s-.227-.289-.34-.683c-.112-.15-.2-.199-.319-.4-.085.233-.073.503-.073.503s-.186-.437-.216-.807c-.11.166-.137.48-.137.48s-.241-.69-.186-1.062c-.11-.323-.436-.965-.343-2.424.6.421 1.924.321 2.44-.439.171-.251.288-.939-.086-2.293-.24-.868-.835-2.16-1.066-2.651l-.028.02c.122.395.374 1.223.47 1.625.293 1.218.372 1.642.234 2.204-.116.488-.397.808-1.107 1.165-.71.358-1.653-.514-1.713-.562-.69-.55-1.224-1.447-1.284-1.883-.062-.477.275-.763.445-1.153-.243.07-.514.192-.514.192s.323-.334.722-.624c.165-.109.262-.178.436-.323a9.762 9.762 0 0 0-.456.003s.42-.227.855-.392c-.318-.014-.623-.003-.623-.003s.937-.419 1.678-.727c.509-.208 1.006-.147 1.286.257.367.53.752.817 1.569.996.501-.223.653-.337 1.284-.509.554-.61.99-.688.99-.688s-.216.198-.274.51c.314-.249.66-.455.66-.455s-.134.164-.259.426l.03.043c.366-.22.797-.394.797-.394s-.123.156-.268.358c.277-.002.838.012 1.056.037 1.285.028 1.552-1.374 2.045-1.55.618-.22.894-.353 1.947.68.903.888 1.609 2.477 1.259 2.833-.294.295-.874-.115-1.516-.916a3.466 3.466 0 0 1-.716-1.562 1.533 1.533 0 0 0-.497-.85s.23.51.23.96c0 .246.03 1.165.424 1.68-.039.076-.057.374-.1.43-.458-.554-1.443-.95-1.604-1.067.544.445 1.793 1.468 2.273 2.449.453.927.186 1.777.416 1.997.065.063.976 1.197 1.15 1.767.306.994.019 2.038-.381 2.685l-1.117.174c-.163-.045-.273-.068-.42-.153.08-.143.241-.5.243-.572l-.063-.111c-.348.492-.93.97-1.414 1.245-.633.359-1.363.304-1.838.156-1.348-.415-2.623-1.327-2.93-1.566 0 0-.01.191.048.234.34.383 1.119 1.077 1.872 1.56l-1.605.177.759 5.908c-.337.048-.39.071-.757.124-.325-1.147-.946-1.895-1.624-2.332-.599-.384-1.424-.47-2.214-.314l-.05.059a2.851 2.851 0 0 1 1.863.444c.654.413 1.181 1.481 1.375 2.124.248.822.42 1.7-.248 2.632-.476.662-1.864 1.028-2.986.237.3.481.705.876 1.25.95.809.11 1.577-.03 2.106-.574.452-.464.69-1.434.628-2.456l.714-.104.258 1.834 11.827-1.424zM15.05 6.848c-.034.075-.085.125-.007.37l.004.014.013.032.032.073c.14.287.295.558.552.696.067-.011.136-.019.207-.023.242-.01.395.028.492.08.009-.048.01-.119.005-.222-.018-.364.072-.982-.626-1.308-.264-.122-.634-.084-.757.068a.302.302 0 0 1 .058.013c.186.066.06.13.027.207m1.958 3.392c-.092-.05-.52-.03-.821.005-.574.068-1.193.267-1.328.372-.247.191-.135.523.047.66.511.382.96.638 1.432.575.29-.038.546-.497.728-.914.124-.288.124-.598-.058-.698m-5.077-2.942c.162-.154-.805-.355-1.556.156-.554.378-.571 1.187-.041 1.646.053.046.096.078.137.104a4.77 4.77 0 0 1 1.396-.412c.113-.125.243-.345.21-.745-.044-.542-.455-.456-.146-.749", "amazon": "M.045 18.02c.072-.116.187-.124.348-.022 3.636 2.11 7.594 3.166 11.87 3.166 2.852 0 5.668-.533 8.447-1.595l.315-.14c.138-.06.234-.1.293-.13.226-.088.39-.046.525.13.12.174.09.336-.12.48-.256.19-.6.41-1.006.654-1.244.743-2.64 1.316-4.185 1.726a17.617 17.617 0 01-10.951-.577 17.88 17.88 0 01-5.43-3.35c-.1-.074-.151-.15-.151-.22 0-.047.021-.09.051-.13zm6.565-6.218c0-1.005.247-1.863.743-2.577.495-.71 1.17-1.25 2.04-1.615.796-.335 1.756-.575 2.912-.72.39-.046 1.033-.103 1.92-.174v-.37c0-.93-.105-1.558-.3-1.875-.302-.43-.78-.65-1.44-.65h-.182c-.48.046-.896.196-1.246.46-.35.27-.575.63-.675 1.096-.06.3-.206.465-.435.51l-2.52-.315c-.248-.06-.372-.18-.372-.39 0-.046.007-.09.022-.15.247-1.29.855-2.25 1.82-2.88.976-.616 2.1-.975 3.39-1.05h.54c1.65 0 2.957.434 3.888 1.29.135.15.27.3.405.48.12.165.224.314.283.45.075.134.15.33.195.57.06.254.105.42.135.51.03.104.062.3.076.615.01.313.02.493.02.553v5.28c0 .376.06.72.165 1.036.105.313.21.54.315.674l.51.674c.09.136.136.256.136.36 0 .12-.06.226-.18.314-1.2 1.05-1.86 1.62-1.963 1.71-.165.135-.375.15-.63.045a6.062 6.062 0 01-.526-.496l-.31-.347a9.391 9.391 0 01-.317-.42l-.3-.435c-.81.886-1.603 1.44-2.4 1.665-.494.15-1.093.227-1.83.227-1.11 0-2.04-.343-2.76-1.034-.72-.69-1.08-1.665-1.08-2.94l-.05-.076zm3.753-.438c0 .566.14 1.02.425 1.364.285.34.675.512 1.155.512.045 0 .106-.007.195-.02.09-.016.134-.023.166-.023.614-.16 1.08-.553 1.424-1.178.165-.28.285-.58.36-.91.09-.32.12-.59.135-.8.015-.195.015-.54.015-1.005v-.54c-.84 0-1.484.06-1.92.18-1.275.36-1.92 1.17-1.92 2.43l-.035-.02zm9.162 7.027c.03-.06.075-.11.132-.17.362-.243.714-.41 1.05-.5a8.094 8.094 0 011.612-.24c.14-.012.28 0 .41.03.65.06 1.05.168 1.172.33.063.09.099.228.099.39v.15c0 .51-.149 1.11-.424 1.8-.278.69-.664 1.248-1.156 1.68-.073.06-.14.09-.197.09-.03 0-.06 0-.09-.012-.09-.044-.107-.12-.064-.24.54-1.26.806-2.143.806-2.64 0-.15-.03-.27-.087-.344-.145-.166-.55-.257-1.224-.257-.243 0-.533.016-.87.046-.363.045-.7.09-1 .135-.09 0-.148-.014-.18-.044-.03-.03-.036-.047-.02-.077 0-.017.006-.03.02-.063v-.06z", "johndeere": "M11.9985 1.1609c-3.457.0002-6.9828.7454-10.2957 2.3475C.5331 6.3093 0 9.1929 0 12.0069c0 2.806.5258 5.6572 1.6956 8.4841 3.3292 1.61 6.8415 2.3481 10.3041 2.3481 3.4644 0 6.9774-.738 10.3029-2.348C23.4723 17.6637 24 14.8127 24 12.0068c0-2.814-.5345-5.6976-1.7034-8.4985-3.3123-1.602-6.8372-2.3473-10.2969-2.3475h-.0006zm0 .916c3.4185 0 6.6966.7568 9.5728 2.1054.9712 2.4297 1.5026 5.0671 1.5026 7.8246 0 2.7508-.5279 5.3856-1.496 7.8096-2.8779 1.3506-6.1578 2.1073-9.5794 2.1073-3.4197 0-6.6996-.7567-9.5775-2.1073-.967-2.424-1.4967-5.0586-1.4967-7.8096 0-2.7574.5304-5.3947 1.502-7.8246 2.8783-1.3487 6.155-2.1055 9.5722-2.1055zm-.0006.687c-3.1279 0-6.2393.6677-9.0219 1.9239-.8997 2.3398-1.3586 4.7996-1.3586 7.319 0 2.5135.4581 4.968 1.3532 7.3066 2.783 1.258 5.8979 1.9227 9.0273 1.9227 3.131 0 6.2453-.6647 9.0279-1.9227l.0041-.003-.0006-.0006c-.6049-.9957-1.4173-1.7997-1.4261-1.8073-.01-.005-.1691-.0544-.1691-.0544-1.7246-.53-2.8551-.9283-3.3548-1.1872-.6876-.3571-1.41-1.2241-1.4895-1.3216-.8061-.0608-1.4729-.0478-2.1145.0299l-.4087.0531c-.7793.1006-1.584.2073-2.3726.0807-.525-.086-1.0346-.2537-1.5749-.4296-.8324-.2726-1.685-.5524-2.6594-.5509H5.421l.0167.0347c.2214.4306 1.0958 1.7369 2.191 2.096.2416.058.4165.1223.4923.1816 0 .0026.4192.8556.5335 1.0862-.6814-.3094-2.789-1.3813-4.4894-3.4504v-.003c0-.0276-.044-.43-.0532-.518 1.0126-.3778 3.2927-.597 3.5496-.6214l.0186-.0018.0083-.0203c.1361-1.1996.4201-2.1597.9524-3.2109.0153-.0317.0245-.0608.0245-.086a.1175.1175 0 0 0-.0132-.052c-.0298-.0566-.1026-.0675-.1057-.0675L6.9946 9.219a222.297 222.297 0 0 0-.1678-.5126c1.1184-.416 2.4974-.8055 3.2867-.9769.1334-.213.1708-.3286.1708-.4678 0-.1181-.0569-.219-.1708-.2963-.5595-.3794-2.3215-.1508-4.104.533-.004-.0073-.0037-.0092-.009-.0168.3701-.2769 1.0317-.688 1.5223-.916l.0191-.0107-.006-.0185c-.133-.4509-1.0038-.796-1.1017-.8311.002-.0153.0039-.0252.0054-.037.8852-.0605 1.4727.3536 1.652.6488l.009.0143.0173-.0053c.1136-.0367.5135-.1639.9464-.2151l.0257-.0012-.0072-.0263c-.1422-.7583-.8658-1.2647-1.1125-1.4172.007-.0123.0093-.017.0162-.0257.8546.0661 1.6439.8023 1.8217 1.4244l.0047.0167.018.0018c.2294.008.5074.0332.6936.0645l.0192.0036.0071-.0161a1.3133 1.3133 0 0 0 .1034-.5174c0-.5602-.3164-1.1606-.7056-1.5403.0076-.0107.011-.0207.0209-.0299 1.1227.426 1.4082 1.2351 1.4082 1.9884 0 .5273-.1398 1.0297-.23 1.3497l-.0376.1326 1.7649-.2133c-.1682.213-.5309.5922-1.2547.9918 0-.0038-.7462-.095-.7462-.095l-.0192-.003-.0065.0192c-.0501.154-.487 1.5335-.4894 2.5476 0 .376.1068.6676.3167.8687.374.3599.9933.3801 1.4262.3633 1.8404-.0673 3.2765.0457 4.2731.3406l.0592.0161.009-.0137c.0619-.0953.1105-.272.1105-.5061 0-.4443-.1781-1.1067-.7762-1.8558.0065-.0053.0067-.0092.0144-.0149.099.0547 1.7136.9716 1.9292 2.3558-.0378.0146-.7737.315-.7737.315l.0239.0238c.6822.7143.9176 1.5776 1.1065 2.2686.1503.5476.3298.897.5676 1.1024.2757.2378 1.32.7366 1.6335.883.2607.3705.7092 1.0643 1.0343 1.6019a20.315 20.315 0 0 0 1.067-6.5077c0-2.5195-.46-4.9795-1.3586-7.3191-2.7818-1.2561-5.896-1.9239-9.0237-1.9239Z"} as Record<string, string>;

function Mark({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="lg-ico"><path d={d} /></svg>
  );
}

const LOGOS: { name: string; el: JSX.Element }[] = [
  { name: 'IBM', el: <span className="lg-ibm">IBM</span> },
  { name: 'Apple', el: <Mark d={ICON.apple} /> },
  { name: 'Zoox', el: <span className="lg-zoox">zoox</span> },
  { name: 'Datadog', el: <><Mark d={ICON.datadog} /><span className="lg-dd">DATADOG</span></> },
  { name: 'Meta', el: <><Mark d={ICON.meta} /><span className="lg-meta">Meta</span></> },
  { name: 'Blue Origin', el: <span className="lg-bo">BLUE ORIGIN</span> },
  { name: 'Amazon', el: <span className="lg-amzn">amazon</span> },
  {
    name: 'Microsoft',
    el: (
      <>
        <svg viewBox="0 0 22 22" aria-hidden="true" className="lg-ico lg-ms"><rect x="0" y="0" width="10" height="10" /><rect x="12" y="0" width="10" height="10" /><rect x="0" y="12" width="10" height="10" /><rect x="12" y="12" width="10" height="10" /></svg>
        <span className="lg-mst">Microsoft</span>
      </>
    ),
  },
  { name: 'John Deere', el: <><Mark d={ICON.johndeere} /><span className="lg-jd">JOHN DEERE</span></> },
  { name: 'Pratt & Whitney', el: <span className="lg-pw">Pratt &amp; Whitney</span> },
];

export function LogoStrip() {
  const row = (dup: boolean) => (
    <ul className="lg-row" aria-hidden={dup || undefined}>
      {LOGOS.map((l) => (
        <li key={l.name} className="lg-item" title={dup ? undefined : l.name}>
          {l.el}
          {!dup && <span className="sr-only">{l.name}</span>}
        </li>
      ))}
    </ul>
  );
  return (
    <section className="lg" aria-label="Every coach is scouted">
      <div className="wrap">
        <div className="lg-k">Every coach is scouted</div>
        <p className="lg-sub">Not signed up. Scouted. Working engineers who lead in their communities.</p>
      </div>
      <div className="lg-track">
        <div className="lg-move">
          {row(false)}
          {row(true)}
        </div>
      </div>
      <div className="wrap">
        <div className="lg-k lg-k2">And have led in</div>
        <ul className="lg-orgs">
          <li>NSBE</li>
          <li>ColorStack</li>
          <li>MLT</li>
        </ul>
        <p className="lg-fine">Where ISO coaches have worked and led. Not affiliated with or endorsed by ISO.</p>
      </div>
    </section>
  );
}

type Stat = { label: string; iso: string | number; apps: string };
const STATS: Stat[] = [
  { label: 'Face-to-face minutes', iso: 60, apps: '0' },
  { label: 'People you can meet in one sitting', iso: 'Up to 4', apps: '0' },
  { label: 'Real talk', iso: 'Every table', apps: 'Posts for likes' },
  { label: 'Guaranteed reply', iso: 'Yes', apps: 'Left on read' },
  { label: 'In your city', iso: 'Always', apps: 'Rarely' },
  { label: 'Seat price', iso: 'Fixed & affordable for students', apps: 'Coach dependent' },
  { label: 'Cold DMs needed', iso: 0, apps: 'Dozens' },
  { label: 'Culture & community', iso: 'A real crew', apps: 'Just followers' },
];
const QUARTERS: { tag: string; line: [string, string]; pts: number }[] = [
  { tag: 'Real conversations', line: ['Face to face.', 'Guaranteed.'], pts: 24 },
  { tag: 'Your city', line: ['Engineers', 'at your table.'], pts: 21 },
  { tag: 'Fair price', line: ['One price.', 'Set by ISO.'], pts: 27 },
  { tag: 'Celebrates impact', line: ['Impact over', 'status.'], pts: 28 },
];
const QN = ['1ST', '2ND', '3RD', '4TH'];

export function WhyIso() {
  const root = useRef<HTMLElement | null>(null);
  const [q, setQ] = useState(-1); // -1 tip-off, 0..3 quarters, 4 final
  const [rows, setRows] = useState(0);
  const [tick, setTick] = useState(0); // drives the count-ups
  const [flash, setFlash] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) {
      setQ(4); setRows(STATS.length + 1); setTick(1); setDone(true);
      return;
    }
    const timers: number[] = [];
    let raf = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        QUARTERS.forEach((_, i) => timers.push(window.setTimeout(() => { setQ(i); setFlash((f) => f + 1); }, 600 + i * 1300)));
        timers.push(window.setTimeout(() => { setQ(4); setDone(true); }, 600 + QUARTERS.length * 1300));
        const t0 = 600 + QUARTERS.length * 1300 + 400;
        for (let r = 1; r <= STATS.length + 1; r++) timers.push(window.setTimeout(() => setRows(r), t0 + r * 260));
        timers.push(window.setTimeout(() => {
          const start = performance.now();
          const step = (now: number) => {
            const p = Math.min(1, (now - start) / 900);
            setTick(p);
            if (p < 1) raf = requestAnimationFrame(step);
          };
          raf = requestAnimationFrame(step);
        }, t0 + 200));
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => { io.disconnect(); timers.forEach(clearTimeout); cancelAnimationFrame(raf); };
  }, []);

  const score = QUARTERS.slice(0, Math.min(q + 1, 4)).reduce((a, x) => a + x.pts, 0);
  const show = (v: string | number) => (typeof v === 'number' ? String(Math.round(v * tick)) : v);

  return (
    <section id="why-iso" className="why" ref={root}>
      <div className="wrap">
        <div className="eyebrow">Why ISO</div>
        <h2>
          Home team ISO. <em>The stats back it up.</em>
        </h2>
        <p className="lede why-lede">ISO isn&rsquo;t competing with networking apps. It&rsquo;s creating its own lane.</p>

        <div className="sb" role="group" aria-label="ISO versus other networking apps, final score">
          <div className="sb-top">
            <div>
              <div className="sb-team"><span className="sb-ha">Home</span><span className="sb-name">ISO</span></div>
              <div className={'sb-score' + (flash % 2 ? ' fl' : ' fl2')} aria-live="polite">{score}</div>
            </div>
            <div className="sb-q">
              <small>{q >= 4 ? 'Buzzer' : 'Quarter'}</small>
              {q >= 4 ? 'FINAL' : QN[Math.max(0, q)]}
            </div>
            <div>
              <div className="sb-team"><span className="sb-ha">Away</span><span className="sb-name away">Other apps</span></div>
              <div className="sb-score away">0</div>
            </div>
          </div>
          <div className="sb-play">
            {q < 0 ? 'Tip-off.' : q >= 4 ? (<>ISO wins. <b>Every time.</b></>) : (<>{QUARTERS[q].line[0]} <b>{QUARTERS[q].line[1]}</b></>)}
          </div>
          <div className="sb-qs">
            {QUARTERS.map((x, i) => (
              <button
                type="button"
                key={x.tag}
                className={(i <= q ? 'on' : '') + (done && q === i ? ' cur' : '')}
                disabled={!done}
                aria-pressed={done && q === i}
                onClick={() => { setQ(q === i ? 4 : i); setFlash((f) => f + 1); }}
              >
                Q{i + 1} · {x.tag}
              </button>
            ))}
          </div>
          {done && <p className="sb-hint">{q < 4 ? 'Tap the quarter again for the final.' : 'Tap a quarter to replay it.'}</p>}

          <table className="bx">
            <thead>
              <tr><th>Stat</th><th className="n">ISO</th><th className="n">Other networking apps</th></tr>
            </thead>
            <tbody>
              {STATS.map((r, i) => (
                <tr key={r.label} className={i < rows ? 'in' : ''}>
                  <td>{r.label}</td>
                  <td className="n iso">{show(r.iso)}</td>
                  <td className="n app">{r.apps}</td>
                </tr>
              ))}
              <tr className={'fin' + (rows > STATS.length ? ' in' : '')}>
                <td>Final</td><td className="n iso">W</td><td className="n app">L</td>
              </tr>
            </tbody>
          </table>
        </div>

        <ul className="fairplay" aria-label="Fair play">
          <li><b>Never more than your lunch.</b> Seats are free while we test. After that, one fixed price.</li>
          <li><b>We set the price, not the coach.</b> Coaches join for the impact, not just the money.</li>
          <li><b>Sponsored seats.</b> We&rsquo;re working with sponsors so cost is never why you miss a table.</li>
        </ul>

        <div className="why-cta">
          <a className="btn" href="#tables">Claim a seat</a>
        </div>
      </div>
    </section>
  );
}
