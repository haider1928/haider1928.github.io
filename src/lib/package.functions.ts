import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSupabase } from "./supabase";
import { seedPackages } from "./seed";
import type { ProductPackage } from "./types";

export type ListedPackage = ProductPackage & {
  id?: string;
  final_price_usd: number;
};

const withServerPrice = (item: ProductPackage): ListedPackage => ({
  ...item,
  final_price_usd: Math.round(item.base_price_usd * (100 - item.discount_percent)) / 100,
});

export const listActivePackages = createServerFn({ method: "GET" }).handler(
  async (): Promise<ListedPackage[]> => {
    const sb = getSupabase();
    if (!sb) return seedPackages.map(withServerPrice);

    const { data, error } = await sb
      .from("packages")
      .select(
        "id,slug,name,tagline,included_services,base_price_usd,discount_percent,final_price_usd,included,excluded,delivery_time,active,sort_order",
      )
      .eq("active", true)
      .order("sort_order");
    if (error) {
      console.error("Could not load active packages:", error);
      throw new Error("Packages could not be loaded. Please try again later.");
    }

    return (data ?? []).map((row) => ({
      ...(row as Omit<ListedPackage, "final_price_usd"> & { final_price_usd: number }),
      base_price_usd: Number(row.base_price_usd),
      discount_percent: Number(row.discount_percent),
      final_price_usd: Number(row.final_price_usd),
    }));
  },
);

const packageInput = z.object({
  token: z.string().min(1),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(80),
  name: z.string().trim().min(1).max(100),
  tagline: z.string().trim().max(240),
  included_services: z
    .array(
      z.object({
        service_slug: z
          .string()
          .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
          .max(80),
        package_name: z.string().trim().min(1).max(80),
      }),
    )
    .min(1)
    .max(10),
  discount_percent: z.number().finite().min(0).max(100),
  included: z.array(z.string().trim().min(1).max(240)).max(50),
  excluded: z.array(z.string().trim().min(1).max(240)).max(50),
  delivery_time: z.string().trim().min(1).max(120),
  active: z.boolean(),
  sort_order: z.number().int().min(0).max(10000),
});

export const saveProductPackage = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => packageInput.parse(input))
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin.server");
    const admin = await requireAdmin(data.token);
    const { data: services, error: serviceError } = await admin
      .from("services")
      .select("slug,service_packages(name,price_amount,published)")
      .in("slug", [...new Set(data.included_services.map((selection) => selection.service_slug))])
      .eq("published", true);
    if (serviceError || !services) {
      console.error("Could not validate package service prices:", serviceError);
      throw new Error("Package service prices could not be verified.");
    }

    let basePrice = 0;
    for (const selection of data.included_services) {
      const service = services.find((item) => item.slug === selection.service_slug);
      const servicePackage = service?.service_packages?.find(
        (item) => item.name === selection.package_name && item.published,
      );
      if (!servicePackage || servicePackage.price_amount == null) {
        throw new Error(`Select an existing priced service package for ${selection.service_slug}.`);
      }
      basePrice += Number(servicePackage.price_amount);
    }

    const { token: _token, ...values } = data;
    const { data: saved, error } = await admin
      .from("packages")
      .upsert({ ...values, base_price_usd: basePrice }, { onConflict: "slug" })
      .select(
        "id,slug,name,tagline,included_services,base_price_usd,discount_percent,final_price_usd,included,excluded,delivery_time,active,sort_order",
      )
      .single();
    if (error || !saved) {
      console.error("Could not save product package:", error);
      throw new Error("Package could not be saved.");
    }
    return {
      ...(saved as Omit<ListedPackage, "final_price_usd"> & { final_price_usd: number }),
      base_price_usd: Number(saved.base_price_usd),
      discount_percent: Number(saved.discount_percent),
      final_price_usd: Number(saved.final_price_usd),
    };
  });
