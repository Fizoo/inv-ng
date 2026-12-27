import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';

import { randomGuestColor } from '../core/colors';

import { fDate } from '../core/util';
import { IconComponent } from './icon';
import { AuthService } from '../core/auth.service';
import { Repo } from '../core/repo';
import { InventoryStore, readName, writeName } from '../core/inventory.store';

/** Екран гостя: показує, до якої саме події приєднуємось, просить ім'я й заходить за посиланням від власника. */
@Component({
  selector: 'app-join',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  host: { class: 'login' },
  styles: `
    .ev { width: 100%; text-align: left; padding: 14px 16px; border-radius: 18px; background: var(--card); border: 1px solid var(--violet); box-shadow: 0 0 22px rgba(107, 92, 255, .3); }
    .ev small { display: block; color: var(--dim); font-size: 12px; margin-bottom: 4px; }
    .ev b { display: block; font-size: 18px; font-weight: 650; line-height: 1.25; word-break: break-word; }
    .ev span { display: block; color: var(--blue); font-size: 13px; margin-top: 3px; }
    .steps { width: 100%; text-align: left; margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 6px; color: var(--dim); font-size: 13px; }
    .steps li { display: flex; gap: 8px; align-items: baseline; }
    .steps i { font-style: normal; flex: none; width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; font-size: 11.5px; font-weight: 700; color: #fff; background: var(--violet); }
    .own { color: var(--dim); font-size: 13px; text-decoration: underline; padding: 6px; }
  `,
  template: `
    <div class="logo big"><app-icon n="glass" [s]="44" [w]="1.5" /></div>
    <h1>Приєднатися до події</h1>
    @if (info(); as i) {
      <div class="ev">
        <small>Ви потрапите в подію</small>
        <b>{{ i.name }}</b>
        @if (i.ts) { <span>{{ i.date }}</span> }
      </div>
    } @else {
      <p class="note">Подію вибрав власник у посиланні.</p>
    }
    <ul class="steps">
      <li><i>1</i> Введіть своє ім’я, щоб інші бачили, хто вносить зміни</li>
      <li><i>2</i> Натисніть «Приєднатися». Далі вхід не потрібен</li>
    </ul>
    <form (submit)="submit($event)">
      <div class="qty"><input id="guest-name" autofocus maxlength="20" autocomplete="nickname" placeholder="Ваше ім’я" [value]="name()" (input)="onName($event)" /></div>
      @if (error()) { <p class="err">{{ error() }}</p> }
      <button class="primary" type="submit" [disabled]="busy() || !name().trim()">Приєднатися</button>
    </form>
    <button class="own" (click)="auth.clearJoinParam()">Я власник, увійти за логіном</button>
  `,
})
export class JoinComponent {
  protected readonly auth = inject(AuthService);
  private readonly repo = inject(Repo);
  private readonly store = inject(InventoryStore);
  protected readonly name = signal(readName());
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected info() {
    const j = this.auth.joinParam();
    return j?.name ? { name: j.name, ts: j.ts, date: j.ts ? fDate(j.ts) : '' } : null;
  }
  protected onName(e: Event) { this.name.set((e.target as HTMLInputElement).value); }

  protected async submit(e: Event) {
    e.preventDefault();
    const j = this.auth.joinParam();
    const name = this.name().trim();
    if (!j || !name) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const uid = await this.auth.ensureAnonymous();
      const now = Date.now();
      await this.repo.setMember(j.eventId, uid, { name, color: randomGuestColor(), role: 'guest', joinedAt: now, lastSeen: now, code: j.code });
      writeName(name);
      this.store.select(j.eventId);
      this.auth.markJoined(j.eventId);
    } catch (err: any) {
      const c = String(err?.code ?? '');
      this.error.set(c.includes('permission')
        ? 'Не вдалося приєднатися: посилання застаріле або подію закрито. Попросіть у власника нове посилання'
        : 'Не вдалося приєднатися. Перевірте інтернет');
    } finally {
      this.busy.set(false);
    }
  }
}

/** Анонімний гість без жодної події. */
@Component({
  selector: 'app-no-access',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'login' },
  template: `
    <h1>Немає доступу</h1>
    <p class="note">Попросіть у власника посилання-запрошення в подію й відкрийте його на цьому телефоні.</p>
    <button class="btn ghostb" style="width:100%" (click)="auth.signOutNow()">Я власник, увійти за логіном</button>
  `,
})
export class NoAccessComponent {
  protected readonly auth = inject(AuthService);
}
