import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { fDate } from '../core/util';
import { InventoryStore } from '../core/inventory.store';

/**
 * Показує, в якій події ви зараз. Гість бачить її завжди, власник лише коли дивиться не на останню
 * або закриту подію (щоб шапка лишалась компактною). Натисніть, щоб переключити подію.
 */
@Component({
  selector: 'app-event-pill',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.hidden]': '!visible()' },
  styles: `
    :host(.hidden) { display: none; }
    :host { display: block; min-width: 0; }
    :host(:not(.hidden)) { margin-bottom: 8px; }
    .pill { display: flex; align-items: center; gap: 8px; max-width: 100%; padding: 6px 12px 6px 10px; border-radius: 999px; font-size: 12.5px; font-weight: 600;
      background: var(--card); border: 1px solid var(--violet); box-shadow: 0 0 14px rgba(107, 92, 255, .35); color: var(--text); }
    .pill.warn { border-color: #ffb454; box-shadow: 0 0 14px rgba(255, 180, 84, .3); }
    .pill.closed { border-color: var(--red); box-shadow: 0 0 14px rgba(255, 92, 124, .3); }
    .dot { flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--green); box-shadow: 0 0 8px var(--green); }
    .warn .dot { background: #ffb454; box-shadow: 0 0 8px #ffb454; }
    .closed .dot { background: var(--red); box-shadow: 0 0 8px var(--red); }
    .t { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .t small { color: var(--dim); font-weight: 500; margin-left: 5px; }
    .sheet-bg { position: fixed; inset: 0; z-index: 60; background: rgba(2, 3, 10, .72); display: flex; align-items: flex-end; justify-content: center; }
    .sheet { width: 100%; max-width: 480px; max-height: 80%; overflow-y: auto; padding: 16px 14px 20px; border-radius: 24px 24px 0 0; background: #0b1226; border: 1px solid var(--line); border-bottom: 0; box-shadow: 0 -10px 40px rgba(0, 0, 0, .6); }
    h3 { margin: 0 0 4px; font-size: 16px; }
    .hint { margin: 0 0 12px; color: var(--dim); font-size: 13px; line-height: 1.4; }
    .row { display: flex; align-items: center; gap: 10px; width: 100%; text-align: left; padding: 11px 12px; margin-bottom: 8px; border-radius: 14px; background: var(--card); border: 1px solid var(--line2); }
    .row.on { border-color: var(--violet); box-shadow: 0 0 14px rgba(107, 92, 255, .3); }
    .row b { display: block; font-size: 14.5px; font-weight: 600; word-break: break-word; }
    .row small { color: var(--dim); font-size: 12px; }
    .row .tags { margin-left: auto; display: flex; flex-direction: column; align-items: flex-end; gap: 3px; flex: none; }
    .tag { padding: 1px 7px; border-radius: 6px; font-size: 11px; font-weight: 700; background: rgba(53, 227, 164, .15); color: var(--green); }
    .tag.c { background: rgba(255, 92, 124, .15); color: var(--red); }
    .tag.a { background: rgba(107, 92, 255, .25); color: #cfc9ff; }
    .x { display: block; width: 100%; margin-top: 6px; padding: 12px; border-radius: 14px; border: 1px solid var(--line); color: var(--dim); }
  `,
  template: `
    @if (store.activeEvent(); as ev) {
      <button class="pill" [class.closed]="store.isClosed()" [class.warn]="!store.isClosed() && !store.isLatest()" (click)="open.set(true)" aria-haspopup="dialog">
        <i class="dot"></i>
        <span class="t">{{ ev.name }}<small>
          @if (store.isClosed()) { закрита, лише перегляд }
          @else if (!store.isLatest()) { не остання подія }
          @else { {{ date(ev.ts) }} }
        </small></span>
      </button>
    }
    @if (open()) {
      <div class="sheet-bg" (click)="open.set(false)">
        <div class="sheet" role="dialog" aria-label="Події" (click)="$event.stopPropagation()">
          <h3>Ваші події</h3>
          <p class="hint">
            @if (store.isGuest()) { Працюйте в тій події, яку створив власник останньою. Закриті події лише для перегляду. }
            @else { Виберіть подію, з якою працюєте. Нова подія створюється у вкладці «Івенти». }
          </p>
          @for (e of list(); track e.id) {
            <button class="row" [class.on]="e.id === store.activeId()" (click)="pick(e.id)">
              <span><b>{{ e.name }}</b><small>{{ date(e.ts) }}</small></span>
              <span class="tags">
                @if (e.id === store.activeId()) { <span class="tag a">зараз</span> }
                @if (e.id === store.latestEvent()?.id) { <span class="tag">остання</span> }
                @if (e.closed) { <span class="tag c">закрита</span> }
              </span>
            </button>
          }
          @if (store.isGuest() && store.latestEvent()?.id !== null && list().length && allClosed()) {
            <p class="hint">Усі ваші події закриті. Щоб працювати далі, попросіть у власника нове посилання.</p>
          }
          <button class="x" (click)="open.set(false)">Закрити</button>
        </div>
      </div>
    }
  `,
})
export class EventPillComponent {
  protected readonly store = inject(InventoryStore);
  protected readonly open = signal(false);
  protected readonly list = computed(() => [...this.store.events()].reverse());
  protected readonly allClosed = computed(() => this.store.events().every((e) => e.closed));
  protected readonly visible = computed(() => !!this.store.activeEvent() && (this.store.isGuest() || !this.store.isLatest() || this.store.isClosed()));
  protected date(ts: number) { return fDate(ts); }
  protected pick(id: string) { this.store.select(id); this.open.set(false); }
}
