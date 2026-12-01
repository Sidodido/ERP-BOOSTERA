"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { DepartmentType, Prisma, Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import {
  syncAllGoalsForMonth,
  calculateLiveMetricAchieved,
  ensureEmployeeProfile,
} from "@/lib/goals-sync";
import { MONTH_NAMES_FR, ROLE_LABELS_FR, normalizeGoalMetric } from "@/lib/goals-constants";

async function requireAdminUser() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Non authentifié");
  if (user.role !== "ADMIN") {
    throw new Error("Accès refusé : cette action est réservée au rôle Administrateur.");
  }
  return user;
}

export async function getTeamsDataAction(monthParam?: number, yearParam?: number) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Non authentifié");

  const now = new Date();
  const currentMonth = monthParam || now.getMonth() + 1;
  const currentYear = yearParam || now.getFullYear();

  // Synchronisation automatique en temps réel des objectifs avec les actions réelles
  await syncAllGoalsForMonth(currentMonth, currentYear);

  // 1. Employees with department & assigned tasks
  const employees = await prisma.employee.findMany({
    where: { isActive: true },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          avatarUrl: true,
          assignedTasks: {
            where: { status: { not: "COMPLETED" } },
            select: { id: true, title: true, priority: true, status: true },
          },
        },
      },
      goals: {
        where: { month: currentMonth, year: currentYear },
      },
      reviews: {
        orderBy: { reviewDate: "desc" },
        take: 3,
        include: {
          reviewer: { select: { name: true } },
        },
      },
    },
    orderBy: { firstName: "asc" },
  });

  // Group by Department
  const departmentGroups: Record<
    string,
    {
      name: string;
      label: string;
      leadName?: string;
      members: any[];
      activeTasksCount: number;
    }
  > = {
    COMMERCIAL: {
      name: "COMMERCIAL",
      label: "Pôle Commercial & Prospection",
      members: [],
      activeTasksCount: 0,
    },
    DEVELOPMENT: {
      name: "DEVELOPMENT",
      label: "Pôle Développement Web & Tech",
      members: [],
      activeTasksCount: 0,
    },
    ADMINISTRATION: {
      name: "ADMINISTRATION",
      label: "Direction & Administration",
      members: [],
      activeTasksCount: 0,
    },
  };

  for (const emp of employees) {
    const deptKey = emp.department in departmentGroups ? emp.department : "ADMINISTRATION";
    const tasksCount = emp.user?.assignedTasks.length || 0;
    departmentGroups[deptKey].activeTasksCount += tasksCount;
    departmentGroups[deptKey].members.push({
      id: emp.id,
      userId: emp.userId,
      name: `${emp.firstName} ${emp.lastName}`,
      position: emp.position,
      email: emp.email || emp.user?.email,
      phone: emp.phone,
      activeTasksCount: tasksCount,
      goals: emp.goals.map((g) => ({
        ...g,
        targetValue: Number(g.targetValue),
        achievedValue: Number(g.achievedValue),
      })),
      reviews: emp.reviews.map((r) => ({
        ...r,
        scorePercentage: Number(r.scorePercentage),
        commercialScore: r.commercialScore ? Number(r.commercialScore) : null,
        technicalScore: r.technicalScore ? Number(r.technicalScore) : null,
      })),
    });
  }

  // 2. All active goals for the month
  const allGoals = await prisma.employeeGoal.findMany({
    where: { month: currentMonth, year: currentYear },
    include: {
      employee: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          position: true,
          userId: true,
          user: { select: { id: true, role: true } },
        },
      },
    },
  });

  // 3. Recent Performance Reviews
  const recentReviews = await prisma.performanceReview.findMany({
    orderBy: { reviewDate: "desc" },
    take: 15,
    include: {
      employee: {
        select: { id: true, firstName: true, lastName: true, position: true },
      },
      reviewer: {
        select: { id: true, name: true },
      },
    },
  });

  return {
    month: currentMonth,
    year: currentYear,
    departments: Object.values(departmentGroups),
    goals: allGoals.map((g) => ({
      ...g,
      targetValue: Number(g.targetValue),
      achievedValue: Number(g.achievedValue),
    })),
    recentReviews: recentReviews.map((r) => ({
      ...r,
      scorePercentage: Number(r.scorePercentage),
      commercialScore: r.commercialScore ? Number(r.commercialScore) : null,
      technicalScore: r.technicalScore ? Number(r.technicalScore) : null,
    })),
    employeesList: employees.map((e) => ({
      id: e.id,
      userId: e.userId,
      name: `${e.firstName} ${e.lastName}`,
      position: e.position,
      role: e.user?.role || "SALES_REP",
    })),
  };
}

