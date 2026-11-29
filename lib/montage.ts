import { SiteSettings, DEFAULT_SITE_SETTINGS } from "./settings-types";

export interface TyreMontageInfo {
  id?: string;
  size?: string | null;
  diameter?: number | null;
  runflat?: boolean | null;
  brand?: string;
  model?: string;
}

export type DiscountTarget = "MONTAGE" | "TYRES" | "BOTH";
export type DiscountCondition = "ALL" | "NEW" | "USED";

export interface MontageDiscountInfo {
  enabled: boolean;
  percent: number;
  minTyres: number;
  target: DiscountTarget;
  condition: DiscountCondition;
  applied: boolean;
  appliedToMontage: boolean;
  appliedToTyres: boolean;
  syncBanner: boolean;
  bannerText: string;
}

export interface MontageBreakdownItem {
  tyreId?: string;
  label: string;
  size: string;
  diameter: number | null;
  originalUnitPrice: number;
  unitPrice: number;
  quantity: number;
  subtotal: number;
  runflat: boolean;
}

export interface CartMontageResult {
  total: number;
  originalTotal: number;
  discountAmount: number;
  discount: MontageDiscountInfo;
  totalTyres: number;
  breakdown: MontageBreakdownItem[];
  summaryText: string;
}

/**
 * Extracts the rim diameter in inches from a tire size string or integer field.
 * Examples: "205/55 R16" -> 16, "225/45ZR17" -> 17, "315/30 R22" -> 22, "175/65R14C" -> 14.
 */
export function extractTyreDiameter(sizeStr?: string | null, diameterField?: number | null): number | null {
  if (typeof diameterField === "number" && !isNaN(diameterField) && diameterField >= 10 && diameterField <= 32) {
    return diameterField;
  }
  if (!sizeStr) return null;

  const clean = sizeStr.trim().toUpperCase();

  // Pattern: matches R16, ZR18, /15, -17, R 19, etc.
  const matchR = clean.match(/(?:R|ZR|-|\/|\s)\s*(\d{2})(?:[C\s]|$|[A-Z])/);
  if (matchR) {
    const val = parseInt(matchR[1], 10);
    if (val >= 10 && val <= 32) return val;
  }

  // Fallback pattern: 205/55 16 or 205/55R16
  const matchFull = clean.match(/\d{3}\/\d{2}\s*(?:R|ZR)?\s*(\d{2})/);
  if (matchFull) {
    const val = parseInt(matchFull[1], 10);
    if (val >= 10 && val <= 32) return val;
  }

  // Fallback: any 2 digits at end of size string
  const matchEnd = clean.match(/(\d{2})$/);
  if (matchEnd) {
    const val = parseInt(matchEnd[1], 10);
    if (val >= 10 && val <= 32) return val;
  }

  return null;
}

/**
 * Checks whether a specific tyre condition ("NEW" | "USED" | null) matches the configured discount condition.
 */
export function isTyreConditionEligible(
  tyreCondition?: string | null,
  discountCondition: DiscountCondition = "ALL"
): boolean {
  if (discountCondition === "ALL") return true;
  if (!tyreCondition) return false;
  return tyreCondition.toUpperCase() === discountCondition;
}

/**
 * Counts how many tyres in a list are eligible for the configured discount condition.
 */
export function getEligibleTyreCount(
  items: Array<{ quantity: number; condition?: string | null }>,
  settings?: Partial<SiteSettings> | null
): number {
  const merged = { ...DEFAULT_SITE_SETTINGS, ...(settings || {}) };
  const rawCond = (merged.montage_discount_condition || "ALL").toUpperCase();
  const discountCondition: DiscountCondition =
    rawCond === "NEW" || rawCond === "USED" ? (rawCond as DiscountCondition) : "ALL";
  return items.reduce((sum, item) => {
    const qty = Math.max(1, parseInt(String(item.quantity), 10) || 1);
    return isTyreConditionEligible(item.condition, discountCondition) ? sum + qty : sum;
  }, 0);
}

/**
 * Builds the announcement banner text for an active discount.
 */
export function buildDiscountBannerText(
  percent: number,
  minTyres: number,
  target: DiscountTarget = "MONTAGE",
  condition: DiscountCondition = "ALL"
): string {
  const condPrefix =
    condition === "NEW" ? "nieuwe " : condition === "USED" ? "tweedehands " : "";
  const targetText =
    target === "BOTH"
      ? `${condPrefix}banden & montage`
      : target === "TYRES"
      ? `${condPrefix ? condPrefix : "alle "}banden`
      : `montage & balanceren${condition === "NEW" ? " op nieuwe banden" : condition === "USED" ? " op tweedehands banden" : ""}`;

  if (minTyres <= 1) {
    return `🏷️ Actie: ${percent}% korting op ${targetText}!`;
  }
  return `🏷️ Actie: ${percent}% korting op ${targetText} bij aankoop vanaf ${minTyres} ${condPrefix}banden!`;
}

