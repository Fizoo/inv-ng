import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AuthService } from '../core/auth.service';


const LOGIN_KEY = 'inv2:login';
const readLogin = () => { try { return localStorage.getItem(LOGIN_KEY) ?? ''; } catch { return ''; } };
const writeLogin = (v: string) => { try { v ? localStorage.setItem(LOGIN_KEY, v) : localStorage.removeItem(LOGIN_KEY); } catch { /* ignore */ } };

/** Вхід власника за логіном і паролем. Гості сюди не заходять: вони відкривають посилання-запрошення. */
@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'lg' },
  styles: `
    :host { position: relative; display: flex; flex-direction: column; justify-content: center; height: 100%; max-width: 380px; margin: 0 auto; padding: 24px 18px 28px; overflow: hidden; }
    .orb { position: absolute; border-radius: 50%; filter: blur(70px); pointer-events: none; z-index: 0; }
    .o1 { width: 260px; height: 260px; top: -90px; left: -80px; background: rgba(107, 92, 255, .38); }
    .o2 { width: 220px; height: 220px; bottom: -70px; right: -70px; background: rgba(77, 141, 255, .26); }
    .in { position: relative; z-index: 1; display: flex; flex-direction: column; gap: 16px; }
    .brand { display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center; margin-bottom: 4px; }
    .mark { width: 76px; height: 76px; border-radius: 24px; display: grid; place-items: center; color: #fff;
      background: linear-gradient(160deg, #7a6cff, #4d8dff); box-shadow: 0 0 36px rgba(107, 92, 255, .65), inset 0 1px 0 rgba(255, 255, 255, .35); }
    h1 { font-family: 'Unbounded', 'Onest', sans-serif; font-size: 23px; font-weight: 600; margin: 0; }
    .sub { color: var(--dim); font-size: 13.5px; margin: 0; }
    form { display: flex; flex-direction: column; gap: 12px; padding: 18px 16px 16px; border-radius: 24px; background: rgba(10, 16, 34, .78);
      border: 1px solid var(--line); box-shadow: 0 0 40px rgba(107, 92, 255, .18); backdrop-filter: blur(10px); }
    label { display: flex; flex-direction: column; gap: 6px; font-size: 12.5px; color: var(--dim); font-weight: 550; }
    .f { display: flex; align-items: center; gap: 10px; height: 52px; padding: 0 6px 0 14px; border-radius: 14px; background: var(--card2);
      border: 1px solid var(--line); color: var(--dim); transition: border-color .15s, box-shadow .15s; }
    .f:focus-within { border-color: var(--violet); box-shadow: 0 0 0 1px var(--violet), 0 0 18px rgba(107, 92, 255, .4); color: var(--text); }
    .f.bad { border-color: var(--red); animation: nudge .25s; }
    .f input { flex: 1; min-width: 0; height: 100%; background: transparent; outline: none; color: var(--text); font-size: 17px; }
    .eye { width: 42px; height: 42px; display: grid; place-items: center; color: var(--dim); border-radius: 12px; }
    .eye:active { background: rgba(255, 255, 255, .06); }
    .rem { flex-direction: row; align-items: center; gap: 10px; font-size: 13.5px; color: var(--text); font-weight: 450; cursor: pointer; }
    .rem input { width: 18px; height: 18px; accent-color: var(--violet); }
    .err { margin: 0; padding: 10px 12px; border-radius: 12px; color: #ffd0d9; background: rgba(255, 92, 124, .12); border: 1px solid rgba(255, 92, 124, .45); font-size: 13.5px; }
    .go { display: flex; align-items: center; justify-content: center; gap: 10px; height: 54px; border-radius: 16px; font-weight: 650; font-size: 16.5px; color: #fff;
      background: linear-gradient(180deg, #7a6cff, #5b49f5); box-shadow: 0 0 26px rgba(107, 92, 255, .6), inset 0 1px 0 rgba(255, 255, 255, .25); }
    .go:disabled { opacity: .65; }
    .go:active:not(:disabled) { transform: scale(.98); }
    .spin { width: 18px; height: 18px; border-radius: 50%; border: 2.5px solid rgba(255, 255, 255, .35); border-top-color: #fff; animation: spin .7s linear infinite; }
    .guest { display: flex; gap: 12px; align-items: flex-start; padding: 13px 14px; border-radius: 18px; border: 1px dashed var(--line); background: rgba(10, 16, 34, .5); }
    .guest svg { flex: none; color: var(--blue); margin-top: 1px; }
    .guest p { margin: 0; font-size: 13px; line-height: 1.45; color: var(--dim); }
    .guest b { color: var(--text); font-weight: 600; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @keyframes nudge { 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
  `,
  template: `
    <div class="orb o1"></div><div class="orb o2"></div>
    <div class="in">
      <div class="brand">
        <div class="mark">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h18l-9 10zM12 14v7M8 21h8"/></svg>
        </div>
        <h1>Інвентаризація</h1>
        <p class="sub">Облік залишків бару. Вхід для власника</p>
      </div>

      <form (submit)="submit($event)" novalidate>
        <label>Логін
          <span class="f" [class.bad]="!!auth.error() && !login().trim()">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg>
            <input id="login" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Ваш логін"
              [value]="login()" (input)="login.set(val($event))" />
          </span>
        </label>
        <label>Пароль
          <span class="f" [class.bad]="!!auth.error() && !pw()">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
            <input id="password" [type]="show() ? 'text' : 'password'" autocomplete="current-password" placeholder="Ваш пароль"
              [value]="pw()" (input)="pw.set(val($event))" />
            <button type="button" class="eye" (click)="show.set(!show())" [attr.aria-label]="show() ? 'Сховати пароль' : 'Показати пароль'">
              @if (show()) {
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A10 10 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-3.2 4M6.1 6.1A17 17 0 0 0 2.5 12S6 19 12 19a9.6 9.6 0 0 0 4-.9"/></svg>
              } @else {
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>
              }
            </button>
          </span>
        </label>
        <label class="rem"><input type="checkbox" [checked]="remember()" (change)="remember.set(chk($event))" /> Запам’ятати логін на цьому телефоні</label>
        @if (auth.error()) { <p class="err" role="alert">{{ auth.error() }}</p> }
        <button class="go" type="submit" [disabled]="busy()">
          @if (busy()) { <span class="spin"></span> Входимо… } @else { Увійти }
        </button>
      </form>

      <div class="guest">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>
        <p><b>Ви гість?</b> Тут входити не потрібно. Відкрийте посилання-запрошення, яке надіслав власник, і введіть своє ім’я.</p>
      </div>
    </div>
  `,
})
export class LoginComponent {
  protected readonly auth = inject(AuthService);
  protected readonly login = signal(readLogin());
  protected readonly pw = signal('');
  protected readonly show = signal(false);
  protected readonly remember = signal<boolean>(true);
  protected readonly busy = signal(false);
  protected val(e: Event) { this.auth.error.set(''); return (e.target as HTMLInputElement).value; }
  protected chk(e: Event) { return (e.target as HTMLInputElement).checked; }
  protected async submit(e: Event) {
    e.preventDefault();
    if (this.busy()) return;
    this.busy.set(true);
    const ok = await this.auth.signIn(this.login(), this.pw());
    this.busy.set(false);
    if (ok) writeLogin(this.remember() ? this.login().trim() : '');
  }
}
