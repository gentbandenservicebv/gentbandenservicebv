import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import BandenCatalogContent from "./BandenCatalogContent";

export const instant = false;

const SITE_URL = "https://www.gentbandenservice.be";
const OG_IMAGE = `${SITE_URL}/og-image.jpg`;

async function getInitialTyres() {
  await connection();
  try {
    const tyres = await prisma.tyre.findMany({
      where: { active: true, images: { some: {} } },
      select: {
        id: true,
        slug: true,
        brand: true,
        model: true,
        size: true,
        width: true,
        aspectRatio: true,
        diameter: true,
        loadIndex: true,
        speedIndex: true,
        season: true,
        condition: true,
        price: true,
        stock: true,
        treadDepth: true,
        dotYear: true,
        fuelEfficiency: true,
        wetGrip: true,
        runflat: true,
        reinforced: true,
        threepmsfRated: true,
        msMarking: true,
        rimProtection: true,
        iceGrip: true,
        highLoad: true,
        electric: true,
        selfSealing: true,
        acoustic: true,
        demo: true,
        oeMarking: true,
        tyreClass: true,
        plyRating: true,
        loadRange: true,
        structureType: true,
        tubeless: true,
        featured: true,
        images: {
          orderBy: [{ isPrimary: "desc" }, { order: "asc" }],
          take: 2,
          select: {
            id: true,
            url: true,
            isPrimary: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    return tyres;
  } catch (e) {
    console.error("Failed to fetch initial tyres:", e);
    return [];
  }
}

export default async function BandenPage() {
  const initialTyres = await getInitialTyres();

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Banden", item: `${SITE_URL}/banden` },
    ],
  };

  const itemListSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Bandenassortiment Gent Bandenservice BV",
    description: "Aanbod van nieuwe en tweedehands banden in Gent",
    url: `${SITE_URL}/banden`,
    numberOfItems: initialTyres.length,
    itemListElement: initialTyres.slice(0, 40).map((t, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      item: {
        "@type": "Product",
        name: `${t.condition === "USED" ? "Tweedehands " : ""}${t.brand} ${t.model} ${t.size}`,
        url: `${SITE_URL}/banden/${t.slug || t.id}`,
        image: t.images?.[0]?.url || OG_IMAGE,
        offers: {
          "@type": "Offer",
          url: `${SITE_URL}/banden/${t.slug || t.id}`,
          priceCurrency: "EUR",
          price: t.price,
          availability: t.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/BackOrder",
          itemCondition: t.condition === "NEW" ? "https://schema.org/NewCondition" : "https://schema.org/UsedCondition",
          seller: {
            "@type": "Organization",
            name: "Gent Bandenservice BV",
          },
        },
      },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListSchema) }}
      />
      <Suspense fallback={<div className="container" style={{ minHeight: "80vh", paddingTop: 100 }} />}>
        <BandenCatalogContent initialTyres={initialTyres as any} />
      </Suspense>
    </>
  );
}