export async function getGoalAssignmentTargetsAction() {
  await requireAdminUser();

  const users = await prisma.user.findMany({
    where: {
      isActive: true,
      status: { in: ["ACTIVE", "APPROVED"] },
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      phone: true,
      employee: {
        select: {
          id: true,
          position: true,
          department: true,
        },
      },
    },
    orderBy: [{ role: "asc" }, { name: "asc" }],
  });

  const roleCounts: Record<string, number> = {};
  for (const u of users) {
    roleCounts[u.role] = (roleCounts[u.role] || 0) + 1;
  }

  return {
    collaborators: users.map((u) => ({
      userId: u.id,
      employeeId: u.employee?.id || null,
      name: u.name,
      email: u.email,
      role: u.role,
      roleLabel: ROLE_LABELS_FR[u.role] || u.role,
      position: u.employee?.position || ROLE_LABELS_FR[u.role] || u.role,
    })),
    roleCounts,
  };
}

export async function assignMonthlyGoalsAction(input: {
  targetType: "USER" | "ROLE";
  targetUserIds?: string[];
  targetRole?: string; // Role | "ALL_NON_ADMIN" | "ALL"
  month: number;
  year: number;
  goals: Array<{ metric: string; targetValue: number }>;
  overwriteExisting?: boolean;
}) {
  const admin = await requireAdminUser();

  const month = Number(input.month);
  const year = Number(input.year);
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error("Mois invalide.");
  }
  if (!Number.isInteger(year) || year < 2020 || year > 2100) {
    throw new Error("Année invalide.");
  }

  const validGoals = (input.goals || [])
    .map((g) => ({
      metric: normalizeGoalMetric(g.metric),
      targetValue: Number(g.targetValue),
    }))
    .filter((g) => g.metric && Number.isFinite(g.targetValue) && g.targetValue > 0);

  if (validGoals.length === 0) {
    throw new Error("Veuillez définir au moins un objectif avec une cible positive.");
  }

  // Resolve target users
  let targetUsers: Array<{
    id: string;
    name: string;
    email: string;
    role: Role;
    phone: string | null;
  }> = [];

  if (input.targetType === "USER") {
    const userIds = Array.from(new Set((input.targetUserIds || []).filter(Boolean)));
    if (userIds.length === 0) {
      throw new Error("Veuillez sélectionner au moins un collaborateur.");
    }
    targetUsers = await prisma.user.findMany({
      where: {
        id: { in: userIds },
        isActive: true,
      },
      select: { id: true, name: true, email: true, role: true, phone: true },
    });
  } else {
    const roleFilter = (input.targetRole || "").trim();
    if (!roleFilter) {
      throw new Error("Veuillez sélectionner un rôle cible.");
    }

    const whereClause: Prisma.UserWhereInput = {
      isActive: true,
      status: { in: ["ACTIVE", "APPROVED"] },
    };

    if (roleFilter === "ALL_NON_ADMIN") {
      whereClause.role = { not: "ADMIN" };
    } else if (roleFilter !== "ALL") {
      whereClause.role = roleFilter as Role;
    }

    targetUsers = await prisma.user.findMany({
      where: whereClause,
      select: { id: true, name: true, email: true, role: true, phone: true },
    });
  }

  if (targetUsers.length === 0) {
    throw new Error("Aucun collaborateur actif trouvé pour cette sélection.");
  }

  const overwrite = input.overwriteExisting !== false;
  const startOfMonth = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const endOfMonth = new Date(year, month, 0, 23, 59, 59, 999);

  let createdCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  const monthLabel = MONTH_NAMES_FR[month - 1] || `${month}`;

  for (const targetUser of targetUsers) {
    const emp = await ensureEmployeeProfile({
      id: targetUser.id,
      name: targetUser.name,
      email: targetUser.email,
      role: targetUser.role,
      phone: targetUser.phone,
    });
    if (!emp) continue;

    let userChanged = false;

    for (const item of validGoals) {
      const metricVariants =
        item.metric === "CA_DA" ? ["CA_DA", "CA"] : [item.metric];

      const existing = await prisma.employeeGoal.findFirst({
        where: {
          employeeId: emp.id,
          month,
          year,
          metric: { in: metricVariants },
        },
      });

      const liveAchieved = await calculateLiveMetricAchieved(
        item.metric,
        targetUser.id,
        startOfMonth,
        endOfMonth,
        emp.department
      );

      if (existing) {
        if (overwrite) {
          await prisma.employeeGoal.update({
            where: { id: existing.id },
            data: {
              metric: item.metric,
              targetValue: new Prisma.Decimal(item.targetValue),
              achievedValue: new Prisma.Decimal(liveAchieved),
            },
          });
          updatedCount++;
          userChanged = true;
        } else {
          skippedCount++;
        }
      } else {
        await prisma.employeeGoal.create({
          data: {
            employeeId: emp.id,
            month,
            year,
            metric: item.metric,
            targetValue: new Prisma.Decimal(item.targetValue),
            achievedValue: new Prisma.Decimal(liveAchieved),
          },
        });
        createdCount++;
        userChanged = true;
      }
    }

    if (userChanged && targetUser.id !== admin.id) {
      await prisma.notification
        .create({
          data: {
            userId: targetUser.id,
            type: "SYSTEM",
            title: `Nouveaux objectifs mensuels (${monthLabel} ${year})`,
            message: `${admin.name} a fixé ou mis à jour vos objectifs mensuels (${validGoals.length} indicateur${validGoals.length > 1 ? "s" : ""}) pour ${monthLabel} ${year}.`,
            link: "/dashboard",
          },
        })
        .catch(() => {});
    }
  }

  revalidatePath("/dashboard");
  revalidatePath("/equipes");
  revalidatePath("/rh");
  revalidatePath("/collaborateurs");

  return {
    success: true,
    affectedUsersCount: targetUsers.length,
    createdCount,
    updatedCount,
    skippedCount,
  };
}

