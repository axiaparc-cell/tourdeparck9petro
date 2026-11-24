export type ControlPoint = { id: string; label: string; category: string };

// Checklist used for every new inspection round ("ronde").
export const CONTROL_POINTS: ControlPoint[] = [
  { id: "ext-body", label: "Carrosserie (chocs, rayures)", category: "Extérieur" },
  { id: "ext-mirrors", label: "Rétroviseurs", category: "Extérieur" },
  { id: "ext-windshield", label: "Pare-brise et vitres", category: "Extérieur" },
  { id: "ext-wipers", label: "Essuie-glaces", category: "Extérieur" },
  { id: "light-head", label: "Feux de croisement et de route", category: "Éclairage" },
  { id: "light-indicators", label: "Clignotants et warnings", category: "Éclairage" },
  { id: "light-brake", label: "Feux stop et de recul", category: "Éclairage" },
  { id: "tyre-wear", label: "Usure des pneus", category: "Pneumatiques" },
  { id: "tyre-pressure", label: "Pression des pneus", category: "Pneumatiques" },
  { id: "tyre-spare", label: "Roue de secours", category: "Pneumatiques" },
  { id: "eng-oil", label: "Niveau d'huile moteur", category: "Moteur & niveaux" },
  { id: "eng-coolant", label: "Liquide de refroidissement", category: "Moteur & niveaux" },
  { id: "eng-washer", label: "Lave-glace", category: "Moteur & niveaux" },
  { id: "eng-leaks", label: "Absence de fuites", category: "Moteur & niveaux" },
  { id: "cab-dashboard", label: "Voyants du tableau de bord", category: "Cabine" },
  { id: "cab-brakes", label: "Freins et frein à main", category: "Cabine" },
  { id: "cab-horn", label: "Klaxon", category: "Cabine" },
  { id: "cab-belts", label: "Ceintures de sécurité", category: "Cabine" },
  { id: "safe-vest", label: "Gilet et triangle", category: "Sécurité" },
  { id: "safe-extinguisher", label: "Extincteur", category: "Sécurité" },
  { id: "safe-firstaid", label: "Trousse de secours", category: "Sécurité" },
  { id: "doc-papers", label: "Carte grise et assurance", category: "Documents" },
  { id: "doc-report", label: "Constat amiable", category: "Documents" },
];
