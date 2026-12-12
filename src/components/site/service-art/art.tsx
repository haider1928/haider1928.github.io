import type { CSSProperties, ReactNode } from "react";

const delay = (ms: number, x = 0, y = 0) =>
  ({ "--d": `${ms}ms`, "--x": `${x}px`, "--y": `${y}px` }) as CSSProperties;

function T({
  x,
  y,
  children,
  size = 11,
  color = "f-fg",
  anchor = "start",
}: {
  x: number;
  y: number;
  children: ReactNode;
  size?: number;
  color?: string;
  anchor?: "start" | "middle" | "end";
}) {
  return (
    <text x={x} y={y} fontSize={size} textAnchor={anchor} className={color}>
      {children}
    </text>
  );
}

function Shape({
  x,
  y,
  w,
  h,
  fill = "f-panel",
  stroke = "s-faint",
  r = 6,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  fill?: string;
  stroke?: string;
  r?: number;
}) {
  return <rect x={x} y={y} width={w} height={h} rx={r} className={`${fill} ${stroke}`} />;
}

function Rule({ d, color = "s-faint" }: { d: string; color?: string }) {
  return <path d={d} className={color} />;
}

function CopyLines({ x, y, widths, color = "f-mu", gap = 11 }: { x: number; y: number; widths: number[]; color?: string; gap?: number }) {
  return (
    <>
      {widths.map((width, i) => (
        <rect key={`${x}-${y}-${i}`} x={x} y={y + i * gap} width={width} height={3} rx={1.5} className={color} />
      ))}
    </>
  );
}

function OrderButton({ x, y, width, label = "ORDER AHEAD" }: { x: number; y: number; width: number; label?: string }) {
  return (
    <g className="a-press" style={delay(120, 0, 3)}>
      <rect x={x} y={y} width={width} height={25} rx={3} className="f-ac" />
      <T x={x + width / 2} y={y + 16} size={8} color="f-on" anchor="middle">
        {label}
      </T>
    </g>
  );
}

