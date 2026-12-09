export const complexTestDirection = { id: -1, name: "Комплексные мультитесты" };
export type MultiMode = "thematic" | "complex";
export interface MultiSource {
  test_id: string;
  count: number;
}
export interface MultiDefinition {
  mode: MultiMode;
  sources: MultiSource[];
}