/**
 * Evaluates whether a quantity discount is active and which parts (montage, tyres, or both) it applies to.
 */
export function getMontageDiscountInfo(
  eligibleTyres: number,
  settings?: Partial<SiteSettings> | null
): MontageDiscountInfo {
  const merged = { ...DEFAULT_SITE_SETTINGS, ...(settings || {}) };
  const enabled = merged.montage_discount_enabled === "true";
  const rawPercent = parseFloat(merged.montage_discount_percent);
  const percent = !isNaN(rawPercent) ? Math.min(100, Math.max(0, rawPercent)) : 0;
  const rawMin = parseInt(merged.montage_discount_min_tyres, 10);
  const minTyres = !isNaN(rawMin) && rawMin >= 1 ? rawMin : 4;
  const rawTarget = (merged.montage_discount_target || "MONTAGE").toUpperCase();
  const target: DiscountTarget =
    rawTarget === "TYRES" || rawTarget === "BOTH" ? (rawTarget as DiscountTarget) : "MONTAGE";
  const rawCond = (merged.montage_discount_condition || "ALL").toUpperCase();
  const condition: DiscountCondition =
    rawCond === "NEW" || rawCond === "USED" ? (rawCond as DiscountCondition) : "ALL";
  const syncBanner = merged.montage_discount_sync_banner !== "false";

  const applied = enabled && percent > 0 && eligibleTyres >= minTyres;
  const appliedToMontage = applied && (target === "MONTAGE" || target === "BOTH");
  const appliedToTyres = applied && (target === "TYRES" || target === "BOTH");
  const bannerText = buildDiscountBannerText(percent, minTyres, target, condition);

  return {
    enabled,
    percent,
    minTyres,
    target,
    condition,
    applied,
    appliedToMontage,
    appliedToTyres,
    syncBanner,
    bannerText,
  };
}

/**
 * Applies the active discount to a unit montage price (only if target includes MONTAGE and itemCondition matches).
 */
export function applyMontageDiscount(
  unitPrice: number,
  eligibleTyres: number,
  settings?: Partial<SiteSettings> | null,
  itemCondition?: string | null
): number {
  const { appliedToMontage, percent, condition } = getMontageDiscountInfo(eligibleTyres, settings);
  if (!appliedToMontage || (condition !== "ALL" && !isTyreConditionEligible(itemCondition, condition))) {
    return Number(Math.max(0, unitPrice).toFixed(2));
  }
  return Number((Math.max(0, unitPrice) * (1 - percent / 100)).toFixed(2));
}

/**
 * Applies the active discount to a unit tyre price (only if target includes TYRES and itemCondition matches).
 */
export function applyTyreDiscount(
  unitPrice: number,
  eligibleTyres: number,
  settings?: Partial<SiteSettings> | null,
  itemCondition?: string | null
): number {
  const { appliedToTyres, percent, condition } = getMontageDiscountInfo(eligibleTyres, settings);
  if (!appliedToTyres || (condition !== "ALL" && !isTyreConditionEligible(itemCondition, condition))) {
    return Number(Math.max(0, unitPrice).toFixed(2));
  }
  return Number((Math.max(0, unitPrice) * (1 - percent / 100)).toFixed(2));
}

/**
 * Calculates the base montage price per tire (before quantity discount) based on its size / diameter and site settings.
 */
