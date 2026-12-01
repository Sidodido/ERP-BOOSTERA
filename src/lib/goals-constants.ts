export const MONTH_NAMES_FR = [
  "Janvier",
  "Février",
  "Mars",
  "Avril",
  "Mai",
  "Juin",
  "Juillet",
  "Août",
  "Septembre",
  "Octobre",
  "Novembre",
  "Décembre",
] as const;

export const ROLE_LABELS_FR: Record<string, string> = {
  ADMIN: "Administrateur",
  SALES_DIRECTOR: "Directeur Commercial",
  SALES_REP: "Commercial / Ventes",
  TECH_LEAD: "Tech Lead / Chef de Projet",
  DEVELOPER: "Développeur Web & Tech",
  DESIGNER: "Designer / Graphiste",
  VIDEO_EDITOR: "Monteur Vidéo",
  ACCOUNTANT: "Comptable",
  HR: "Ressources Humaines",
};

export const ASSIGNABLE_ROLES = [
  { value: "SALES_REP", label: "Commercial / Ventes" },
  { value: "SALES_DIRECTOR", label: "Directeur Commercial" },
  { value: "TECH_LEAD", label: "Tech Lead / Chef de Projet" },
  { value: "DEVELOPER", label: "Développeur Web & Tech" },
  { value: "DESIGNER", label: "Designer / Graphiste" },
  { value: "VIDEO_EDITOR", label: "Monteur Vidéo" },
  { value: "ACCOUNTANT", label: "Comptable" },
  { value: "HR", label: "Ressources Humaines" },
  { value: "ADMIN", label: "Administrateur" },
] as const;

export const GOAL_METRICS_OPTIONS = [
  { value: "APPELS", label: "Appels Passés", unit: "appels", defaultTarget: 300 },
  { value: "RENDEZ_VOUS", label: "Rendez-vous Décrochés", unit: "RDV", defaultTarget: 25 },
  { value: "CLIENTS", label: "Nouveaux Clients Signés", unit: "clients", defaultTarget: 3 },
  { value: "CA_DA", label: "Chiffre d'Affaires (DA)", unit: "DA", defaultTarget: 250000 },
  { value: "VIDEOS", label: "Vidéos Montées & Livrées", unit: "vidéos", defaultTarget: 20 },
  { value: "DESIGNS", label: "Créations Graphiques", unit: "visuels", defaultTarget: 20 },
  { value: "CREATIONS", label: "Créations & Livrables", unit: "livrables", defaultTarget: 20 },
] as const;

export const DEFAULT_GOALS_BY_ROLE: Record<string, { metric: string; targetValue: number }[]> = {
  SALES_REP: [
    { metric: "APPELS", targetValue: 400 },
    { metric: "RENDEZ_VOUS", targetValue: 30 },
    { metric: "CLIENTS", targetValue: 3 },
  ],
  COMMERCIAL_DIRECTOR: [
    { metric: "APPELS", targetValue: 200 },
    { metric: "CLIENTS", targetValue: 5 },
  ],
  SALES_DIRECTOR: [
    { metric: "APPELS", targetValue: 200 },
    { metric: "CLIENTS", targetValue: 5 },
  ],
  ADMIN: [
    { metric: "APPELS", targetValue: 100 },
    { metric: "CLIENTS", targetValue: 5 },
  ],
  TECH_LEAD: [
    { metric: "VIDEOS", targetValue: 15 },
    { metric: "CREATIONS", targetValue: 20 },
  ],
  DEVELOPER: [{ metric: "CREATIONS", targetValue: 15 }],
  DESIGNER: [
    { metric: "DESIGNS", targetValue: 20 },
    { metric: "CREATIONS", targetValue: 25 },
  ],
  VIDEO_EDITOR: [{ metric: "VIDEOS", targetValue: 20 }],
  HR: [
    { metric: "APPELS", targetValue: 50 },
    { metric: "CREATIONS", targetValue: 10 },
  ],
  ACCOUNTANT: [
    { metric: "APPELS", targetValue: 50 },
    { metric: "CLIENTS", targetValue: 2 },
  ],
  COMMUNITY_MANAGER: [
    { metric: "CREATIONS", targetValue: 20 },
    { metric: "APPELS", targetValue: 100 },
  ],
};

export function normalizeGoalMetric(metric: string): string {
  const upper = metric.toUpperCase().trim();
  if (upper === "CA") return "CA_DA";
  return upper;
}
