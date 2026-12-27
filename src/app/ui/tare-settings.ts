import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { categoryDefaultQty } from '../core/defaults';
import { ItemMetaService } from '../core/item-meta';
import { Item, TarePreset } from '../core/models';
import { fmt, parseQty, round3 } from '../core/util';

/**
 * Налаштування ваги для власника (всередині шестерні на сторінці позиції):
 *  - «Тара»: список тар (кілька пляшок), додати / змінити / видалити, з фото;
 *  - «Повна пляшка»: вага повної пляшки й об'єм → тара рахується сама (вага − об'єм × густина);
 *  - густина рідини.
 */
@Component({
  selector: 'app-tare-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: flex; flex-direction: column; gap: 14px; }
    h4 { margin: 0; font-size: 14px; font-weight: 650; }
    small, .note { color: var(--dim); font-size: 12px; line-height: 1.4; margin: 0; }
    .blk { display: flex; flex-direction: column; gap: 8px; }
    .list { display: flex; flex-direction: column; gap: 6px; }
    .item { display: flex; align-items: center; gap: 10px; padding: 6px 8px 6px 6px; border-radius: 12px; background: rgba(0, 0, 0, .22); border: 1px solid var(--line2); }
    .item.on { border-color: var(--violet); }
    .item img, .item .ph { width: 38px; height: 38px; border-radius: 9px; object-fit: cover; flex: none; background: rgba(255, 255, 255, .05); display: grid; place-items: center; color: var(--dim); }
    .item .t { flex: 1; min-width: 0; font-size: 14px; }
    .item .t b { font-variant-numeric: tabular-nums; }
    .item .t small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .lbl { display: flex; flex-direction: column; gap: 4px; font-size: 12.5px; color: var(--dim); }
    .lbl .in { color: var(--text); }
    .row { display: flex; gap: 8px; align-items: center; }
    .in { flex: 1; min-width: 0; height: 40px; border-radius: 12px; padding: 0 12px; font-size: 16px; background: rgba(0, 0, 0, .25); border: 1px solid var(--line); color: inherit; outline: none; }
    .in.n { max-width: 110px; flex: none; }
    .mini { height: 36px; padding: 0 12px; border-radius: 12px; font-size: 13px; font-weight: 600; border: 1px solid var(--line); background: var(--card); white-space: nowrap; }
    .mini.red.sure { color: var(--red); border-color: var(--red); }
    .mini.pri { color: var(--green); border-color: var(--green); background: rgba(53, 227, 164, .08); }
    .mini:disabled { opacity: .4; }
    .form { display: flex; flex-direction: column; gap: 8px; padding: 10px; border-radius: 14px; background: rgba(0, 0, 0, .22); border: 1px solid var(--violet); }
    .shot { display: flex; align-items: center; gap: 10px; }
    .shot img { width: 48px; height: 48px; border-radius: 10px; object-fit: cover; }
    .res { font-size: 13px; color: var(--dim); }
    .res b { color: var(--text); }
    .err { color: var(--red); font-size: 13px; margin: 0; }
  `,
  template: `
    <div class="blk">
      <h4>Тара</h4>
      @if (tares().length) {
        <div class="list">
          @for (t of tares(); track t.id) {
            <div class="item" [class.on]="activeId() === t.id">
              @if (thumb(t); as src) { <img [src]="src" alt="" /> }
              @else { <span class="ph"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2h4v4l2 3v12a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9l2-3z"/></svg></span> }
              <span class="t"><b>{{ t.g }} г</b><small>{{ t.label || 'без назви' }}{{ activeId() === t.id ? ' · зараз обрана' : '' }}</small></span>
              <button class="mini" (click)="startEdit(t)">Змінити</button>
              <button class="mini red" [class.sure]="rmSure() === t.id" (click)="remove(t)" (blur)="rmSure.set('')" [attr.aria-label]="'Видалити тару ' + t.g + ' г'">{{ rmSure() === t.id ? 'Видалити?' : '✕' }}</button>
            </div>
          }
        </div>
      } @else {
        <p class="note">Тари ще немає. Додайте вручну або через «Повна пляшка» нижче. Пляшки бувають різні, тар може бути кілька.</p>
      }
      @if (form()) {
        <div class="form">
          <label class="lbl">Вага порожньої пляшки, г
            <input class="in" inputmode="decimal" id="tare-g" placeholder="наприклад 520" autocomplete="off" [value]="fG()" (input)="fG.set(val($event)); fErr.set('')" (keydown.enter)="saveForm()" (focus)="sel($event)" />
          </label>
          <label class="lbl">Назва (необов’язково)
            <input class="in" type="text" id="tare-label" maxlength="30" placeholder="наприклад Апероль" [value]="fLabel()" (input)="fLabel.set(val($event))" />
          </label>
          <div class="shot">
            @if (fPreview() || fExistingThumb(); as src) { <img [src]="src" alt="Фото тари" /> }
            <button class="mini" type="button" (click)="tareFile.click()">{{ fPreview() || fExistingThumb() ? 'Інше фото' : 'Фото пляшки' }}</button>
            <input #tareFile type="file" accept="image/*" hidden (change)="onTareFile($event)" />
          </div>
          @if (fErr()) { <p class="err">{{ fErr() }}</p> }
          <div class="row">
            <button class="mini" style="flex:1" (click)="form.set(null)">Скасувати</button>
            <button class="mini pri" style="flex:1" (click)="saveForm()">Зберегти</button>
          </div>
        </div>
      } @else {
        <button class="mini" style="align-self:flex-start" (click)="startNew()">+ Додати тару</button>
      }
    </div>

    @if (!kg()) {
      <div class="blk">
        <h4>Повна пляшка</h4>
        <small>Зважте нову закриту пляшку: тара порахується сама, як вага мінус рідина.</small>
        <div class="row">
          <input class="in" inputmode="decimal" id="fb-gross" placeholder="Вага повної, г" aria-label="Вага повної пляшки, г" [value]="fbG()" (input)="fbG.set(val($event))" (focus)="sel($event)" />
          <input class="in n" inputmode="decimal" id="fb-vol" [placeholder]="defVolTxt() + ' л'" aria-label="Об'єм пляшки, л" [value]="fbV()" (input)="fbV.set(val($event))" (focus)="sel($event)" />
        </div>
        @if (fb(); as r) {
          @if (r.err) { <p class="err">{{ r.err }}</p> }
          @else { <p class="res">Тара = <b>{{ r.tare }} г</b> ({{ r.gTxt }} − {{ r.vTxt }} л × {{ densityTxt() }})</p> }
        }
        <button class="mini pri" style="align-self:flex-start" [disabled]="!fb() || !!fb()?.err" (click)="saveFull()">Зберегти як тару</button>
      </div>

      <div class="blk">
        <h4>Густина рідини</h4>
        <div class="row">
          <input class="in n" inputmode="decimal" id="den" [placeholder]="typDenTxt()" [value]="denTxt()" (input)="denTxt.set(val($event))" (keydown.enter)="saveDen()" (focus)="sel($event)" aria-label="Густина, г/мл" />
          <span class="res">г/мл</span>
          <button class="mini" (click)="saveDen()">Зберегти</button>
        </div>
        <small>{{ svc.hasOwnDensity(item().id) ? 'Зараз своя. Очистіть поле й збережіть, щоб повернути типову (' + typDenTxt() + ').' : 'Зараз типова: ' + typDenTxt() + '. Якщо знаєте точну, впишіть.' }}</small>
      </div>
    }
  `,
})
export class TareSettingsComponent {
  protected readonly svc = inject(ItemMetaService);
  readonly item = input.required<Item>();

  protected readonly kg = computed(() => this.item().unit === 'кг');
  protected readonly tares = computed(() => this.svc.meta(this.item().id).tare);
  protected readonly activeId = computed(() => this.svc.activeTare(this.item().id)?.id ?? '');
  protected readonly density = computed(() => this.svc.density(this.item()));
  protected readonly densityTxt = computed(() => String(round3(this.density())).replace('.', ','));
  protected readonly typDenTxt = computed(() => String(round3(this.svc.typicalDensity(this.item()))).replace('.', ','));

  // густина
  protected readonly denTxt = linkedSignal(() => {
    const d = this.svc.meta(this.item().id).density;
    return d ? String(d).replace('.', ',') : '';
  });
  protected saveDen() {
    const t = this.denTxt().trim();
    if (!t) { this.svc.setDensity(this.item().id, undefined); return; }
    const n = parseQty(t);
    if (n === null || n < 0.5 || n > 2.5) return;
    this.svc.setDensity(this.item().id, n);
  }

  // повна пляшка
  protected readonly fbG = signal('');
  protected readonly fbV = signal('');
  private readonly defVol = computed(() => this.svc.meta(this.item().id).defQty ?? categoryDefaultQty(this.item()) ?? 0.7);
  protected readonly defVolTxt = computed(() => String(this.defVol()).replace('.', ','));
  protected readonly fb = computed(() => {
    const g = parseQty(this.fbG());
    if (g === null) return null;
    const vRaw = this.fbV().trim();
    const v = vRaw ? parseQty(vRaw) : this.defVol();
    if (v === null) return { err: 'Введіть об’єм пляшки в літрах, наприклад 0,7', tare: 0, gTxt: '', vTxt: '' };
    const tare = Math.round(g - v * 1000 * this.density());
    if (tare <= 0) return { err: 'Вага менша за вагу рідини: перевірте вагу й об’єм', tare: 0, gTxt: '', vTxt: '' };
    return { err: '', tare, gTxt: fmt(g), vTxt: String(v).replace('.', ',') };
  });
  protected async saveFull() {
    const r = this.fb();
    if (!r || r.err) return;
    await this.svc.addTare(this.item().id, r.tare, '');
    this.fbG.set('');
  }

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
  protected thumb(t: TarePreset) { return this.svc.photo(`${this.item().id}_${t.id}`, t.ph); }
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
      await this.svc.addTare(id, g, this.fLabel(), file ?? undefined);
    }
  }
  protected async remove(t: TarePreset) {
    if (this.rmSure() !== t.id) { this.rmSure.set(t.id); return; }
    this.rmSure.set('');
    await this.svc.removeTare(this.item().id, t.id);
  }
}
