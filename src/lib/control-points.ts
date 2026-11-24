import { isTrailer } from "./vehicle-types";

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

// Checklist for trailers and semi-trailers: no engine or cab, but coupling and load checks.
export const TRAILER_POINTS: ControlPoint[] = [
  { id: "tr-kingpin", label: "Pivot / timon et sellette", category: "Attelage" },
  { id: "tr-lines", label: "Flexibles d'air et câble électrique", category: "Attelage" },
  { id: "tr-legs", label: "Béquilles relevées", category: "Attelage" },
  { id: "tr-brakes", label: "Freinage et frein de parc", category: "Freinage" },
  { id: "tr-air", label: "Purge et étanchéité circuit d'air", category: "Freinage" },
  { id: "tr-lights", label: "Feux arrière, stop et clignotants", category: "Éclairage" },
  { id: "tr-side", label: "Feux de gabarit et catadioptres", category: "Éclairage" },
  { id: "tr-tyre-wear", label: "Usure des pneus", category: "Pneumatiques" },
  { id: "tr-tyre-pressure", label: "Pression et état des pneus", category: "Pneumatiques" },
  { id: "tr-nuts", label: "Serrage des roues", category: "Pneumatiques" },
  { id: "tr-body", label: "Caisse, bâche ou ridelles", category: "Carrosserie" },
  { id: "tr-doors", label: "Portes arrière et fermetures", category: "Carrosserie" },
  { id: "tr-underrun", label: "Barre anti-encastrement", category: "Carrosserie" },
  { id: "tr-plate", label: "Plaque d'immatriculation", category: "Carrosserie" },
  { id: "tr-load", label: "Arrimage du chargement", category: "Chargement" },
  { id: "tr-straps", label: "Sangles et matériel d'arrimage", category: "Chargement" },
];

export function controlPointsFor(vehicleType: string): ControlPoint[] {
  return isTrailer(vehicleType) ? TRAILER_POINTS : CONTROL_POINTS;
}
