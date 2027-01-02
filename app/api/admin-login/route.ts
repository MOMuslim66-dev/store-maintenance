import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

function safeEqual(a: string, b: string): boolean {
  const ha = createHmac("sha256", "admin-login-compare").update(a).digest();
  const hb = createHmac("sha256", "admin-login-compare").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export async function POST(req: Request) {
  try {
    const valid = (process.env.ADMIN_PASSWORD || "").trim();
    if (!valid) {
      return NextResponse.json(
        { success: false, error: "admin_password_not_configured" },
        { status: 503 }
      );
    }

    const body = (await req.json()) as { password?: string };
    const password = typeof body?.password === "string" ? body.password : "";

    if (password && safeEqual(password, valid)) {
      return NextResponse.json({ success: true });
    }
    return NextResponse.json({ success: false }, { status: 401 });
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid request payload" },
      { status: 400 }
    );
  }
}
