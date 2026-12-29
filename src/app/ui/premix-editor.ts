import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';

import { norm, parseQty } from '../core/util';
import { Catalog } from '../core/catalog';
import { PremixService } from '../core/premix.service';

interface Row { name: string; ml: string }

/**
 * Редактор коктейлю-преміксу на весь екран: назва й інгредієнти (мл на 1 порцію).
 * n = null: новий коктейль; інакше редагування наявного (можна й видалити).
 */
@Component({
  selector: 'app-premix-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { position: fixed; inset: 0; z-index: 70; display: flex; flex-direction: column; background: var(--bg, #05060f); }
    header { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-bottom: 1px solid var(--line2); }
    header h2 { margin: 0; font-size: 18px; font-weight: 700; flex: 1; min-width: 0; }
    .x { width: 40px; height: 40px; border-radius: 50%; border: 1px solid var(--line); background: var(--card); font-size: 18px; }
    .body { flex: 1; overflow-y: auto; padding: 14px; display: flex; flex-direction: column; gap: 12px; }
    label.l { display: flex; flex-direction: column; gap: 4px; font-size: 12.5px; color: var(--dim); }
    .in { height: 44px; border-radius: 12px; padding: 0 12px; font-size: 16px; background: var(--card); border: 1px solid var(--line); color: var(--text); outline: none; width: 100%; box-sizing: border-box; }
    .in:focus { border-color: var(--violet); box-shadow: 0 0 12px rgba(107, 92, 255, .4); }
    .in.bad { border-color: var(--red); }
    h3 { margin: 4px 0 0; font-size: 14px; font-weight: 650; }
    .row { position: relative; display: grid; grid-template-columns: 1fr 76px 40px; gap: 8px; align-items: start; }
    .ml { text-align: center; }
    .rm { height: 44px; border-radius: 12px; border: 1px solid var(--line); background: var(--card); color: var(--red); font-size: 16px; }
    .sug { grid-column: 1 / -1; display: flex; flex-direction: column; border-radius: 12px; border: 1px solid var(--violet); background: var(--card2, #0d1226); overflow: hidden; }
    .sug button { text-align: left; padding: 10px 12px; font-size: 14px; border-bottom: 1px solid var(--line2); }
    .sug button:last-child { border-bottom: 0; }
    .sug button:active { background: var(--violet); }
    .sug .none { padding: 10px 12px; font-size: 13px; color: var(--dim); }
    .add { height: 44px; border-radius: 12px; border: 1px dashed var(--blue); color: var(--blue); font-weight: 600; }
    .sum { font-size: 13px; color: var(--dim); }
    .sum b { color: var(--text); }
    .err { color: var(--red); font-size: 13px; margin: 0; }
    footer { display: flex; gap: 10px; padding: 12px 14px calc(12px + env(safe-area-inset-bottom)); border-top: 1px solid var(--line2); }
    footer .btn { flex: 1; }
    .btn.del.sure { color: var(--red); border-color: var(--red); }
  `,
  template: `
    <header>
      <h2>{{ n() === null ? 'Новий коктейль' : 'Рецепт коктейлю' }}</h2>
      <button class="x" (click)="close.emit()" aria-label="Закрити">✕</button>
    </header>
    <div class="body">
      <label class="l">Назва коктейлю
        <input class="in" [class.bad]="submitted() && !name().trim()" id="pm-name" maxlength="40" placeholder="наприклад Garden Party" [value]="name()" (input)="name.set(val($event))" />
      </label>
      <h3>Інгредієнти <span class="sum">· мл на 1 порцію</span></h3>
      @for (r of rows(); track $index; let i = $index) {
        <div class="row">
          <input class="in" [class.bad]="submitted() && !valid(r.name)" placeholder="Знайти позицію…" [value]="r.name" autocomplete="off"
            (input)="setName(i, val($event))" (focus)="focusI.set(i)" (blur)="blurSoon(i)" [attr.aria-label]="'Інгредієнт ' + (i + 1)" />
          <input class="in ml" inputmode="decimal" placeholder="мл" [value]="r.ml" autocomplete="off" (input)="setMl(i, val($event))" (focus)="sel($event)" [attr.aria-label]="'Кількість, мл, інгредієнт ' + (i + 1)" />
          <button class="rm" (click)="remove(i)" [attr.aria-label]="'Прибрати інгредієнт ' + (i + 1)">✕</button>
          @if (focusI() === i && r.name.trim() && !valid(r.name)) {
            <div class="sug">
              @for (s of suggestions(r.name); track s.id) { <button (pointerdown)="$event.preventDefault()" (click)="pick(i, s.name)">{{ s.name }}</button> }
              @empty { <div class="none">Такої позиції немає в списку</div> }
            </div>
          }
        </div>
      }
      <button class="add" (click)="addRow()">+ Інгредієнт</button>
      <p class="sum">Разом: <b>{{ total() }} мл</b> на порцію</p>
      @if (err()) { <p class="err">{{ err() }}</p> }
    </div>
    <footer>
      @if (n() !== null) {
        <button class="btn ghostb del" [class.sure]="delSure()" (click)="del()" (blur)="delSure.set(false)">{{ delSure() ? 'Точно видалити?' : 'Видалити' }}</button>
      }
      <button class="btn add" (click)="save()">Зберегти</button>
    </footer>
  `,
})
export class PremixEditorComponent {
  private readonly catalog = inject(Catalog);
  private readonly svc = inject(PremixService);
  /** Номер коктейлю або null для нового */
  readonly n = input<number | null>(null);
  readonly close = output<void>();
  readonly saved = output<number>();

  protected readonly name = signal('');
  protected readonly rows = signal<Row[]>([{ name: '', ml: '' }]);
  protected readonly focusI = signal(-1);
  protected readonly submitted = signal(false);
  protected readonly err = signal('');
  protected readonly delSure = signal(false);

  protected readonly total = computed(() => this.rows().reduce((s, r) => s + (parseQty(r.ml) ?? 0), 0));

  ngOnInit() {
    const n = this.n();
    const pm = n === null ? null : this.svc.list().find((p) => p.n === n);
    if (pm) {
      this.name.set(pm.name);
      this.rows.set(pm.parts.map(([name, ml]) => ({ name, ml: String(ml).replace('.', ',') })));
    }
  }

  protected valid(name: string) { return this.catalog.byName().has(name); }
  protected suggestions(q: string) {
    const toks = norm(q).split(/\s+/).filter(Boolean);
    return this.catalog.items().filter((it) => { const n = norm(it.name); return toks.every((t) => n.includes(t)); }).slice(0, 7);
  }
  protected val(e: Event) { return (e.target as HTMLInputElement).value; }
  protected sel(e: Event) { (e.target as HTMLInputElement).select(); }
  protected setName(i: number, v: string) { this.rows.update((l) => l.map((r, k) => (k === i ? { ...r, name: v } : r))); this.err.set(''); }
  protected setMl(i: number, v: string) { this.rows.update((l) => l.map((r, k) => (k === i ? { ...r, ml: v } : r))); this.err.set(''); }
  protected pick(i: number, name: string) { this.setName(i, name); this.focusI.set(-1); }
  protected blurSoon(i: number) { setTimeout(() => { if (this.focusI() === i) this.focusI.set(-1); }, 150); }
  protected addRow() { this.rows.update((l) => [...l, { name: '', ml: '' }]); this.focusI.set(this.rows().length - 1); }
  protected remove(i: number) { this.rows.update((l) => (l.length > 1 ? l.filter((_, k) => k !== i) : [{ name: '', ml: '' }])); }

  protected save() {
    this.submitted.set(true);
    const name = this.name().trim();
    if (!name) { this.err.set('Введіть назву коктейлю'); return; }
    const rows = this.rows().filter((r) => r.name.trim() || r.ml.trim());
    if (!rows.length) { this.err.set('Додайте хоча б один інгредієнт'); return; }
    const parts: { name: string; ml: number }[] = [];
    for (const r of rows) {
      if (!this.valid(r.name)) { this.err.set('Оберіть інгредієнт зі списку підказок: назва має збігатися з позицією'); return; }
      const ml = parseQty(r.ml);
      if (ml === null) { this.err.set('Вкажіть кількість у мл для кожного інгредієнта, наприклад 50'); return; }
      parts.push({ name: r.name, ml });
    }
    const num = this.svc.save(this.n(), name, parts);
    this.saved.emit(num);
    this.close.emit();
  }
  protected del() {
    const n = this.n();
    if (n === null) return;
    if (!this.delSure()) { this.delSure.set(true); return; }
    this.svc.remove(n);
    this.saved.emit(-1);
    this.close.emit();
  }
}
