import { Item } from './models';
import { catOf } from './categories';

/**
 * Порція за замовчуванням, л. Тап на «+» або «−» з порожнім полем додає / списує саме стільки.
 * Для кожної позиції можна задати свою в налаштуваннях (шестерня на сторінці позиції).
 * Щоб змінити типові значення для всієї категорії, правте цей список.
 */
export const DEFAULT_QTY_L: Record<string, number> = {
  wine: 0.75,
  rum: 1,
  gin: 1,
  liqueur: 0.7,
  cognac: 0.7,
  whisky: 0.7,
  vodka: 0.7,
  tequila: 0.7,
};

/** Типова порція категорії (лише для позицій у літрах), інакше undefined */
export function categoryDefaultQty(item: Item): number | undefined {
  if (item.unit !== 'л' || item.id <= 0) return undefined;
  return DEFAULT_QTY_L[catOf(item)];
}
