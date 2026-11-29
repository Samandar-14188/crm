import { redirect } from "next/navigation";
import { getCurrentTenant, getCurrentUser } from "@/lib/auth";
import { getAuditLogsPageData } from "@/lib/audit";
import { AuditLogClient } from "@/components/audit-log/audit-log-client";

export default async function AuditLogPage() {
  const [tenant, user] = await Promise.all([
    getCurrentTenant(),
    getCurrentUser(),
  ]);

  if (!tenant || !user) {
    redirect("/login");
  }

  if (user.role !== "OWNER") {
    redirect("/");
  }

  const data = await getAuditLogsPageData(tenant.id);

  return <AuditLogClient initialData={data} />;
}
