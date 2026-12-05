import { createHash, randomBytes } from "node:crypto";
import { Resend } from "resend";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import {
  createLocalSessionUser,
  getCurrentUser,
  getOrCreateUserByEmail,
  isLocalSessionEnabled,
  isProduction,
  isValidEmail,
  normalizeEmail,
  requireAuthSecret,
  sanitizeUserName,
  signSessionCookie,
  validateDatabaseUrl,
  validateProductionSessionConfig,
} from "@/lib/auth";

function hashCode(code: string) {
  return createHash("sha256").update(code).digest("hex");
}

function jsonError(error: string, status = 500) {
  return NextResponse.json({ success: false, error }, { status });
}

function createSessionResponse(user: {
  id: string;
  email: string;
  name: string | null;
  plan?: string;
  creditsRemaining: number;
  creditsTotal?: number;
  creditsUsed?: number;
  localSession?: boolean;
}) {
  const sessionValue = signSessionCookie(user.id, {
    email: user.email,
    name: user.name,
    local: user.localSession,
  });

  const response = NextResponse.json({
    success: true,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      plan: user.plan ?? "FREE",
    },
    credits: {
      balance: user.creditsRemaining,
      total: user.creditsTotal ?? user.creditsRemaining,
      used: user.creditsUsed ?? 0,
    },
  });

  response.cookies.set({
    name: "rudyo_session",
    value: sessionValue,
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secure: isProduction(),
    maxAge: 60 * 60 * 24 * 30,
  });

  return response;
}

export async function handleSessionPost(req: NextRequest) {
  try {
    const origin = req.headers.get("origin");
    if (origin && origin !== req.nextUrl.origin) return jsonError("Origine non autorisée.", 403);
    validateProductionSessionConfig();
    requireAuthSecret();
    const body = await req.json().catch(() => null);
    const email = normalizeEmail(typeof body?.email === "string" ? body.email : "");
    const name = sanitizeUserName(typeof body?.name === "string" ? body.name : undefined);
    if (email.length > 254 || !isValidEmail(email)) return jsonError("Adresse email invalide.", 400);

    if (isLocalSessionEnabled()) {
      return createSessionResponse(createLocalSessionUser(email, name));
    }

    validateDatabaseUrl();
    if (body.code !== undefined) {
      if (typeof body.code !== "string" || !/^[a-f0-9]{32}$/.test(body.code)) {
        return jsonError("Code invalide ou expiré.", 401);
      }
      const accepted = await prisma.loginChallenge.updateMany({
        where: { email, digest: hashCode(body.code), used: false, expiresAt: { gt: new Date() } },
        data: { used: true },
      });
      if (!accepted.count) return jsonError("Code invalide ou expiré.", 401);
      return createSessionResponse(await getOrCreateUserByEmail(email, name));
    }

    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.LOGIN_EMAIL_FROM || process.env.RESULT_EMAIL_FROM;
    if (!apiKey || !from) return jsonError("L’envoi du code de connexion est indisponible.", 503);

    const now = new Date();
    const code = randomBytes(16).toString("hex");
    const data = { digest: hashCode(code), used: false, issuedAt: now, expiresAt: new Date(+now + 10 * 60_000) };
    const updated = await prisma.loginChallenge.updateMany({
      where: { email, issuedAt: { lte: new Date(+now - 60_000) } },
      data,
    });
    if (!updated.count) {
      const inserted = await prisma.loginChallenge.createMany({ data: { email, ...data }, skipDuplicates: true });
      if (!inserted.count) return jsonError("Attendez une minute avant de demander un autre code.", 429);
    }

    try {
      const delivery = await new Resend(apiKey).emails.send({
        from, to: email, subject: "Votre code de connexion Rudyo",
        text: `Code de connexion Rudyo : ${code}\nValable 10 minutes et utilisable une seule fois.`,
      });
      if (delivery.error) throw new Error("Email provider rejected the request");
    } catch {
      await prisma.loginChallenge.deleteMany({ where: { email, digest: data.digest } });
      return jsonError("Impossible d’envoyer le code de connexion. Réessayez.", 502);
    }
    return NextResponse.json({ success: true, verificationRequired: true }, { status: 202 });
  } catch {
    return jsonError("Impossible de créer votre session. Réessayez.", 500);
  }
}

export async function handleSessionGet(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          authenticated: false,
          error:
            "Aucune session active. Utilisez POST /api/session pour vous connecter.",
        },
        { status: 401 },
      );
    }

    return NextResponse.json({
      success: true,
      authenticated: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        plan: user.plan,
      },
      credits: {
        balance: user.creditsRemaining,
        total: user.creditsTotal,
        used: user.creditsUsed,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erreur serveur inconnue.";
    console.error("[rudyo-session] erreur lecture session", {
      message,
      name: error instanceof Error ? error.name : "UnknownError",
    });
    return jsonError(message, 500);
  }
}
