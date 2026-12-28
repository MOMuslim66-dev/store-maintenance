import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { password?: string };
    const password = typeof body?.password === "string" ? body.password : "";
    const valid = process.env.ADMIN_PASSWORD || "123456";

    if (password && password === valid) {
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
