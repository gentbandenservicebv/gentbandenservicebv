import type { Metadata } from "next";
import Link from "next/link";
import "../diensten/diensten.css";

const SITE_URL = "https://www.gentbandenservice.be";
const OG_IMAGE = `${SITE_URL}/og-image.jpg`;

export const metadata: Metadata = {
  title: "TPMS Sensor Vervangen & Programmeren Gent (MaxiTPMS)",
  description:
    "TPMS-lampje op uw dashboard? Laat uw TPMS bandenspanningssensoren vervangen, klonen of programmeren in Gent met onze Autel MaxiTPMS-apparatuur. Snel klaar & keuringproof.",
  keywords: [
    "TPMS sensor vervangen Gent",
    "TPMS sensor programmeren Gent",
    "bandenspanningssensor vervangen Gent",
    "TPMS lampje resetten Gent",
    "TPMS inleren Gent",
    "MaxiTPMS Gent",
    "TPMS sensoren Sint-Amandsberg",
    "TPMS keuring Gent",
  ],
  alternates: {
    canonical: `${SITE_URL}/tpms-sensoren`,
  },
  openGraph: {
    type: "website",
    locale: "nl_BE",
    url: `${SITE_URL}/tpms-sensoren`,
    siteName: "Gent Bandenservice BV",
    title: "TPMS Sensor Vervangen & Programmeren Gent | Gent Bandenservice BV",
    description:
      "Professionele TPMS-sensor vervanging, kloning en programmering met Autel MaxiTPMS in Sint-Amandsberg, Gent. Direct online afspraak inplannen.",
    images: [
      {
        url: OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "TPMS Sensor Vervangen & Programmeren in Gent",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "TPMS Sensor Vervangen & Programmeren Gent | Gent Bandenservice BV",
    description:
      "TPMS-sensor defect of batterij leeg? Wij vervangen en programmeren uw TPMS-sensoren snel met Autel MaxiTPMS in Gent.",
    images: [OG_IMAGE],
  },
};

const FAQS = [
  {
    q: "Wat kost het vervangen of programmeren van een TPMS-sensor?",
    a: "Het leveren, monteren en programmeren van een nieuwe TPMS-sensor met onze Autel MaxiTPMS-tool kost standaard €49,99 per sensor. Heeft u al sensoren die enkel gekloond, geactiveerd of ingeleerd moeten worden, dan bedraagt dit €25,00 per sensor.",
  },
  {
    q: "Waarom brandt mijn TPMS-waarschuwingslampje?",
    a: "Dit kan komen door een te lage bandenspanning, een lekke band, een lege batterij in één van de sensoren (gemiddelde levensduur 5–7 jaar) of na het wisselen naar zomer- of winterwielen die nog niet zijn ingeleerd.",
  },
  {
    q: "Is een werkend TPMS-systeem verplicht voor de autokeuring in België?",
    a: "Ja. Alle personenwagens in Europa die sinds november 2014 zijn ingeschreven moeten beschikken over een correct werkend bandenspanningscontrolesysteem (TPMS). Een brandend TPMS-storingslampje leidt tot afkeuring op de keuring.",
  },
  {
    q: "Welke automerken ondersteunt de Autel MaxiTPMS-apparatuur?",
    a: "Onze MaxiTPMS-programmeertool ondersteunt meer dan 99% van alle Europese, Aziatische en Amerikaanse voertuigen (o.a. Volkswagen, Audi, BMW, Mercedes, Volvo, Peugeot, Renault, Opel, Ford, Toyota, Hyundai, Kia en Tesla).",
  },
];

export default function TpmsSensorenPage() {
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Diensten", item: `${SITE_URL}/diensten` },
      { "@type": "ListItem", position: 3, name: "TPMS Sensoren", item: `${SITE_URL}/tpms-sensoren` },
    ],
  };

  const serviceSchema = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: "TPMS-sensor vervangen & programmeren (Autel MaxiTPMS)",
    serviceType: "TPMS bandenspanningssensor service",
    description:
      "Vervangen, klonen, activeren en OBD-inleren van TPMS-bandenspanningssensoren met professionele Autel MaxiTPMS-apparatuur in Gent.",
    url: `${SITE_URL}/tpms-sensoren`,
    areaServed: {
      "@type": "City",
      name: "Gent",
    },
    provider: {
      "@type": "AutoRepair",
      name: "Gent Bandenservice BV",
      telephone: "+32 467 87 12 05",
      address: {
        "@type": "PostalAddress",
        streetAddress: "Dendermondsesteenweg 428",
        addressLocality: "Sint-Amandsberg, Gent",
        postalCode: "9040",
        addressCountry: "BE",
      },
    },
  };

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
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
        dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      {/* Page Hero */}
      <div className="page-hero bg-dark">
        <div className="container">
          <div className="breadcrumb">
            <Link href="/">Home</Link>
            <span>›</span>
            <Link href="/diensten">Diensten</Link>
            <span>›</span>
            <span>TPMS Sensoren</span>
          </div>
          <span className="hero-trust-badge">
            Autel MaxiTPMS · Keuringproof Service
          </span>
          <h1 className="h1 text-white" style={{ marginTop: 14 }}>
            TPMS-sensor Vervangen &amp; Programmeren in Gent
          </h1>
          <p className="page-hero__sub">
            Brandt het TPMS-bandenspanningslampje op uw dashboard? Met onze professionele Autel MaxiTPMS-programmeertool lezen wij defecte sensoren uit, klonen wij ID&apos;s of plaatsen en programmeren wij direct nieuwe sensoren.
          </p>

          <div style={{ marginTop: 24, display: "flex", gap: 12, flexWrap: "wrap" }}>
            <Link href="/afspraak?service=TPMS" className="btn btn--primary">
              TPMS Afspraak Inplannen
            </Link>
            <Link href="/diensten" className="btn btn--outline" style={{ color: "#fff", borderColor: "rgba(255,255,255,0.25)" }}>
              Alle diensten bekijken
            </Link>
          </div>
        </div>
      </div>

      {/* Main content */}
      <section className="section bg-surface diensten-main-section">
        <div className="container">
          <div className="diensten-cards-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))" }}>
            <article className="dienst-card dienst-card--popular">
              <div className="card-popular-ribbon">Meest gekozen</div>
              <div className="dienst-card__top">
                <span className="dienst-card__badge">Nieuwe Sensor + MaxiTPMS</span>
                <h2 className="dienst-card__title" style={{ marginTop: 10 }}>
                  TPMS-sensor vervangen &amp; programmeren
                </h2>
                <p className="dienst-card__desc">
                  Vervanging van een defecte of lege TPMS-sensor door een nieuwe programmeerbare sensor, inclusief demontage/montage, balanceren en inleren op uw voertuig.
                </p>
                <ul className="dienst-card__features">
                  <li>Compatibel met 99% van alle automerken</li>
                  <li>Sensor-ID klonen (geen herprogrammering in boordcomputer nodig)</li>
                  <li>Inclusief nieuw ventiel en volledige werkingscontrole</li>
                  <li>Klaar binnen ca. 30 minuten</li>
                </ul>
              </div>
              <div className="dienst-card__footer">
                <div>
                  <span className="dienst-card__price">€49,99</span>
                  <span className="dienst-card__price-note"> per sensor</span>
                </div>
                <Link href="/afspraak?service=TPMS" className="btn btn--primary btn--sm">
                  Direct boeken
                </Link>
              </div>
            </article>

            <article className="dienst-card">
              <div className="dienst-card__top">
                <span className="dienst-card__badge">Programmeren &amp; Diagnose</span>
                <h2 className="dienst-card__title" style={{ marginTop: 10 }}>
                  Alleen programmeren, klonen of inleren
                </h2>
                <p className="dienst-card__desc">
                  Heeft u zelf nieuwe sensoren meegebracht of wisselt u naar een andere wielset waarvan het TPMS-lampje blijft branden? Wij programmeren en resetten uw systeem via OBD-II en MaxiTPMS.
                </p>
                <ul className="dienst-card__features">
                  <li>Uitlezen van batterijstatus, druk en temperatuur per wiel</li>
                  <li>Draadloos activeren en klonen van bestaande sensoren</li>
                  <li>OBD-II reset en foutcodes wissen voor de autokeuring</li>
                </ul>
              </div>
              <div className="dienst-card__footer">
                <div>
                  <span className="dienst-card__price">€25,00</span>
                  <span className="dienst-card__price-note"> per sensor</span>
                </div>
                <Link href="/afspraak?service=TPMS" className="btn btn--primary btn--sm">
                  Direct boeken
                </Link>
              </div>
            </article>
          </div>

          {/* FAQ Section */}
          <div style={{ marginTop: 56 }}>
            <h2 className="h2 text-dark" style={{ marginBottom: 20 }}>
              Veelgestelde vragen over TPMS-sensoren
            </h2>
            <div style={{ display: "grid", gap: 14 }}>
              {FAQS.map((item) => (
                <div
                  key={item.q}
                  style={{
                    background: "#fff",
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                    padding: "18px 20px",
                  }}
                >
                  <h3 style={{ margin: "0 0 6px", fontSize: "1rem", fontWeight: 700, color: "var(--text)" }}>
                    {item.q}
                  </h3>
                  <p style={{ margin: 0, fontSize: "0.92rem", color: "var(--text-muted)", lineHeight: 1.6 }}>
                    {item.a}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
