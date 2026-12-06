export const INCIDENT_KINDS = {
  detour: "Desvio de itinerário",
  breakdown: "Quebra de veículo",
  delay: "Atraso",
  accident: "Acidente",
  other: "Outra",
} as const;

export type IncidentKind = keyof typeof INCIDENT_KINDS;
