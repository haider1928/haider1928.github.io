import {
  Bot,
  CalendarDays,
  Code2,
  Coffee,
  GraduationCap,
  PanelsTopLeft,
  Radar,
  ScanSearch,
  Scissors,
  ShieldCheck,
  ShoppingCart,
  Store,
  Terminal,
  UserRound,
  UtensilsCrossed,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

const serviceIcons: Record<string, LucideIcon> = {
  "coffee-shop-website": Coffee,
  "restaurant-website": UtensilsCrossed,
  "salon-website": Scissors,
  "ecommerce-store": ShoppingCart,
  "portfolio-website": UserRound,
  "booking-website": CalendarDays,
  "landing-page": PanelsTopLeft,
  "business-website": Store,
  "ai-chatbot": Bot,
  "web-development": Code2,
  pentesting: ShieldCheck,
  "security-scan": ScanSearch,
  recon: Radar,
  "python-development": Terminal,
  automation: Workflow,
  "agentic-ai-development": Bot,
  "python-teaching": GraduationCap,
};

function Composition({ slug }: { slug: string }) {
  const Icon = serviceIcons[slug] ?? Code2;
  return (
    <>
      <rect width="320" height="200" fill="var(--art-surface)" />
      <path d="M38 161.5H282.5" stroke="var(--art-line)" strokeWidth="1.5" />
      <circle cx="52" cy="51" r="4" fill="var(--art-accent)" />
      <rect
        x="197"
        y="43"
        width="83"
        height="47"
        rx="12"
        fill="var(--art-panel)"
        stroke="var(--art-line)"
        strokeWidth="1.5"
      />
      <path d="M215 61h47M215 72h32" stroke="var(--art-line)" strokeWidth="2" />
      <circle cx="208" cy="61" r="3" fill="var(--art-accent)" />
      <rect
        x="207"
        y="111"
        width="73"
        height="42"
        rx="12"
        fill="var(--art-panel)"
        stroke="var(--art-line)"
        strokeWidth="1.5"
      />
      <path d="M222 132h20m8 0h15" stroke="var(--art-line)" strokeWidth="2" />
      <circle cx="266" cy="132" r="4" fill="var(--art-accent)" />
      <g color="var(--art-accent)">
        <Icon
          x="62"
          y="62"
          width="74"
          height="74"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <circle cx="163" cy="101" r="3" fill="var(--art-accent)" opacity="0.62" />
      <path d="M145 101h9m18 0h9" stroke="var(--art-line)" strokeWidth="1.5" />
    </>
  );
}

export const ART: Record<string, () => ReactNode> = Object.fromEntries(
  Object.keys(serviceIcons).map((slug) => [slug, () => <Composition slug={slug} />]),
);
