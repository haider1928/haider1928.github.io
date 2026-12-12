import type { ReactNode } from "react";

type FrameProps = {
  title: [string, string];
  copy: [string, string];
  footer: string;
  panel: string;
  children: ReactNode;
};

function T({
  x,
  y,
  size,
  children,
  fill = "f-fg",
  family = "mono",
  anchor = "start",
  weight = 400,
  spacing,
}: {
  x: number;
  y: number;
  size: number;
  children: string;
  fill?: string;
  family?: "display" | "sans" | "mono";
  anchor?: "start" | "middle" | "end";
  weight?: number;
  spacing?: number;
}) {
  const fonts = {
    display: "'Big Shoulders Display', sans-serif",
    sans: "'Instrument Sans', sans-serif",
    mono: "'JetBrains Mono', monospace",
  };
  return (
    <text
      x={x}
      y={y}
      fontFamily={fonts[family]}
      fontSize={size}
      fontWeight={weight}
      letterSpacing={spacing}
      textAnchor={anchor}
      className={fill}
    >
      {children}
    </text>
  );
}

function Shape({
  x,
  y,
  w,
  h,
  rx = 3,
  fill = "f-bg",
  stroke = "s-faint",
  strokeWidth = 1,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  rx?: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
}) {
  return (
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      rx={rx}
      className={`${fill} ${stroke}`}
      strokeWidth={strokeWidth}
    />
  );
}

function Frame({ title, copy, footer, panel, children }: FrameProps) {
  return (
    <>
      <Shape x={18} y={16} w={364} h={268} rx={12} fill="f-panel" stroke="s-faint" strokeWidth={1.5} />
      <path d="M37 58H363" className="s-faint" />
      <Shape x={352} y={33} w={12} h={12} rx={6} fill="f-ac" stroke="s-ac" />
      <T x={38} y={98} size={22} family="display" weight={800}>
        {title[0]}
      </T>
      <T x={38} y={123} size={22} family="display" weight={800}>
        {title[1]}
      </T>
      <T x={38} y={155} size={8.5} family="sans" fill="f-mu">
        {copy[0]}
      </T>
      <T x={38} y={169} size={8.5} family="sans" fill="f-mu">
        {copy[1]}
      </T>
      <path d="M38 197H207" className="s-faint" />
      <T x={38} y={239} size={6.5} fill="f-mu" spacing={0.4}>
        {footer}
      </T>
      <Shape x={232} y={73} w={140} h={166} rx={8} fill="f-bg" stroke="s-faint" />
      <T x={246} y={91} size={6.2} fill="f-mu" spacing={0.5}>
        {panel}
      </T>
      {children}
    </>
  );
}

function Dot({
  x,
  y,
  r = 3,
  fill = "f-ac",
  stroke = "s-ac",
}: {
  x: number;
  y: number;
  r?: number;
  fill?: string;
  stroke?: string;
}) {
  return <circle cx={x} cy={y} r={r} className={`${fill} ${stroke}`} />;
}

