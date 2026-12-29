import { EventMeta, Item, ItemMeta, Member, Op, PremixDef, PrevSnap, Unsub } from './models';

/**
 * Сховище даних. Дві реалізації:
 *  - FirestoreRepo: спільна база Firebase, синхронізація між телефонами, гості
 *  - LocalRepo: localStorage, коли Firebase ще не налаштовано
 */
export abstract class Repo {
  abstract readonly mode: 'firebase' | 'local';
  /** fromServer=false означає, що знімок прийшов лише з кешу (ще не підтверджений сервером) */
  abstract watchEvents(cb: (events: EventMeta[], fromServer: boolean) => void, err: (e: unknown) => void): Unsub;
  abstract watchOps(eventId: string, cb: (ops: Op[]) => void, err: (e: unknown) => void): Unsub;
  abstract watchMembers(eventId: string, cb: (m: Member[]) => void, err: (e: unknown) => void): Unsub;
  abstract saveEvent(e: EventMeta): Promise<void>;
  abstract deleteEvent(id: string): Promise<void>;
  abstract addOp(eventId: string, op: Op): Promise<void>;
  abstract removeOp(eventId: string, opId: string): Promise<void>;
  abstract getOps(eventId: string): Promise<Op[]>;
  abstract importOps(eventId: string, ops: Op[]): Promise<void>;
  abstract setMember(eventId: string, uid: string, patch: Partial<Member> & { code?: string }): Promise<void>;
  abstract removeMember(eventId: string, uid: string): Promise<void>;
  abstract setJoinCode(eventId: string, code: string): Promise<void>;
  /** Додані вручну позиції (поверх списку з Excel) */
  abstract watchItems(cb: (items: Item[]) => void, err: (e: unknown) => void): Unsub;
  abstract saveItem(item: Item): Promise<void>;
  abstract deleteItem(id: number): Promise<void>;
  /** Підключення минулого переобліку: знімок його залишків (null прибирає) */
  abstract setPrev(eventId: string, prev: PrevSnap | null): Promise<void>;
  /** Закрити подію для гостей або відкрити знову */
  abstract setClosed(eventId: string, closed: boolean): Promise<void>;
  /** Густина й тара позицій (малі документи, вантажаться всі разом) */
  abstract watchPremixes(cb: (p: PremixDef[]) => void, err: (e: unknown) => void): Unsub;
  abstract savePremix(p: PremixDef): Promise<void>;
  abstract watchItemMeta(cb: (m: ItemMeta[]) => void, err: (e: unknown) => void): Unsub;
  abstract saveItemMeta(m: ItemMeta): Promise<void>;
  /** Фото (data URL, уже стиснуте): окремо від метаданих, щоб не вантажити їх усі одразу */
  abstract getPhoto(key: string): Promise<string | null>;
  abstract savePhoto(key: string, dataUrl: string): Promise<void>;
  abstract deletePhoto(key: string): Promise<void>;
}
