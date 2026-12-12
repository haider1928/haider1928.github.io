import { ImageUp, Plus, Save, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { toast } from "sonner";
import { ART } from "@/components/site/service-art/art";
import type { Category, ServicePackage } from "@/lib/types";
import { getSupabase } from "@/lib/supabase";
import { validateSvg } from "@/lib/svg";

type AdminPackage = ServicePackage & { id?: string; published?: boolean };
type ServiceRow = {
  id: string;
  slug: string;
  category_slug: string;
  name: string;
  tagline: string;
  summary: string;
  description: string;
  icon: string;
  includes: string[];
  audience: string[];
  fiverr_url: string | null;
  featured: boolean;
  sort_order: number;
  published: boolean;
  thumbnail_url: string | null;
  service_packages: AdminPackage[];
};
type ServiceDraft = Omit<ServiceRow, "id" | "service_packages" | "includes" | "audience"> & {
  includes: string;
  audience: string;
};
type CategoryRow = Category & { published: boolean };
type CategoryDraft = CategoryRow;
type Asset = { name: string; url: string };

const field =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary";
const textArea =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary";
const currencies = ["USD", "CAD", "EUR"] as const;
const bucket = "service-artwork";
const artworkStyles = `
.art{font-family:"Instrument Sans",system-ui,sans-serif;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.art text{stroke:none}.art .f-fg{fill:#f1f3f8}.art .f-mu{fill:#9ea5b2}
.art .f-ac,.art .f-lime{fill:#c0f447}.art .f-on{fill:#0b0f18}
.art .f-bg{fill:#090b10}.art .f-panel{fill:#12151b}
.art .s-fg{stroke:#f1f3f8}.art .s-mu{stroke:#626d7a}.art .s-faint{stroke:#3a424c}
.art .s-ac{stroke:#c0f447}.art .s-bg{stroke:#090b10}
.art .f-cream{fill:#ead9b8}.art .f-coffee{fill:#68422d}.art .f-coffee-2{fill:#9a5d38}
.art .f-crema{fill:#c9944f}.art .f-paper{fill:#e7ded0}.art .f-tomato{fill:#c8664a}
.art .f-sage{fill:#8fa37c}.art .f-skin{fill:#d8a281}.art .f-rose{fill:#d77f85}
.art .f-gold{fill:#d9ad54}.art .f-sky{fill:#89aeca}.art .f-pasta{fill:#e7b85b}
.art .s-cream{stroke:#ead9b8}.art .s-coffee{stroke:#68422d}.art .s-coffee-2{stroke:#9a5d38}
.art .s-crema{stroke:#c9944f}.art .s-sage{stroke:#8fa37c}.art .s-rose{stroke:#d77f85}
.art .s-gold{stroke:#d9ad54}.art .s-pasta{stroke:#9b6530}
.art .a-pop,.art .a-in,.art .a-draw{opacity:1}
.art .a-out{opacity:0}.art .a-draw{stroke-dasharray:none;stroke-dashoffset:0}
.art .a-lift{transform:translateY(-8px)}.art .a-grow{transform:scaleX(1)}
`;

const emptyService = (category_slug: string): ServiceDraft => ({
  slug: "",
  category_slug,
  name: "",
  tagline: "",
  summary: "",
  description: "",
  icon: "code",
  includes: "",
  audience: "",
  fiverr_url: "https://www.fiverr.com/haidermohsinn",
  featured: false,
  sort_order: 0,
  published: true,
  thumbnail_url: null,
});

const emptyPackage = (sort_order: number): AdminPackage => ({
  name: "",
  description: "",
  price_label: "Custom quote",
  price_amount: null,
  price_max: null,
  currency: "USD",
  delivery: "",
  features: [],
  sort_order,
  published: true,
});

function listText(value: string) {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function ServiceCatalogManager() {
  const sb = getSupabase()!;
  const [services, setServices] = useState<ServiceRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [isNew, setIsNew] = useState(false);
  const [draft, setDraft] = useState<ServiceDraft>(emptyService(""));
  const [packages, setPackages] = useState<AdminPackage[]>([]);
  const [removedPackages, setRemovedPackages] = useState<string[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [seedingArt, setSeedingArt] = useState(false);
  const [categoryDraft, setCategoryDraft] = useState<CategoryDraft | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [serviceResult, categoryResult, assetResult] = await Promise.all([
      sb
        .from("services")
        .select(
          "id,slug,category_slug,name,tagline,summary,description,icon,includes,audience,fiverr_url,featured,sort_order,published,thumbnail_url,service_packages(id,name,description,price_label,price_amount,price_max,currency,delivery,features,sort_order,published)",
        )
        .order("sort_order"),
      sb
        .from("categories")
        .select("slug,name,description,icon,sort_order,published")
        .order("sort_order"),
      sb.storage
        .from(bucket)
        .list("", { limit: 100, sortBy: { column: "created_at", order: "desc" } }),
    ]);
    if (serviceResult.error) toast.error(`Could not load services: ${serviceResult.error.message}`);
    else {
      const rows = (serviceResult.data ?? []) as ServiceRow[];
      setServices(rows);
      setSelectedId((current) => current || rows[0]?.id || "");
    }
    if (categoryResult.error)
      toast.error(`Could not load categories: ${categoryResult.error.message}`);
    else setCategories((categoryResult.data ?? []) as CategoryRow[]);
    if (assetResult.error) toast.error(`Could not load SVG assets: ${assetResult.error.message}`);
    else {
      setAssets(
        (assetResult.data ?? [])
          .filter((asset) => asset.name.toLowerCase().endsWith(".svg"))
          .map((asset) => ({
            name: asset.name,
            url: sb.storage.from(bucket).getPublicUrl(asset.name).data.publicUrl,
          })),
      );
    }
    setLoading(false);
  }, [sb]);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = useMemo(
    () => services.find((service) => service.id === selectedId),
    [services, selectedId],
  );

  useEffect(() => {
    if (isNew) {
      setDraft(emptyService(categories[0]?.slug ?? ""));
      setPackages([emptyPackage(1)]);
      setRemovedPackages([]);
    } else if (selected) {
      const { id: _id, service_packages, ...service } = selected;
      setDraft({
        ...service,
        includes: service.includes.join("\n"),
        audience: service.audience.join("\n"),
      });
      setPackages(
        service_packages.map((item) => ({ ...item })).sort((a, b) => a.sort_order - b.sort_order),
      );
      setRemovedPackages([]);
    }
  }, [categories, isNew, selected]);

  const updateDraft = <K extends keyof ServiceDraft>(key: K, value: ServiceDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const saveCategory = async () => {
    if (!categoryDraft?.name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(categoryDraft.slug)) {
      toast.error("Add a category name and a lowercase, hyphenated slug.");
      return;
    }
    const { error } = await sb.from("categories").upsert(categoryDraft, { onConflict: "slug" });
    if (error) {
      toast.error(`Could not save category: ${error.message}`);
      return;
    }
    toast.success("Category saved.");
    setCategoryDraft(null);
    await load();
  };

  const saveService = async () => {
    if (!draft.name.trim() || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(draft.slug)) {
      toast.error("Add a service name and a lowercase, hyphenated slug.");
      return;
    }
    if (!draft.category_slug) {
      toast.error("Choose a category before saving.");
      return;
    }
    for (const item of packages) {
      const min = item.price_amount == null ? null : Number(item.price_amount);
      const max = item.price_max == null ? null : Number(item.price_max);
      if (!item.name.trim() || (min != null && (!Number.isFinite(min) || min <= 0))) {
        toast.error("Each package needs a name and a valid minimum price.");
        return;
      }
      if (max != null && (!Number.isFinite(max) || max < (min ?? 0))) {
        toast.error(`The high estimate for ${item.name} must be at least its low estimate.`);
        return;
      }
      if ((min == null) !== (max == null)) {
        toast.error(
          `Enter both ends of the ${item.name} range, or leave both blank for a custom quote.`,
        );
        return;
      }
    }

    setSaving(true);
    const serviceValues = {
      ...draft,
      name: draft.name.trim(),
      tagline: draft.tagline.trim(),
      summary: draft.summary.trim(),
      description: draft.description.trim(),
      includes: listText(draft.includes),
      audience: listText(draft.audience),
    };
    const serviceResult = isNew
      ? await sb.from("services").insert(serviceValues).select("id").single()
      : await sb.from("services").update(serviceValues).eq("id", selectedId).select("id").single();
    if (serviceResult.error) {
      toast.error(`Could not save service: ${serviceResult.error.message}`);
      setSaving(false);
      return;
    }
    const serviceId = serviceResult.data.id as string;
    for (const item of packages) {
      const values = {
        service_id: serviceId,
        name: item.name.trim(),
        description: item.description.trim(),
        price_label: item.price_amount == null ? "Custom quote" : "Indicative range",
        price_amount: item.price_amount == null ? null : Number(item.price_amount),
        price_max: item.price_max == null ? null : Number(item.price_max),
        currency: item.currency,
        delivery: item.delivery.trim(),
        features: item.features,
        sort_order: item.sort_order,
      };
      const result = item.id
        ? await sb
            .from("service_packages")
            .update(values)
            .eq("id", item.id)
            .eq("service_id", serviceId)
        : await sb.from("service_packages").insert(values);
      if (result.error) {
        toast.error(`Service saved, but package "${item.name}" was not: ${result.error.message}`);
        setSaving(false);
        await load();
        return;
      }
    }
    if (removedPackages.length) {
      const { error } = await sb
        .from("service_packages")
        .delete()
        .in("id", removedPackages)
        .eq("service_id", serviceId);
      if (error) {
        toast.error(`Service saved, but a package could not be removed: ${error.message}`);
        setSaving(false);
        await load();
        return;
      }
    }
    toast.success("Service and pricing saved.");
    setIsNew(false);
    setSelectedId(serviceId);
    setSaving(false);
    await load();
  };

  const uploadArtwork = async (file: File) => {
    setUploading(true);
    try {
      if (!file.name.toLowerCase().endsWith(".svg") || file.size > 1_000_000)
        throw new Error("Choose an SVG file smaller than 1 MB.");
      const source = await file.text();
      validateSvg(source);
      const slug = (draft.slug || "service").toLowerCase().replace(/[^a-z0-9-]+/g, "-");
      const path = `${slug}-${crypto.randomUUID()}.svg`;
      const { error } = await sb.storage.from(bucket).upload(path, file, {
        contentType: "image/svg+xml",
        cacheControl: "31536000",
        upsert: false,
      });
      if (error) throw error;
      const url = sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
      updateDraft("thumbnail_url", url);
      setAssets((current) => [{ name: path, url }, ...current]);
      toast.success("SVG uploaded to Supabase Storage. Save the service to publish it.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The SVG could not be uploaded.");
    } finally {
      setUploading(false);
    }
  };

  const uploadBuiltInArtwork = async () => {
    const candidates = services.filter((service) => !service.thumbnail_url && ART[service.slug]);
    if (!candidates.length) {
      toast.info("Every service already has an assigned thumbnail.");
      return;
    }
    if (
      !window.confirm(
        `Upload and attach ${candidates.length} built-in SVG illustrations to Supabase Storage? Existing thumbnails will be left unchanged.`,
      )
    )
      return;
    setSeedingArt(true);
    for (const service of candidates) {
      const draw = ART[service.slug];
      if (!draw) continue;
      try {
        const svg = renderToStaticMarkup(
          createElement(
            "svg",
            { xmlns: "http://www.w3.org/2000/svg", viewBox: "0 0 400 300", className: "art" },
            createElement("style", null, artworkStyles),
            createElement(draw),
          ),
        );
        validateSvg(svg);
        const file = new File([svg], `${service.slug}.svg`, { type: "image/svg+xml" });
        const path = `${service.slug}-${crypto.randomUUID()}.svg`;
        const { error: uploadError } = await sb.storage.from(bucket).upload(path, file, {
          contentType: "image/svg+xml",
          cacheControl: "31536000",
          upsert: false,
        });
        if (uploadError) throw uploadError;
        const url = sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
        const { error: updateError } = await sb
          .from("services")
          .update({ thumbnail_url: url })
          .eq("id", service.id);
        if (updateError) throw updateError;
      } catch (error) {
        toast.error(
          `Could not install artwork for ${service.name}: ${
            error instanceof Error ? error.message : "Unexpected upload error."
          }`,
        );
        setSeedingArt(false);
        await load();
        return;
      }
    }
    toast.success(`${candidates.length} service illustrations are now stored in Supabase.`);
    setSeedingArt(false);
    await load();
  };

  const packageUpdate = (index: number, patch: Partial<AdminPackage>) =>
    setPackages((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)),
    );

  return (
    <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(15rem,0.75fr)_minmax(0,1.8fr)]">
      <aside className="min-w-0">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Services</h2>
          <button
            type="button"
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground"
            onClick={() => {
              setIsNew(true);
              setSelectedId("");
            }}
          >
            <Plus className="h-4 w-4" /> Add service
          </button>
        </div>
        {loading ? (
          <p className="mt-3 text-sm text-muted-foreground">Loading catalog…</p>
        ) : (
          <ul className="surface mt-3 divide-y divide-border">
            {services.map((service) => (
              <li key={service.id}>
                <button
                  type="button"
                  onClick={() => {
                    setIsNew(false);
                    setSelectedId(service.id);
                  }}
                  className={`flex w-full items-center justify-between gap-3 p-3 text-left text-sm hover:bg-secondary/60 ${service.id === selectedId && !isNew ? "bg-secondary" : ""}`}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{service.name}</span>
                    <span className="block text-xs text-muted-foreground">{service.slug}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {service.published ? "Live" : "Hidden"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <details className="surface mt-5 p-4">
          <summary className="cursor-pointer text-sm font-semibold">Manage categories</summary>
          <div className="mt-3 grid gap-3">
            <select
              className={field}
              aria-label="Choose category to edit"
              value={categoryDraft?.slug ?? ""}
              onChange={(event) => {
                const category = categories.find((item) => item.slug === event.target.value);
                setCategoryDraft(
                  category
                    ? { ...category }
                    : {
                        slug: "",
                        name: "",
                        description: "",
                        icon: "code",
                        sort_order: categories.length,
                        published: true,
                      },
                );
              }}
            >
              <option value="">Choose a category</option>
              {categories.map((category) => (
                <option key={category.slug} value={category.slug}>
                  {category.name}
                </option>
              ))}
              <option value="__new">Add a category</option>
            </select>
            {categoryDraft && (
              <>
                <label className="grid gap-1 text-xs text-muted-foreground">
                  Slug
                  <input
                    className={field}
                    value={categoryDraft.slug}
                    disabled={categories.some((category) => category.slug === categoryDraft.slug)}
                    onChange={(e) => setCategoryDraft({ ...categoryDraft, slug: e.target.value })}
                  />
                </label>
                <label className="grid gap-1 text-xs text-muted-foreground">
                  Name
                  <input
                    className={field}
                    value={categoryDraft.name}
                    onChange={(e) => setCategoryDraft({ ...categoryDraft, name: e.target.value })}
                  />
                </label>
                <label className="grid gap-1 text-xs text-muted-foreground">
                  Icon key
                  <input
                    className={field}
                    value={categoryDraft.icon}
                    onChange={(e) => setCategoryDraft({ ...categoryDraft, icon: e.target.value })}
                  />
                </label>
                <label className="grid gap-1 text-xs text-muted-foreground">
                  Description
                  <textarea
                    rows={2}
                    className={textArea}
                    value={categoryDraft.description}
                    onChange={(e) =>
                      setCategoryDraft({ ...categoryDraft, description: e.target.value })
                    }
                  />
                </label>
                <label className="grid gap-1 text-xs text-muted-foreground">
                  Display order
                  <input
                    className={field}
                    type="number"
                    value={categoryDraft.sort_order}
                    onChange={(e) =>
                      setCategoryDraft({ ...categoryDraft, sort_order: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={categoryDraft.published}
                    onChange={(e) =>
                      setCategoryDraft({ ...categoryDraft, published: e.target.checked })
                    }
                  />
                  Visible on the site
                </label>
                <button
                  type="button"
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-border px-3 text-sm"
                  onClick={() => void saveCategory()}
                >
                  <Save className="h-4 w-4" /> Save category
                </button>
              </>
            )}
          </div>
        </details>
      </aside>

      <section className="surface min-w-0 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
          <div>
            <h2 className="text-xl font-semibold">
              {isNew ? "New service" : (selected?.name ?? "Edit service")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Service copy, visibility, artwork, and client-facing price estimates.
            </p>
          </div>
          <button
            type="button"
            disabled={saving || loading}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
            onClick={() => void saveService()}
          >
            <Save className="h-4 w-4" /> {saving ? "Saving…" : "Save service"}
          </button>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm">
            Service name
            <input
              className={field}
              value={draft.name}
              onChange={(e) => updateDraft("name", e.target.value)}
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            URL slug
            <input
              className={field}
              value={draft.slug}
              disabled={!isNew}
              onChange={(e) => updateDraft("slug", e.target.value)}
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            Category
            <select
              className={field}
              value={draft.category_slug}
              onChange={(e) => updateDraft("category_slug", e.target.value)}
            >
              <option value="">Choose a category</option>
              {categories.map((category) => (
                <option key={category.slug} value={category.slug}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm">
            Display order
            <input
              className={field}
              type="number"
              value={draft.sort_order}
              onChange={(e) => updateDraft("sort_order", Number(e.target.value))}
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            Icon key
            <input
              className={field}
              value={draft.icon}
              onChange={(e) => updateDraft("icon", e.target.value)}
            />
          </label>
          <label className="grid gap-1.5 text-sm sm:col-span-2">
            Tagline
            <input
              className={field}
              value={draft.tagline}
              onChange={(e) => updateDraft("tagline", e.target.value)}
            />
          </label>
          <label className="grid gap-1.5 text-sm sm:col-span-2">
            Summary
            <textarea
              rows={2}
              className={textArea}
              value={draft.summary}
              onChange={(e) => updateDraft("summary", e.target.value)}
            />
          </label>
          <label className="grid gap-1.5 text-sm sm:col-span-2">
            Description
            <textarea
              rows={4}
              className={textArea}
              value={draft.description}
              onChange={(e) => updateDraft("description", e.target.value)}
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            What's included (one per line)
            <textarea
              rows={4}
              className={textArea}
              value={draft.includes}
              onChange={(e) => updateDraft("includes", e.target.value)}
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            Best for (one per line)
            <textarea
              rows={4}
              className={textArea}
              value={draft.audience}
              onChange={(e) => updateDraft("audience", e.target.value)}
            />
          </label>
        </div>

        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-y border-border py-3 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={draft.published}
              onChange={(e) => updateDraft("published", e.target.checked)}
            />
            Published
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={draft.featured}
              onChange={(e) => updateDraft("featured", e.target.checked)}
            />
            Featured
          </label>
        </div>

        <div className="mt-5 grid gap-3">
          {services.some((service) => !service.thumbnail_url && ART[service.slug]) && (
            <button
              type="button"
              disabled={seedingArt || uploading}
              className="inline-flex min-h-10 w-fit items-center gap-2 rounded-md border border-border px-3 text-sm hover:bg-secondary disabled:opacity-60"
              onClick={() => void uploadBuiltInArtwork()}
            >
              <ImageUp className="h-4 w-4" />
              {seedingArt
                ? "Installing starter illustrations…"
                : "Store starter illustrations in Supabase"}
            </button>
          )}
          <label className="grid gap-1.5 text-sm">
            Service thumbnail
            <select
              className={field}
              value={draft.thumbnail_url ?? ""}
              onChange={(e) => updateDraft("thumbnail_url", e.target.value || null)}
            >
              <option value="">Use built-in illustration</option>
              {draft.thumbnail_url &&
                !assets.some((asset) => asset.url === draft.thumbnail_url) && (
                  <option value={draft.thumbnail_url}>Current image</option>
                )}
              {assets.map((asset) => (
                <option key={asset.name} value={asset.url}>
                  {asset.name}
                </option>
              ))}
            </select>
          </label>
          <label className="inline-flex min-h-10 w-fit cursor-pointer items-center gap-2 rounded-md border border-border px-3 text-sm hover:bg-secondary focus-within:ring-2 focus-within:ring-ring">
            <ImageUp className="h-4 w-4" />
            {uploading ? "Uploading…" : "Upload SVG to Supabase"}
            <input
              className="sr-only"
              type="file"
              accept=".svg,image/svg+xml"
              disabled={uploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void uploadArtwork(file);
                e.currentTarget.value = "";
              }}
            />
          </label>
          <p className="text-xs text-muted-foreground">
            SVG only, up to 1 MB. Scripts, external links, and embedded media are rejected.
          </p>
        </div>

        <div className="mt-7">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-3">
            <div>
              <h3 className="text-lg font-semibold">Packages & estimates</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Prices are editable estimates; confirm exact scope and price with each client.
              </p>
            </div>
            <button
              type="button"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-3 text-sm"
              onClick={() =>
                setPackages((current) => [...current, emptyPackage(current.length + 1)])
              }
            >
              <Plus className="h-4 w-4" /> Add package
            </button>
          </div>
          <div className="mt-4 grid gap-4">
            {packages.map((item, index) => (
              <fieldset
                key={item.id ?? `new-${index}`}
                className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-2"
              >
                <legend className="px-1 text-sm font-medium">
                  {item.name || `Package ${index + 1}`}
                </legend>
                <label className="grid gap-1 text-xs text-muted-foreground">
                  Package name
                  <input
                    className={field}
                    value={item.name}
                    onChange={(e) => packageUpdate(index, { name: e.target.value })}
                  />
                </label>
                <label className="grid gap-1 text-xs text-muted-foreground">
                  Delivery estimate
                  <input
                    className={field}
                    value={item.delivery}
                    onChange={(e) => packageUpdate(index, { delivery: e.target.value })}
                  />
                </label>
                <label className="grid gap-1 text-xs text-muted-foreground">
                  Low estimate
                  <input
                    className={field}
                    type="number"
                    min="0"
                    step="50"
                    value={item.price_amount ?? ""}
                    onChange={(e) =>
                      packageUpdate(index, {
                        price_amount: e.target.value === "" ? null : Number(e.target.value),
                      })
                    }
                  />
                </label>
                <label className="grid gap-1 text-xs text-muted-foreground">
                  High estimate
                  <input
                    className={field}
                    type="number"
                    min="0"
                    step="50"
                    value={item.price_max ?? ""}
                    onChange={(e) =>
                      packageUpdate(index, {
                        price_max: e.target.value === "" ? null : Number(e.target.value),
                      })
                    }
                  />
                </label>
                <label className="grid gap-1 text-xs text-muted-foreground">
                  Currency
                  <select
                    className={field}
                    value={item.currency}
                    onChange={(e) => packageUpdate(index, { currency: e.target.value })}
                  >
                    {currencies.map((currency) => (
                      <option key={currency}>{currency}</option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-xs text-muted-foreground sm:col-span-2">
                  Description
                  <textarea
                    rows={2}
                    className={textArea}
                    value={item.description}
                    onChange={(e) => packageUpdate(index, { description: e.target.value })}
                  />
                </label>
                <label className="grid gap-1 text-xs text-muted-foreground sm:col-span-2">
                  Features (one per line)
                  <textarea
                    rows={3}
                    className={textArea}
                    value={item.features.join("\n")}
                    onChange={(e) => packageUpdate(index, { features: listText(e.target.value) })}
                  />
                </label>
                <label className="grid gap-1 text-xs text-muted-foreground">
                  Package order
                  <input
                    className={field}
                    type="number"
                    value={item.sort_order}
                    onChange={(e) => packageUpdate(index, { sort_order: Number(e.target.value) })}
                  />
                </label>
                <div className="flex items-end justify-end">
                  <button
                    type="button"
                    className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-3 text-sm text-destructive"
                    onClick={() => {
                      if (window.confirm(`Remove the "${item.name || "new"}" package?`)) {
                        if (item.id) setRemovedPackages((current) => [...current, item.id!]);
                        setPackages((current) =>
                          current.filter((_, itemIndex) => itemIndex !== index),
                        );
                      }
                    }}
                  >
                    <Trash2 className="h-4 w-4" /> Remove package
                  </button>
                </div>
              </fieldset>
            ))}
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            disabled={saving || loading}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
            onClick={() => void saveService()}
          >
            <Save className="h-4 w-4" /> {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </section>
    </div>
  );
}
