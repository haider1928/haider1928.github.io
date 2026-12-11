// One 400x300 illustration per service slug. Shared language: 2px strokes, foreground,
// muted and one lime accent. Motion classes (a-*) are defined in styles.css.
import type { CSSProperties, ReactNode } from "react";

const d = (ms: number, x = 0, y = 0) =>
  ({ "--d": `${ms}ms`, "--x": `${x}px`, "--y": `${y}px` }) as CSSProperties;

function T({ x, y, c = "f-fg", s = 13, mid, children }: { x: number; y: number; c?: string; s?: number; mid?: boolean; children: ReactNode }) {
  return (
    <text x={x} y={y} className={c} fontSize={s} textAnchor={mid ? "middle" : "start"}>
      {children}
    </text>
  );
}
const Box = ({ x, y, w, h, c = "s-mu", r = 6 }: { x: number; y: number; w: number; h: number; c?: string; r?: number }) => (
  <rect x={x} y={y} width={w} height={h} rx={r} className={c} />
);
const Bar = ({ x, y, w, c = "f-mu", h = 6 }: { x: number; y: number; w: number; c?: string; h?: number }) => (
  <rect x={x} y={y} width={w} height={h} rx={h / 2} className={c} />
);
const Line = ({ p, c = "s-mu" }: { p: string; c?: string }) => <path d={p} className={c} />;
const Draw = ({ p, ms = 0 }: { p: string; ms?: number }) => (
  <path d={p} pathLength={1} className="s-ac a-draw" style={d(ms)} />
);
function Browser({ url, children }: { url: string; children: ReactNode }) {
  return (
    <>
      <Box x={32} y={28} w={336} h={244} r={10} c="f-bg s-mu" />
      <Line p="M32 56H368" />
      {[48, 60, 72].map((cx) => (
        <circle key={cx} cx={cx} cy={42} r={3} className="f-mu" />
      ))}
      <T x={90} y={46} c="f-mu" s={11}>{url}</T>
      {children}
    </>
  );
}
const Btn = ({ x, y, w, label }: { x: number; y: number; w: number; label: string }) => (
  <>
    <Box x={x} y={y} w={w} h={30} c="f-ac" />
    <T x={x + w / 2} y={y + 20} c="f-on" mid>{label}</T>
  </>
);
const Badge = ({ x, y, n, ms = 0 }: { x: number; y: number; n: string; ms?: number }) => (
  <g className="a-pop" style={d(ms)}>
    <circle cx={x} cy={y} r={11} className="f-fg" />
    <T x={x} y={y + 4} c="f-on" s={12} mid>{n}</T>
  </g>
);
/** A lit lime outline that fades in over a muted shape. */
const Lit = ({ x, y, w, h, ms = 0 }: { x: number; y: number; w: number; h: number; ms?: number }) => (
  <rect x={x} y={y} width={w} height={h} rx={6} className="s-ac a-in" style={d(ms)} />
);

