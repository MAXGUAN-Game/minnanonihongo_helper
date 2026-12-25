import type { Locale } from './localization';
import type { MatrixItem, MatrixState, RoadmapState } from '../shared/roadmap';
import { ALL_TRACKS, STARTUP_CHECKLIST, ROADMAP_UI, type LocalizedText, type TextPart } from './roadmap-data';

type Source = {
  id: string;
  quadrant: MatrixItem['quadrant'];
  category: LocalizedText;
  title: LocalizedText;
  focus?: LocalizedText;
  deliverable?: LocalizedText;
  resources?: TextPart[];
};

const sources: Source[] = [
  ...STARTUP_CHECKLIST.map(item => ({
    id: item.id, title: item.text, category: ROADMAP_UI.startupTitle,
    quadrant: item.id.startsWith('start-p0-') ? 'do' as const : 'plan' as const,
  })),
  ...ALL_TRACKS.flatMap(track => track.modules.flatMap(module => module.items.map(item => ({
    ...item, category: module.title,
    quadrant: module.tone === 'p2' ? 'drop' as const : 'plan' as const,
  })))),
];
const originals = new Map(sources.map(source => [source.id, source]));

export function toMatrix(state: RoadmapState | null): MatrixState {
  if (state?.version === 2) return state;
  return {
    version: 2,
    completedIds: state?.completedIds ?? [],
    items: sources.map(({ id, quadrant }) => ({ id, quadrant })),
  };
}

export function displayItem(item: MatrixItem, locale: Locale) {
  const source = originals.get(item.id);
  const title = source?.title[locale].replace(/^\d+\.\s*/, '').replace(/（P[12]）$/, '');
  const notes = [source?.focus?.[locale], source?.deliverable?.[locale]].filter(Boolean).join('\n');
  return {
    ...item,
    title: item.title ?? title ?? item.id,
    category: item.category ?? source?.category[locale] ?? '',
    notes: item.notes ?? notes,
    resources: source?.resources,
  };
}
