import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';

import { fmt, parseQty, round3 } from '../core/util';
import { ItemMetaService } from '../core/item-meta';
import { Item, TarePreset } from '../core/models';

/**
 * Залишок у відкритій пляшці за вагою: вводите вагу пляшки з рідиною, застосунок віднімає тару
 * й переводить грами в мл за густиною. Результат додається до залишку позиції.
 * Для позицій у кг густина не потрібна (вага рідини й є кількість).
 */
@Component({
  selector: 'app-weigh-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; }
    .wp { border-radius: 20px; background: var(--card); border: 1px solid var(--line); overflow: hidden; }
    .hd { display: flex; align-items: center; gap: 10px; width: 100%; padding: 13px 14px; text-align: left; }
    .hd svg.sc { flex: none; color: var(--blue); }
    .hd b { display: block; font-size: 15px; font-weight: 650; }
    .hd small { display: block; color: var(--dim); font-size: 12px; margin-top: 1px; }
    .hd .tg { margin-left: auto; color: var(--blue); font-size: 20px; line-height: 1; }
    .body { display: flex; flex-direction: column; gap: 10px; padding: 0 14px 14px; }
    .tares { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; padding: 2px 1px; }
    .tares::-webkit-scrollbar { display: none; }
    .tare { flex: none; display: flex; align-items: center; gap: 8px; padding: 6px 12px 6px 6px; border-radius: 14px; background: var(--card2); border: 1px solid var(--line2); text-align: left; }
    .tare.on { border-color: var(--violet); box-shadow: 0 0 14px rgba(107, 92, 255, .45); }
    .tare img, .tare .ph { width: 40px; height: 40px; border-radius: 10px; object-fit: cover; flex: none; background: rgba(255, 255, 255, .05); display: grid; place-items: center; color: var(--dim); }
    .tare b { display: block; font-size: 14.5px; font-variant-numeric: tabular-nums; }
    .tare small { display: block; color: var(--dim); font-size: 11.5px; max-width: 92px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .tare.add { padding: 6px 16px; color: var(--blue); font-weight: 600; font-size: 14px; border-style: dashed; }
    .cur { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--dim); flex-wrap: wrap; }
    .cur b { color: var(--text); }
    .cur .acts { margin-left: auto; display: flex; gap: 6px; }
    .mini { height: 30px; padding: 0 10px; border-radius: 9px; border: 1px solid var(--line); font-size: 12.5px; color: var(--text); background: var(--card2); }
    .mini.red.sure { color: var(--red); border-color: var(--red); }
    .gross { display: flex; align-items: center; height: 56px; border-radius: 14px; border: 1px solid var(--violet); background: var(--card2); box-shadow: 0 0 16px rgba(107, 92, 255, .3); overflow: hidden; }
    .gross input { flex: 1; min-width: 0; height: 100%; padding: 0 14px; background: transparent; outline: none; font-size: 22px; font-weight: 600; font-variant-numeric: tabular-nums; }
    .gross span { padding: 0 16px; color: var(--blue); font-weight: 600; border-left: 1px solid var(--line); height: 100%; display: grid; place-items: center; }
    .res { display: flex; flex-direction: column; gap: 3px; padding: 11px 13px; border-radius: 14px; background: rgba(77, 141, 255, .08); border: 1px solid rgba(77, 141, 255, .3); font-size: 13.5px; color: var(--dim); }
    .res .big { color: #fff; font-size: 26px; font-weight: 700; font-variant-numeric: tabular-nums; text-shadow: 0 0 16px rgba(77, 141, 255, .6); }
    .res.err { background: rgba(255, 92, 124, .08); border-color: rgba(255, 92, 124, .4); color: #ffd0d9; }
    .res.idle { background: transparent; border-style: dashed; border-color: var(--line2); }
    .den { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 12.5px; color: var(--dim); }
    .den input { width: 74px; height: 32px; text-align: center; border-radius: 9px; border: 1px solid var(--violet); background: var(--card2); outline: none; }
    .lnk { color: var(--blue); font-size: 13px; text-align: left; padding: 2px 0; text-decoration: underline; text-underline-offset: 3px; }
    .form { display: flex; flex-direction: column; gap: 10px; padding: 12px; border-radius: 16px; background: var(--card2); border: 1px solid var(--violet); }
    .form .row { display: flex; gap: 8px; }
    .form input[type=text], .form input.n { flex: 1; min-width: 0; height: 46px; padding: 0 12px; border-radius: 12px; border: 1px solid var(--line); background: var(--card); outline: none; font-size: 16px; }
    .form input.n { max-width: 120px; }
    .shot { display: flex; align-items: center; gap: 10px; }
    .shot img { width: 54px; height: 54px; border-radius: 12px; object-fit: cover; }
    .shot button { height: 40px; padding: 0 14px; border-radius: 12px; border: 1px dashed var(--line); color: var(--blue); font-size: 14px; display: flex; align-items: center; gap: 8px; }
    .row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .note { margin: 0; font-size: 12.5px; color: var(--dim); line-height: 1.45; }
  `,
  template: `
    <section class="wp">
      <button class="hd" (click)="open.set(!isOpen())" [attr.aria-expanded]="isOpen()">
        <svg class="sc" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M5 21h14M3 7h18M6 7l-3 7a3 3 0 0 0 6 0zM18 7l-3 7a3 3 0 0 0 6 0z"/></svg>
        <span>
          <b>Залишок у відкритій пляшці за вагою</b>
          <small>@if (active(); as t) { тара зараз {{ t.g }} г } @else { спершу задайте тару }</small>
        </span>
        <span class="tg">{{ isOpen() ? '−' : '+' }}</span>
      </button>

      @if (isOpen()) {
        <div class="body">
          <div class="tares">
            @for (t of tares(); track t.id) {
              <button class="tare" [class.on]="active()?.id === t.id" (click)="pickTare(t)" [attr.aria-label]="'Тара ' + t.g + ' г ' + t.label">
                @if (thumb(t); as src) { <img [src]="src" alt="" /> }
                @else { <span class="ph"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2h4v4l2 3v12a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9l2-3z"/></svg></span> }
                <span><b>{{ t.g }} г</b><small>{{ t.label }}</small></span>
              </button>
            }
            @if (canEdit()) { <button class="tare add" (click)="startNew()">+ Тара</button> }
          </div>

          @if (!tares().length) {
            <p class="note">Тара не задана. Зважте порожню пляшку й натисніть «Це порожня пляшка», або додайте тару вручну кнопкою «+ Тара». Пляшки можуть бути різні, тому тар може бути кілька.</p>
          }

          @if (active(); as t) {
            <div class="cur">
              <span>Тара: <b>{{ t.g }} г</b>@if (t.label) { · {{ t.label }} }</span>
              @if (canEdit()) {
                <span class="acts">
                  <button class="mini" (click)="startEdit(t)">Змінити</button>
                  <button class="mini red" [class.sure]="rmSure() === t.id" (click)="removeTare(t)" (blur)="rmSure.set('')">{{ rmSure() === t.id ? 'Видалити?' : 'Видалити' }}</button>
                </span>
              }
            </div>
          }

          @if (form()) {
            <div class="form">
              <div class="row">
                <input type="text" id="tare-label" maxlength="30" placeholder="Назва (необов’язково)" [value]="fLabel()" (input)="fLabel.set(val($event))" />
                <input class="n" inputmode="decimal" id="tare-g" placeholder="г" aria-label="Вага тари, г" [value]="fG()" (input)="fG.set(val($event))" />
              </div>
              <div class="shot">
                @if (fPreview() || fExistingThumb(); as src) { <img [src]="src" alt="Фото тари" /> }
                <button type="button" (click)="tareFile.click()">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"/></svg>
                  {{ fPreview() || fExistingThumb() ? 'Інше фото' : 'Фото пляшки' }}
                </button>
                <input #tareFile type="file" accept="image/*" hidden (change)="onTareFile($event)" />
              </div>
              @if (fErr()) { <p class="err">{{ fErr() }}</p> }
              <div class="row2">
                <button class="btn ghostb" (click)="form.set(null)">Скасувати</button>
                <button class="btn add" (click)="saveForm()">Зберегти</button>
              </div>
            </div>
          }

          <div class="gross" [style.borderColor]="grossBad() ? 'var(--red)' : ''">
            <input id="gross" inputmode="decimal" autocomplete="off" placeholder="Вага з пляшкою" aria-label="Вага пляшки з рідиною, г"
              [value]="gross()" (input)="onGross($event)" (focus)="sel($event)" (keydown.enter)="doAdd()" />
            <span>г</span>
          </div>

          @if (res(); as r) {
            @if (r.err) { <div class="res err">{{ r.err }}</div> }
            @else {
              <div class="res">
                <span>Рідини в пляшці: <b style="color:var(--text)">{{ r.netTxt }}</b></span>
                <span class="big">{{ r.big }}</span>
                @if (!kg()) { <span>густина {{ densityTxt() }} г/мл</span> }
              </div>
            }
          } @else {
            <div class="res idle">Введіть вагу пляшки з рідиною, і тут з’явиться кількість</div>
          }

          <button class="btn add" [disabled]="!res()?.qty" (click)="doAdd()">
            @if (res()?.qty; as q) { Додати {{ q }} {{ item().unit }} до залишку } @else { Додати до залишку }
          </button>

          @if (canEdit() && gross() && !grossBad()) {
            <button class="lnk" (click)="emptyBottle()">Це порожня пляшка: зберегти вагу як тару</button>
          }

          @if (!kg()) {
            <div class="den">
              <span>Густина рідини:</span>
              @if (editDen()) {
                <input inputmode="decimal" id="den" [value]="denTxt()" (input)="denTxt.set(val($event))" (keydown.enter)="applyDen()" aria-label="Густина, г/мл" />
                <button class="mini" (click)="applyDen()">{{ canEdit() ? 'Запам’ятати' : 'Застосувати' }}</button>
              } @else {
                <b style="color:var(--text)">{{ densityTxt() }} г/мл</b>
                <span>{{ ownDen() ? '' : '(типова)' }}</span>
                <button class="mini" (click)="startDen()">Змінити</button>
              }
            </div>
          }
        </div>
      }
    </section>
  `,
})
export class WeighPanelComponent {
  private readonly svc = inject(ItemMetaService);
  readonly item = input.required<Item>();
  /** Кількість у одиницях позиції (л або кг) */
  readonly add = output<number>();

  protected readonly canEdit = this.svc.canEdit;
  protected readonly open = signal<boolean | null>(null);
  protected readonly tares = computed(() => this.svc.meta(this.item().id).tare);
  protected readonly isOpen = computed(() => this.open() ?? this.tares().length > 0);
  protected readonly localTare = signal('');
  protected readonly active = computed<TarePreset | null>(() => this.tares().find((t) => t.id === this.localTare()) ?? this.svc.activeTare(this.item().id));
  protected readonly kg = computed(() => this.item().unit === 'кг');

  protected readonly gross = signal('');
  protected readonly grossNum = computed(() => parseQty(this.gross()));
  protected readonly grossBad = computed(() => this.gross().trim() !== '' && this.grossNum() === null);

  protected readonly denOverride = signal<number | null>(null);
  protected readonly density = computed(() => this.denOverride() ?? this.svc.density(this.item()));
  protected readonly densityTxt = computed(() => String(round3(this.density())).replace('.', ','));
  protected readonly ownDen = computed(() => this.denOverride() !== null || this.svc.hasOwnDensity(this.item().id));
  protected readonly editDen = signal(false);
  protected readonly denTxt = signal('');

  /** Розрахунок: вага − тара → мл за густиною. qty у літрах (л) або кілограмах (кг). */
  protected readonly res = computed(() => {
    const g = this.grossNum();
    if (g === null) return null;
    const t = this.active();
    if (!t) return { err: 'Спершу задайте тару: зважте порожню пляшку або додайте тару вручну', qty: 0, netTxt: '', big: '' };
    const net = round3(g - t.g);
    if (net <= 0) return { err: `Вага ${fmt(g)} г менша за тару ${fmt(t.g)} г. Перевірте вагу або обрану тару`, qty: 0, netTxt: '', big: '' };
    if (this.kg()) return { err: '', qty: round3(net / 1000), netTxt: `${fmt(net)} г`, big: `${fmt(round3(net / 1000))} кг` };
    const ml = net / this.density();
    return { err: '', qty: round3(ml / 1000), netTxt: `${fmt(net)} г`, big: `${fmt(Math.round(ml))} мл` };
  });

  // форма тари
  protected readonly form = signal<{ id: string } | null>(null);
  protected readonly fLabel = signal('');
  protected readonly fG = signal('');
  protected readonly fErr = signal('');
  protected readonly fFile = signal<File | null>(null);
  protected readonly fPreview = signal('');
  protected readonly rmSure = signal('');
  protected readonly fExistingThumb = computed(() => {
    const f = this.form();
    const t = f ? this.tares().find((x) => x.id === f.id) : null;
    return t ? this.thumb(t) : null;
  });

  protected val(e: Event) { return (e.target as HTMLInputElement).value; }
  protected sel(e: Event) { (e.target as HTMLInputElement).select(); }
  protected onGross(e: Event) { this.gross.set(this.val(e)); }
  protected thumb(t: TarePreset) { return this.svc.photo(`${this.item().id}_${t.id}`, t.ph); }

  protected pickTare(t: TarePreset) {
    this.localTare.set(t.id);
    if (this.canEdit() && this.svc.meta(this.item().id).tareId !== t.id) this.svc.selectTare(this.item().id, t.id);
  }

  protected startNew() { this.openForm('', '', ''); }
  protected startEdit(t: TarePreset) { this.openForm(t.id, t.label, String(t.g).replace('.', ',')); }
  private openForm(id: string, label: string, g: string) {
    this.form.set({ id });
    this.fLabel.set(label);
    this.fG.set(g);
    this.fErr.set('');
    this.fFile.set(null);
    this.fPreview.set('');
  }
  protected onTareFile(e: Event) {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0] ?? null;
    input.value = '';
    this.fFile.set(f);
    this.fPreview.set(f ? URL.createObjectURL(f) : '');
  }
  protected async saveForm() {
    const f = this.form();
    if (!f) return;
    const g = parseQty(this.fG());
    if (g === null) { this.fErr.set('Введіть вагу тари в грамах, наприклад 520'); return; }
    const id = this.item().id;
    const file = this.fFile();
    this.form.set(null);
    if (f.id) {
      await this.svc.updateTare(id, f.id, { g, label: this.fLabel().trim() });
      if (file) await this.svc.setTarePhoto(id, f.id, file);
    } else {
      const tid = await this.svc.addTare(id, g, this.fLabel(), file ?? undefined);
      this.localTare.set(tid);
    }
  }
  protected async removeTare(t: TarePreset) {
    if (this.rmSure() !== t.id) { this.rmSure.set(t.id); return; }
    this.rmSure.set('');
    this.localTare.set('');
    await this.svc.removeTare(this.item().id, t.id);
  }
  /** Вага, що зараз у полі, це порожня пляшка: зберігаємо як нову тару */
  protected async emptyBottle() {
    const g = this.grossNum();
    if (g === null) return;
    const tid = await this.svc.addTare(this.item().id, g, '');
    this.localTare.set(tid);
    this.gross.set('');
  }

  protected startDen() { this.denTxt.set(this.densityTxt()); this.editDen.set(true); }
  protected applyDen() {
    const n = parseQty(this.denTxt());
    if (n === null || n < 0.5 || n > 2.5) return;
    if (this.canEdit()) { this.denOverride.set(null); this.svc.setDensity(this.item().id, n); }
    else this.denOverride.set(n);
    this.editDen.set(false);
  }

  protected doAdd() {
    const r = this.res();
    if (!r || !r.qty) return;
    this.add.emit(r.qty);
    this.gross.set('');
  }
}