export const ART: Record<string, () => ReactNode> = {
  "coffee-shop-website": () => (
    <Browser url="yourcafe.pk">
      <T x={52} y={88} s={18}>Menu</T>
      {["Espresso", "Flat white", "Cold brew", "Cinnamon bun"].map((n, i) => (
        <g key={n}>
          <T x={52} y={118 + i * 28}>{n}</T>
          <Bar x={196} y={111 + i * 28} w={30} />
          <Line p={`M52 ${126 + i * 28}H226`} c="s-faint" />
        </g>
      ))}
      <Line p="M268 120h60v26a30 30 0 0 1-60 0zM328 128h8a10 10 0 0 1 0 20h-10" c="s-fg" />
      <Line p="M284 104c-6-8 6-10 0-18M304 104c-6-8 6-10 0-18" />
      <Box x={252} y={219} w={96} h={30} c="f-panel" />
      <g className="a-press" style={d(0, 0, 3)}>
        <Btn x={252} y={214} w={96} label="Order" />
      </g>
      <Badge x={348} y={214} n="1" ms={140} />
    </Browser>
  ),
  "restaurant-website": () => (
    <Browser url="yourrestaurant.pk">
      <T x={52} y={90} s={18}>Reserve a table</T>
      <T x={52} y={112} c="f-mu">Friday, 2 guests</T>
      {["7:00", "7:30", "8:00", "8:30"].map((t, i) => (
        <g key={t}>
          <Box x={52 + i * 76} y={128} w={66} h={34} />
          <T x={85 + i * 76} y={150} mid>{t}</T>
        </g>
      ))}
      <g className="a-in" style={d(0)}>
        <Box x={204} y={128} w={66} h={34} c="f-ac" />
        <T x={237} y={150} c="f-on" mid>8:00</T>
      </g>
      <g className="a-pop" style={d(160)}>
        <Box x={52} y={190} w={294} h={52} c="f-panel s-ac" />
        <T x={70} y={221}>Table held for 8:00</T>
        <Line p="M306 216l8 8 16-17" c="s-ac" />
      </g>
    </Browser>
  ),
  "salon-website": () => (
    <Browser url="yoursalon.pk">
      <T x={52} y={90} s={18}>Book a visit</T>
      {[["Haircut", "45 min"], ["Colour", "90 min"], ["Nails", "60 min"]].map(([n, t], i) => (
        <g key={n}>
          <Box x={52} y={104 + i * 44} w={296} h={36} />
          <circle cx={74} cy={122 + i * 44} r={8} className="s-mu" />
          <T x={94} y={127 + i * 44}>{n!}</T>
          <T x={290} y={127 + i * 44} c="f-mu">{t!}</T>
        </g>
      ))}
      <Lit x={52} y={148} w={296} h={36} />
      <circle cx={74} cy={166} r={8} className="f-ac a-pop" style={d(80)} />
      <Draw p="M70 166l3 3 6-7" ms={160} />
      <g className="a-pop" style={d(220)}>
        <Btn x={248} y={236} w={100} label="Confirm" />
      </g>
    </Browser>
  ),
  "ecommerce-store": () => (
    <Browser url="yourstore.pk">
      <T x={52} y={88} s={18}>New in</T>
      <Line p="M308 72h6l6 18h20l5-13h-28" c="s-fg" />
      <circle cx={323} cy={96} r={3} className="f-fg" />
      <circle cx={337} cy={96} r={3} className="f-fg" />
      <g className="a-out" style={d(120)}>
        <circle cx={348} cy={72} r={10} className="f-ac" />
        <T x={348} y={76} c="f-on" s={12} mid>1</T>
      </g>
      <g className="a-in" style={d(120)}>
        <circle cx={348} cy={72} r={10} className="f-ac" />
        <T x={348} y={76} c="f-on" s={12} mid>2</T>
      </g>
      {[52, 154, 256].map((x, i) => (
        <g key={x} className={i === 1 ? "a-lift" : undefined}>
          <Box x={x} y={112} w={92} h={100} c="f-panel s-mu" />
          <Line
            p={
              ["M82 140l10-8h12l10 8-6 10-5-3v38h-10v-38l-5 3z", "M182 148h36l6 44h-48zM190 148v-6a10 10 0 0 1 20 0v6", "M272 178c14 0 14-22 26-22s6 14 22 18c10 3 12 12 8 16h-56z"][i]!
            }
            c="s-fg"
          />
          <Bar x={x} y={224} w={64} />
          <Bar x={x} y={238} w={36} c="f-fg" />
          {i === 1 && <Lit x={154} y={112} w={92} h={100} />}
        </g>
      ))}
    </Browser>
  ),
  "portfolio-website": () => (
    <Browser url="yourname.com">
      <T x={52} y={96} s={26}>Sana Ali</T>
      <Draw p="M52 106H160" />
      <T x={52} y={124} c="f-mu">Photographer</T>
      <Box x={52} y={140} w={120} h={112} c="f-panel s-mu" />
      <Line p="M52 232l38-40 28 28 20-18 34 34" />
      <g className="a-lift">
        <Box x={182} y={80} w={166} h={104} c="f-panel s-mu" />
        <circle cx={316} cy={108} r={12} className="s-fg" />
        <Line p="M182 168l50-46 40 36 28-22 48 40" c="s-fg" />
      </g>
      <Box x={182} y={196} w={78} h={56} c="f-panel s-mu" />
      <Box x={270} y={196} w={78} h={56} c="f-panel s-mu" />
      <Lit x={270} y={196} w={78} h={56} ms={120} />
      <T x={309} y={229} s={12} mid>Contact</T>
    </Browser>
  ),
  "landing-page": () => (
    <Browser url="yourproduct.com">
      <Bar x={92} y={84} w={216} h={16} c="f-fg" />
      <Bar x={122} y={110} w={156} h={16} c="f-fg" />
      <Bar x={112} y={140} w={176} />
      <g className="a-press" style={d(240, 0, 3)}>
        <Btn x={150} y={162} w={100} label="Sign up" />
      </g>
      <Line p="M52 218H348" c="s-faint" />
      {[70, 170, 270].map((x) => (
        <Bar key={x} x={x} y={238} w={60} />
      ))}
      <g className="a-move" style={d(0, -48, -34)}>
        <path d="M282 214v26l7-6 5 11 6-3-5-10h9z" className="f-fg s-bg" />
      </g>
    </Browser>
  ),
  "business-website": () => (
    <Browser url="yourcompany.com">
      {["Home", "Services", "About", "Contact"].map((n, i) => (
        <T key={n} x={52 + i * 78} y={78} s={12}>{n}</T>
      ))}
      <rect x={52} y={84} width={34} height={3} className="f-ac a-move" style={d(0, 78, 0)} />
      <Line p="M32 96H368" c="s-faint" />
      <Bar x={52} y={116} w={150} h={14} c="f-fg" />
      <Bar x={52} y={140} w={120} />
      <Bar x={52} y={154} w={136} />
      <Box x={230} y={110} w={118} h={70} c="f-panel s-mu" />
      <Line p="M250 168v-34h30v34M280 168v-48h46v48M292 134h8M310 134h8M292 150h8M310 150h8" c="s-fg" />
      <g className="a-lift" style={d(100)}>
        <Box x={52} y={198} w={190} h={56} />
        <Bar x={66} y={212} w={90} c="f-fg" />
        <Bar x={66} y={230} w={150} />
        <Lit x={52} y={198} w={190} h={56} ms={100} />
      </g>
      <Box x={254} y={198} w={94} h={56} />
      <Bar x={268} y={212} w={50} c="f-fg" />
      <Bar x={268} y={230} w={64} />
    </Browser>
  ),
  "booking-website": () => (
    <Browser url="yourclinic.pk/book">
      <T x={52} y={88} s={16}>Pick a day</T>
      {Array.from({ length: 28 }, (_, i) => (
        <g key={i}>
          <Box x={52 + (i % 7) * 30} y={100 + Math.floor(i / 7) * 36} w={26} h={30} r={4} c="s-faint" />
          <T x={65 + (i % 7) * 30} y={120 + Math.floor(i / 7) * 36} s={11} c="f-mu" mid>{i + 1}</T>
        </g>
      ))}
      <g className="a-pop">
        <Box x={142} y={172} w={26} h={30} r={4} c="f-ac" />
        <T x={155} y={192} s={11} c="f-on" mid>18</T>
      </g>
      <Line p="M276 80V256" c="s-faint" />
      {["10:00", "11:30", "2:00"].map((t, i) => (
        <g key={t}>
          <Box x={288} y={100 + i * 40} w={60} h={30} />
          <T x={318} y={120 + i * 40} s={12} mid>{t}</T>
        </g>
      ))}
      <Lit x={288} y={140} w={60} h={30} ms={140} />
      <g className="a-pop" style={d(260)}>
        <circle cx={318} cy={236} r={14} className="f-ac" />
        <path d="M312 236l4 4 8-9" className="s-bg" />
      </g>
    </Browser>
  ),
  "ai-chatbot": () => (
    <Browser url="yourshop.pk">
      <Bar x={52} y={80} w={90} h={12} c="f-fg" />
      <Bar x={52} y={104} w={70} />
      <Bar x={52} y={118} w={84} />
      <Box x={166} y={68} w={190} h={196} r={10} c="f-panel s-mu" />
      <Box x={224} y={80} w={120} h={30} c="f-fg" />
      <T x={236} y={100} c="f-on" s={12}>Open Sunday?</T>
      <g className="a-out">
        {[190, 202, 214].map((cx) => (
          <circle key={cx} cx={cx} cy={135} r={3} className="f-mu" />
        ))}
      </g>
      <g className="a-pop" style={d(140)}>
        <Box x={178} y={120} w={146} h={46} c="f-bg s-ac" />
        <T x={190} y={140} s={12}>Yes, 11am to 9pm.</T>
        <T x={190} y={157} s={12} c="f-mu">Need directions?</T>
      </g>
      <g className="a-in" style={d(300)}>
        <Box x={178} y={178} w={132} h={28} />
        <T x={190} y={196} s={11}>Chat on WhatsApp</T>
      </g>
      <Box x={178} y={224} w={166} h={30} />
      <Line p="M318 232l16 7-16 7 3-7z" c="s-ac" />
    </Browser>
  ),
  "web-development": () => (
    <>
      <Box x={20} y={50} w={170} h={200} r={10} c="f-bg s-mu" />
      {[[36, 74, 60], [52, 94, 96], [52, 114, 70], [68, 134, 80], [68, 154, 52], [52, 174, 104], [36, 194, 40]].map(([x, y, w], i) => (
        <Bar key={y} x={x!} y={y!} w={w!} c={i === 0 || i === 6 ? "f-fg" : "f-mu"} />
      ))}
      <Draw p="M52 182H156" />
      <Box x={204} y={50} w={176} h={200} r={10} c="f-bg s-mu" />
      <Line p="M204 74H380" />
      <g className="a-lift" style={d(60)}>
        <Box x={218} y={90} w={148} h={50} c="f-panel s-fg" />
        <Bar x={230} y={102} w={80} h={10} c="f-fg" />
        <Bar x={230} y={122} w={110} />
      </g>
      <g className="a-lift" style={d(140)}>
        <Box x={218} y={154} w={68} h={50} c="f-panel s-mu" />
        <Box x={298} y={154} w={68} h={50} c="f-panel s-mu" />
      </g>
      <g className="a-lift" style={d(220)}>
        <Box x={218} y={216} w={80} h={22} c="f-ac" />
      </g>
    </>
  ),
  pentesting: () => (
    <>
      <Box x={24} y={40} w={100} h={56} c="f-bg s-fg" />
      <T x={74} y={73} mid>Attacker</T>
      <Box x={276} y={40} w={100} h={56} c="f-bg s-fg" />
      <T x={326} y={73} mid>Your API</T>
      <Line p="M124 56H270m-8-5l8 5-8 5" />
      <Line p="M276 82H130m8-5l-8 5 8 5" />
      <circle cx={136} cy={56} r={5} className="f-ac a-move" style={d(0, 118, 0)} />
      <Box x={24} y={118} w={352} h={144} r={10} c="f-panel s-mu" />
      <T x={42} y={146}>GET /api/orders/1042</T>
      <T x={42} y={170} c="f-mu">200 OK</T>
      <T x={42} y={192} c="f-mu">{'{ "customer": "someone else" }'}</T>
      <path d="M44 214l12 20H32z" className="s-ac" />
      <T x={66} y={232}>High: reads other users' orders</T>
      <Draw p="M66 242H306" ms={200} />
    </>
  ),
  "security-scan": () => (
    <>
      <Box x={56} y={28} w={288} h={244} r={10} c="f-bg s-mu" />
      <T x={76} y={60} s={16}>yoursite.com</T>
      <Line p="M56 76H344" />
      {["TLS certificate", "Security headers", "Exposed files", "Plugin versions"].map((n, i) => (
        <g key={n}>
          <circle cx={84} cy={108 + i * 44} r={11} className="s-mu" />
          <T x={108} y={113 + i * 44}>{n}</T>
          {i === 2 ? (
            <g className="a-pop" style={d(180)}>
              <circle cx={84} cy={196} r={11} className="f-ac" />
              <T x={84} y={201} c="f-on" mid>!</T>
              <Box x={262} y={184} w={64} h={24} c="s-ac" />
              <T x={294} y={200} s={11} mid>Fix this</T>
            </g>
          ) : (
            <Draw p={`M79 ${108 + i * 44}l4 4 7-8`} ms={i * 90} />
          )}
        </g>
      ))}
    </>
  ),
  recon: () => (
    <>
      <Line p="M200 82V118M200 118H72v40M200 118v40M200 118h128v40" />
      <Draw p="M200 82v36h128v40" />
      <Box x={130} y={46} w={140} h={36} c="f-bg s-fg" />
      <T x={200} y={69} mid>yourfirm.com</T>
      {[["www", 72], ["mail", 200], ["staging", 328]].map(([n, x]) => (
        <g key={n}>
          <Box x={(x as number) - 48} y={158} w={96} h={34} c="f-bg s-mu" />
          <T x={x as number} y={180} mid>{n as string}</T>
        </g>
      ))}
      <Lit x={280} y={158} w={96} h={34} ms={200} />
      <g className="a-pop" style={d(300)}>
        <Box x={210} y={214} w={166} h={46} c="f-panel s-ac" />
        <T x={222} y={234} s={12}>Login page is public</T>
        <T x={222} y={251} s={11} c="f-mu">port 8080 open</T>
      </g>
      <circle cx={72} cy={238} r={30} className="s-mu" />
      <circle cx={72} cy={238} r={14} className="s-mu" />
      <Line p="M72 238l22-20" c="s-fg" />
    </>
  ),
  "python-development": () => (
    <>
      <Box x={28} y={40} w={344} h={220} r={10} c="f-bg s-mu" />
      <Line p="M28 68H372" />
      <T x={46} y={59} s={11} c="f-mu">terminal</T>
      <T x={46} y={100}>$ python clean_sales.py</T>
      <T x={46} y={130} c="f-mu">Reading 12 spreadsheets</T>
      <Box x={46} y={146} w={308} h={14} c="s-mu" r={7} />
      <rect x={49} y={149} width={302} height={8} rx={4} className="f-ac a-grow" />
      <g className="a-in" style={d(280)}>
        <T x={46} y={194}>Merged 1,204 rows</T>
        <T x={46} y={220}>Saved report.xlsx</T>
        <Line p="M194 215l5 5 10-11" c="s-ac" />
      </g>
      <T x={46} y={246} c="f-mu">$</T>
    </>
  ),
  automation: () => (
    <>
      <Line p="M148 74h104M326 108v84M252 226H148" />
      {[["New order", 24, 40, 0], ["Add to sheet", 252, 40, 140], ["Make invoice", 252, 192, 250], ["Send message", 24, 192, 330]].map(([n, x, y, ms], i) => (
        <g key={n as string}>
          <Box x={x as number} y={y as number} w={124} h={68} c="f-bg s-mu" />
          <Lit x={x as number} y={y as number} w={124} h={68} ms={ms as number} />
          <circle cx={(x as number) + 22} cy={(y as number) + 22} r={9} className="s-mu" />
          <circle cx={(x as number) + 22} cy={(y as number) + 22} r={9} className="f-ac a-in" style={d(ms as number)} />
          <T x={(x as number) + 14} y={(y as number) + 52}>{n as string}</T>
          <T x={(x as number) + 108} y={(y as number) + 27} s={11} c="f-mu" mid>{i + 1}</T>
        </g>
      ))}
      <T x={200} y={154} c="f-mu" mid>runs by itself</T>
    </>
  ),
  "agentic-ai-development": () => (
    <>
      <Box x={110} y={30} w={180} h={52} c="f-panel s-fg" />
      <T x={200} y={52} s={12} mid>Task</T>
      <T x={200} y={70} mid>Refund order 88</T>
      <Line p="M200 82v40M200 122H72v50M200 122v50M200 122h128v50" />
      {[["Search", 72], ["Database", 200], ["Email", 328]].map(([n, x]) => (
        <g key={n}>
          <Box x={(x as number) - 52} y={172} w={104} h={62} c="f-bg s-mu" />
          <T x={x as number} y={208} mid>{n as string}</T>
        </g>
      ))}
      <Lit x={276} y={172} w={104} h={62} ms={220} />
      <circle cx={200} cy={172} r={9} className="f-ac a-move" style={d(0, 128, 0)} />
      <T x={200} y={266} c="f-mu" mid>asks you before it sends money</T>
    </>
  ),
  "python-teaching": () => (
    <>
      <Box x={28} y={36} w={344} h={228} r={10} c="f-bg s-mu" />
      <T x={46} y={62} s={11} c="f-mu">lesson_3.py</T>
      <Line p="M28 76H372" />
      <T x={46} y={108}>names = ["Ali", "Sara"]</T>
      <T x={46} y={134}>for name in names:</T>
      <T x={72} y={160}>print("Hello", name)</T>
      <Line p="M28 182H372" />
      <T x={46} y={206} s={11} c="f-mu">output</T>
      {["Hello Ali", "Hello Sara"].map((line, row) => (
        <text key={line} x={46} y={230 + row * 22} fontSize={13} className="f-lime">
          {[...line].map((ch, i) => (
            <tspan key={i} className="a-in a-type" style={d(row * 140 + i * 18)}>{ch}</tspan>
          ))}
        </text>
      ))}
    </>
  ),
};