export const ART: Record<string, () => ReactNode> = {
  "coffee-shop-website": () => (
    <>
      <Shape x={18} y={18} w={364} h={264} />
      <T x={38} y={43} size={10} color="f-cream">MORROW / COFFEE</T>
      <T x={362} y={43} size={8} color="f-mu" anchor="end">MENU　STORY　VISIT</T>
      <Rule d="M32 54H368" />
      <T x={38} y={91} size={24}>A slower kind</T>
      <T x={38} y={116} size={24}>of morning.</T>
      <T x={38} y={143} size={9} color="f-mu">Small-batch roast. Pulled to order.</T>
      <OrderButton x={38} y={159} width={105} />
      <T x={38} y={213} size={8} color="f-cream">TODAY'S POUR</T>
      <T x={38} y={231} size={11}>Double espresso</T>
      <T x={38} y={249} size={9} color="f-mu">$4.50　·　House roast</T>
      <g className="a-lift" style={delay(80)}>
        <ellipse cx={276} cy={229} rx={78} ry={23} className="f-coffee s-coffee" />
        <ellipse cx={276} cy={222} rx={57} ry={16} className="f-cream s-cream" />
        <path d="M232 151h88l-9 58a36 36 0 0 1-70 0z" className="f-cream s-cream" />
        <ellipse cx={276} cy={151} rx={44} ry={13} className="f-coffee s-coffee" />
        <ellipse cx={276} cy={151} rx={34} ry={8} className="f-coffee-2" />
        <path d="M249 151q9-7 18 0t18 0 18 0" className="s-gold" />
        <circle cx={276} cy={151} r={2.5} className="f-cream" />
        <path d="M320 166h13a20 20 0 0 1 0 40h-17" className="s-cream" />
        <path d="M258 129c-11-12 9-16 0-28m20 28c-11-12 9-16 0-28m20 28c-11-12 9-16 0-28" className="s-mu a-in" />
      </g>
      <ellipse cx={225} cy={257} rx={7} ry={4} transform="rotate(-28 225 257)" className="f-coffee-2" />
      <ellipse cx={337} cy={260} rx={7} ry={4} transform="rotate(24 337 260)" className="f-coffee-2" />
      <path d="M225 254q5 3 0 6m112-3q-5 3 0 6" className="s-coffee" />
    </>
  ),
  "restaurant-website": () => (
    <>
      <Shape x={18} y={18} w={364} h={264} />
      <T x={38} y={44} size={10} color="f-cream">CASA LUNA</T>
      <T x={362} y={44} size={8} color="f-mu" anchor="end">THE MENU　RESERVATIONS</T>
      <Rule d="M32 56H368" />
      <T x={38} y={90} size={9} color="f-ac">TONIGHT, AT YOUR TABLE</T>
      <T x={38} y={113} size={20}>Dinner worth</T>
      <T x={38} y={136} size={20}>staying for.</T>
      <T x={38} y={160} size={9} color="f-mu">Seasonal plates, made slowly.</T>
      <Shape x={38} y={181} w={128} h={70} fill="f-bg" />
      <T x={49} y={198} size={8} color="f-mu">FRIDAY · 2 GUESTS</T>
      <T x={49} y={216} size={10}>8:00 PM</T>
      <OrderButton x={49} y={224} width={100} label="RESERVE TABLE" />
      <ellipse cx={275} cy={170} rx={76} ry={72} className="f-cream s-cream" />
      <ellipse cx={275} cy={170} rx={59} ry={55} className="f-paper s-mu" />
      <ellipse cx={274} cy={170} rx={39} ry={30} className="f-pasta" />
      <path d="M245 166c9-16 16 17 26 0s17 16 26 0 16 17 26 0m-76 12c12-12 17 13 28 0s17 12 28 0 13 10 22 1" className="s-pasta" />
      <circle cx={255} cy={158} r={5} className="f-tomato" />
      <circle cx={292} cy={180} r={5} className="f-tomato" />
      <path d="M273 148q-13-13-17 1 11 8 17-1m18 28q13-12 17 2-11 8-17-2" className="f-sage" />
      <path d="M200 119v88m-8-88v22m8-22v22m8-22v22m-8 0v66m-8-66v66m16-66v66" className="s-cream" />
      <path d="M358 119c-13 18-13 37 0 55v33" className="s-cream" />
    </>
  ),
  "salon-website": () => (
    <>
      <Shape x={18} y={18} w={364} h={264} />
      <T x={38} y={43} size={10} color="f-rose">STUDIO N°8</T>
      <T x={362} y={43} size={8} color="f-mu" anchor="end">SERVICES　STYLISTS　BOOK</T>
      <Rule d="M32 55H368" />
      <T x={38} y={93} size={22}>A good hair day</T>
      <T x={38} y={118} size={22}>starts here.</T>
      <T x={38} y={143} size={9} color="f-mu">Thoughtful cuts. Colour that feels like you.</T>
      <OrderButton x={38} y={161} width={106} label="FIND YOUR STYLIST" />
      <Shape x={210} y={77} w={133} h={150} fill="f-rose" stroke="s-rose" r={66} />
      <ellipse cx={276} cy={142} rx={48} ry={53} className="f-skin" />
      <path d="M227 139c-2-45 19-72 54-69 36 2 50 31 43 73l-11-25c-19-2-33-13-43-24-9 17-22 27-40 31z" className="f-coffee s-coffee" />
      <path d="M256 146h1m36 0h1m-28 25q10 8 21 0" className="s-coffee" />
      <path d="M231 223c7-31 23-45 45-45s40 16 47 45" className="f-cream s-cream" />
      <g transform="rotate(-23 316 230)">
        <path d="M316 201v63m-8-63h16m-16 10h16" className="s-cream" />
        <path d="M329 201v63m-8-63h16" className="s-rose" />
      </g>
      <T x={38} y={220} size={8} color="f-mu">CUT · COLOUR · CARE</T>
      <T x={38} y={239} size={11}>Meet your next look</T>
      <Rule d="M38 248h110" color="s-ac" />
    </>
  ),
  "ecommerce-store": () => (
    <>
      <Shape x={18} y={18} w={364} h={264} />
      <T x={38} y={43} size={10} color="f-cream">FORM / GOODS</T>
      <T x={362} y={43} size={8} color="f-mu" anchor="end">NEW　OBJECTS　BAG (02)</T>
      <Rule d="M32 55H368" />
      <T x={38} y={88} size={9} color="f-ac">OBJECTS FOR EVERY DAY</T>
      <T x={38} y={112} size={21}>Good things,</T>
      <T x={38} y={135} size={21}>well made.</T>
      <T x={38} y={160} size={9} color="f-mu">Small runs. Considered materials.</T>
      <OrderButton x={38} y={180} width={92} label="SHOP THE EDIT" />
      <Shape x={214} y={75} w={128} h={153} fill="f-cream" stroke="s-cream" />
      <path d="M238 121h82l-7 79h-68z" className="f-paper s-coffee" />
      <path d="M256 122v-14a23 23 0 0 1 46 0v14" className="s-coffee" />
      <path d="M259 146h40v42h-40z" className="f-sage s-sage" />
      <path d="M270 146v42m19-42v42" className="s-cream" />
      <T x={279} y={211} size={8} color="f-coffee" anchor="middle">CANVAS TOTE</T>
      <g className="a-lift" style={delay(100)}>
        <Shape x={287} y={180} w={70} h={54} fill="f-coffee-2" stroke="s-cream" />
        <path d="M287 194l35 18 35-18m-35 18v22m-16-54 16 13 16-13" className="s-cream" />
        <T x={322} y={229} size={7} color="f-cream" anchor="middle">PACKED WITH CARE</T>
      </g>
      <T x={216} y={252} size={8} color="f-mu">NEW ARRIVAL　·　$48</T>
    </>
  ),
  "portfolio-website": () => (
    <>
      <Shape x={18} y={18} w={364} h={264} />
      <T x={38} y={43} size={10} color="f-cream">NOOR / PHOTOGRAPHY</T>
      <T x={362} y={43} size={8} color="f-mu" anchor="end">SELECTED WORK　ABOUT</T>
      <Rule d="M32 55H368" />
      <T x={38} y={91} size={22}>Light, kept</T>
      <T x={38} y={116} size={22}>in a frame.</T>
      <T x={38} y={143} size={9} color="f-mu">Portraits and places by Noor Ali.</T>
      <T x={38} y={199} size={8} color="f-ac">SELECTED STORIES</T>
      <Shape x={42} y={211} w={45} h={43} fill="f-sage" stroke="s-sage" r={2} />
      <path d="M42 246l16-16 8 7 8-12 13 17" className="s-cream" />
      <Shape x={94} y={211} w={45} h={43} fill="f-rose" stroke="s-rose" r={2} />
      <circle cx={116} cy={226} r={8} className="f-cream" />
      <path d="M94 248q22-23 45 0" className="s-coffee" />
      <g transform="rotate(7 270 167)">
        <rect x="176" y="71" width="157" height="148" rx="3" className="f-cream" />
        <rect x="184" y="79" width="141" height="117" className="f-sage" />
        <circle cx="286" cy="111" r="13" className="f-gold" />
        <path d="M184 177l46-48 24 25 25-35 46 58z" className="f-coffee-2" />
        <path d="M184 190h141" className="s-mu" />
      </g>
      <g className="a-lift" style={delay(120)}>
        <circle cx={345} cy={225} r={27} className="f-panel s-cream" />
        <circle cx={345} cy={225} r={15} className="f-coffee s-cream" />
        <circle cx={345} cy={225} r={6} className="f-bg" />
        <path d="M366 246l14 17" className="s-cream" />
      </g>
    </>
  ),
  "landing-page": () => (
    <>
      <Shape x={18} y={18} w={364} h={264} />
      <T x={38} y={43} size={10} color="f-sage">FIELDNOTE / OBJECTS</T>
      <T x={362} y={43} size={8} color="f-mu" anchor="end">OUR STORY　SHOP</T>
      <Rule d="M32 55H368" />
      <T x={38} y={91} size={9} color="f-ac">THE EVERYDAY COLLECTION</T>
      <T x={38} y={117} size={22}>Made for the</T>
      <T x={38} y={142} size={22}>long way home.</T>
      <T x={38} y={168} size={9} color="f-mu">A useful bag, built to be carried.</T>
      <OrderButton x={38} y={188} width={94} label="MEET THE CARRYALL" />
      <ellipse cx={282} cy={245} rx={74} ry={13} className="f-bg" />
      <path d="M226 115h111l-8 119q-47 15-95 0z" className="f-sage s-cream" />
      <path d="M246 116v-29q0-30 35-30t35 30v29" className="s-cream" />
      <path d="M242 154h81v55h-81z" className="f-coffee-2 s-cream" />
      <path d="M269 157v51m26-51v51" className="s-cream" />
      <circle cx={282} cy={182} r={4} className="f-gold" />
      <T x={282} y={225} size={8} color="f-cream" anchor="middle">FIELDNOTE</T>
      <path d="M216 109l-11 12m144-12 11 12" className="s-ac" />
      <T x={276} y={270} size={8} color="f-mu" anchor="middle">DROP 01　·　BUILT TO LAST</T>
    </>
  ),
  "business-website": () => (
    <>
      <Shape x={18} y={18} w={364} h={264} />
      <T x={38} y={43} size={10} color="f-cream">COMMON GROUND</T>
      <T x={362} y={43} size={8} color="f-mu" anchor="end">SHOP　OUR STORY　FIND US</T>
      <Rule d="M32 55H368" />
      <T x={38} y={91} size={21}>Your neighbourhood,</T>
      <T x={38} y={116} size={21}>just around the corner.</T>
      <T x={38} y={141} size={9} color="f-mu">Good goods. Good people. Open daily.</T>
      <OrderButton x={38} y={161} width={87} label="COME ON IN" />
      <path d="M191 151h166v96H191z" className="f-coffee-2 s-cream" />
      <path d="M184 150l12-48h158l12 48z" className="f-cream s-cream" />
      <path d="M190 105h31l-8 45h-31zm31 0h33l-4 45h-37zm33 0h33v45h-37zm33 0h33l8 45h-37z" className="f-rose" />
      <path d="M184 150h173" className="s-cream" />
      <path d="M208 171h55v76h-55zm67 0h67v42h-67z" className="f-bg s-cream" />
      <path d="M285 183h40m-40 12h31m-31 12h23" className="s-mu" />
      <circle cx={236} cy={198} r={7} className="f-gold" />
      <path d="M224 217q12-19 24 0" className="s-gold" />
      <T x={311} y={235} size={8} color="f-cream" anchor="middle">OPEN 8–6</T>
    </>
  ),
  "booking-website": () => (
    <>
      <Shape x={18} y={18} w={364} h={264} />
      <T x={38} y={43} size={10} color="f-sky">MERCY CLINIC</T>
      <T x={362} y={43} size={8} color="f-mu" anchor="end">CARE　TEAM　BOOK</T>
      <Rule d="M32 55H368" />
      <T x={38} y={91} size={21}>Care that fits</T>
      <T x={38} y={116} size={21}>your day.</T>
      <T x={38} y={143} size={9} color="f-mu">Choose a time. We’ll take it from here.</T>
      <Shape x={38} y={165} w={163} h={82} fill="f-bg" />
      <T x={52} y={185} size={8} color="f-mu">TUESDAY · MAY 14</T>
      <T x={52} y={209} size={15}>10:30</T>
      <T x={52} y={230} size={8} color="f-sky">AVAILABLE WITH DR. ALI</T>
      <OrderButton x={52} y={238} width={132} label="CONFIRM APPOINTMENT" />
      <rect x={249} y={84} width={89} height={89} rx={44} className="f-sky" />
      <path d="M289 101h9v24h24v9h-24v24h-9v-24h-24v-9h24z" className="f-on" />
      <path d="M228 211c6-18 17-28 32-28 9 0 17 4 22 12" className="s-cream" />
      <circle cx={246} cy={204} r={6} className="f-cream" />
      <circle cx={268} cy={204} r={6} className="f-cream" />
      <path d="M246 204q10 16 22 0" className="s-cream" />
      <T x={293} y={211} size={8} color="f-mu" anchor="middle">YOUR VISIT</T>
      <T x={293} y={230} size={11} anchor="middle">Booked.</T>
      <path d="M277 246l9 8 17-20" className="s-ac" />
    </>
  ),
  "ai-chatbot": () => (
    <>
      <Shape x={18} y={18} w={364} h={264} />
      <T x={38} y={43} size={10} color="f-cream">NORTH / OUTDOORS</T>
      <T x={362} y={43} size={8} color="f-mu" anchor="end">JACKETS　PACKS　HELP</T>
      <Rule d="M32 55H368" />
      <T x={38} y={94} size={20}>Ready for the</T>
      <T x={38} y={118} size={20}>weather out there.</T>
      <T x={38} y={145} size={9} color="f-mu">Layer up. Get outside.</T>
      <Shape x={38} y={164} w={126} h={85} fill="f-sage" stroke="s-sage" />
      <path d="M61 215l21-35 19 26 14-17 26 31z" className="s-cream" />
      <circle cx={132} cy={178} r={7} className="f-gold" />
      <Shape x={186} y={69} w={171} h={185} fill="f-bg" stroke="s-mu" r={12} />
      <path d="M186 104h171" className="s-faint" />
      <circle cx={205} cy={87} r={7} className="f-sage" />
      <T x={219} y={90} size={9}>Trail guide</T>
      <Shape x={206} y={119} w={132} h={35} fill="f-panel" />
      <T x={217} y={140} size={9}>Will this fit a day hike?</T>
      <g className="a-pop" style={delay(160)}>
        <Shape x={204} y={164} w={140} h={49} fill="f-sage" stroke="s-sage" />
        <T x={215} y={184} size={9} color="f-on">Absolutely. 22L fits</T>
        <T x={215} y={199} size={9} color="f-on">layers, lunch and water.</T>
      </g>
      <Shape x={204} y={223} w={141} h={21} fill="f-panel" />
      <T x={215} y={237} size={8} color="f-mu">Ask about a product…</T>
      <circle cx={335} cy={234} r={7} className="f-ac" />
      <path d="M332 234h6m-3-3v6" className="s-bg" />
    </>
  ),
  "web-development": () => (
    <>
      <Shape x={18} y={18} w={364} h={264} />
      <T x={38} y={43} size={10} color="f-sky">PRODUCT / STUDIO</T>
      <T x={362} y={43} size={8} color="f-mu" anchor="end">DESIGN　BUILD　SHIP</T>
      <Rule d="M32 55H368" />
      <T x={38} y={91} size={20}>A real product,</T>
      <T x={38} y={115} size={20}>not a mock-up.</T>
      <T x={38} y={141} size={9} color="f-mu">Interfaces, data and the details between.</T>
      <Shape x={38} y={163} w={145} h={90} fill="f-bg" />
      <T x={52} y={182} size={8} color="f-sky">01　STRUCTURE</T>
      <T x={52} y={201} size={8} color="f-sage">02　INTERACTION</T>
      <T x={52} y={220} size={8} color="f-cream">03　RELEASE</T>
      <path d="M52 231h109" className="s-faint" />
      <g className="a-lift" style={delay(120)}>
        <Shape x={202} y={76} w={152} h={151} fill="f-panel" stroke="s-mu" />
        <path d="M202 101h152" className="s-faint" />
        <circle cx={216} cy={89} r={3} className="f-rose" />
        <circle cx={226} cy={89} r={3} className="f-gold" />
        <circle cx={236} cy={89} r={3} className="f-sage" />
        <rect x={214} y={114} width={128} height={37} rx={3} className="f-sky" />
        <path d="M226 140l15-17 12 12 11-10 18 15" className="s-cream" />
        <T x={216} y={169} size={8} color="f-cream">OVERVIEW</T>
        <CopyLines x={216} y={180} widths={[90, 116, 72]} />
        <rect x={216} y={216} width={52} height={5} rx={2} className="f-ac" />
      </g>
      <path d="M192 116l8 6-8 6m-8-6h15" className="s-ac" />
    </>
  ),
  pentesting: () => (
    <>
      <Shape x={18} y={18} w={364} h={264} />
      <T x={38} y={43} size={10} color="f-rose">SECURITY / REVIEW</T>
      <T x={362} y={43} size={8} color="f-mu" anchor="end">DEFINED SCOPE　CLEAR REPORT</T>
      <Rule d="M32 55H368" />
      <T x={38} y={93} size={20}>Know where you</T>
      <T x={38} y={117} size={20}>stand.</T>
      <T x={38} y={144} size={9} color="f-mu">A careful, authorized security review.</T>
      <T x={38} y={185} size={8} color="f-cream">SCOPE FIRST</T>
      <CopyLines x={38} y={197} widths={[112, 90, 104]} />
      <path d="M276 74l62 22v47c0 44-27 70-62 88-35-18-62-44-62-88V96z" className="f-rose s-cream" />
      <path d="M238 137l25 24 52-57" className="s-cream" />
      <circle cx={338} cy={221} r={21} className="f-panel s-cream" />
      <path d="M338 208v26m-13-13h26" className="s-cream" />
      <T x={274} y={258} size={8} color="f-mu" anchor="middle">TESTED WITH PERMISSION</T>
    </>
  ),
  "security-scan": () => (
    <>
      <Shape x={18} y={18} w={364} h={264} />
      <T x={38} y={43} size={10} color="f-rose">SITE HEALTH / CHECK</T>
      <T x={362} y={43} size={8} color="f-mu" anchor="end">A CLEARER PICTURE</T>
      <Rule d="M32 55H368" />
      <T x={38} y={94} size={20}>The small gaps</T>
      <T x={38} y={118} size={20}>matter too.</T>
      <T x={38} y={145} size={9} color="f-mu">A readable report, with fixes in order.</T>
      <Shape x={38} y={165} w={195} h={88} fill="f-bg" />
      <T x={52} y={185} size={8} color="f-mu">CHECKLIST / WEBSITE</T>
      <circle cx={56} cy={202} r={5} className="f-sage" />
      <path d="M53 202l2 2 4-5" className="s-bg" />
      <T x={68} y={205} size={8}>Secure connection</T>
      <circle cx={56} cy={222} r={5} className="f-sage" />
      <path d="M53 222l2 2 4-5" className="s-bg" />
      <T x={68} y={225} size={8}>Site headers</T>
      <circle cx={56} cy={242} r={5} className="f-gold" />
      <T x={68} y={245} size={8}>Review recommended</T>
      <g className="a-lift" style={delay(140)}>
        <circle cx={292} cy={166} r={49} className="f-panel s-cream" />
        <circle cx={292} cy={166} r={29} className="f-bg s-rose" />
        <path d="M327 203l34 34" className="s-cream" />
        <path d="M275 167l11 11 23-27" className="s-ac" />
      </g>
      <T x={291} y={245} size={8} color="f-mu" anchor="middle">PRIORITIZED FINDINGS</T>
    </>
  ),
  recon: () => (
    <>
      <Shape x={18} y={18} w={364} h={264} />
      <T x={38} y={43} size={10} color="f-sky">EXPOSURE / OVERVIEW</T>
      <T x={362} y={43} size={8} color="f-mu" anchor="end">PUBLIC-FACING INVENTORY</T>
      <Rule d="M32 55H368" />
      <T x={38} y={93} size={20}>See the whole</T>
      <T x={38} y={117} size={20}>surface first.</T>
      <T x={38} y={144} size={9} color="f-mu">A high-level view of what is visible.</T>
      <T x={38} y={185} size={8} color="f-cream">AUTHORIZED SCOPE</T>
      <T x={38} y={207} size={11}>example.org</T>
      <Rule d="M38 218H154" color="s-ac" />
      <T x={38} y={240} size={8} color="f-mu">Inventory · ownership · context</T>
      <circle cx={278} cy={160} r={68} className="f-bg s-mu" />
      <ellipse cx={278} cy={160} rx={31} ry={68} className="s-faint" />
      <path d="M210 160h136m-123-34q55 23 110 0m-110 68q55-23 110 0" className="s-faint" />
      <path d="M234 121l14 3 3 13-13 8-8-9zm56 38 14-8 12 9-3 15-17 4-8-10zm-28 37 12-6 10 9-4 13-15 2-7-8z" className="f-sage" />
      <circle cx={236} cy={133} r={5} className="f-ac" />
      <circle cx={306} cy={160} r={5} className="f-ac" />
      <circle cx={283} cy={202} r={5} className="f-ac" />
      <path d="M236 133l42 27 28 0m-28 0 5 42" className="s-cream" />
      <T x={278} y={256} size={8} color="f-mu" anchor="middle">MAP THE EXPOSURE</T>
    </>
  ),
  "python-development": () => (
    <>
      <Shape x={18} y={18} w={364} h={264} />
      <T x={38} y={43} size={10} color="f-sky">PYTHON / SOFTWARE</T>
      <T x={362} y={43} size={8} color="f-mu" anchor="end">TOOLS THAT FIT THE WORK</T>
      <Rule d="M32 55H368" />
      <T x={38} y={93} size={20}>From tedious</T>
      <T x={38} y={117} size={20}>to done.</T>
      <T x={38} y={144} size={9} color="f-mu">Small tools for real, repetitive work.</T>
      <Shape x={38} y={167} w={157} h={86} fill="f-bg" />
      <T x={51} y={188} size={8} color="f-sky">$ python tidy_data.py</T>
      <T x={51} y={208} size={8} color="f-mu">Reading 12 spreadsheets…</T>
      <T x={51} y={227} size={8} color="f-sage">1,204 rows ready</T>
      <T x={51} y={244} size={8} color="f-cream">report.csv saved</T>
      <g className="a-lift" style={delay(100)}>
        <path d="M263 77c-28 0-38 17-38 42v17h58v-7c0-11 8-19 20-19h32V96c0-14-12-19-26-19z" className="f-sky" />
        <circle cx={244} cy={97} r={4} className="f-bg" />
        <path d="M338 96v28h-33c-12 0-20 8-20 20v17h56c15 0 24-11 24-26v-23c0-9-8-16-17-16z" className="f-gold" />
        <circle cx={346} cy={139} r={4} className="f-bg" />
        <path d="M253 139v27m52-27v27" className="s-cream" />
        <path d="M241 172h77" className="s-faint" />
      </g>
      <T x={292} y={208} size={8} color="f-mu" anchor="middle">MADE TO FIT</T>
      <T x={292} y={225} size={11} anchor="middle">Your workflow.</T>
    </>
  ),
  automation: () => (
    <>
      <Shape x={18} y={18} w={364} h={264} />
      <T x={38} y={43} size={10} color="f-gold">AUTOMATION / FLOW</T>
      <T x={362} y={43} size={8} color="f-mu" anchor="end">LESS BUSYWORK</T>
      <Rule d="M32 55H368" />
      <T x={38} y={93} size={20}>Let the handoff</T>
      <T x={38} y={117} size={20}>happen for you.</T>
      <T x={38} y={144} size={9} color="f-mu">Orders in. Updates out. Nothing forgotten.</T>
      <Shape x={38} y={177} w={80} h={54} fill="f-bg" />
      <T x={78} y={198} size={8} color="f-cream" anchor="middle">NEW ORDER</T>
      <path d="M78 205v14m-5-5 5 5 5-5" className="s-gold" />
      <path d="M120 204h35m-7-6 7 6-7 6m91 0h29m-7-6 7 6-7 6" className="s-mu" />
      <g className="a-lift" style={delay(100)}>
        <circle cx={193} cy={204} r={37} className="f-coffee-2 s-cream" />
        <circle cx={193} cy={204} r={14} className="f-bg s-cream" />
        <path d="M193 158v12m0 68v12m-46-46h12m68 0h12m-79-33 9 9m48 48 9 9m0-66-9 9m-48 48-9 9" className="s-cream" />
        <path d="M193 178v26l17 10" className="s-gold" />
      </g>
      <Shape x={278} y={177} w={84} h={54} fill="f-bg" />
      <T x={320} y={198} size={8} color="f-cream" anchor="middle">INVOICE SENT</T>
      <path d="M307 211h27m-23 6h19" className="s-mu" />
      <T x={199} y={260} size={8} color="f-mu" anchor="middle">A SMALL SYSTEM, RUNNING IN THE BACKGROUND</T>
    </>
  ),
  "agentic-ai-development": () => (
    <>
      <Shape x={18} y={18} w={364} h={264} />
      <T x={38} y={43} size={10} color="f-sky">AI / WORKFLOW</T>
      <T x={362} y={43} size={8} color="f-mu" anchor="end">TOOLS WITH GUARDRAILS</T>
      <Rule d="M32 55H368" />
      <T x={38} y={93} size={20}>An assistant that</T>
      <T x={38} y={117} size={20}>gets work done.</T>
      <T x={38} y={144} size={9} color="f-mu">Useful steps, with a person in control.</T>
      <Shape x={38} y={171} w={130} h={57} fill="f-bg" />
      <T x={51} y={190} size={8} color="f-mu">REQUEST</T>
      <T x={51} y={209} size={10}>Prepare a refund</T>
      <circle cx={205} cy={199} r={30} className="f-sky s-cream" />
      <path d="M191 197h28m-21-9h14m-14 21h14" className="s-bg" />
      <circle cx={191} cy={185} r={3} className="f-ac" />
      <circle cx={219} cy={185} r={3} className="f-ac" />
      <path d="M169 199h6m60 0h10" className="s-cream" />
      <Shape x={253} y={165} w={108} h={38} fill="f-panel" />
      <T x={266} y={181} size={8} color="f-cream">CHECK DETAILS</T>
      <T x={266} y={194} size={8} color="f-mu">Read-only step</T>
      <Shape x={253} y={212} w={108} h={38} fill="f-sage" stroke="s-sage" />
      <T x={266} y={229} size={8} color="f-on">HUMAN APPROVAL</T>
      <T x={266} y={242} size={8} color="f-on">Before action</T>
      <path d="M235 199h8v32h8" className="s-cream" />
      <path d="M283 262h53m-8-6 8 6-8 6" className="s-ac" />
    </>
  ),
  "python-teaching": () => (
    <>
      <Shape x={18} y={18} w={364} h={264} />
      <T x={38} y={43} size={10} color="f-gold">PYTHON / LEARNING</T>
      <T x={362} y={43} size={8} color="f-mu" anchor="end">ONE IDEA AT A TIME</T>
      <Rule d="M32 55H368" />
      <T x={38} y={92} size={20}>Learn by making</T>
      <T x={38} y={116} size={20}>it work.</T>
      <T x={38} y={143} size={9} color="f-mu">A patient guide, a small win each lesson.</T>
      <Shape x={38} y={165} w={156} h={91} fill="f-bg" />
      <T x={51} y={184} size={8} color="f-mu">lesson_03.py</T>
      <T x={51} y={205} size={9} color="f-sky">for name in students:</T>
      <T x={62} y={221} size={9} color="f-cream">print("Hello", name)</T>
      <Rule d="M51 230H181" />
      <T x={51} y={246} size={8} color="f-sage">Hello, Sara!</T>
      <g className="a-lift" style={delay(140)}>
        <path d="M238 108q36-15 70 0v126q-34-15-70 0z" className="f-cream s-cream" />
        <path d="M308 108q36-15 70 0v126q-34-15-70 0z" className="f-paper s-cream" />
        <path d="M308 108v126m-54-101 36-9m-36 25 36-9m-36 26 36-9m37-33 35-9m-35 25 35-9m-35 26 35-9" className="s-coffee-2" />
        <path d="M266 189l9 9 16-21m38 12 9 9 16-21" className="s-sage" />
      </g>
      <T x={306} y={259} size={8} color="f-mu" anchor="middle">NOTES · EXAMPLES · PRACTICE</T>
    </>
  ),
};
