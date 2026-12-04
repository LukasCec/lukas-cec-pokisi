import type { Difficulty, Origin, QuestionType } from '../types/question'

export const TYPE_LABELS: Record<QuestionType, string> = {
  theory_single: 'Teória – jedna odpoveď',
  theory_multi: 'Teória – viac odpovedí',
  true_false: 'Pravda / nepravda',
  code_single: 'Kód – jedna odpoveď',
  code_multi: 'Kód – viac tvrdení',
  code_fill: 'Doplň kód',
  short_answer: 'Výpočet / ručná odpoveď',
  graph_multi: 'Graf – viac tvrdení',
}

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Ľahká',
  medium: 'Stredná',
  hard: 'Náročná',
}

export const ORIGIN_LABELS: Record<Origin, string> = {
  course_inspired: 'Inšpirované cvičením',
  discord_inspired: 'Inšpirované opismi študentov',
  original: 'Autorská otázka',
  experiment: 'Z vlastného experimentu',
}

const TOPIC_LABELS: Record<string, string> = {
  group_leakage: 'Skupinový únik (group leakage)',
  pipeline: 'Pipeline',
  data_shapes: 'Rozmery dát',
  time_series: 'Časové rady a TimeSeriesSplit',
  preprocessing: 'Predspracovanie (preprocessing leakage)',
  numpy_pandas: 'NumPy a Pandas',
  nested_cv: 'Nested CV a GridSearchCV',
  encoding: 'Kódovanie kategórií (OHE)',
  supplementary: 'Doplňujúce úlohy',
  target_leakage: 'Target leakage',
  metrics: 'Metriky',
  feature_selection: 'Výber príznakov (feature selection)',
  // Week 2
  embedded: 'Embedded výber (feature importances)',
  rfe: 'RFE (rekurzívna eliminácia)',
  pca: 'PCA',
  tsne: 't-SNE',
  umap: 'UMAP',
  nonlinear_reduction: 'Nelineárna redukcia dimenzie',
  trustworthiness: 'Trustworthiness',
  silhouette: 'Silhouette skóre',
  synthetic: 'Syntetické dáta (make_classification)',
  // Week 3
  polynomial: 'Polynomické príznaky',
  regularization: 'Ridge, Lasso, Elastic Net',
  regularization_path: 'Regularizačná cesta',
  validation_curve: 'Validačná krivka',
  overfitting: 'Overfitting, bias a variance',
  bootstrap: 'Bootstrap a stabilita výberu',
  coefficients: 'Koeficienty modelu',
  final_evaluation: 'Finálne hodnotenie na teste',
}

export function topicLabel(topic: string): string {
  return TOPIC_LABELS[topic] ?? topic.replace(/_/g, ' ')
}

export const ALL_TYPES = Object.keys(TYPE_LABELS) as QuestionType[]
export const ALL_DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard']
export const ALL_ORIGINS = Object.keys(ORIGIN_LABELS) as Origin[]
