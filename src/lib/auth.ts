import { cache } from "react";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "./prisma";
import { getTashkentTodayStr } from "./format";

export function isTenantSubscriptionExpired(
  subscriptionEndsAt: Date | null | undefined
): boolean {
  if (!subscriptionEndsAt) return false;
  return subscriptionEndsAt.toISOString().slice(0, 10) < getTashkentTodayStr();
}

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "fallback-secret-change-me"
);

export interface JWTPayload {
  userId: string;
  tenantId: string;
  role: string;
  branchId?: string;
}

export async function signToken(payload: JWTPayload): Promise<string> {
  return new SignJWT(payload as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(JWT_SECRET);
}

export async function verifyToken(token: string): Promise<JWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    if (
      typeof payload.userId !== "string" ||
      typeof payload.tenantId !== "string" ||
      typeof payload.role !== "string"
    ) {
      return null;
    }
    return payload as unknown as JWTPayload;
  } catch {
    return null;
  }
}

export async function getTokenFromCookies(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get("token")?.value || null;
}

/**
 * Joriy autentifikatsiyadan o'tgan foydalanuvchini olish (Server Components uchun cached).
 * tenantId va tenant.isActive qat'iy tekshiriladi.
 *
 * API route handlerlarda request parametri bilan chaqirilganda cache ishlamaydi —
 * har safar yangi so'rov yuboriladi.
 */
export const getCurrentUser = cache(async (request?: Request) => {
  const payload = request
    ? await getAuthFromRequest(request)
    : await (async () => {
        const token = await getTokenFromCookies();
        return token ? verifyToken(token) : null;
      })();

  if (!payload) return null;

  const user = await prisma.user.findFirst({
    where: {
      id: payload.userId,
      tenantId: payload.tenantId,
      isActive: true,
      ...(payload.role === "SUPER_ADMIN"
        ? {}
        : {
            tenant: {
              isActive: true,
            },
          }),
    },
    select: {
      id: true,
      fullName: true,
      phone: true,
      role: true,
      branchId: true,
      tenantId: true,
      isActive: true,
      salaryPercent: true,
      fixedSalary: true,
      tenant: {
        select: {
          id: true,
          name: true,
          subdomain: true,
          plan: true,
          maxStudents: true,
          isActive: true,
          subscriptionEndsAt: true,
        },
      },
      branch: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  if (
    user &&
    payload.role !== "SUPER_ADMIN" &&
    isTenantSubscriptionExpired(user.tenant.subscriptionEndsAt)
  ) {
    return null;
  }

  return user;
});

/**
 * Joriy o'quv markaz (Tenant) ni olish helperi (Server Components uchun cached).
 * Server Components, Server Actions va API Route Handlerlarda ishlatiladi.
 */
export const getCurrentTenant = cache(async (request?: Request) => {
  const payload = request
    ? await getAuthFromRequest(request)
    : await (async () => {
        const token = await getTokenFromCookies();
        return token ? verifyToken(token) : null;
      })();

  if (!payload) return null;

  const tenant = await prisma.tenant.findFirst({
    where: {
      id: payload.tenantId,
      ...(payload.role === "SUPER_ADMIN" ? {} : { isActive: true }),
    },
  });

  if (
    tenant &&
    payload.role !== "SUPER_ADMIN" &&
    (!tenant.isActive || isTenantSubscriptionExpired(tenant.subscriptionEndsAt))
  ) {
    return null;
  }

  return tenant;
});

/**
 * API route handler ichida ishlatish uchun.
 * Request header (Bearer) yoki cookiedan token olib, JWTPayload qaytaradi.
 */
export async function getAuthFromRequest(
  request: Request
): Promise<JWTPayload | null> {
  const authHeader = request.headers.get("Authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    return verifyToken(token);
  }

  const cookieHeader = request.headers.get("cookie") || "";
  const tokenMatch = cookieHeader.match(/(?:^|;\s*)token=([^;]+)/);
  if (tokenMatch) {
    return verifyToken(decodeURIComponent(tokenMatch[1]));
  }

  return null;
}

/**
 * Prisma so'rovlari uchun tenantId filtrini qo'shish helperi.
 * Barcha DB so'rovlarda shu filter ishlatiladi.
 */
export function withTenant(tenantId: string) {
  return { tenantId };
}
