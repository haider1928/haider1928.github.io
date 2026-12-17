import { Plus, Save } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase";
import { money } from "@/lib/price";
import { saveProductPackage, type ListedPackage } from "@/lib/package.functions";
import type { PackageServiceSelection } from "@/lib/types";

type PackageDraft = Omit<ListedPackage, "id" | "final_price_usd" | "included_services"> & {
  included_services_text: string;
};

const field =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary";
const textArea =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary";

function listText(value: string) {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

function selectionLines(selections: PackageServiceSelection[]) {
  return selections.map((item) => `${item.service_slug}|${item.package_name}`).join("\n");
}

const newPackage = (): PackageDraft => ({
  slug: "",
  name: "",
  tagline: "",
  included_services_text: "",
  base_price_usd: 0,
  discount_percent: 0,
  included: [],
  excluded: [],
  delivery_time: "",
  active: true,
  sort_order: 0,
});

export function PackageCatalogManager() {
  const sb = getSupabase()!;
  const save = saveProductPackage;
  const [rows, setRows] = useState<ListedPackage[]>([]);
  const [draft, setDraft] = useState<PackageDraft>(newPackage());
  const [selectedSlug, setSelectedSlug] = useState("");
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isNew, setIsNew] = useState(false);

  const selected = useMemo(
    () => rows.find((row) => row.slug === selectedSlug),
    [rows, selectedSlug],
  );

  const load = useCallback(async () => {
    setLoading(true);
    const [{ data: sessionData, error: sessionError }, { data, error }] = await Promise.all([
      sb.auth.getSession(),
      sb
        .from("packages")
        .select(
          "id,slug,name,tagline,included_services,base_price_usd,discount_percent,final_price_usd,included,excluded,delivery_time,active,sort_order",
        )
        .order("sort_order"),
    ]);
    if (sessionError) toast.error(`Could not read the admin session: ${sessionError.message}`);
    else setToken(sessionData.session?.access_token ?? "");
    if (error) toast.error(`Could not load packages: ${error.message}`);
    else {
      const packages = ((data ?? []) as ListedPackage[]).map((row) => ({
        ...row,
        base_price_usd: Number(row.base_price_usd),
        discount_percent: Number(row.discount_percent),
        final_price_usd: Number(row.final_price_usd),
      }));
      setRows(packages);
      setSelectedSlug((current) => current || packages[0]?.slug || "");
    }
    setLoading(false);
  }, [sb]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (isNew) setDraft(newPackage());
    else if (selected) {
      const { id: _id, final_price_usd: _finalPrice, included_services, ...rest } = selected;
      setDraft({
        ...rest,
        included_services_text: selectionLines(included_services),
        included: [...selected.included],
        excluded: [...selected.excluded],
      });
    }
  }, [isNew, selected]);

  const update = <K extends keyof PackageDraft>(key: K, value: PackageDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const saveDraft = async () => {
    if (!token) {
      toast.error("Your admin session is missing. Sign in again before saving.");
      return;
    }
    const included_services = draft.included_services_text
      .split("\n")
      .map((line) => {
        const [service_slug, ...packageName] = line.split("|");
        return {
          service_slug: service_slug?.trim() ?? "",
          package_name: packageName.join("|").trim(),
        };
      })
      .filter((selection) => selection.service_slug && selection.package_name);
    if (!draft.name.trim() || !draft.slug.trim() || !included_services.length) {
      toast.error("Add a package name, slug, and at least one priced service selection.");
      return;
    }

    setSaving(true);
    try {
      const saved = await save({
        data: {
          token,
          slug: draft.slug,
          name: draft.name,
          tagline: draft.tagline,
          included_services,
          discount_percent: Number(draft.discount_percent),
          included: draft.included,
          excluded: draft.excluded,
          delivery_time: draft.delivery_time,
          active: draft.active,
          sort_order: Number(draft.sort_order),
        },
      });
      toast.success(`Saved. Computed package price: ${money(saved.final_price_usd)}.`);
      setIsNew(false);
      setSelectedSlug(saved.slug);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The package could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(15rem,0.75fr)_minmax(0,1.8fr)]">
      <aside>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Packages</h2>
          <button
            type="button"
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground"
            onClick={() => {
              setIsNew(true);
              setSelectedSlug("");
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Add package
          </button>
        </div>
        {loading ? (
          <p className="mt-3 text-sm text-muted-foreground">Loading packages…</p>
        ) : (
          <ul className="surface mt-3 divide-y divide-border">
            {rows.map((row) => (
              <li key={row.slug}>
                <button
                  type="button"
                  onClick={() => {
                    setIsNew(false);
                    setSelectedSlug(row.slug);
                  }}
                  className={`flex w-full items-center justify-between gap-3 p-3 text-left text-sm hover:bg-secondary/60 ${row.slug === selectedSlug && !isNew ? "bg-secondary" : ""}`}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{row.name}</span>
                    <span className="block text-xs text-muted-foreground">{row.slug}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {row.active ? "Live" : "Hidden"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      <section className="surface grid content-start gap-4 p-5 md:p-6">
        <div>
          <h2 className="text-xl font-semibold">{isNew ? "New package" : draft.name}</h2>
          {!isNew && selected && (
            <p className="mt-1 text-sm text-muted-foreground">
              Server-computed price: {money(selected.final_price_usd)} USD
            </p>
          )}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-1.5 text-sm">
            Name
            <input
              className={field}
              maxLength={100}
              value={draft.name}
              onChange={(e) => update("name", e.target.value)}
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            Slug
            <input
              className={field}
              maxLength={80}
              value={draft.slug}
              onChange={(e) => update("slug", e.target.value)}
            />
          </label>
        </div>
        <label className="grid gap-1.5 text-sm">
          Tagline
          <input
            className={field}
            maxLength={240}
            value={draft.tagline}
            onChange={(e) => update("tagline", e.target.value)}
          />
        </label>
        <label className="grid gap-1.5 text-sm">
          Included service packages (one `service-slug|Package name` per line)
          <textarea
            rows={3}
            className={textArea}
            value={draft.included_services_text}
            onChange={(e) => update("included_services_text", e.target.value)}
          />
        </label>
        <p className="text-xs text-muted-foreground">
          Base price is calculated from the selected catalog package prices on the server. It cannot
          be set from this form.
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-1.5 text-sm">
            Discount percent
            <input
              className={field}
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={draft.discount_percent}
              onChange={(e) => update("discount_percent", Number(e.target.value))}
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            Delivery time
            <input
              className={field}
              maxLength={120}
              value={draft.delivery_time}
              onChange={(e) => update("delivery_time", e.target.value)}
            />
          </label>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-1.5 text-sm">
            What is included (one item per line)
            <textarea
              rows={5}
              className={textArea}
              value={draft.included.join("\n")}
              onChange={(e) => update("included", listText(e.target.value))}
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            What is not included (one item per line)
            <textarea
              rows={5}
              className={textArea}
              value={draft.excluded.join("\n")}
              onChange={(e) => update("excluded", listText(e.target.value))}
            />
          </label>
        </div>
        <label className="grid gap-1.5 text-sm">
          Display order
          <input
            className={field}
            type="number"
            min="0"
            step="1"
            value={draft.sort_order}
            onChange={(e) => update("sort_order", Number(e.target.value))}
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={draft.active}
            onChange={(e) => update("active", e.target.checked)}
          />
          Active on the packages page
        </label>
        <button
          type="button"
          disabled={saving}
          onClick={() => void saveDraft()}
          className="inline-flex h-10 w-fit items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
        >
          <Save className="h-4 w-4" aria-hidden="true" />
          {saving ? "Saving…" : "Save package"}
        </button>
      </section>
    </div>
  );
}
