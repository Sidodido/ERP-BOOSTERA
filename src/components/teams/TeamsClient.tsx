"use client";

import React, { useState, useTransition, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Layers,
  Users,
  Target,
  Plus,
  CheckCircle2,
  TrendingUp,
  X,
  Briefcase,
  MessageSquare,
  RefreshCw,
  Flame,
  Clock,
  Sparkles,
  PhoneCall,
  Calendar,
  Trash2,
  Pencil,
  Check,
} from "lucide-react";
import {
  updateEmployeeGoalAction,
  updateEmployeeGoalTargetAction,
  deleteEmployeeGoalAction,
  syncGoalsAction,
} from "@/actions/teams";
import { AdminMonthlyGoalsModal } from "@/components/goals/AdminMonthlyGoalsModal";
import { GOAL_METRICS_OPTIONS, MONTH_NAMES_FR, ROLE_LABELS_FR } from "@/lib/goals-constants";

interface DepartmentData {
  name: string;
  label: string;
  members: {
    id: string;
    userId: string;
    name: string;
    position: string;
    email?: string | null;
    phone?: string | null;
    activeTasksCount: number;
    goals: {
      id: string;
      metric: string;
      targetValue: number;
      achievedValue: number;
    }[];
    reviews: {
      id: string;
      scorePercentage: number;
      feedback?: string | null;
    }[];
  }[];
  activeTasksCount: number;
}

interface GoalItem {
  id: string;
  employeeId: string;
  metric: string;
  targetValue: number;
  achievedValue: number;
  employee: {
    id: string;
    firstName: string;
    lastName: string;
    position: string;
    user?: { id: string; role: string } | null;
  };
}

interface ReviewItem {
  id: string;
  scorePercentage: number;
  commercialScore?: number | null;
  technicalScore?: number | null;
  feedback?: string | null;
  reviewDate: Date | string;
  employee: { id: string; firstName: string; lastName: string; position: string };
  reviewer: { id: string; name: string };
}

interface TeamsClientProps {
  month: number;
  year: number;
  departments: DepartmentData[];
  goals: GoalItem[];
  recentReviews?: ReviewItem[];
  employeesList: { id: string; userId?: string; name: string; position: string; role?: string }[];
  initialTab?: string;
  userRole?: string;
}

