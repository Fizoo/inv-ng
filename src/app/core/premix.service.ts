import { Injectable, computed, inject, signal } from '@angular/core';
import { Item, PremixDef, Unsub } from './models';
import { PREMIXES, Premix } from './premix';
import { Repo } from './repo';
import { ToastService } from './toast.service';

/**
 * Коктейлі-премікси. Вбудовані (з premix.ts) діють одразу, а те, що ви міняєте чи додаєте
 * в застосунку, зберігається в базі й перекриває вбудовані за номером. Видалений коктейль
 * просто зникає зі списку (історія операцій лишається).
 */
@Injectable({ providedIn: 'root' })
export class PremixService {
  private readonly repo = inject(Repo);
  private readonly toast = inject(ToastService);
  private un: Unsub | null = null;

  readonly stored = signal<PremixDef[]>([]);

  readonly list = computed<Premix[]>(() => {
    const m = new Map<number, PremixDef>();
    for (const p of PREMIXES) m.set(p.n, { n: p.n, name: p.name, parts: p.parts.map(([name, ml]) => ({ name, ml })) });
    for (const p of this.stored()) m.set(p.n, p);
    return [...m.values()]
      .filter((p) => !p.deleted)
      .sort((a, b) => a.n - b.n)
      .map((p) => ({ n: p.n, name: p.name, parts: p.parts.map((x) => [x.name, x.ml] as [string, number]) }));
  });
  /** Премікс у списку виглядає як позиція в літрах з від’ємним id */
  readonly items = computed<Item[]>(() => this.list().map((p) => ({ id: -p.n, code: null, name: p.name, unit: 'л' })));
  readonly byId = computed(() => new Map(this.list().map((p) => [-p.n, p])));

  start() {
    this.un?.();
    this.un = this.repo.watchPremixes(
      (l) => this.stored.set(l),
      (e) => console.error('Не вдалося завантажити коктейлі', e),
    );
  }
  stop() {
    this.un?.();
    this.un = null;
    this.stored.set([]);
  }

  /** Створює (n = null) або змінює коктейль. Повертає його номер. */
  save(n: number | null, name: string, parts: { name: string; ml: number }[]): number {
    const used = [...PREMIXES.map((p) => p.n), ...this.stored().map((p) => p.n)];
    const num = n ?? Math.max(0, ...used) + 1;
    this.put({ n: num, name: name.trim().replace(/\s+/g, ' '), parts });
    return num;
  }
  remove(n: number) {
    const cur = this.list().find((p) => p.n === n);
    this.put({ n, name: cur?.name ?? '', parts: [], deleted: true });
  }

  private put(def: PremixDef) {
    const prev = this.stored();
    this.stored.set([...prev.filter((p) => p.n !== def.n), def]); // одразу видно
    this.repo.savePremix(def).catch((e) => {
      console.error(e);
      this.stored.set(prev);
      this.toast.show('Не вдалося зберегти коктейль. Перевірте інтернет і правила бази', 'err');
    });
  }
}