export async function createEmployeeGoalAction(data: {
  employeeId: string;
  month: number;
  year: number;
  metric: string;
  targetValue: number;
}) {
  await requireAdminUser();

  const emp = await prisma.employee.findUnique({
    where: { id: data.employeeId },
    select: { userId: true, department: true },
  });
  if (!emp) throw new Error("Collaborateur introuvable");

  const month = Number(data.month);
  const year = Number(data.year);
  const metric = normalizeGoalMetric(data.metric);
  const startOfMonth = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const endOfMonth = new Date(year, month, 0, 23, 59, 59, 999);

  const initialAchieved = emp.userId
    ? await calculateLiveMetricAchieved(
        metric,
        emp.userId,
        startOfMonth,
        endOfMonth,
        emp.department
      )
    : 0;

  const metricVariants = metric === "CA_DA" ? ["CA_DA", "CA"] : [metric];
  const existing = await prisma.employeeGoal.findFirst({
    where: {
      employeeId: data.employeeId,
      month,
      year,
      metric: { in: metricVariants },
    },
  });

  const goal = existing
    ? await prisma.employeeGoal.update({
        where: { id: existing.id },
        data: {
          metric,
          targetValue: new Prisma.Decimal(Number(data.targetValue)),
          achievedValue: new Prisma.Decimal(initialAchieved),
        },
      })
    : await prisma.employeeGoal.create({
        data: {
          employeeId: data.employeeId,
          month,
          year,
          metric,
          targetValue: new Prisma.Decimal(Number(data.targetValue)),
          achievedValue: new Prisma.Decimal(initialAchieved),
        },
      });

  revalidatePath("/equipes");
  revalidatePath("/rh");
  revalidatePath("/dashboard");
  return { success: true, goalId: goal.id };
}

export async function updateEmployeeGoalTargetAction(id: string, targetValue: number) {
  await requireAdminUser();

  const val = Number(targetValue);
  if (!Number.isFinite(val) || val <= 0) {
    throw new Error("La valeur cible doit être supérieure à 0.");
  }

  await prisma.employeeGoal.update({
    where: { id },
    data: {
      targetValue: new Prisma.Decimal(val),
    },
  });

  revalidatePath("/equipes");
  revalidatePath("/rh");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateEmployeeGoalAction(id: string, achievedValue: number) {
  await requireAdminUser();

  await prisma.employeeGoal.update({
    where: { id },
    data: {
      achievedValue: new Prisma.Decimal(Number(achievedValue)),
    },
  });

  revalidatePath("/equipes");
  revalidatePath("/rh");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function deleteEmployeeGoalAction(id: string) {
  await requireAdminUser();

  await prisma.employeeGoal.delete({
    where: { id },
  });

  revalidatePath("/equipes");
  revalidatePath("/rh");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function syncGoalsAction(monthParam?: number, yearParam?: number) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Non authentifié");

  const now = new Date();
  const currentMonth = monthParam || now.getMonth() + 1;
  const currentYear = yearParam || now.getFullYear();

  const synced = await syncAllGoalsForMonth(currentMonth, currentYear);
  revalidatePath("/equipes");
  revalidatePath("/rh");
  revalidatePath("/dashboard");
  return { success: true, syncedCount: synced.length, goals: synced };
}

export async function createPerformanceReviewAction(data: {
  employeeId: string;
  scorePercentage: number;
  commercialScore?: number;
  technicalScore?: number;
  feedback?: string;
}) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Non authentifié");

  const review = await prisma.performanceReview.create({
    data: {
      employeeId: data.employeeId,
      reviewerId: user.id,
      scorePercentage: new Prisma.Decimal(Number(data.scorePercentage)),
      commercialScore: data.commercialScore
        ? new Prisma.Decimal(Number(data.commercialScore))
        : null,
      technicalScore: data.technicalScore
        ? new Prisma.Decimal(Number(data.technicalScore))
        : null,
      feedback: data.feedback?.trim() || null,
    },
  });

  revalidatePath("/equipes");
  return { success: true, reviewId: review.id };
}
