export interface Item { id: number; code: number | null; name: string; unit: string }
export type OpType = 'add' | 'sub';
/** by: uid того, хто вніс операцію (для кольорової точки) */
/** pg: спільний id групи, якщо операція створена розкладанням преміксу */
export interface Op { id: string; itemId: number; type: OpType; qty: number; ts: number; by?: string; pg?: string }
/** Знімок залишків минулого переобліку: зберігається в документі події, тому його бачать і гості */
export interface PrevSnap { id: string; name: string; ts: number; bal: Record<string, number> }
/** closed: подію закрито, гості більше не можуть у неї писати й приєднуватися (власник може) */
export interface EventMeta { id: string; name: string; ts: number; opening: Record<string, number>; joinCode?: string; prev?: PrevSnap; closed?: boolean }
export interface Member { uid: string; name: string; color: string; role: 'owner' | 'guest'; joinedAt: number; lastSeen: number }
export interface Stat { add: number; sub: number; bal: number; n: number }
export type Unsub = () => void;

/** Один варіант тари (порожньої пляшки) позиції. ph: є фото тари */
export interface TarePreset { id: string; label: string; g: number; ph?: boolean }
/** Додаткові дані позиції: густина, варіанти тари, фото. Фото лежать окремо й вантажаться за потреби. */
/** Коктейль-премікс, збережений у базі: перекриває вбудований з premix.ts за номером n або додає новий */
export interface PremixDef { n: number; name: string; parts: { name: string; ml: number }[]; deleted?: boolean }

export interface ItemMeta { id: number; density?: number; tare: TarePreset[]; tareId?: string; ph?: boolean; defQty?: number }
