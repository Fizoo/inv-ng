import { Injectable, computed, inject, signal } from '@angular/core';
import { AuthService } from './auth.service';
import { categoryDefaultQty } from './defaults';
import { defaultDensity } from './density';
import { resizeImage } from './image';
import { Item, ItemMeta, TarePreset, Unsub } from './models';
import { Repo } from './repo';
import { ToastService } from './toast.service';
import { uid } from './util';

/** Густина, варіанти тари й фото позицій. Пише лише власник, читають усі. */
@Injectable({ providedIn: 'root' })
export class ItemMetaService {
  private readonly repo = inject(Repo);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private un: Unsub | null = null;

  private readonly map = signal(new Map<number, ItemMeta>());
  /** Фото в пам'яті: undefined означає, що ще вантажиться, null що фото немає */
  private readonly photos = signal(new Map<string, string | null | undefined>());
  private readonly loading = new Set<string>();
  readonly canEdit = computed(() => !this.auth.isGuest());

  start() {
    this.un?.();
    this.un = this.repo.watchItemMeta(
      (list) => this.map.set(new Map(list.map((m) => [m.id, m]))),
      (e) => console.error('Не вдалося завантажити тару й густину', e),
    );
  }
  stop() { this.un?.(); this.un = null; this.map.set(new Map()); this.photos.set(new Map()); this.loading.clear(); }

  meta(id: number): ItemMeta { return this.map().get(id) ?? { id, tare: [] }; }
  /** Типова густина (без власного значення) */
  typicalDensity(item: Item): number { return defaultDensity(item); }
  density(item: Item): number { return this.meta(item.id).density ?? defaultDensity(item); }
  /** Порція за замовчуванням: своя або типова за категорією; null, якщо не задана */
  defQty(item: Item): number | null { return this.meta(item.id).defQty ?? categoryDefaultQty(item) ?? null; }
  hasOwnDefQty(id: number) { return this.meta(id).defQty !== undefined; }
  setDefQty(id: number, defQty: number | undefined) { return this.save({ ...this.meta(id), defQty }); }
  hasOwnDensity(id: number) { return this.meta(id).density !== undefined; }
  /** Поточна тара: вибрана або перша в списку */
  activeTare(id: number): TarePreset | null {
    const m = this.meta(id);
    return m.tare.find((t) => t.id === m.tareId) ?? m.tare[0] ?? null;
  }

  private async save(m: ItemMeta) {
    this.map.update((x) => new Map(x).set(m.id, m)); // одразу видно на екрані
    try { await this.repo.saveItemMeta(m); }
    catch (e) { console.error(e); this.toast.show('Не вдалося зберегти. Перевірте інтернет і правила бази', 'err'); }
  }

  setDensity(id: number, density: number | undefined) { return this.save({ ...this.meta(id), density }); }
  selectTare(id: number, tareId: string) { return this.save({ ...this.meta(id), tareId }); }

  async addTare(id: number, g: number, label: string, photo?: File): Promise<string> {
    const m = this.meta(id);
    const t: TarePreset = { id: uid(), label: label.trim() || `Тара ${m.tare.length + 1}`, g };
    if (photo) {
      try { await this.putPhoto(`${id}_${t.id}`, photo, 320, 0.72); t.ph = true; }
      catch (e) { console.error(e); this.toast.show('Фото тари не збережено', 'warn'); }
    }
    await this.save({ ...m, tare: [...m.tare, t], tareId: t.id });
    return t.id;
  }
  async updateTare(id: number, tareId: string, patch: Partial<Pick<TarePreset, 'g' | 'label'>>) {
    const m = this.meta(id);
    await this.save({ ...m, tare: m.tare.map((t) => (t.id === tareId ? { ...t, ...patch } : t)) });
  }
  async removeTare(id: number, tareId: string) {
    const m = this.meta(id);
    const t = m.tare.find((x) => x.id === tareId);
    const tare = m.tare.filter((x) => x.id !== tareId);
    await this.save({ ...m, tare, tareId: m.tareId === tareId ? tare[0]?.id : m.tareId });
    if (t?.ph) this.dropPhoto(`${id}_${tareId}`);
  }
  async setTarePhoto(id: number, tareId: string, file: File) {
    try { await this.putPhoto(`${id}_${tareId}`, file, 320, 0.72); } catch (e) { console.error(e); this.toast.show('Не вдалося зберегти фото', 'err'); return; }
    const m = this.meta(id);
    await this.save({ ...m, tare: m.tare.map((t) => (t.id === tareId ? { ...t, ph: true } : t)) });
  }

  /** Фото позиції: фон екрана деталей */
  async setItemPhoto(id: number, file: File) {
    try { await this.putPhoto(String(id), file, 720, 0.7); } catch (e) { console.error(e); this.toast.show('Не вдалося зберегти фото', 'err'); return; }
    await this.save({ ...this.meta(id), ph: true });
  }
  async removeItemPhoto(id: number) {
    await this.save({ ...this.meta(id), ph: false });
    this.dropPhoto(String(id));
  }

  /** Повертає фото, коли воно є. Перший виклик запускає завантаження. */
  photo(key: string, exists: boolean | undefined): string | null {
    if (!exists) return null;
    const cur = this.photos().get(key);
    if (cur === undefined && !this.loading.has(key)) {
      this.loading.add(key);
      this.repo.getPhoto(key).then((d) => this.setPhotoCache(key, d)).catch(() => this.setPhotoCache(key, null)).finally(() => this.loading.delete(key));
    }
    return cur ?? null;
  }
  private setPhotoCache(key: string, v: string | null) { this.photos.update((m) => new Map(m).set(key, v)); }

  private async putPhoto(key: string, file: File, maxSide: number, quality: number) {
    const data = await resizeImage(file, maxSide, quality);
    await this.repo.savePhoto(key, data);
    this.setPhotoCache(key, data);
  }
  private dropPhoto(key: string) {
    this.repo.deletePhoto(key).catch(() => undefined);
    this.setPhotoCache(key, null);
  }
}
