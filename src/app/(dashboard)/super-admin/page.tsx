import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getSuperAdminTenants } from "@/lib/super-admin";
import { SuperAdminClient } from "@/components/super-admin/super-admin-client";

export default function SuperAdminPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 rounded-xl border bg-muted/20 animate-pulse" />
      }
    >
      <SuperAdminContent />
    </Suspense>
  );
}

async function SuperAdminContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  if (user.role !== "SUPER_ADMIN") {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border bg-card p-12 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="text-lg font-semibold">Kirish taqiqlangan (403)</h1>
        <p className="max-w-md text-sm text-muted-foreground">
          Bu sahifa faqat platforma Super-Admini (SUPER_ADMIN) uchun
          mo&apos;ljallangan.
        </p>
      </div>
    );
  }

  const tenants = await getSuperAdminTenants();
  return <SuperAdminClient tenants={tenants} />;
}
