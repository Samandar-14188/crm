import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentTenant, getCurrentUser } from "@/lib/auth";
import { resolveBranchContext } from "@/lib/branch";
import { getStudentsPageData } from "@/lib/students";
import { StudentsClient } from "@/components/students/students-client";

export default function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="h-64 rounded-xl border bg-muted/20 animate-pulse" />
      }
    >
      <StudentsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function StudentsContent({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const [user, tenant, params] = await Promise.all([
    getCurrentUser(),
    getCurrentTenant(),
    searchParams,
  ]);

  if (!user || !tenant) redirect("/login");

  const { activeBranch } = await resolveBranchContext(tenant.id, user.branchId);
  if (!activeBranch) {
    return (
      <div className="rounded-xl border bg-card p-8 text-center text-muted-foreground">
        Filial topilmadi.
      </div>
    );
  }

  const data = await getStudentsPageData(tenant.id, activeBranch.id);
  if (!data) return null;

  return (
    <StudentsClient
      key={data.branchId}
      data={data}
      initialQuery={(params.q || "").trim()}
      userRole={user.role}
    />
  );
}
