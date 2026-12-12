import type { Service, ServicePackage } from "./types";

export const money = (amount: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);

export const packagePrice = (p: ServicePackage) =>
  p.price_amount != null
    ? p.price_max != null
      ? `${money(Number(p.price_amount), p.currency)}–${money(Number(p.price_max), p.currency)}`
      : money(Number(p.price_amount), p.currency)
    : p.price_label;

/** Shows the minimum indicative range on a service card. */
export function fromPrice(service: Pick<Service, "packages">) {
  const priced = service.packages.filter((p) => p.price_amount != null);
  if (!priced.length) return service.packages[0]?.price_label ?? "Custom quote";
  const low = priced.reduce((a, b) => (Number(b.price_amount) < Number(a.price_amount) ? b : a));
  return `from ${money(Number(low.price_amount), low.currency)}`;
}
