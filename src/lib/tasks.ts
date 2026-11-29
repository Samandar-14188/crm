import { prisma } from "./prisma";
import { withTenant } from "./auth";

export interface TaskItem {
  id: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  isDone: boolean;
  createdAt: string;
  assignedToId: string | null;
  assignedToName: string | null;
}

export interface TaskStaffOption {
  id: string;
  fullName: string;
  role: string;
}

export interface TasksPagePayload {
  branchId: string;
  branchName: string;
  tasks: TaskItem[];
  staff: TaskStaffOption[];
}

export async function getTasksPageData(
  tenantId: string,
  branchId: string
): Promise<TasksPagePayload | null> {
  const branch = await prisma.branch.findFirst({
    where: { id: branchId, ...withTenant(tenantId) },
    select: { id: true, name: true },
  });

  if (!branch) return null;

  const [tasks, staff] = await Promise.all([
    prisma.task.findMany({
      where: { ...withTenant(tenantId), branchId: branch.id },
      select: {
        id: true,
        title: true,
        description: true,
        dueDate: true,
        isDone: true,
        createdAt: true,
        assignedTo: { select: { id: true, fullName: true } },
      },
      orderBy: [{ isDone: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }],
    }),
    prisma.user.findMany({
      where: {
        ...withTenant(tenantId),
        isActive: true,
        role: { not: "SUPER_ADMIN" },
      },
      select: { id: true, fullName: true, role: true },
      orderBy: { fullName: "asc" },
    }),
  ]);

  return {
    branchId: branch.id,
    branchName: branch.name,
    tasks: tasks.map((t) => ({
      id: t.id,
      title: t.title,
      description: t.description,
      dueDate: t.dueDate ? t.dueDate.toISOString() : null,
      isDone: t.isDone,
      createdAt: t.createdAt.toISOString(),
      assignedToId: t.assignedTo?.id ?? null,
      assignedToName: t.assignedTo?.fullName ?? null,
    })),
    staff,
  };
}
