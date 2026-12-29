import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { ItemMetaService } from '../core/item-meta';
import { PremixEditorComponent } from './premix-editor';
import { parseQty, round3 } from '../core/util';
import { categoryDefaultQty } from '../core/defaults';
import { IconComponent } from './icon';
import { FdPipe, FtPipe, NumPipe } from './pipes';
import { TareSettingsComponent } from './tare-settings';
import { WeighAddComponent } from './weigh-add';
import { InventoryStore } from '../core/inventory.store';
import { PremixService } from '../core/premix.service';
import { Catalog } from '../core/catalog';
import { Item, OpType } from '../core/models';
import { premixParts } from '../core/premix';

const QUICK: Record<string, string[]> = {
  'л': ['0,15', '0,7', '0,75', '1'],
  'кг': ['0,05', '0,1', '0,25', '0,5', '1', '2'],
  'шт': ['1', '2', '3', '6', '12', '24'],
  'пак': ['1', '2', '5', '10'],
};

@Component({
  selector: 'app-detail-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, NumPipe, FdPipe, FtPipe, WeighAddComponent, TareSettingsComponent, PremixEditorComponent],
  host: { class: 'screen' },
  styles: `
    .bgwrap { position: absolute; inset: 0; z-index: -1; overflow: hidden; pointer-events: none; }
    .bgph { position: absolute; inset: -30px; background-size: cover; background-position: center; filter: blur(8px) saturate(1.3) brightness(1.1); opacity: 1; }
    .bgshade { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(4, 5, 13, 0) 0%, rgba(4, 5, 13, .35) 45%, rgba(4, 5, 13, .85) 100%); }
    .gearon { color: var(--blue); box-shadow: 0 0 12px rgba(124, 108, 255, .45); }
    .cfgcard { display: flex; flex-direction: column; gap: 12px; padding: 14px; }
    .cfgcard small { color: var(--dim); font-size: 12px; line-height: 1.4; }
    .cfgrow { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 14px; }
    .cfgrow.col { flex-direction: column; align-items: stretch; }
    .cfgbtns { display: flex; gap: 8px; align-items: center; }
    .cin { flex: 1; min-width: 0; height: 40px; border-radius: 12px; padding: 0 12px; font-size: 16px; background: rgba(0, 0, 0, .25); border: 1px solid var(--line); color: inherit; }
    .mini { height: 36px; padding: 0 12px; border-radius: 12px; font-size: 13px; font-weight: 600; border: 1px solid var(--line); background: var(--card); white-space: nowrap; }
    .mini.red { color: var(--red); }
    .mini.red.sure { border-color: var(--red); background: rgba(255, 92, 124, .12); }
    :host ::ng-deep .quick .prevq { border-color: var(--green); color: var(--green); background: rgba(53, 227, 164, .08); }
    .withph :is(.card, .seg, .qty) { background-color: rgba(10, 16, 34, .5); backdrop-filter: blur(6px); }
  `,
  template: `
    @if (bg(); as src) { <div class="bgwrap"><div class="bgph" [style.background-image]="'url(' + src + ')'"></div><div class="bgshade"></div></div> }
    <header class="top slim">
      <button class="icon" (click)="back.emit()" aria-label="Назад"><app-icon n="back" [s]="22" /></button>
      <div class="ttl"><h1 class="h2">{{ item().name }}</h1><p>Одиниця виміру: {{ item().unit }}@if (tareTxt()) { · {{ tareTxt() }} }</p></div>
      @if (!store.isGuest() && item().id !== 0) {
        <button class="icon" [class.gearon]="cfg()" (click)="toggleCfg()" aria-label="Налаштування позиції" title="Налаштування позиції">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
        </button>
      }
    </header>
    <div class="scroll pad" [class.withph]="!!bg()">
      <div class="card bignum">
        <span>Поточний залишок</span>
        <strong [class.neg]="stat().bal < 0">{{ stat().bal | num }} <small>{{ item().unit }}</small></strong>
        <em>додано {{ stat().add | num }} · списано {{ stat().sub | num }}</em>
      </div>
      @if (cfg() && !store.isGuest() && item().id < 0) {
        <div class="card cfgcard">
          <h3 class="sec" style="margin:0">Налаштування коктейлю</h3>
          <small>Склад і пропорції преміксу. Зміни одразу бачать усі пристрої.</small>
          <button class="mini" style="align-self:flex-start" (click)="editPm.set(true)">Редагувати рецепт</button>
        </div>
      }
      @if (cfg() && !store.isGuest() && item().id > 0) {
        <div class="card cfgcard">
          <h3 class="sec" style="margin:0">Налаштування позиції</h3>
          <div class="cfgrow">
            <span>Фото на фоні</span>
            <div class="cfgbtns">
              <button class="mini" (click)="pf.click()">{{ hasPhoto() ? 'Замінити' : 'Додати фото' }}</button>
              @if (hasPhoto()) { <button class="mini red" (click)="meta.removeItemPhoto(item().id)">Прибрати</button> }
              <input #pf type="file" accept="image/*" hidden (change)="onPhoto($event)" />
            </div>
          </div>
          @if (item().unit === 'л' || item().unit === 'кг') {
            <div class="cfgrow col">
              <span>Порція за замовчуванням, {{ item().unit }}</span>
              <div class="cfgbtns">
                <input class="cin" inputmode="decimal" autocomplete="off" [placeholder]="typicalTxt() || 'не задана'" [value]="dq()" (input)="dq.set(val($event))" (keydown.enter)="saveDq()" (focus)="sel($event)" aria-label="Порція за замовчуванням" />
                <button class="mini" (click)="saveDq()">Зберегти</button>
              </div>
              <small>Тап на «+» або «−» у списку з порожнім полем додасть чи спише саме стільки.
                {{ meta.hasOwnDefQty(item().id) ? 'Зараз своя. Очистіть поле й збережіть, щоб повернути типову' + (typicalTxt() ? ' (' + typicalTxt() + ' ' + item().unit + ')' : '') + '.' : (typicalTxt() ? 'Зараз типова для категорії: ' + typicalTxt() + ' ' + item().unit + '.' : 'Зараз не задана: у списку треба вводити число.') }}</small>
            </div>
          }
          @if (weighable()) { <app-tare-settings [item]="item()" /> }
          @if (isCustom()) {
            <div class="cfgrow col">
              <button class="mini red" [class.sure]="rmSure()" (click)="rm()" (blur)="rmSure.set(false)">{{ rmSure() ? 'Точно видалити позицію?' : 'Видалити позицію' }}</button>
              <small>Позиція зникне зі списку й зі звітів. Видалити можна лише додані вами позиції.</small>
            </div>
          }
        </div>
      }
      @if (store.prev(); as p) {
        <div class="card prevcard">
          <div><span>Минулий переоблік</span><small>{{ p.name }} · {{ p.ts | fd }}</small></div>
          <div class="pv"><strong>{{ prevVal() | num }} <small>{{ item().unit }}</small></strong>
            <em [class.g]="diff() > 0" [class.r]="diff() < 0">{{ diff() > 0 ? '+' : '' }}{{ diff() | num }}</em></div>
        </div>
      }
      @if (comp(); as c) {
        <h3 class="sec">Склад на 1 л</h3>
        <div class="card comp">
          @for (p of c.parts; track p.item.id) {
            <div><span>{{ p.item.name }}</span><b>{{ p.ml / c.total | num }} {{ p.item.unit }}</b></div>
          }
          @for (m of c.missing; track m) { <div class="miss"><span>Немає в списку: {{ m }}</span></div> }
        </div>
      }
      <h3 class="sec">Додати / Списати</h3>
      <div class="qty" [class.bad]="bad()">
        <input id="detail-qty" autofocus inputmode="decimal" autocomplete="off" placeholder="Кількість" aria-label="Кількість"
          [value]="v()" (input)="onV($event)" (focus)="sel($event)" (keydown.enter)="go('add')" />
        <span class="unitbox">{{ item().unit }}</span>
      </div>
      @if (bad()) { <p class="err">Введіть число більше нуля, наприклад 0,5</p> }
      <div class="quick">
        @for (x of quick(); track x) { <button (click)="v.set(x); bad.set(false)">{{ x }}</button> }
        @if (prevChip(); as pc) { <button class="prevq" (click)="v.set(pc); bad.set(false)" aria-label="Підставити минулий результат">{{ pc }}</button> }
      </div>
      <div class="two">
        <button class="btn add" (click)="go('add')"><app-icon n="plus" [w]="2.4" /> Додати</button>
        <button class="btn sub" (click)="go('sub')"><app-icon n="minus" [w]="2.4" /> Списати</button>
      </div>
      @if (weighable()) { <app-weigh-add [item]="item()" (add)="addWeighed($event)" /> }
      <h3 class="sec"><app-icon n="clock" [s]="18" /> Історія операцій</h3>
      <div class="seg">
        @for (t of tabs; track t.k) { <button [class.on]="f() === t.k" (click)="f.set(t.k)">{{ t.l }}</button> }
      </div>
      @if (list().length === 0) {
        <div class="empty">Операцій ще немає</div>
      } @else {
        <ul class="tl">
          @for (o of list(); track o.id) {
            <li [class]="o.type">
              <span class="pin"></span>
              <div class="tlbody">
                <small>{{ o.ts | fd }} · {{ o.ts | ft }}@if (store.multi()) { <i class="udot" [style.background]="store.colorOf(o.by)" [title]="store.nameOf(o.by)"></i> }</small>
                <span>{{ o.type === 'add' ? 'Додано' : 'Списано' }} {{ o.qty | num }} {{ item().unit }}@if (o.pg && o.itemId >= 0) { <i class="pmtag">з преміксу {{ store.premixOfGroup().get(o.pg) }}</i> }</span>
              </div>
              <b>{{ o.type === 'add' ? '+' : '−' }}{{ o.qty | num }}</b>
              @if (store.canDelete(o)) {
                <button class="del" [class.sure]="conf() === o.id" (click)="del(o.id)" (blur)="conf.set('')" aria-label="Видалити операцію">
                  @if (conf() === o.id) { Видалити? } @else { <app-icon n="trash" [s]="16" /> }
                </button>
              }
            </li>
          }
        </ul>
      }
    </div>
    @if (editPm()) { <app-premix-editor [n]="-item().id" (close)="editPm.set(false)" (saved)="onPmSaved($event)" /> }
  `,
})
export class DetailScreenComponent {
  protected readonly store = inject(InventoryStore);
  readonly itemId = input.required<number>();
  readonly back = output<void>();

