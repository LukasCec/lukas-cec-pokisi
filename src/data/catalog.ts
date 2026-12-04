// Course week catalog (metadata only, no questions). Week 6 is intentionally
// absent: it is not a separate content week. Do not renumber weeks.
export interface WeekMeta {
  week: number
  title: string
}

export const WEEK_CATALOG: readonly WeekMeta[] = [
  { week: 1, title: 'Validácia a únik dát' },
  { week: 2, title: 'Výber príznakov a redukcia dimenzionality' },
  { week: 3, title: 'Regularizácia modelov' },
  { week: 4, title: 'Skupinové metódy' },
  { week: 5, title: 'Nevyvážené dáta a detekcia anomálií' },
  { week: 7, title: 'Kalibrácia a neistota predikcií' },
  { week: 8, title: 'Stabilita a interpretovateľnosť modelov' },
  { week: 9, title: 'Neurónové siete' },
  { week: 10, title: 'Konvolučné neurónové siete' },
]