export const ART: Record<string, () => ReactNode> = {
  "coffee-shop-website": () => (
    <Frame
      title={["A good cup", "for slow mornings."]}
      copy={["Coffee worth", "coming back for."]}
      footer="ESPRESSO / OPEN DAILY"
      panel="HOUSE ROAST"
    >
      <ellipse cx={302} cy={208} rx={45} ry={5} className="f-panel" />
      <path d="M267 132h59l-5 41c-2 14-10 21-25 21s-23-7-25-21z" className="f-cream s-faint" />
      <path d="M326 140h9c11 0 11 22 0 22h-11" className="s-cream" strokeWidth={4} />
      <ellipse cx={296.5} cy={132} rx={29.5} ry={8} className="f-crema s-faint" />
      <path d="M283 132c5-7 12-7 17 0s12 7 17 0" className="s-coffee" />
      <path d="M279 207c-5-7-4-13 2-17 8-5 13 3 19 3s11-8 19-3c6 4 7 10 2 17" className="f-coffee-2 s-coffee" />
      <path d="M297 192c-4 5-6 10-5 15" className="s-cream" strokeWidth={1.2} />
    </Frame>
  ),
  "restaurant-website": () => (
    <Frame
      title={["A table worth", "staying for."]}
      copy={["Seasonal plates,", "served with care."]}
      footer="MENU / TABLES / TAKEAWAY"
      panel="THE DINING ROOM"
    >
      <circle cx={302} cy={151} r={47} className="f-panel s-faint" strokeWidth={1.4} />
      <circle cx={302} cy={151} r={36} className="f-bg s-cream" strokeWidth={1.3} />
      <path d="M282 154c7-15 17 13 25-2s15 12 20-3" className="s-pasta" strokeWidth={4} />
      <path d="M289 143c5 2 7 6 8 11m9-17c-4 5-5 9-4 14m13-10c-4 3-5 7-5 12" className="s-cream" strokeWidth={1.5} />
      <path d="M254 111v33m-6-33v14m6-14v14m6-14v14m-6 19v48m49-79v59m-4-59c-8 14-7 22 4 24" className="s-mu" />
      <path d="M267 213h72" className="s-faint" />
      <Dot x={336} y={114} r={3.5} fill="f-tomato" stroke="s-rose" />
    </Frame>
  ),
  "salon-website": () => (
    <Frame
      title={["A good hair day", "starts here."]}
      copy={["Thoughtful cuts.", "No face, all craft."]}
      footer="SERVICES / COLOUR / VISITS"
      panel="THE STYLING ROOM"
    >
      <Shape x={247} y={105} w={55} h={91} rx={5} fill="f-rose" stroke="s-rose" strokeWidth={1.4} />
      <Shape x={253} y={111} w={43} h={78} rx={2} fill="f-panel" stroke="s-cream" strokeWidth={1.1} />
      <path d="M259 178l31-55M258 153l26-27" className="s-faint" strokeWidth={1} />
      <path d="M317 188l28-61m-34 61 39-48" className="s-cream" strokeWidth={2} />
      <circle cx={316} cy={191} r={8} className="f-bg s-cream" />
      <circle cx={333} cy={196} r={8} className="f-bg s-cream" />
      <path d="M318 184l22-48m-4 57 12-42" className="s-cream" />
      <path d="M352 108v76m-7-68h7m-7 9h7m-7 9h7m-7 9h7m-7 9h7m-7 9h7m-7 9h7" className="s-rose" strokeWidth={1.5} />
    </Frame>
  ),
  "ecommerce-store": () => (
    <Frame
      title={["Good things,", "well packed."]}
      copy={["Orders wrapped well.", "Clear path to the door."]}
      footer="CATALOGUE / CART / CHECKOUT"
      panel="READY TO SHIP"
    >
      <path d="M260 121l40-18 40 18v71l-40 20-40-20z" className="f-cream s-gold" strokeWidth={1.5} />
      <path d="M260 121l40 20 40-20m-40 20v71m-20-81 41-19" className="s-gold" />
      <Shape x={281} y={151} w={39} h={26} rx={2} fill="f-panel" stroke="s-faint" />
      <path d="M289 159h23m-23 5h16" className="s-mu" strokeWidth={1.2} />
      <T x={300} y={218} size={5.8} fill="f-mu" anchor="middle" spacing={0.15}>
        PACKED WITH CARE
      </T>
      <path d="M275 111l25 13 25-13" className="s-cream" strokeWidth={2} />
    </Frame>
  ),
  "portfolio-website": () => (
    <Frame
      title={["Light, kept", "in a frame."]}
      copy={["Portraits and places.", "A portfolio made to linger."]}
      footer="SELECTED WORK / 2025"
      panel="THE GALLERY"
    >
      <Shape x={250} y={104} w={104} h={90} rx={3} fill="f-cream" stroke="s-cream" strokeWidth={1.4} />
      <Shape x={257} y={111} w={90} h={76} rx={1} fill="f-sage" stroke="s-faint" strokeWidth={0.7} />
      <circle cx={326} cy={128} r={9} className="f-gold" />
      <path d="M258 170l23-26 15 15 19-23 32 41h-89z" className="f-coffee-2" />
      <path d="M258 178l25-16 17 10 18-14 29 20" className="s-cream" strokeWidth={1} />
      <Shape x={252} y={201} w={30} h={20} rx={1} fill="f-panel" stroke="s-faint" />
      <Shape x={288} y={201} w={30} h={20} rx={1} fill="f-panel" stroke="s-faint" />
      <Shape x={324} y={201} w={30} h={20} rx={1} fill="f-panel" stroke="s-faint" />
      <path d="M256 215l9-8 8 8m19 0 9-8 8 8m19 0 9-8 8 8" className="s-sage" strokeWidth={1} />
    </Frame>
  ),
  "booking-website": () => (
    <Frame
      title={["Care that", "fits your day."]}
      copy={["Choose a time.", "We'll take it from here."]}
      footer="SERVICES / TIMES / CONFIRM"
      panel="YOUR VISIT"
    >
      <Shape x={250} y={101} w={104} h={111} rx={6} fill="f-panel" stroke="s-faint" strokeWidth={1.3} />
      <path d="M250 126h104" className="s-faint" />
      <path d="M271 96v13m62-13v13" className="s-cream" strokeWidth={3} />
      <T x={261} y={118} size={7} fill="f-mu" spacing={0.4}>
        MAY / 2025
      </T>
      {[0, 1, 2, 3, 4].map((col) =>
        [0, 1, 2].map((row) => {
          const x = 263 + col * 17;
          const y = 145 + row * 18;
          const selected = col === 2 && row === 1;
          return (
            <g key={`${col}-${row}`}>
              {selected && <Shape x={x - 5} y={y - 10} w={13} h={13} rx={4} fill="f-ac" stroke="s-ac" />}
              <T x={x + 1} y={y} size={5.2} fill={selected ? "f-on" : "f-mu"} anchor="middle">
                {String(row * 5 + col + 3).padStart(2, "0")}
              </T>
            </g>
          );
        }),
      )}
      <path d="M300 155l3 3 5-7" className="s-bg" strokeWidth={1.5} />
      <Dot x={338} y={202} r={4} fill="f-ac" stroke="s-ac" />
    </Frame>
  ),
  "landing-page": () => (
    <Frame
      title={["Make a first", "impression."]}
      copy={["One clear message.", "One action to take."]}
      footer="CAMPAIGNS / LAUNCHES / EVENTS"
      panel="THE FRONT PAGE"
    >
      <Shape x={250} y={104} w={104} h={98} rx={4} fill="f-cream" stroke="s-cream" strokeWidth={1.3} />
      <path d="M264 119h58" className="s-coffee" strokeWidth={2} />
      <path d="M264 128h37m-37 5h29" className="s-coffee-2" strokeWidth={1} />
      <Shape x={264} y={151} w={74} h={26} rx={3} fill="f-sage" stroke="s-sage" />
      <circle cx={276} cy={164} r={6} className="f-cream" />
      <path d="M289 161h37m-37 6h27" className="s-cream" strokeWidth={1.3} />
      <Shape x={264} y={184} w={42} h={10} rx={3} fill="f-tomato" stroke="s-rose" />
      <T x={285} y={191} size={4.5} fill="f-cream" anchor="middle">
        EXPLORE
      </T>
      <path d="M310 184h29m-29 5h20" className="s-gold" strokeWidth={1} />
    </Frame>
  ),
  "business-website": () => (
    <Frame
      title={["A place for", "your business."]}
      copy={["Good work, clearly shown.", "Open when they need you."]}
      footer="ABOUT / SERVICES / CONTACT"
      panel="OPEN FOR BUSINESS"
    >
      <path d="M250 130l10-20h83l10 20" className="f-gold s-gold" strokeWidth={1.3} />
      <Shape x={255} y={130} w={94} h={69} rx={2} fill="f-cream" stroke="s-gold" />
      <path d="M255 130h94v12h-94z" className="f-rose s-rose" />
      <path d="M267 130v12m12-12v12m12-12v12m12-12v12m12-12v12m12-12v12m12-12v12" className="s-cream" />
      <Shape x={265} y={153} w={28} h={24} rx={1} fill="f-sage" stroke="s-sage" />
      <Shape x={302} y={153} w={18} h={46} rx={1} fill="f-coffee-2" stroke="s-coffee" />
      <Shape x={327} y={153} w={14} h={17} rx={1} fill="f-sky" stroke="s-faint" />
      <path d="M249 201h102m8 0h8" className="s-faint" />
    </Frame>
  ),
  "ai-chatbot": () => (
    <Frame
      title={["Answers, even", "after hours."]}
      copy={["Product answers.", "Grounded in your info."]}
      footer="ASK / ANSWER / HAND OFF"
      panel="A HELPFUL REPLY"
    >
      <Shape x={248} y={107} w={94} h={34} rx={8} fill="f-panel" stroke="s-faint" />
      <path d="M259 119h54m-54 7h38" className="s-mu" strokeWidth={1.3} />
      <path d="M248 132l-5 8 14-4" className="f-panel s-faint" />
      <Shape x={266} y={151} w={88} h={43} rx={8} fill="f-sage" stroke="s-sage" />
      <path d="M277 164h61m-61 8h47m-47 8h28" className="s-bg" strokeWidth={1.3} />
      <path d="M341 187l8 9-13-3" className="f-sage s-sage" />
      <Dot x={254} y={212} r={2} fill="f-ac" stroke="s-ac" />
      <Dot x={261} y={212} r={2} fill="f-ac" stroke="s-ac" />
      <Dot x={268} y={212} r={2} fill="f-ac" stroke="s-ac" />
      <T x={306} y={216} size={5.4} fill="f-mu" anchor="middle">
        HUMAN HAND-OFF READY
      </T>
    </Frame>
  ),
  "web-development": () => (
    <Frame
      title={["Built to", "ship well."]}
      copy={["Interface, data,", "and details between."]}
      footer="DESIGN / BUILD / LAUNCH"
      panel="A CLEAN BUILD"
    >
      <Shape x={246} y={104} w={112} h={105} rx={6} fill="f-panel" stroke="s-faint" strokeWidth={1.2} />
      <path d="M246 122h112" className="s-faint" />
      <Dot x={256} y={113} r={2} fill="f-tomato" stroke="s-rose" />
      <Dot x={264} y={113} r={2} fill="f-gold" stroke="s-gold" />
      <Dot x={272} y={113} r={2} fill="f-sage" stroke="s-sage" />
      <path d="M259 139l-8 8 8 8m18-16 8 8-8 8m12 4h39" className="s-cream" strokeWidth={1.7} />
      <Shape x={258} y={176} w={35} h={19} rx={3} fill="f-sage" stroke="s-sage" />
      <Shape x={307} y={176} w={38} h={19} rx={3} fill="f-panel" stroke="s-ac" />
      <path d="M293 185h13m-4-4 4 4-4 4" className="s-ac" />
    </Frame>
  ),
  pentesting: () => (
    <Frame
      title={["Know where", "you stand."]}
      copy={["Authorized testing.", "Findings you can act on."]}
      footer="SCOPE / TEST / REPORT"
      panel="TEST FINDINGS"
    >
      <path d="M301 101l25 9v20c0 18-10 31-25 40-15-9-25-22-25-40v-20z" className="f-panel s-cream" strokeWidth={1.5} />
      <path d="M277 119h48" className="s-ac" strokeWidth={1.4} />
      <path d="M290 138l7 7 15-17" className="s-cream" strokeWidth={2} />
      <path d="M255 183h87m-87 17h87m-87 17h87" className="s-faint" />
      <Dot x={260} y={183} r={2.2} fill="f-sage" stroke="s-sage" />
      <Dot x={260} y={200} r={2.2} fill="f-gold" stroke="s-gold" />
      <Dot x={260} y={217} r={2.2} fill="f-sage" stroke="s-sage" />
      <T x={268} y={185} size={5.3} fill="f-mu">ACCESS RULES</T>
      <T x={268} y={202} size={5.3} fill="f-mu">INPUT CHECKS</T>
      <T x={268} y={219} size={5.3} fill="f-mu">REPORT READY</T>
    </Frame>
  ),
  "security-scan": () => (
    <Frame
      title={["The small gaps", "matter too."]}
      copy={["Clear checks,", "prioritized fixes."]}
      footer="REVIEW / PRIORITIZE / FIX"
      panel="SECURITY REVIEW"
    >
      <Shape x={249} y={105} w={106} h={108} rx={5} fill="f-panel" stroke="s-faint" />
      <T x={259} y={119} size={6} fill="f-mu" spacing={0.3}>APPLICATION CHECK</T>
      <path d="M259 133h83m-83 20h83m-83 20h83m-83 20h83" className="s-faint" />
      <Dot x={263} y={133} r={2.5} fill="f-sage" stroke="s-sage" />
      <Dot x={263} y={153} r={2.5} fill="f-gold" stroke="s-gold" />
      <Dot x={263} y={173} r={2.5} fill="f-sage" stroke="s-sage" />
      <Dot x={263} y={193} r={2.5} fill="f-tomato" stroke="s-rose" />
      <path d="M273 133h57m-57 20h43m-57 20h61m-61 20h35" className="s-cream" strokeWidth={1.2} />
      <path d="M249 158h106" className="s-ac" strokeWidth={1} />
    </Frame>
  ),
  recon: () => (
    <Frame
      title={["See the whole", "surface first."]}
      copy={["Know what is public.", "Map it before launch."]}
      footer="ASSETS / EXPOSURE / SCOPE"
      panel="PUBLIC SURFACE"
    >
      <circle cx={301} cy={157} r={48} className="f-panel s-cream" strokeWidth={1.4} />
      <ellipse cx={301} cy={157} rx={22} ry={48} className="s-faint" />
      <path d="M254 157h94m-84-27h74m-74 54h74m-57-70c-10 14-15 28-15 43s5 29 15 43m32-86c10 14 15 28 15 43s-5 29-15 43" className="s-faint" strokeWidth={1} />
      <path d="M269 125l-9-9m66 7 10-11m-59 86-9 10m55-12 9 10" className="s-ac" />
      <Dot x={260} y={116} r={3} />
      <Dot x={336} y={112} r={3} />
      <Dot x={258} y={202} r={3} />
      <Dot x={341} y={206} r={3} />
      <path d="M264 116h15m47-4h10m-77 90h20m50 4h12" className="s-ac" strokeWidth={1} />
    </Frame>
  ),
  "python-development": () => (
    <Frame
      title={["From tedious", "to done."]}
      copy={["Small tools for real,", "repetitive work."]}
      footer="SCRIPT / RUN / REPEAT"
      panel="A USEFUL SCRIPT"
    >
      <Shape x={246} y={103} w={112} h={112} rx={6} fill="f-panel" stroke="s-faint" strokeWidth={1.2} />
      <path d="M246 122h112" className="s-faint" />
      <Dot x={256} y={112} r={2} fill="f-tomato" stroke="s-rose" />
      <Dot x={264} y={112} r={2} fill="f-gold" stroke="s-gold" />
      <Dot x={272} y={112} r={2} fill="f-sage" stroke="s-sage" />
      <T x={257} y={141} size={6.1} fill="f-ac">def tidy(data):</T>
      <T x={264} y={156} size={5.9} fill="f-cream">clean_rows(data)</T>
      <T x={257} y={174} size={6.1} fill="f-ac">return report</T>
      <path d="M258 186h75" className="s-faint" />
      <T x={258} y={202} size={5.5} fill="f-sage">1,204 ROWS READY</T>
    </Frame>
  ),
  automation: () => (
    <Frame
      title={["Less copying,", "more moving."]}
      copy={["Orders in.", "Invoices out."]}
      footer="ORDER / PROCESS / INVOICE"
      panel="THE HAND-OFF"
    >
      <Shape x={252} y={104} w={100} h={31} rx={5} fill="f-panel" stroke="s-cream" />
      <Shape x={252} y={158} w={100} h={31} rx={5} fill="f-panel" stroke="s-ac" />
      <Shape x={252} y={212} w={100} h={18} rx={5} fill="f-panel" stroke="s-sage" />
      <Shape x={261} y={111} w={17} h={17} rx={3} fill="f-cream" stroke="s-cream" />
      <path d="M266 116h7m-7 4h7m-7 4h5" className="s-bg" strokeWidth={1} />
      <T x={286} y={124} size={7} fill="f-fg" spacing={0.5}>ORDER</T>
      <path d="M302 137v15m-4-4 4 4 4-4" className="s-ac" strokeWidth={1.5} />
      <circle cx={270} cy={173} r={7} className="f-panel s-ac" />
      <path d="M266 173h8m-4-4v8" className="s-ac" strokeWidth={1} />
      <T x={286} y={177} size={7} fill="f-fg" spacing={0.5}>PROCESS</T>
      <path d="M302 191v17m-4-4 4 4 4-4" className="s-sage" strokeWidth={1.5} />
      <path d="M264 217h12m-12 4h10" className="s-sage" strokeWidth={1} />
      <T x={286} y={225} size={6.2} fill="f-fg" spacing={0.4}>INVOICE</T>
    </Frame>
  ),
  "agentic-ai-development": () => (
    <Frame
      title={["Useful AI,", "with guardrails."]}
      copy={["People approve", "before agents act."]}
      footer="PLAN / TOOL / CHECK / HUMAN"
      panel="A HUMAN-LED FLOW"
    >
      <path d="M301 157L266 121m35 36 37-36m-37 36-36 45m36-45 38 45" className="s-faint" strokeWidth={1.5} />
      <circle cx={301} cy={157} r={18} className="f-ac s-ac" strokeWidth={1.5} />
      <path d="M294 158l5 5 10-12" className="s-bg" strokeWidth={2} />
      <circle cx={266} cy={121} r={13} className="f-panel s-cream" />
      <circle cx={338} cy={121} r={13} className="f-panel s-cream" />
      <circle cx={265} cy={202} r={13} className="f-panel s-sage" />
      <circle cx={339} cy={202} r={13} className="f-panel s-sage" />
      <path d="M261 121h10m-5-5v10m68-7 4 4-4 4m-63 69v8m-4-4h8m62-4 5 5m-2-9-6 8" className="s-cream" strokeWidth={1.5} />
      <T x={266} y={145} size={4.8} fill="f-mu" anchor="middle">PLAN</T>
      <T x={338} y={145} size={4.8} fill="f-mu" anchor="middle">TOOL</T>
      <T x={265} y={226} size={4.8} fill="f-mu" anchor="middle">CHECK</T>
      <T x={339} y={226} size={4.8} fill="f-mu" anchor="middle">HUMAN</T>
    </Frame>
  ),
  "python-teaching": () => (
    <Frame
      title={["Learn by making", "it work."]}
      copy={["Patient, practical", "lessons with real code."]}
      footer="PRACTICE / FEEDBACK / GROW"
      panel="NOTES & EXAMPLES"
    >
      <path d="M247 108c20-5 39-3 54 5v93c-15-8-34-10-54-5zm108 0c-20-5-39-3-54 5v93c15-8 34-10 54-5z" className="f-cream s-cream" strokeWidth={1.2} />
      <path d="M258 128h31m-31 9h27m-27 9h31m-31 9h25m-25 9h30m-21 9h19m11-76v113m11-89h28m-28 9h24m-24 9h28m-28 9h23m-23 9h27m-27 9h19" className="s-coffee-2" strokeWidth={1.2} />
      <path d="M267 191l4 4 8-9m28 10 4 4 8-9" className="s-sage" strokeWidth={1.5} />
    </Frame>
  ),
};
