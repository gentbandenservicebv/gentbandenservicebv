import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { hashPassword } from "better-auth/crypto";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdmin(req);
  if (error) return error;

  try {
    const { id } = await context.params;
    const user = await prisma.user.findUnique({
      where: { id },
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
        orders: {
          orderBy: { createdAt: "desc" },
          take: 10,
          select: {
            id: true,
            serviceType: true,
            status: true,
            totalAmount: true,
            createdAt: true,
          },
        },
        appointments: {
          orderBy: { createdAt: "desc" },
          take: 10,
          select: {
            id: true,
            type: true,
            status: true,
            dateTime: true,
            createdAt: true,
          },
        },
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

    if (!user) {
      return NextResponse.json({ error: "Gebruiker niet gevonden." }, { status: 404 });
    }

    return NextResponse.json({ user });
  } catch (err) {
    console.error("[Admin User GET]", err);
    return NextResponse.json({ error: "Fout bij ophalen gebruiker." }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { error, session } = await requireAdmin(req);
  if (error || !session) return error!;

  try {
    const { id } = await context.params;
    const body = await req.json();

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Gebruiker niet gevonden." }, { status: 404 });
    }

    // Revoke all sessions action
    if (body.revokeSessions === true) {
      const deleted = await prisma.session.deleteMany({ where: { userId: id } });
      return NextResponse.json({ revokedCount: deleted.count });
    }

    const nextRole =
      body.role === "ADMIN" || body.role === "CUSTOMER" ? body.role : existing.role;

    if (session.user.id === id && nextRole !== "ADMIN") {
      return NextResponse.json(
        { error: "U kunt uw eigen beheerdersrol niet verwijderen." },
        { status: 400 }
      );
    }

    const nextEmail =
      typeof body.email === "string" && body.email.trim()
        ? body.email.trim().toLowerCase()
        : existing.email;

    if (nextEmail !== existing.email) {
      const conflict = await prisma.user.findUnique({ where: { email: nextEmail } });
      if (conflict && conflict.id !== id) {
        return NextResponse.json(
          { error: "Dit e-mailadres is al in gebruik door een andere gebruiker." },
          { status: 409 }
        );
      }
    }

    const newPassword =
      typeof body.newPassword === "string" && body.newPassword.length > 0
        ? body.newPassword
        : null;

    if (newPassword && newPassword.length < 8) {
      return NextResponse.json(
        { error: "Nieuw wachtwoord moet minimaal 8 tekens bevatten." },
        { status: 400 }
      );
    }

    const now = new Date();
    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data: {
          name: typeof body.name === "string" && body.name.trim() ? body.name.trim() : existing.name,
          email: nextEmail,
          role: nextRole,
          emailVerified:
            typeof body.emailVerified === "boolean" ? body.emailVerified : existing.emailVerified,
          phone: body.phone !== undefined ? (String(body.phone || "").trim() || null) : existing.phone,
          street: body.street !== undefined ? (String(body.street || "").trim() || null) : existing.street,
          postalCode:
            body.postalCode !== undefined ? (String(body.postalCode || "").trim() || null) : existing.postalCode,
          city: body.city !== undefined ? (String(body.city || "").trim() || null) : existing.city,
          country:
            body.country !== undefined ? (String(body.country || "").trim() || "België") : existing.country,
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

      if (newPassword) {
        const hashedPassword = await hashPassword(newPassword);
        const credAccount = await tx.account.findFirst({
          where: { userId: id, providerId: "credential" },
        });
        if (credAccount) {
          await tx.account.update({
            where: { id: credAccount.id },
            data: { password: hashedPassword, updatedAt: now },
          });
        } else {
          await tx.account.create({
            data: {
              id: randomUUID(),
              accountId: id,
              providerId: "credential",
              userId: id,
              password: hashedPassword,
              createdAt: now,
              updatedAt: now,
            },
          });
        }
      }

      return user;
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    console.error("[Admin User PATCH]", err);
    return NextResponse.json({ error: "Fout bij bijwerken gebruiker." }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { error, session } = await requireAdmin(req);
  if (error || !session) return error!;

  try {
    const { id } = await context.params;
    if (session.user.id === id) {
      return NextResponse.json(
        { error: "U kunt uw eigen account niet verwijderen." },
        { status: 400 }
      );
    }

    await prisma.user.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("[Admin User DELETE]", err);
    return NextResponse.json({ error: "Fout bij verwijderen gebruiker." }, { status: 500 });
  }
}
