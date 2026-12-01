import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { hashPassword } from "better-auth/crypto";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  const { error } = await requireAdmin(req);
  if (error) return error;

  try {
    const { searchParams } = req.nextUrl;
    const q = (searchParams.get("q") || "").trim();
    const role = searchParams.get("role") || "ALL";
    const verified = searchParams.get("verified") || "ALL";

    const where: Record<string, unknown> = {};
    if (role === "ADMIN" || role === "CUSTOMER") {
      where.role = role;
    }
    if (verified === "VERIFIED") {
      where.emailVerified = true;
    } else if (verified === "UNVERIFIED") {
      where.emailVerified = false;
    }
    if (q) {
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
        { city: { contains: q, mode: "insensitive" } },
      ];
    }

    const users = await prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        image: true,
        role: true,
        phone: true,
        street: true,
        postalCode: true,
        city: true,
        country: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            orders: true,
            appointments: true,
            reviews: true,
            sessions: true,
          },
        },
      },
    });

    const [totalCount, adminCount, verifiedCount] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: "ADMIN" } }),
      prisma.user.count({ where: { emailVerified: true } }),
    ]);

    return NextResponse.json({
      users,
      stats: {
        total: totalCount,
        admins: adminCount,
        customers: totalCount - adminCount,
        verified: verifiedCount,
      },
    });
  } catch (err) {
    console.error("[Admin Users GET]", err);
    return NextResponse.json({ error: "Fout bij ophalen gebruikers." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const { error } = await requireAdmin(req);
  if (error) return error;

  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const role = body.role === "ADMIN" ? "ADMIN" : "CUSTOMER";
    const emailVerified = body.emailVerified !== false;
    const phone = body.phone ? String(body.phone).trim() : null;
    const street = body.street ? String(body.street).trim() : null;
    const postalCode = body.postalCode ? String(body.postalCode).trim() : null;
    const city = body.city ? String(body.city).trim() : null;
    const country = body.country ? String(body.country).trim() : "België";

    if (!name || !email || !password) {
      return NextResponse.json(
        { error: "Naam, e-mailadres en wachtwoord zijn verplicht." },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Wachtwoord moet minimaal 8 tekens bevatten." },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "Er bestaat al een gebruiker met dit e-mailadres." },
        { status: 409 }
      );
    }

    const userId = randomUUID();
    const now = new Date();
    const hashedPassword = await hashPassword(password);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          id: userId,
          name,
          email,
          emailVerified,
          role,
          phone,
          street,
          postalCode,
          city,
          country,
          createdAt: now,
          updatedAt: now,
        },
        select: {
          id: true,
          name: true,
          email: true,
          emailVerified: true,
          image: true,
          role: true,
          phone: true,
          street: true,
          postalCode: true,
          city: true,
          country: true,
          createdAt: true,
          updatedAt: true,
          _count: {
            select: {
              orders: true,
              appointments: true,
              reviews: true,
              sessions: true,
            },
          },
        },
      });

      await tx.account.create({
        data: {
          id: randomUUID(),
          accountId: userId,
          providerId: "credential",
          userId,
          password: hashedPassword,
          createdAt: now,
          updatedAt: now,
        },
      });

      return user;
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err) {
    console.error("[Admin Users POST]", err);
    return NextResponse.json({ error: "Fout bij aanmaken gebruiker." }, { status: 500 });
  }
}