  private readonly catalog = inject(Catalog);
  protected readonly premix = inject(PremixService);
  protected readonly editPm = signal(false);
  private static readonly NONE: Item = { id: 0, code: null, name: '', unit: 'шт' };
  protected readonly item = computed(() => this.catalog.byId().get(this.itemId()) ?? DetailScreenComponent.NONE);
  protected readonly stat = computed(() => this.store.stats().get(this.itemId()) ?? { add: 0, sub: 0, bal: 0, n: 0 });
  protected readonly prevVal = computed(() => this.store.prevBal()?.get(this.itemId()) ?? 0);
  protected readonly diff = computed(() => Math.round((this.stat().bal - this.prevVal()) * 1000) / 1000);
  /** Для преміксу: з чого він складається (на 1 л) */
  protected readonly comp = computed(() => {
    const pm = this.premix.byId().get(this.itemId());
    return pm ? premixParts(pm, this.catalog.byName()) : null;
  });
  protected readonly isCustom = computed(() => this.catalog.isCustom(this.itemId()));
  protected readonly rmSure = signal(false);
  protected readonly meta = inject(ItemMetaService);
  /** Вага, тара й густина лише для позицій у літрах (кг, шт та премікси без них) */
  protected readonly weighable = computed(() => this.item().id > 0 && this.item().unit === 'л');
  protected readonly hasPhoto = computed(() => this.meta.meta(this.itemId()).ph === true);
  protected readonly bg = computed(() => this.meta.photo(String(this.itemId()), this.hasPhoto()));
  protected readonly tareTxt = computed(() => {
    if (!this.weighable()) return '';
    const t = this.meta.activeTare(this.itemId());
    return t ? `тара ${t.g} г` : '';
  });
  /** Минулий результат цієї позиції цифрою (лише якщо підключено минулий переоблік і він не нульовий) */
  protected readonly prevChip = computed(() => (this.store.prev() && this.prevVal() > 0 ? String(round3(this.prevVal())).replace('.', ',') : ''));
  protected readonly cfg = signal(false);
  protected readonly dq = signal('');
  protected readonly typicalTxt = computed(() => {
    const d = categoryDefaultQty(this.item());
    return d ? String(d).replace('.', ',') : '';
  });
  protected toggleCfg() {
    const open = !this.cfg();
    if (open) { const d = this.meta.meta(this.itemId()).defQty; this.dq.set(d ? String(d).replace('.', ',') : ''); }
    this.cfg.set(open);
  }
  protected val(e: Event) { return (e.target as HTMLInputElement).value; }
  protected saveDq() {
    const t = this.dq().trim();
    if (!t) { this.meta.setDefQty(this.itemId(), undefined); return; }
    const n = parseQty(t);
    if (n === null || n > 1000) { this.bad.set(true); return; }
    this.meta.setDefQty(this.itemId(), n);
  }
  protected readonly quick = computed(() => QUICK[this.item().unit] ?? QUICK['шт']);
  protected readonly v = signal('');
  protected readonly bad = signal(false);
  protected readonly f = signal<'all' | OpType>('all');
  protected readonly conf = signal('');
  protected readonly tabs = [{ k: 'all' as const, l: 'Всі' }, { k: 'add' as const, l: 'Додано' }, { k: 'sub' as const, l: 'Списано' }];
  protected readonly list = computed(() => {
    const f = this.f();
    return this.store.ops().filter((o) => o.itemId === this.itemId() && (f === 'all' || o.type === f)).sort((a, b) => b.ts - a.ts);
  });

  protected addWeighed(qty: number) { this.store.commit(this.item(), 'add', qty); }
  protected onPhoto(e: Event) {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (f) this.meta.setItemPhoto(this.itemId(), f);
  }
  protected sel(e: Event) { (e.target as HTMLInputElement).select(); }
  protected onV(e: Event) { this.v.set((e.target as HTMLInputElement).value); this.bad.set(false); }
  protected go(t: OpType) {
    const n = parseQty(this.v());
    if (n === null) { this.bad.set(true); return; }
    this.store.commit(this.item(), t, n);
    this.v.set('');
    this.bad.set(false);
  }
  protected onPmSaved(n: number) { if (n === -1) this.back.emit(); }
  protected rm() {
    if (!this.rmSure()) { this.rmSure.set(true); return; }
    const id = this.itemId();
    this.back.emit();
    this.catalog.remove(id);
  }
  protected del(id: string) {
    if (this.conf() === id) { this.store.removeOp(id); this.conf.set(''); } else this.conf.set(id);
  }
}