export function getMontagePriceForTyre(
  tyre: TyreMontageInfo,
  settings?: Partial<SiteSettings> | null
): number {
  const mergedSettings = { ...DEFAULT_SITE_SETTINGS, ...(settings || {}) };
  const defaultPrice = parseFloat(mergedSettings.montage_default_price) || 19.99;
  const diameter = extractTyreDiameter(tyre.size, tyre.diameter);
  const isRunflat = Boolean(tyre.runflat);
  const runflatSurcharge = isRunflat
    ? Math.max(0, parseFloat(mergedSettings.montage_runflat_surcharge) || 0)
    : 0;

  // 1. Check custom rates JSON override (exact size string or exact diameter)
  if (mergedSettings.montage_custom_rates_json) {
    try {
      const customRates = JSON.parse(mergedSettings.montage_custom_rates_json);
      if (typeof customRates === "object" && customRates !== null) {
        if (tyre.size && customRates[tyre.size.trim()] !== undefined) {
          const customVal = parseFloat(customRates[tyre.size.trim()]);
          if (!isNaN(customVal) && customVal >= 0) {
            return Number((customVal + runflatSurcharge).toFixed(2));
          }
        }
        if (diameter && customRates[String(diameter)] !== undefined) {
          const customVal = parseFloat(customRates[String(diameter)]);
          if (!isNaN(customVal) && customVal >= 0) {
            return Number((customVal + runflatSurcharge).toFixed(2));
          }
        }
      }
    } catch {}
  }

  // 2. Fallback to default price if diameter couldn't be parsed
  if (!diameter) {
    return Number((defaultPrice + runflatSurcharge).toFixed(2));
  }

  // 3. Size bracket lookup
  let basePrice = defaultPrice;
  if (diameter <= 15) {
    basePrice = parseFloat(mergedSettings.montage_price_13_15) || defaultPrice;
  } else if (diameter === 16) {
    basePrice = parseFloat(mergedSettings.montage_price_16) || defaultPrice;
  } else if (diameter === 17) {
    basePrice = parseFloat(mergedSettings.montage_price_17) || defaultPrice;
  } else if (diameter === 18) {
    basePrice = parseFloat(mergedSettings.montage_price_18) || defaultPrice;
  } else if (diameter === 19) {
    basePrice = parseFloat(mergedSettings.montage_price_19) || defaultPrice;
  } else if (diameter === 20) {
    basePrice = parseFloat(mergedSettings.montage_price_20) || defaultPrice;
  } else if (diameter === 21) {
    basePrice = parseFloat(mergedSettings.montage_price_21) || defaultPrice;
  } else if (diameter >= 22) {
    basePrice = parseFloat(mergedSettings.montage_price_22_plus) || defaultPrice;
  }

  return Number((Math.max(0, basePrice) + runflatSurcharge).toFixed(2));
}

/**
 * Calculates total montage cost (including any active quantity discount) and breakdown for an array of cart/order items.
 */
export function calculateCartMontage(
  items: Array<{
    id?: string;
    tyreId?: string;
    size?: string | null;
    diameter?: number | null;
    runflat?: boolean | null;
    condition?: string | null;
    quantity: number;
    brand?: string;
    model?: string;
  }>,
  settings?: Partial<SiteSettings> | null
): CartMontageResult {
  const totalTyres = items.reduce(
    (sum, item) => sum + Math.max(1, parseInt(String(item.quantity), 10) || 1),
    0
  );
  const eligibleTyres = getEligibleTyreCount(items, settings);
  const discount = getMontageDiscountInfo(eligibleTyres, settings);

  const breakdown: MontageBreakdownItem[] = [];
  let originalTotal = 0;
  let total = 0;

  for (const item of items) {
    const qty = Math.max(1, parseInt(String(item.quantity), 10) || 1);
    const originalUnitPrice = getMontagePriceForTyre(
      {
        id: item.id || item.tyreId,
        size: item.size,
        diameter: item.diameter,
        runflat: item.runflat,
        brand: item.brand,
        model: item.model,
      },
      settings
    );

    const unitPrice = applyMontageDiscount(originalUnitPrice, eligibleTyres, settings, item.condition);
    const diameter = extractTyreDiameter(item.size, item.diameter);
    const originalSub = Number((originalUnitPrice * qty).toFixed(2));
    const subtotal = Number((unitPrice * qty).toFixed(2));

    originalTotal += originalSub;
    total += subtotal;

    const diameterLabel = diameter ? `${diameter} inch` : (item.size || "standaard");
    const label = `Montage & balancering (${diameterLabel}${item.runflat ? " · Runflat" : ""})`;

    breakdown.push({
      tyreId: item.id || item.tyreId,
      label,
      size: item.size || (diameter ? `R${diameter}` : ""),
      diameter,
      originalUnitPrice,
      unitPrice,
      quantity: qty,
      subtotal,
      runflat: Boolean(item.runflat),
    });
  }

  originalTotal = Number(originalTotal.toFixed(2));
  total = Number(total.toFixed(2));
  const discountAmount = Number(Math.max(0, originalTotal - total).toFixed(2));

  // Build a concise human summary e.g. "4 banden (4× 16\" à €10.00)"
  const groups: Record<string, { qty: number; unitPrice: number; inchLabel: string }> = {};
  for (const b of breakdown) {
    const key = `${b.diameter ?? "std"}_${b.unitPrice}`;
    if (!groups[key]) {
      groups[key] = {
        qty: 0,
        unitPrice: b.unitPrice,
        inchLabel: b.diameter ? `${b.diameter}"` : "standaard",
      };
    }
    groups[key].qty += b.quantity;
  }

  const parts = Object.values(groups).map(
    (g) => `${g.qty}× ${g.inchLabel} à €${g.unitPrice.toFixed(2)}`
  );
  const summaryText = `${totalTyres} ${totalTyres === 1 ? "band" : "banden"} (${parts.join(", ")})`;

  return {
    total,
    originalTotal,
    discountAmount,
    discount,
    totalTyres,
    breakdown,
    summaryText,
  };
}
