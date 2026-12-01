"use client";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Target,
  Users,
  Shield,
  Plus,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search,
  Calendar,
} from "lucide-react";
import {
  getGoalAssignmentTargetsAction,
  assignMonthlyGoalsAction,
} from "@/actions/teams";
import {
  ASSIGNABLE_ROLES,
  DEFAULT_GOALS_BY_ROLE,
  GOAL_METRICS_OPTIONS,
  MONTH_NAMES_FR,
  ROLE_LABELS_FR,
} from "@/lib/goals-constants";

interface CollaboratorTarget {
  userId: string;
  employeeId: string | null;
  name: string;
  email: string;
  role: string;
  roleLabel: string;
  position: string;
}

interface GoalRow {
  metric: string;
  targetValue: number;
}

interface AdminMonthlyGoalsModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultMonth?: number;
  defaultYear?: number;
  initialMode?: "USER" | "ROLE";
  initialUserId?: string;
  initialRole?: string;
  onSuccess?: () => void;
}

export function AdminMonthlyGoalsModal({
  isOpen,
  onClose,
  defaultMonth,
  defaultYear,
  initialMode = "USER",
  initialUserId,
  initialRole = "SALES_REP",
  onSuccess,
}: AdminMonthlyGoalsModalProps) {
  const router = useRouter();
  const now = new Date();

  const [mode, setMode] = useState<"USER" | "ROLE">(initialMode);
  const [month, setMonth] = useState<number>(defaultMonth || now.getMonth() + 1);
  const [year, setYear] = useState<number>(defaultYear || now.getFullYear());

  const [collaborators, setCollaborators] = useState<CollaboratorTarget[]>([]);
  const [roleCounts, setRoleCounts] = useState<Record<string, number>>({});
  const [loadingTargets, setLoadingTargets] = useState(false);

  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [selectedRole, setSelectedRole] = useState<string>(initialRole);
  const [overwriteExisting, setOverwriteExisting] = useState<boolean>(true);

  const [goalRows, setGoalRows] = useState<GoalRow[]>([
    { metric: "APPELS", targetValue: 300 },
  ]);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Reset modal state on open
  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setMonth(defaultMonth || now.getMonth() + 1);
    setYear(defaultYear || now.getFullYear());

    if (initialUserId) {
      setMode("USER");
      setSelectedUserIds([initialUserId]);
    } else {
      setMode(initialMode);
      setSelectedUserIds([]);
    }

    if (initialRole) {
      setSelectedRole(initialRole);
    }

    setLoadingTargets(true);
    getGoalAssignmentTargetsAction()
      .then((res) => {
        setCollaborators(res.collaborators || []);
        setRoleCounts(res.roleCounts || {});
        if (initialUserId) {
          const found = res.collaborators.find((c) => c.userId === initialUserId);
          if (found) {
            const defaults = DEFAULT_GOALS_BY_ROLE[found.role];
            if (defaults && defaults.length > 0) {
              setGoalRows(defaults.map((d) => ({ ...d })));
            }
          }
        } else if (initialMode === "ROLE") {
          const defaults = DEFAULT_GOALS_BY_ROLE[initialRole] || DEFAULT_GOALS_BY_ROLE.SALES_REP;
          setGoalRows(defaults.map((d) => ({ ...d })));
        }
      })
      .catch((err: any) => {
        setErrorMsg(err?.message || "Impossible de charger la liste des collaborateurs.");
      })
      .finally(() => {
        setLoadingTargets(false);
      });
  }, [isOpen, initialMode, initialUserId, initialRole, defaultMonth, defaultYear]);

  // Apply smart default metrics when changing role in ROLE mode
  const handleSelectRole = (nextRole: string) => {
    setSelectedRole(nextRole);
    const defaults =
      nextRole === "ALL_NON_ADMIN"
        ? [{ metric: "APPELS", targetValue: 200 }, { metric: "CREATIONS", targetValue: 15 }]
        : DEFAULT_GOALS_BY_ROLE[nextRole] || [{ metric: "APPELS", targetValue: 100 }];
    setGoalRows(defaults.map((d) => ({ ...d })));
  };

  const toggleUserSelection = (userId: string) => {
    setSelectedUserIds((prev) => {
      const exists = prev.includes(userId);
      const next = exists ? prev.filter((id) => id !== userId) : [...prev, userId];
      // If first user picked, prefill suggested role defaults
      if (!exists && prev.length === 0) {
        const found = collaborators.find((c) => c.userId === userId);
        if (found && DEFAULT_GOALS_BY_ROLE[found.role]) {
          setGoalRows(DEFAULT_GOALS_BY_ROLE[found.role].map((d) => ({ ...d })));
        }
      }
      return next;
    });
  };

  const filteredCollaborators = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return collaborators;
    return collaborators.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.roleLabel.toLowerCase().includes(q) ||
        c.position.toLowerCase().includes(q)
    );
  }, [collaborators, userSearch]);

  const matchingRoleMembers = useMemo(() => {
    if (selectedRole === "ALL_NON_ADMIN") {
      return collaborators.filter((c) => c.role !== "ADMIN");
    }
    return collaborators.filter((c) => c.role === selectedRole);
  }, [collaborators, selectedRole]);

  const nonAdminCount = useMemo(
    () => collaborators.filter((c) => c.role !== "ADMIN").length,
    [collaborators]
  );

  const handleAddRow = () => {
    const used = new Set(goalRows.map((r) => r.metric));
    const nextOption =
      GOAL_METRICS_OPTIONS.find((m) => !used.has(m.value)) || GOAL_METRICS_OPTIONS[0];
    setGoalRows((prev) => [
      ...prev,
      { metric: nextOption.value, targetValue: nextOption.defaultTarget },
    ]);
  };

  const handleRemoveRow = (idx: number) => {
    if (goalRows.length <= 1) return;
    setGoalRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUpdateRow = (idx: number, patch: Partial<GoalRow>) => {
    setGoalRows((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        if (patch.metric && patch.metric !== row.metric) {
          const opt = GOAL_METRICS_OPTIONS.find((m) => m.value === patch.metric);
          return {
            metric: patch.metric,
            targetValue: opt?.defaultTarget || row.targetValue,
          };
        }
        return { ...row, ...patch };
      })
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (mode === "USER" && selectedUserIds.length === 0) {
      setErrorMsg("Veuillez sélectionner au moins un collaborateur.");
      return;
    }

    const cleanGoals = goalRows.filter((g) => g.metric && Number(g.targetValue) > 0);
    if (cleanGoals.length === 0) {
      setErrorMsg("Veuillez saisir au moins un objectif avec une cible supérieure à 0.");
      return;
    }

    startTransition(async () => {
      try {
        const res = await assignMonthlyGoalsAction({
          targetType: mode,
          targetUserIds: mode === "USER" ? selectedUserIds : undefined,
          targetRole: mode === "ROLE" ? selectedRole : undefined,
          month,
          year,
          goals: cleanGoals,
          overwriteExisting,
        });

        setSuccessMsg(
          `Objectifs enregistrés pour ${res.affectedUsersCount} collaborateur(s) (${res.createdCount} créé(s), ${res.updatedCount} mis à jour).`
        );
        onSuccess?.();
        router.refresh();
        setTimeout(() => {
          onClose();
        }, 900);
      } catch (err: any) {
        setErrorMsg(err?.message || "Erreur lors de l'enregistrement des objectifs.");
      }
    });
  };

  if (!isOpen) return null;

  const yearOptions = [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-800 bg-neutral-950/60 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-neutral-100">
                Fixer les Objectifs Mensuels (Admin)
              </h3>
              <p className="text-xs text-neutral-400">
                Attribuez des cibles mensuelles à des collaborateurs spécifiques ou à tout un rôle.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          {/* Mode Switcher + Period */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-7">
              <label className="block text-[11px] font-semibold text-neutral-400 uppercase tracking-wider mb-1.5">
                Cible de l'attribution
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-neutral-950 border border-neutral-800">
                <button
                  type="button"
                  onClick={() => setMode("USER")}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    mode === "USER"
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "text-neutral-400 hover:text-neutral-200"
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Par Collaborateur</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("ROLE");
                    const defaults =
                      DEFAULT_GOALS_BY_ROLE[selectedRole] || [{ metric: "APPELS", targetValue: 100 }];
                    if (goalRows.length === 1 && goalRows[0].metric === "APPELS") {
                      setGoalRows(defaults.map((d) => ({ ...d })));
                    }
                  }}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    mode === "ROLE"
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "text-neutral-400 hover:text-neutral-200"
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>Par Rôle</span>
                </button>
              </div>
            </div>

            <div className="md:col-span-3">
              <label className="block text-[11px] font-semibold text-neutral-400 uppercase tracking-wider mb-1.5">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> Mois
                </span>
              </label>
              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="w-full h-10 bg-neutral-950 border border-neutral-800 rounded-xl px-3 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
              >
                {MONTH_NAMES_FR.map((mName, idx) => (
                  <option key={mName} value={idx + 1}>
                    {mName}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold text-neutral-400 uppercase tracking-wider mb-1.5">
                Année
              </label>
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-full h-10 bg-neutral-950 border border-neutral-800 rounded-xl px-3 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Target Selection */}
          {loadingTargets ? (
            <div className="py-6 flex items-center justify-center gap-2 text-xs text-neutral-400">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
              <span>Chargement des collaborateurs et rôles...</span>
            </div>
          ) : mode === "USER" ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                  Collaborateurs sélectionnés ({selectedUserIds.length})
                </label>
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedUserIds(
                        collaborators.filter((c) => c.role !== "ADMIN").map((c) => c.userId)
                      )
                    }
                    className="text-indigo-400 hover:underline cursor-pointer"
                  >
                    Tout sélectionner (hors Admin)
                  </button>
                  {selectedUserIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedUserIds([])}
                      className="text-neutral-400 hover:text-neutral-200 cursor-pointer"
                    >
                      Vider
                    </button>
                  )}
                </div>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Rechercher un collaborateur ou un rôle..."
                  className="w-full h-9 pl-8 pr-3 rounded-xl bg-neutral-950 border border-neutral-800 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="max-h-40 overflow-y-auto rounded-xl border border-neutral-800 bg-neutral-950/60 divide-y divide-neutral-800/70">
                {filteredCollaborators.length === 0 ? (
                  <div className="p-4 text-center text-xs text-neutral-500">
                    Aucun collaborateur actif trouvé.
                  </div>
                ) : (
                  filteredCollaborators.map((collab) => {
                    const checked = selectedUserIds.includes(collab.userId);
                    return (
                      <label
                        key={collab.userId}
                        className={`flex items-center justify-between px-3 py-2 cursor-pointer transition text-xs ${
                          checked ? "bg-indigo-500/10" : "hover:bg-neutral-900"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleUserSelection(collab.userId)}
                            className="rounded border-neutral-700 text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className="font-semibold text-neutral-200 truncate">
                            {collab.name}
                          </span>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-neutral-800 text-neutral-300 border border-neutral-700 shrink-0">
                          {ROLE_LABELS_FR[collab.role] || collab.role}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <label className="block text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                Sélectionner le Rôle Cible *
              </label>
              <select
                value={selectedRole}
                onChange={(e) => handleSelectRole(e.target.value)}
                className="w-full h-10 bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 text-sm text-neutral-200 focus:outline-none focus:border-indigo-500"
              >
                <option value="ALL_NON_ADMIN">
                  Tous les autres collaborateurs (hors Administrateurs) — {nonAdminCount} membre(s)
                </option>
                {ASSIGNABLE_ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label} — {roleCounts[r.value] || 0} membre(s)
                  </option>
                ))}
              </select>

              <div className="p-3 rounded-xl bg-neutral-950/70 border border-neutral-800 space-y-2">
                <div className="text-[11px] font-semibold text-neutral-400">
                  Collaborateurs concernés ({matchingRoleMembers.length}) :
                </div>
                {matchingRoleMembers.length === 0 ? (
                  <p className="text-xs text-amber-400">
                    Aucun collaborateur actif n'a actuellement ce rôle.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {matchingRoleMembers.map((m) => (
                      <span
                        key={m.userId}
                        className="px-2 py-0.5 rounded-lg bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 text-[11px] font-medium"
                      >
                        {m.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Metrics Builder */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                Indicateurs & Cibles Mensuelles
              </label>
              <button
                type="button"
                onClick={handleAddRow}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-400 hover:text-indigo-300 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Ajouter un indicateur
              </button>
            </div>

            <div className="space-y-2">
              {goalRows.map((row, idx) => {
                const meta = GOAL_METRICS_OPTIONS.find((m) => m.value === row.metric);
                return (
                  <div
                    key={`${row.metric}-${idx}`}
                    className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-neutral-950/70 border border-neutral-800"
                  >
                    <div className="col-span-6">
                      <select
                        value={row.metric}
                        onChange={(e) => handleUpdateRow(idx, { metric: e.target.value })}
                        className="w-full h-9 bg-neutral-900 border border-neutral-800 rounded-lg px-2.5 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
                      >
                        {GOAL_METRICS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-4 relative">
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={row.targetValue}
                        onChange={(e) =>
                          handleUpdateRow(idx, { targetValue: Number(e.target.value) })
                        }
                        required
                        className="w-full h-9 bg-neutral-900 border border-neutral-800 rounded-lg pl-2.5 pr-12 text-xs font-mono font-bold text-neutral-100 focus:outline-none focus:border-indigo-500"
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-neutral-500 pointer-events-none">
                        {meta?.unit || "u."}
                      </span>
                    </div>
                    <div className="col-span-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(idx)}
                        disabled={goalRows.length <= 1}
                        className="p-1.5 rounded-lg text-neutral-500 hover:text-rose-400 hover:bg-rose-500/10 disabled:opacity-30 transition cursor-pointer"
                        title="Retirer cette ligne"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <label className="flex items-center gap-2 text-xs text-neutral-300 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={overwriteExisting}
                onChange={(e) => setOverwriteExisting(e.target.checked)}
                className="rounded border-neutral-700 text-indigo-600 focus:ring-indigo-500"
              />
              <span>
                Mettre à jour la cible si cet objectif existe déjà pour ce mois
              </span>
            </label>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-neutral-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-neutral-400 hover:text-white hover:bg-neutral-800 transition cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={
                isPending ||
                loadingTargets ||
                (mode === "USER" && selectedUserIds.length === 0) ||
                (mode === "ROLE" && matchingRoleMembers.length === 0)
              }
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition shadow-lg shadow-indigo-600/20 disabled:opacity-50 cursor-pointer"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Enregistrement...</span>
                </>
              ) : (
                <>
                  <Target className="w-3.5 h-3.5" />
                  <span>
                    Appliquer ({mode === "USER" ? selectedUserIds.length : matchingRoleMembers.length}{" "}
                    collab.)
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
