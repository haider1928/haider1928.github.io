import { createElement, useEffect, useMemo, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useQuery } from "@tanstack/react-query";
import { ImageUp, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import {
  REPO_THUMBNAIL_NAMES,
  RepoThumbnail,
  RepoThumbnailSvg,
  repoArtworkKey,
} from "@/components/site/RepoThumbnail";
import { contentQuery, githubReposQuery } from "@/lib/content";
import { getSupabase } from "@/lib/supabase";
import { validateSvg } from "@/lib/svg";

type Asset = { name: string; url: string };
const bucket = "service-artwork";
const artworkPrefix = "repo_artwork:";

function repoFileSlug(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function RepoArtworkManager() {
  const sb = getSupabase()!;
  const { data: content } = useQuery(contentQuery);
  const githubUser = content?.settings.github_user || "haider1928";
  const reposQuery = useQuery(githubReposQuery(githubUser));
  const [artwork, setArtwork] = useState<Record<string, string>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState("");
  const [uploading, setUploading] = useState("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [assetResult, settingsResult] = await Promise.all([
          sb.storage
            .from(bucket)
            .list("", { limit: 100, sortBy: { column: "created_at", order: "desc" } }),
          sb.from("site_settings").select("key,value").like("key", `${artworkPrefix}%`),
        ]);
        if (!active) return;
        if (assetResult.error)
          toast.error(`Could not load SVG assets: ${assetResult.error.message}`);
        else
          setAssets(
            (assetResult.data ?? [])
              .filter((asset) => asset.name.toLowerCase().endsWith(".svg"))
              .map((asset) => ({
                name: asset.name,
                url: sb.storage.from(bucket).getPublicUrl(asset.name).data.publicUrl,
              })),
          );
        if (settingsResult.error)
          toast.error(
            `Could not load repository artwork settings: ${settingsResult.error.message}`,
          );
        else {
          const saved = Object.fromEntries(
            (settingsResult.data ?? []).map((row) => [
              row.key.slice(artworkPrefix.length),
              row.value,
            ]),
          );
          setArtwork(saved);
          setDrafts(saved);
        }
      } catch (error) {
        if (active)
          toast.error(
            `Could not load repository artwork: ${error instanceof Error ? error.message : "Unexpected error."}`,
          );
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [sb]);

  const repos = reposQuery.data ?? [];
  const candidateNames = useMemo(
    () =>
      (reposQuery.data ?? [])
        .map((repo) => repo.name)
        .filter((name) => REPO_THUMBNAIL_NAMES.includes(name) && !drafts[name]),
    [drafts, reposQuery.data],
  );

  const saveArtwork = async (name: string) => {
    setSaving(name);
    const url = drafts[name] ?? "";
    const result = url
      ? await sb.from("site_settings").upsert({ key: repoArtworkKey(name), value: url })
      : await sb.from("site_settings").delete().eq("key", repoArtworkKey(name));
    if (result.error) {
      toast.error(`Could not save artwork for ${name}: ${result.error.message}`);
      setSaving("");
      return;
    }
    setArtwork((current) => {
      const next = { ...current };
      if (url) next[name] = url;
      else delete next[name];
      return next;
    });
    toast.success(`Artwork saved for ${name}.`);
    setSaving("");
  };

  const uploadFile = async (name: string, file?: File) => {
    if (!file) return;
    setUploading(name);
    try {
      if (!file.name.toLowerCase().endsWith(".svg") || file.size > 1_000_000)
        throw new Error("Choose an SVG file smaller than 1 MB.");
      validateSvg(await file.text());
      const path = `repo-${repoFileSlug(name)}-${crypto.randomUUID()}.svg`;
      const { error } = await sb.storage.from(bucket).upload(path, file, {
        contentType: "image/svg+xml",
        cacheControl: "31536000",
        upsert: false,
      });
      if (error) throw error;
      const url = sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
      setAssets((current) => [{ name: path, url }, ...current]);
      setDrafts((current) => ({ ...current, [name]: url }));
      toast.success(`SVG uploaded. Save ${name} to publish the change.`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : `The SVG for ${name} could not be uploaded.`,
      );
    } finally {
      setUploading("");
    }
  };

  const uploadBuiltInArtwork = async () => {
    if (!candidateNames.length) {
      toast.info("Every matching GitHub repository already has uploaded artwork.");
      return;
    }
    if (
      !window.confirm(
        `Upload the built-in diagrams for ${candidateNames.length} repositories to Supabase Storage?`,
      )
    )
      return;
    setUploading("built-in");
    for (const name of candidateNames) {
      try {
        const svg = renderToStaticMarkup(createElement(RepoThumbnailSvg, { name }));
        validateSvg(svg);
        const path = `repo-${repoFileSlug(name)}-${crypto.randomUUID()}.svg`;
        const file = new File([svg], `${repoFileSlug(name)}.svg`, { type: "image/svg+xml" });
        const { error: uploadError } = await sb.storage.from(bucket).upload(path, file, {
          contentType: "image/svg+xml",
          cacheControl: "31536000",
          upsert: false,
        });
        if (uploadError) throw uploadError;
        const url = sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
        const { error: saveError } = await sb
          .from("site_settings")
          .upsert({ key: repoArtworkKey(name), value: url });
        if (saveError) throw saveError;
        setArtwork((current) => ({ ...current, [name]: url }));
        setDrafts((current) => ({ ...current, [name]: url }));
        setAssets((current) => [{ name: path, url }, ...current]);
      } catch (error) {
        toast.error(
          `Could not store artwork for ${name}: ${error instanceof Error ? error.message : "Unexpected upload error."}`,
        );
        setUploading("");
        return;
      }
    }
    toast.success(`${candidateNames.length} repository diagrams are now stored in Supabase.`);
    setUploading("");
  };

  return (
    <section className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <h2 className="text-xl font-semibold">GitHub repository artwork</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Choose a saved SVG or upload a replacement. Changes are published to the Projects page
            after saving.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void uploadBuiltInArtwork()}
          disabled={loading || uploading !== "" || candidateNames.length === 0}
          className="inline-flex h-10 items-center gap-2 rounded-md border border-border px-3 text-sm disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
        >
          {uploading === "built-in" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ImageUp className="h-4 w-4" />
          )}
          Upload built-in diagrams
        </button>
      </div>

      {reposQuery.isLoading || loading ? (
        <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading repositories and artwork…
        </div>
      ) : reposQuery.isError ? (
        <p className="py-8 text-sm text-destructive">
          GitHub repositories could not be loaded: {reposQuery.error.message}
        </p>
      ) : repos.length === 0 ? (
        <p className="py-8 text-sm text-muted-foreground">
          No public repositories were found for {githubUser}.
        </p>
      ) : (
        <div className="divide-y divide-border">
          {repos.map((repo) => {
            const value = drafts[repo.name] ?? "";
            const selectedAsset = assets.find((asset) => asset.url === value);
            return (
              <div key={repo.name} className="grid gap-4 py-5 sm:grid-cols-[160px_minmax(0,1fr)]">
                <div className="overflow-hidden rounded-md border border-border">
                  <RepoThumbnail name={repo.name} artworkUrl={value || undefined} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-semibold">{repo.name}</h3>
                    <a
                      className="text-sm text-primary underline-offset-4 hover:underline"
                      href={repo.html_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View repository
                    </a>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {repo.description || "No description yet."}
                  </p>
                  <div className="mt-3 flex flex-wrap items-end gap-2">
                    <label className="grid min-w-0 flex-1 gap-1 text-xs font-medium">
                      Artwork for {repo.name}
                      <select
                        className="h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm"
                        value={value}
                        onChange={(event) =>
                          setDrafts((current) => ({ ...current, [repo.name]: event.target.value }))
                        }
                      >
                        <option value="">Use built-in diagram when available</option>
                        {assets.map((asset) => (
                          <option key={asset.name} value={asset.url}>
                            {asset.name}
                          </option>
                        ))}
                        {value && !selectedAsset && <option value={value}>Current artwork</option>}
                      </select>
                    </label>
                    <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border border-border px-3 text-sm">
                      {uploading === repo.name ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ImageUp className="h-4 w-4" />
                      )}
                      Upload SVG
                      <input
                        type="file"
                        accept=".svg,image/svg+xml"
                        className="sr-only"
                        disabled={uploading !== ""}
                        onChange={(event) => {
                          const file = event.currentTarget.files?.[0];
                          void uploadFile(repo.name, file);
                          event.currentTarget.value = "";
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void saveArtwork(repo.name)}
                      disabled={
                        saving !== "" || uploading !== "" || value === (artwork[repo.name] ?? "")
                      }
                      className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
                    >
                      {saving === repo.name ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="h-4 w-4" />
                      )}
                      Save
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
