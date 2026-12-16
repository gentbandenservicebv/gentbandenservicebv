import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { getSiteSettings } from "@/lib/settings";
import { getMontagePriceForTyre, applyMontageDiscount, applyTyreDiscount, getMontageDiscountInfo, getEligibleTyreCount } from "@/lib/montage";

export async function POST(req: NextRequest) {
  try {
    const sessionAuth = await auth.api.getSession({ headers: await headers() }).catch(() => null);
    const body = await req.json();

    const {
      appointmentData,
      tyreId,
      quantity = 4,
      payTires = true,
      withMontage = true,
      tpmsMode,
      repairType,
    } = body;

    if (!appointmentData || !appointmentData.dateTime) {
      return NextResponse.json(
        { error: "Afspraakgegevens ontbreken" },
        { status: 400 }
      );
    }

    const guestName = appointmentData.guestName || sessionAuth?.user?.name || "Klant";
    const guestEmail = appointmentData.guestEmail || sessionAuth?.user?.email || "";
    const guestPhone = appointmentData.guestPhone || "";

    if (!guestEmail) {
      return NextResponse.json(
        { error: "E-mailadres is verplicht voor online betaling" },
        { status: 400 }
      );
    }

    const origin = req.headers.get("origin") || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

    const lineItems: Array<{
      price_data: {
        currency: string;
        product_data: { name: string; description?: string };
        unit_amount: number;
      };
      quantity: number;
    }> = [];

    const fulfillmentItems: Array<{ tyreId: string; quantity: number; price: number }> = [];
    const qtyNum = parseInt(String(quantity), 10) || 4;

    // Load site settings for dynamic tyre/montage pricing
    const siteSettings = await getSiteSettings();

    // 1. If customer is buying tyres from stock
    let dbTyreForMontage: { size?: string | null; diameter?: number | null; runflat?: boolean; condition?: string | null } = {
      size: appointmentData.tyreSize || appointmentData.size || null,
      condition: null,
    };

    let dbTyreRecord = null;
    if (tyreId && payTires) {
      dbTyreRecord = await prisma.tyre.findUnique({
        where: { id: tyreId, active: true },
      });

      if (!dbTyreRecord) {
        return NextResponse.json(
          { error: "Geselecteerde band is niet meer beschikbaar." },
          { status: 404 }
        );
      }

      if (dbTyreRecord.stock < qtyNum) {
        return NextResponse.json(
          { error: `Onvoldoende voorraad voor ${dbTyreRecord.brand} ${dbTyreRecord.model}. Slechts ${dbTyreRecord.stock} beschikbaar.` },
          { status: 400 }
        );
      }

      dbTyreForMontage = {
        size: dbTyreRecord.size,
        diameter: dbTyreRecord.diameter ?? null,
        runflat: dbTyreRecord.runflat,
        condition: dbTyreRecord.condition,
      };
    }

    const eligibleCount = getEligibleTyreCount(
      [{ quantity: qtyNum, condition: dbTyreForMontage.condition ?? null }],
      siteSettings
    );
    const discountInfo = getMontageDiscountInfo(eligibleCount, siteSettings);

    if (dbTyreRecord) {
      const finalTyrePrice = applyTyreDiscount(dbTyreRecord.price, eligibleCount, siteSettings, dbTyreRecord.condition);

      lineItems.push({
        price_data: {
          currency: "eur",
          product_data: {
            name: `${dbTyreRecord.brand} ${dbTyreRecord.model} – ${dbTyreRecord.size}${discountInfo.appliedToTyres ? ` · -${discountInfo.percent}% korting` : ""}`,
            description: `${dbTyreRecord.condition === "NEW" ? "Nieuwe band" : "2de hands band"} · ${
              dbTyreRecord.season === "SUMMER" ? "Zomer" : dbTyreRecord.season === "WINTER" ? "Winter" : "4-seizoenen"
            }${discountInfo.appliedToTyres ? ` · Inclusief ${discountInfo.percent}% korting` : ""}`,
          },
          unit_amount: Math.round(finalTyrePrice * 100),
        },
        quantity: qtyNum,
      });

      fulfillmentItems.push({
        tyreId: dbTyreRecord.id,
        quantity: qtyNum,
        price: finalTyrePrice,
      });
    }

    // 2. Montage & balancering OR TPMS sensor service — authoritative price from admin settings
    if (withMontage) {
      if (appointmentData.type === "TPMS") {
        const isProgramOnly = tpmsMode === "program";
        const tpmsUnitPrice = isProgramOnly
          ? parseFloat(siteSettings.tpms_programming_price || "25.00") || 25.0
          : parseFloat(siteSettings.tpms_sensor_price || "49.99") || 49.99;
        const tpmsUnitCents = Math.round(tpmsUnitPrice * 100);
        lineItems.push({
          price_data: {
            currency: "eur",
            product_data: {
              name: isProgramOnly
                ? "TPMS-sensor programmeren / inleren (Autel MaxiTPMS)"
                : "TPMS-sensor vervangen & programmeren (Autel MaxiTPMS)",
              description: isProgramOnly
                ? `Programmeren, klonen of inleren van ${qtyNum} TPMS-sensor(en) bij Gent Bandenservice BV`
                : `Nieuwe TPMS-sensor inclusief montage en programmeren voor ${qtyNum} wiel(en) bij Gent Bandenservice BV`,
            },
            unit_amount: tpmsUnitCents,
          },
          quantity: qtyNum,
        });
      } else if (appointmentData.type === "REPAIR") {
        const isInside = repairType === "inside";
        const repairUnitPrice = isInside
          ? parseFloat(siteSettings.repair_inside_price || "30.00") || 30.0
          : parseFloat(siteSettings.repair_outside_price || "20.00") || 20.0;
        const repairUnitCents = Math.round(repairUnitPrice * 100);
        lineItems.push({
          price_data: {
            currency: "eur",
            product_data: {
              name: isInside
                ? "Bandenreparatie langs binnen (paddenstoel-vulcanisatie)"
                : "Bandenreparatie langs buiten (prop)",
              description: isInside
                ? `Inwendige bandenherstelling incl. demontage & karkascontrole voor ${qtyNum} band(en) bij Gent Bandenservice BV`
                : `Snelle uitwendige bandenherstelling met prop voor ${qtyNum} band(en) bij Gent Bandenservice BV`,
            },
            unit_amount: repairUnitCents,
          },
          quantity: qtyNum,
        });
      } else {
        const baseMontagePrice = getMontagePriceForTyre(dbTyreForMontage, siteSettings);
        const montageUnitPrice = applyMontageDiscount(baseMontagePrice, eligibleCount, siteSettings, dbTyreForMontage.condition);
        const montageUnitCents = Math.round(montageUnitPrice * 100);
        const inchLabel = dbTyreForMontage.diameter ? ` (${dbTyreForMontage.diameter}")` : "";
        const discountLabel = discountInfo.appliedToMontage ? ` · -${discountInfo.percent}% korting` : "";
        lineItems.push({
          price_data: {
            currency: "eur",
            product_data: {
              name: `Montage & Balancering${inchLabel}${discountLabel} (Werkplaats Gent)`,
              description: discountInfo.appliedToMontage
                ? `Montage, balanceren en nieuwe ventielen voor ${qtyNum} banden (inclusief ${discountInfo.percent}% korting vanaf ${discountInfo.minTyres} banden)`
                : `Montage, balanceren en nieuwe ventielen voor ${qtyNum} banden bij Gent Bandenservice BV`,
            },
            unit_amount: montageUnitCents,
          },
          quantity: qtyNum,
        });
      }
    }

    if (lineItems.length === 0) {
      return NextResponse.json(
        { error: "Geen geldige artikelen of diensten om af te rekenen." },
        { status: 400 }
      );
    }

    // Create Stripe Checkout Session with full appointment metadata
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: lineItems,
      customer_email: guestEmail,
      metadata: {
        isAppointment: "true",
        userId: sessionAuth?.user?.id || "",
        guestName: guestName.slice(0, 100),
        guestEmail: guestEmail.slice(0, 100),
        guestPhone: guestPhone.slice(0, 50),
        withMontage: withMontage ? "true" : "false",
        totalTyres: String(qtyNum),
        itemsJson: JSON.stringify(fulfillmentItems),
        apptType: String(appointmentData.type || "FITTING"),
        apptDateTime: String(appointmentData.dateTime || ""),
        apptVehicleInfo: (appointmentData.vehicleInfo || "").slice(0, 300),
        apptNotes: (appointmentData.notes || "").slice(0, 300),
        appointmentData: JSON.stringify({
          userId: sessionAuth?.user?.id || null,
          guestName: guestName.slice(0, 80),
          guestEmail: guestEmail.slice(0, 80),
          guestPhone: guestPhone.slice(0, 40),
          type: appointmentData.type || "FITTING",
          dateTime: appointmentData.dateTime,
          vehicleInfo: (appointmentData.vehicleInfo || "").slice(0, 120),
          notes: (appointmentData.notes || "").slice(0, 120),
        }),
      },
      phone_number_collection: { enabled: true },
      success_url: `${origin}/afspraak?status=paid&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/afspraak?status=cancelled`,
    });

    return NextResponse.json({ url: session.url });
  } catch (err: any) {
    console.error("[Appointment Checkout Error]:", err);
    return NextResponse.json(
      { error: err?.message || "Betalingssessie kon niet worden gestart" },
      { status: 500 }
    );
  }
}
