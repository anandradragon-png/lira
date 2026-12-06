// Тексты игры: главы, реплики Юпика, карты Даров, факты о позвонках, надписи интерфейса.
// Всё лежит в content/*.json — в коде нет ни одной фразы.
const FILES = { chapters: 'chapters', lines: 'yupik-lines', cards: 'dar-cards', facts: 'vertebrae-facts', ui: 'ui', phrases: 'phrases' };

export async function loadContent() {
  const entries = await Promise.all(Object.entries(FILES).map(async ([k, f]) => [k, await fetch(`content/${f}.json`).then((r) => r.json())]));
  const c = Object.fromEntries(entries);
  return { chapters: c.chapters.chapters, lines: c.lines, cards: c.cards.cards, facts: c.facts, ui: c.ui, phrases: c.phrases.phrases };
}

// Случайная реплика из группы, но не та же, что в прошлый раз.
const last = {};
export function line(content, group) {
  const list = content.lines[group] ?? [];
  if (!list.length) return '';
  let i = Math.floor(Math.random() * list.length);
  if (list.length > 1 && i === last[group]) i = (i + 1) % list.length;
  last[group] = i;
  return list[i];
}
