import { NextResponse } from "next/server";
import { sendDebtReminders } from "@/lib/debt-reminders";

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (cronSecret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    const result = await sendDebtReminders({});
    return NextResponse.json({
      ok: true,
      ...result,
    });
  } catch (error) {
    console.error("Cron debt-reminders error:", error);
    return NextResponse.json(
      { error: "Cron job failed" },
      { status: 500 }
    );
  }
}
