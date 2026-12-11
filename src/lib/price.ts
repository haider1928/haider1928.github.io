import type { Service, ServicePackage } from "./types";

export const money = (amount: number, currency = "USD") =>
  currency === "USD" ? `$${amount.toLocaleString("en-US")}` : `${currency} ${amount.toLocaleString("en-US")}`;

export const packagePrice = (p: ServicePackage) =>
  p.price_amount != null ? money(Number(p.price_amount), p.currency) : p.price_label;

/** "from $120" for a service card; falls back to the first label when nothing is priced. */
export function fromPrice(service: Pick<Service, "packages">) {
  const priced = service.packages.filter((p) => p.price_amount != null);
  if (!priced.length) return service.packages[0]?.price_label ?? "Custom quote";
  const low = priced.reduce((a, b) => (Number(b.price_amount) < Number(a.price_amount) ? b : a));
  return `from ${packagePrice(low)}`;
}
