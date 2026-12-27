import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { ItemMetaService } from '../core/item-meta';
import { Item, TarePreset } from '../core/models';
import { fmt, parseQty, round3 } from '../core/util';

/**
 * Швидке додавання за вагою: вводите вагу пляшки з рідиною, застосунок віднімає тару й за густиною
 * переводить у літри (для позицій у кг: просто вага без тари). Кнопка заблокована, поки тара не задана.
 * Тару, повну пляшку й густину налаштовує власник у шестерні (app-tare-settings).
 */
@Component({
  selector: 'app-weigh-add',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: flex; flex-direction: column; gap: 8px; }
    .tares { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; padding: 2px 1px; }
    .tares::-webkit-scrollbar { display: none; }
    .tare { flex: none; display: flex; align-items: center; gap: 8px; padding: 5px 12px 5px 5px; border-radius: 14px; background: var(--card); border: 1px solid var(--line2); text-align: left; }
    .tare.on { border-color: var(--violet); box-shadow: 0 0 14px rgba(107, 92, 255, .45); }
    .tare img, .tare .ph { width: 36px; height: 36px; border-radius: 9px; object-fit: cover; flex: none; background: rgba(255, 255, 255, .05); display: grid; place-items: center; color: var(--dim); }
    .tare b { display: block; font-size: 14px; font-variant-numeric: tabular-nums; }
    .tare small { display: block; color: var(--dim); font-size: 11.5px; max-width: 90px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .qty.off { opacity: .5; }
    .qty input:disabled { cursor: not-allowed; }
    .cap { margin: 0; font-size: 12.5px; color: var(--dim); line-height: 1.4; font-variant-numeric: tabular-nums; }
    .cap b { color: var(--text); font-weight: 600; }
    .cap.err { color: var(--red); }
    .btn.blue { width: 100%; color: var(--blue); border-color: var(--blue); background: rgba(77, 141, 255, .08); box-shadow: 0 0 16px rgba(77, 141, 255, .2); }
    .btn:disabled { opacity: .4; box-shadow: none; filter: none; cursor: not-allowed; }
    :host-context(.withph) .qty, :host-context(.withph) .tare { background-color: rgba(10, 16, 34, .5); backdrop-filter: blur(6px); }
  `,
  template: `
    @if (tares().length > 1) {
      <div class="tares" role="group" aria-label="Тара">
        @for (t of tares(); track t.id) {
          <button class="tare" [class.on]="active()?.id === t.id" (click)="pick(t)" [attr.aria-label]="'Тара ' + t.g + ' г ' + t.label">
            @if (thumb(t); as src) { <img [src]="src" alt="" /> }
            @else { <span class="ph"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2h4v4l2 3v12a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9l2-3z"/></svg></span> }
            <span><b>{{ t.g }} г</b><small>{{ t.label || 'тара' }}</small></span>
          </button>
        }
      </div>
    }
    <div class="qty" [class.bad]="bad()" [class.off]="!active()">
      <input id="wa-gross" inputmode="decimal" autocomplete="off" [disabled]="!active()"
        [placeholder]="active() ? 'Вага з пляшкою · тара ' + active()!.g + ' г' : (canEdit() ? 'Спершу задайте тару в ⚙' : 'Тара не задана')"
        aria-label="Вага пляшки з рідиною, г" [value]="gross()" (input)="gross.set(val($event)); bad.set(false)" (focus)="sel($event)" (keydown.enter)="go()" />
      <span class="unitbox">г</span>
    </div>
    @if (res(); as r) {
      <p class="cap" [class.err]="!!r.err">
        @if (r.err) { {{ r.err }} } @else { Рідини <b>{{ r.netTxt }}</b> = <b>{{ r.big }}</b>@if (!kg()) { · густина {{ densityTxt() }} } }
      </p>
    } @else if (active(); as t) {
      <p class="cap">Тара <b>{{ t.g }} г</b>@if (t.label) { · {{ t.label }} }@if (!kg()) { · густина {{ densityTxt() }} }</p>
    } @else {
      <p class="cap">{{ canEdit() ? 'Натисніть ⚙ вгорі: додайте тару або «Повна пляшка».' : 'Попросіть власника задати тару для цієї позиції.' }}</p>
    }
    <button class="btn blue" [disabled]="!res()?.qty" (click)="go()">
      @if (res()?.qty; as q) { Додати за вагою · +{{ qTxt(q) }} {{ item().unit }} } @else { Додати за вагою }
    </button>
  `,
})
export class WeighAddComponent {
  private readonly svc = inject(ItemMetaService);
  readonly item = input.required<Item>();
  /** Кількість у одиницях позиції (л або кг) */
  readonly add = output<number>();

  protected readonly canEdit = this.svc.canEdit;
  protected readonly tares = computed(() => this.svc.meta(this.item().id).tare);
  protected readonly localTare = signal('');
  protected readonly active = computed<TarePreset | null>(() => this.tares().find((t) => t.id === this.localTare()) ?? this.svc.activeTare(this.item().id));
  protected readonly kg = computed(() => this.item().unit === 'кг');
  protected readonly gross = signal('');
  protected readonly bad = signal(false);
  protected readonly density = computed(() => this.svc.density(this.item()));
  protected readonly densityTxt = computed(() => String(round3(this.density())).replace('.', ','));

  /** Розрахунок: вага − тара → мл за густиною. qty у літрах (л) або кілограмах (кг). */
  protected readonly res = computed(() => {
    const t = this.active();
    const g = parseQty(this.gross());
    if (!t || g === null) return null;
    const net = round3(g - t.g);
    if (net <= 0) return { err: `Вага ${fmt(g)} г менша за тару ${fmt(t.g)} г. Перевірте вагу або обрану тару`, qty: 0, netTxt: '', big: '' };
    if (this.kg()) return { err: '', qty: round3(net / 1000), netTxt: `${fmt(net)} г`, big: `${fmt(round3(net / 1000))} кг` };
    const ml = net / this.density();
    return { err: '', qty: round3(ml / 1000), netTxt: `${fmt(net)} г`, big: `${fmt(Math.round(ml))} мл` };
  });

  protected qTxt(q: number) { return String(q).replace('.', ','); }
  protected val(e: Event) { return (e.target as HTMLInputElement).value; }
  protected sel(e: Event) { (e.target as HTMLInputElement).select(); }
  protected thumb(t: TarePreset) { return this.svc.photo(`${this.item().id}_${t.id}`, t.ph); }
  protected pick(t: TarePreset) {
    this.localTare.set(t.id);
    if (this.canEdit() && this.svc.meta(this.item().id).tareId !== t.id) this.svc.selectTare(this.item().id, t.id);
  }
  protected go() {
    const r = this.res();
    if (!r || !r.qty) { if (this.gross().trim() && parseQty(this.gross()) === null) this.bad.set(true); return; }
    this.add.emit(r.qty);
    this.gross.set('');
  }
}
