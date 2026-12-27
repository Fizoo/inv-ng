import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { Item, OpType } from '../core/models';
import { parseQty, round3 } from '../core/util';
import { IconComponent } from './icon';
import { NumPipe } from './pipes';

export interface CommitEvent { item: Item; type: OpType; qty: number }

/** Один рядок списку: назва + одиниця, «−» зі списанням, «+» з додаванням, залишок. */
@Component({
  selector: 'app-item-row',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, NumPipe],
  host: { class: 'row' },
  template: `
    <button class="rowhead" (click)="open.emit(item().id)" [attr.aria-label]="'Відкрити ' + item().name">
      <span class="nm">{{ item().name }}</span>
      <span class="un">{{ item().unit }}</span>
    </button>
    <div class="ctrl">
      <div class="grp sub" [class.bad]="bad() === 'sub'">
        <button class="qb" (click)="go('sub')" [attr.aria-label]="'Списати ' + item().name"><app-icon n="minus" [s]="18" [w]="2.4" /></button>
        <input class="qin" inputmode="decimal" enterkeyhint="done" autocomplete="off" [placeholder]="ph()"
          [value]="s()" (input)="type('sub', $event)" (focus)="sel($event)" (keydown.enter)="go('sub')"
          [attr.aria-label]="'Кількість списання, ' + item().unit" />
      </div>
      <div class="grp add" [class.bad]="bad() === 'add'">
        <button class="qb" (click)="go('add')" [attr.aria-label]="'Додати ' + item().name"><app-icon n="plus" [s]="18" [w]="2.4" /></button>
        <input class="qin" inputmode="decimal" enterkeyhint="done" autocomplete="off" [placeholder]="ph()"
          [value]="a()" (input)="type('add', $event)" (focus)="sel($event)" (keydown.enter)="go('add')"
          [attr.aria-label]="'Кількість додавання, ' + item().unit" />
      </div>
      <button class="bal" [class.neg]="bal() < 0" [class.zero]="bal() === 0" (click)="open.emit(item().id)"
        [attr.aria-label]="'Залишок ' + (bal() | num) + ' ' + item().unit">
        <b>{{ bal() | num }}</b><small>{{ item().unit }}</small>
      </button>
    </div>
  `,
})
export class ItemRowComponent {
  readonly item = input.required<Item>();
  readonly bal = input.required<number>();
  /** Упаковка (пляшка 0,75 л / кега 24 л): введене число множиться на її розмір */
  readonly pack = input<{ size: number; label: string } | null>(null);
  /** Порція за замовчуванням, л: тап на «+» / «−» з порожнім полем додає чи списує її */
  readonly def = input<number | null>(null);
  protected readonly ph = computed(() => {
    const k = this.pack();
    if (k) return '1 ' + k.label;
    const d = this.def();
    return d ? String(d).replace('.', ',') : this.item().unit;
  });
  readonly open = output<number>();
  readonly commit = output<CommitEvent>();

  protected readonly a = signal('');
  protected readonly s = signal('');
  protected readonly bad = signal<'' | OpType>('');

  protected sel(e: Event) { (e.target as HTMLInputElement).select(); }
  protected type(t: OpType, e: Event) {
    (t === 'add' ? this.a : this.s).set((e.target as HTMLInputElement).value);
    this.bad.set('');
  }
  protected go(t: OpType) {
    const raw = t === 'add' ? this.a() : this.s();
    const v = parseQty(raw);
    let qty: number;
    const k = this.pack();
    if (v !== null) qty = k ? round3(v * k.size) : v;
    else if (raw.trim() === '' && (k || this.def())) qty = k ? k.size : this.def()!;
    else { this.bad.set(t); return; }
    this.commit.emit({ item: this.item(), type: t, qty });
    (t === 'add' ? this.a : this.s).set('');
    this.bad.set('');
  }
}
