import type { AllergyType, ClinicalCatalogCategory } from "./api/types";

/** Rótulos amigáveis para categorias do catálogo clínico. */
export const CLINICAL_CATEGORY_LABEL: Record<ClinicalCatalogCategory, string> = {
  COMORBIDITY: "Comorbidades",
  DEVELOPMENTAL_FEATURE: "Desenvolvimento",
  STEREOTYPY: "Estereotipias",
};

export const CLINICAL_CATEGORY_HINT: Record<ClinicalCatalogCategory, string> = {
  COMORBIDITY: "Condições associadas (ansiedade, TDAH, epilepsia…)",
  DEVELOPMENTAL_FEATURE: "Aspectos do desenvolvimento da criança",
  STEREOTYPY: "Movimentos ou comportamentos repetitivos",
};

export const CLINICAL_CATEGORY_ADD: Record<ClinicalCatalogCategory, string> = {
  COMORBIDITY: "Adicionar comorbidade",
  DEVELOPMENTAL_FEATURE: "Adicionar característica",
  STEREOTYPY: "Adicionar estereotipia",
};

export const CLINICAL_CATEGORY_CUSTOM_LABEL: Record<ClinicalCatalogCategory, string> = {
  COMORBIDITY: "Outra comorbidade (não está na lista)",
  DEVELOPMENTAL_FEATURE: "Outra característica (não está na lista)",
  STEREOTYPY: "Outra estereotipia (não está na lista)",
};

export const CLINICAL_CATEGORY_ORDER: ClinicalCatalogCategory[] = [
  "COMORBIDITY",
  "DEVELOPMENTAL_FEATURE",
  "STEREOTYPY",
];

export function clinicalCategoryLabel(category?: string | null) {
  if (!category) return "Outros";
  return (
    CLINICAL_CATEGORY_LABEL[category as ClinicalCatalogCategory] ??
    category.replaceAll("_", " ").toLowerCase()
  );
}

export const ALLERGY_TYPE_LABEL: Record<AllergyType, string> = {
  MEDICATION: "Medicamento",
  FOOD: "Alimento",
  ENVIRONMENTAL: "Ambiental",
  CONTACT: "Contato",
  INSECT: "Inseto",
  OTHER: "Outro",
};
