import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { DEFAULT_SITE_SETTINGS, getSiteSettings } from "@/lib/settings";

// GET /api/settings — public (delivery_time & store status) OR admin (all)
export async function GET(req: NextRequest) {
  const isPublic = req.nextUrl.searchParams.get("public") === "1";

  if (!isPublic) {
    // Admin-only: check auth
    const session = await auth.api.getSession({ headers: req.headers });
    if (!session?.user || (session.user as { role?: string }).role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const settings = await getSiteSettings();

  if (isPublic) {
    return NextResponse.json({
      delivery_time_min: settings.delivery_time_min,
      delivery_time_max: settings.delivery_time_max,
      delivery_time_unit: settings.delivery_time_unit,
      delivery_note: settings.delivery_note,
      in_stock_text: settings.in_stock_text,
      free_shipping_min_tyres: settings.free_shipping_min_tyres,
      free_shipping_threshold: settings.free_shipping_threshold,
      shipping_cost: settings.shipping_cost,
      shop_open: settings.shop_open,
      shop_banner_enabled: settings.shop_banner_enabled,
      shop_message: settings.shop_message,
      company_name: settings.company_name,
      contact_phone: settings.contact_phone,
      contact_email: settings.contact_email,
      contact_address: settings.contact_address,
      opening_hours: settings.opening_hours,
      montage_default_price: settings.montage_default_price,
      montage_price_13_15: settings.montage_price_13_15,
      montage_price_16: settings.montage_price_16,
      montage_price_17: settings.montage_price_17,
      montage_price_18: settings.montage_price_18,
      montage_price_19: settings.montage_price_19,
      montage_price_20: settings.montage_price_20,
      montage_price_21: settings.montage_price_21,
      montage_price_22_plus: settings.montage_price_22_plus,
      montage_runflat_surcharge: settings.montage_runflat_surcharge,
      montage_custom_rates_json: settings.montage_custom_rates_json,
      montage_discount_enabled: settings.montage_discount_enabled,
      montage_discount_percent: settings.montage_discount_percent,
      montage_discount_min_tyres: settings.montage_discount_min_tyres,
      montage_discount_target: settings.montage_discount_target,
      montage_discount_condition: settings.montage_discount_condition,
      montage_discount_sync_banner: settings.montage_discount_sync_banner,
      tpms_sensor_price: settings.tpms_sensor_price,
      tpms_programming_price: settings.tpms_programming_price,
      repair_outside_price: settings.repair_outside_price,
      repair_inside_price: settings.repair_inside_price,
    });
  }

  return NextResponse.json(settings);
}

// PATCH /api/settings — admin only, upserts multiple settings
export async function PATCH(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session?.user || (session.user as { role?: string }).role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, string>;

  // Filter to only known keys to prevent arbitrary writes
  const allowedKeys = new Set(Object.keys(DEFAULT_SITE_SETTINGS));
  const updates = Object.entries(body).filter(([k]) => allowedKeys.has(k));

  await Promise.all(
    updates.map(([key, value]) =>
      prisma.siteSetting.upsert({
        where: { key },
        update: { value: String(value) },
        create: { key, value: String(value) },
      })
    )
  );

  return NextResponse.json({ ok: true });
}
