import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getHomePathForRole } from "@/lib/format";

export default function DashboardHomePage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 rounded-xl border bg-muted/20 animate-pulse" />
      }
    >
      <HomeRoleRouter />
    </Suspense>
  );
}

async function HomeRoleRouter() {
  const user = await getCurrentUser();
  redirect(getHomePathForRole(user?.role));
  return null;
}