export function TeamsClient({
  month,
  year,
  departments,
  goals,
  recentReviews = [],
  employeesList,
  initialTab,
  userRole = "SALES_REP",
}: TeamsClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const validTab = (t?: string | null): "DEPARTMENTS" | "GOALS" => {
    if (!t) return "DEPARTMENTS";
    const upper = t.toUpperCase();
    if (upper === "GOALS" || upper === "OBJECTIFS") return "GOALS";
    return "DEPARTMENTS";
  };

  const [activeTab, setActiveTabState] = useState<"DEPARTMENTS" | "GOALS">(
    validTab(initialTab || searchParams.get("tab"))
  );

  const setActiveTab = (tab: "DEPARTMENTS" | "GOALS") => {
    setActiveTabState(tab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (tab === "DEPARTMENTS") {
        url.searchParams.delete("tab");
      } else {
        url.searchParams.set("tab", tab);
      }
      window.history.replaceState({}, "", url.toString());
    }
  };

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam) {
      setActiveTabState(validTab(tabParam));
    }
  }, [searchParams]);

  const isAdmin = userRole === "ADMIN";

  const [isPending, startTransition] = useTransition();
  const [isSyncing, setIsSyncing] = useState(false);

  // Modals & Filters
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [goalRoleFilter, setGoalRoleFilter] = useState<string>("ALL");
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [editingGoalTarget, setEditingGoalTarget] = useState<number>(0);

  const handleSaveGoalTarget = (id: string) => {
    if (editingGoalTarget <= 0) {
      alert("La cible doit être supérieure à 0.");
      return;
    }
    startTransition(async () => {
      try {
        await updateEmployeeGoalTargetAction(id, editingGoalTarget);
        setEditingGoalId(null);
        router.refresh();
      } catch (err: any) {
        alert(err.message || "Erreur lors de la modification de la cible");
      }
    });
  };

  const handleUpdateGoalProgress = (id: string, current: number, delta: number) => {
    const nextVal = Math.max(0, current + delta);
    startTransition(async () => {
      try {
        await updateEmployeeGoalAction(id, nextVal);
        router.refresh();
      } catch (err: any) {
        alert(err.message || "Erreur");
      }
    });
  };

  const handleDeleteGoal = (id: string, label?: string) => {
    const confirmed = window.confirm(
      label
        ? `Êtes-vous sûr de vouloir supprimer l'objectif pour ${label} ?`
        : "Êtes-vous sûr de vouloir supprimer cet objectif ?"
    );
    if (!confirmed) return;

    startTransition(async () => {
      try {
        await deleteEmployeeGoalAction(id);
        router.refresh();
      } catch (err: any) {
        alert(err.message || "Erreur lors de la suppression de l'objectif");
      }
    });
  };

  const handleSyncGoals = async () => {
    setIsSyncing(true);
    try {
      await syncGoalsAction(month, year);
      router.refresh();
    } catch (err: any) {
      alert("Erreur lors de la synchronisation des objectifs");
    } finally {
      setIsSyncing(false);
    }
  };

  const handlePeriodChange = (nextMonth: number, nextYear: number) => {
    const url = new URL(window.location.href);
    url.searchParams.set("tab", "GOALS");
    url.searchParams.set("month", String(nextMonth));
    url.searchParams.set("year", String(nextYear));
    router.push(url.pathname + url.search);
  };

  const filteredGoals =
    goalRoleFilter === "ALL"
      ? goals
      : goals.filter((g) => g.employee.user?.role === goalRoleFilter);

  const distinctGoalRoles = Array.from(
    new Set(goals.map((g) => g.employee.user?.role).filter(Boolean) as string[])
  );

  const totalMembers = departments.reduce((acc, d) => acc + d.members.length, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-100 flex items-center gap-2.5">
            <Layers className="w-7 h-7 text-indigo-400" />
            Organisation des Équipes & Pôles
          </h1>
          <p className="text-sm text-neutral-400 mt-1">
            Structuration opérationnelle de l'agence, suivi des pôles et des objectifs mensuels.
          </p>
        </div>
        {isAdmin && (
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setShowGoalModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm transition shadow-lg shadow-indigo-600/20 cursor-pointer"
            >
              <Target className="w-4 h-4" /> Fixer Objectifs (Collab. & Rôles)
            </button>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-neutral-800 pb-3">
        <button
          onClick={() => setActiveTab("DEPARTMENTS")}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
            activeTab === "DEPARTMENTS"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
              : "text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800/50"
          }`}
        >
          Pôles de l'Agence ({departments.filter((d) => d.members.length > 0).length})
        </button>
        <button
          onClick={() => setActiveTab("GOALS")}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
            activeTab === "GOALS"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
              : "text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800/50"
          }`}
        >
          Objectifs Mensuels ({goals.length})
        </button>
      </div>

      {/* TAB 1: DEPARTMENTS GRID */}
      {activeTab === "DEPARTMENTS" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {departments.map((dept) => (
            <div
              key={dept.name}
              className="bg-neutral-900/70 border border-neutral-800 rounded-2xl overflow-hidden shadow-sm flex flex-col"
            >
              <div className="p-4 bg-neutral-950/60 border-b border-neutral-800 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-neutral-200 text-sm">{dept.label}</h3>
                  <span className="text-xs text-neutral-400">
                    {dept.members.length} collaborateur{dept.members.length > 1 ? "s" : ""}
                  </span>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-neutral-800 text-xs font-semibold text-neutral-300">
                  {dept.activeTasksCount} tâches en cours
                </span>
              </div>

              <div className="p-4 space-y-3 flex-1 divide-y divide-neutral-800/50">
                {dept.members.length === 0 ? (
                  <div className="py-8 text-center text-xs text-neutral-500">
                    Aucun collaborateur affecté à ce pôle.
                  </div>
                ) : (
                  dept.members.map((m) => (
                    <div key={m.id} className="pt-3 first:pt-0">
                      <div className="flex items-center justify-between">
                        <div className="font-semibold text-neutral-200 text-sm">
                          {m.name}
                        </div>
                        <span className="text-[11px] text-indigo-400 font-medium">
                          {m.position}
                        </span>
                      </div>

                      {m.phone && (
                        <div className="text-xs text-neutral-400 font-mono mt-0.5">
                          {m.phone}
                        </div>
                      )}

                      {/* Goals snapshot if any */}
                      {m.goals.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {m.goals.map((g) => {
                            const pct = Math.min(
                              100,
                              Math.round((g.achievedValue / g.targetValue) * 100)
                            );
                            return (
                              <div key={g.id} className="text-[11px]">
                                <div className="flex justify-between text-neutral-400">
                                  <span>{g.metric}</span>
                                  <span className="font-mono">
                                    {g.achievedValue} / {g.targetValue} ({pct}%)
                                  </span>
                                </div>
                                <div className="w-full bg-neutral-800 h-1 rounded-full mt-0.5 overflow-hidden">
                                  <div
                                    className="bg-indigo-500 h-full"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: GOALS LIST */}
      {activeTab === "GOALS" && (
        <div className="bg-neutral-900/70 border border-neutral-800 rounded-2xl overflow-hidden shadow-sm">
          <div className="p-4 bg-neutral-950/40 border-b border-neutral-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold text-neutral-200">
                  Objectifs Mensuels ({MONTH_NAMES_FR[month - 1]} {year})
                </span>
                <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-950/50 text-emerald-400 text-[10px] font-bold border border-emerald-800/40">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Synchronisation Active ⚡
                </span>
              </div>
              <p className="text-xs text-neutral-400 mt-0.5">
                Les valeurs réalisées sont calculées en direct d'après les appels, rendez-vous, clients signés et livrables réels.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Period Selectors */}
              <select
                value={month}
                onChange={(e) => handlePeriodChange(Number(e.target.value), year)}
                className="h-8 bg-neutral-900 border border-neutral-700 rounded-lg px-2.5 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                title="Mois"
              >
                {MONTH_NAMES_FR.map((mName, idx) => (
                  <option key={mName} value={idx + 1}>
                    {mName}
                  </option>
                ))}
              </select>

              <select
                value={year}
                onChange={(e) => handlePeriodChange(month, Number(e.target.value))}
                className="h-8 bg-neutral-900 border border-neutral-700 rounded-lg px-2 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                title="Année"
              >
                {[new Date().getFullYear() - 1, new Date().getFullYear(), new Date().getFullYear() + 1].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>

              {/* Role Filter */}
              <select
                value={goalRoleFilter}
                onChange={(e) => setGoalRoleFilter(e.target.value)}
                className="h-8 bg-neutral-900 border border-neutral-700 rounded-lg px-2.5 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                title="Filtrer par rôle"
              >
                <option value="ALL">Tous les rôles ({goals.length})</option>
                {distinctGoalRoles.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS_FR[r] || r}
                  </option>
                ))}
              </select>

              <button
                onClick={handleSyncGoals}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold border border-neutral-700 transition disabled:opacity-50 cursor-pointer"
                title="Recalculer en direct depuis les actions réelles"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${isSyncing ? "animate-spin" : ""}`} />
                <span>{isSyncing ? "Calcul..." : "Actualiser"}</span>
              </button>

              {isAdmin && (
                <button
                  onClick={() => setShowGoalModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition shadow-sm shadow-indigo-600/30 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Fixer Objectifs
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-neutral-800 bg-neutral-950/40 text-neutral-400 text-xs uppercase font-semibold">
                  <th className="py-3.5 px-4">Collaborateur & Rôle</th>
                  <th className="py-3.5 px-4">Métrique</th>
                  <th className="py-3.5 px-4 text-center">Cible</th>
                  <th className="py-3.5 px-4 text-center">Réalisé en Direct ⚡</th>
                  <th className="py-3.5 px-4">Progression & Statut</th>
                  {isAdmin && <th className="py-3.5 px-4 text-right">Actions (Admin)</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800/60">
                {filteredGoals.length === 0 ? (
                  <tr>
                    <td colSpan={isAdmin ? 6 : 5} className="py-12 text-center text-neutral-400">
                      Aucun objectif fixé pour ce mois.
                    </td>
                  </tr>
                ) : (
                  filteredGoals.map((g) => {
                    const pct = Math.min(
                      100,
                      g.targetValue > 0 ? Math.round((g.achievedValue / g.targetValue) * 100) : 0
                    );
                    const isOver = g.achievedValue > g.targetValue;
                    const metricMeta = GOAL_METRICS_OPTIONS.find(
                      (m) => m.value === g.metric || (g.metric === "CA" && m.value === "CA_DA")
                    );
                    const empRole = g.employee.user?.role;
                    const isEditingThis = editingGoalId === g.id;

                    return (
                      <tr key={g.id} className="hover:bg-neutral-800/30 transition">
                        <td className="py-3 px-4 font-semibold text-neutral-200">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span>{g.employee.firstName} {g.employee.lastName}</span>
                            {empRole && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/10 text-blue-300 border border-blue-500/20">
                                {ROLE_LABELS_FR[empRole] || empRole}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-neutral-400 font-normal">{g.employee.position}</div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-indigo-950/60 text-indigo-400 border border-indigo-800/30">
                            {metricMeta?.label || g.metric}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-bold text-neutral-200">
                          {isEditingThis && isAdmin ? (
                            <div className="inline-flex items-center gap-1">
                              <input
                                type="number"
                                min="1"
                                value={editingGoalTarget}
                                onChange={(e) => setEditingGoalTarget(Number(e.target.value))}
                                className="w-24 h-7 px-2 rounded-lg bg-neutral-950 border border-indigo-500 text-xs font-mono text-center text-white focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveGoalTarget(g.id)}
                                disabled={isPending}
                                className="p-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                                title="Valider"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingGoalId(null)}
                                className="p-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-300 cursor-pointer"
                                title="Annuler"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span>{g.targetValue}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-bold text-emerald-400">
                          <span className="inline-flex items-center gap-1.5">
                            {g.achievedValue}
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0 animate-pulse" title="Synchronisé en direct avec la base de données" />
                          </span>
                        </td>
                        <td className="py-3 px-4 w-52">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-xs font-mono">
                              <span className={pct >= 100 ? "text-emerald-400 font-bold" : "text-neutral-300 font-bold"}>
                                {pct}%
                              </span>
                              {pct >= 100 ? (
                                <span className="text-[10px] text-emerald-400 font-semibold flex items-center gap-0.5">
                                  <CheckCircle2 className="w-3 h-3" /> {isOver ? "Dépassement 🚀" : "Atteint 🎯"}
                                </span>
                              ) : pct >= 70 ? (
                                <span className="text-[10px] text-amber-400 font-semibold flex items-center gap-0.5">
                                  <Flame className="w-3 h-3" /> En bonne voie
                                </span>
                              ) : (
                                <span className="text-[10px] text-neutral-400 font-semibold">
                                  En cours
                                </span>
                              )}
                            </div>
                            <div className="w-full bg-neutral-800 h-2 rounded-full overflow-hidden">
                              <div
                                className={`h-full transition-all duration-300 ${
                                  pct >= 100
                                    ? "bg-gradient-to-r from-emerald-500 to-teal-400"
                                    : pct >= 70
                                    ? "bg-gradient-to-r from-amber-500 to-yellow-400"
                                    : "bg-gradient-to-r from-indigo-500 to-blue-500"
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        {isAdmin && (
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => {
                                  setEditingGoalId(g.id);
                                  setEditingGoalTarget(g.targetValue);
                                }}
                                title="Modifier la cible"
                                className="p-1 rounded bg-neutral-800 hover:bg-neutral-700 text-indigo-400 border border-neutral-700 transition cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() =>
                                  handleUpdateGoalProgress(g.id, g.achievedValue, -1)
                                }
                                title="Diminuer manuellement (-1)"
                                className="px-2 py-0.5 rounded bg-neutral-100 hover:bg-neutral-200 text-neutral-700 border border-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 dark:text-neutral-300 dark:border-transparent text-xs font-bold cursor-pointer transition"
                              >
                                -1
                              </button>
                              <button
                                onClick={() =>
                                  handleUpdateGoalProgress(g.id, g.achievedValue, 1)
                                }
                                title="Augmenter manuellement (+1)"
                                className="px-2 py-0.5 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 dark:bg-indigo-600 dark:hover:bg-indigo-500 dark:text-white dark:border-transparent text-xs font-bold cursor-pointer transition"
                              >
                                +1
                              </button>
                              <button
                                onClick={() =>
                                  handleDeleteGoal(
                                    g.id,
                                    `${g.employee.firstName} ${g.employee.lastName} (${g.metric})`
                                  )
                                }
                                title="Supprimer cet objectif"
                                className="p-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 dark:text-rose-400 dark:border-rose-800/40 transition cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: ADMIN GOALS (COLLABORATEURS & RÔLES) */}
      {isAdmin && (
        <AdminMonthlyGoalsModal
          isOpen={showGoalModal}
          onClose={() => setShowGoalModal(false)}
          defaultMonth={month}
          defaultYear={year}
        />
      )}
    </div>
  );
}
