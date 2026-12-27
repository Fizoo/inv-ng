import { Item } from './models';
import { norm } from './util';

/**
 * Категорії для фільтра (в такому порядку, скорочені назви).
 * Позиція потрапляє в категорію, якщо її назва починається з prefix.
 * Щоб додати або прибрати фільтр, змініть цей список.
 */
export const CATEGORIES = [
  { k: 'wine', label: 'Вино', prefix: 'вино' },
  { k: 'rum', label: 'Ром', prefix: 'ром' },
  { k: 'whisky', label: 'Віскі', prefix: 'виски' },
  { k: 'liqueur', label: 'Лікер', prefix: 'ликер' },
  { k: 'gin', label: 'Джин', prefix: 'джин' },
  { k: 'vodka', label: 'Горілка', prefix: 'водка' },
  { k: 'cognac', label: 'Коньяк', prefix: 'коньяк' },
  { k: 'pf', label: 'ПФ', prefix: 'пф' },
  // chip: false означає, що кнопки фільтра немає (позиції все одно видно у «Всі»)
  { k: 'tequila', label: 'Текіла', prefix: 'текила', chip: false },
] as { k: string; label: string; prefix: string; chip?: boolean }[];

/** Розмір пляшки вина, л */
export const BOTTLE_L = 0.75;
/** Кега просекко, л */
export const KEG_L = 24;
/** Позиції в літрах, які НЕ є стандартними пляшками (кега, тетра-пак, домашнє) */
const NOT_BOTTLE = /кега|тетра|домашн/;
export const bottleable = (it: Item) => it.unit === 'л' && !NOT_BOTTLE.test(norm(it.name));

export const catOf = (it: Item) => CATEGORIES.find((c) => norm(it.name).startsWith(c.prefix))?.k ?? '';

/**
 * «Упаковка» для швидкого вводу: у полі вводиться число штук (пл / кега), у залишок йдуть літри.
 * Вино (пляшка) = 0,75 л, кега просекко = 24 л. Для інших позицій null.
 */
export function packOf(it: Item): { size: number; label: string } | null {
  if (it.unit !== 'л' || it.id <= 0) return null;
  const n = norm(it.name);
  if (n.includes('кега')) return n.includes('просекко') ? { size: KEG_L, label: 'кега' } : null;
  if (catOf(it) === 'wine' && bottleable(it)) return { size: BOTTLE_L, label: 'пл' };
  return null;
}
