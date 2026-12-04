// The game as an app: the Google Play app (it opens the site with ?src=play) or a home-screen install.
// There the Android back button works like Esc (pause, close a menu, go back a screen) instead of closing
// the app; on the title screen with nothing open, back asks once, then closes the app.
const KEY = 'sm-in-app';
const ss = { get() { try { return sessionStorage.getItem(KEY); } catch { return null; } }, set() { try { sessionStorage.setItem(KEY, '1'); } catch { /* fine */ } } };

export const App = {
  // inside the Play app (remembered for this visit, so a reload still knows)
  play: false,
  // any installed copy: the Play app or a home-screen app
  installed: false,
  init(game) {
    const q = new URLSearchParams(location.search).get('src');
    this.play = q === 'play' || document.referrer.startsWith('android-app://') || ss.get() === '1';
    if (this.play) ss.set();
    this.installed = this.play || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || !!navigator.standalone;
    if (!this.installed) return; // in a browser tab the back button stays the browser's
    let armed = false, leaving = false;
    // one extra history entry catches the back button; it is added on a tap (Chrome skips entries added without one)
    const arm = () => { if (armed) return; try { history.pushState({ survivalmon: 1 }, ''); armed = true; } catch { /* no back button handling */ } };
    window.addEventListener('pointerdown', arm, { capture: true, passive: true });
    window.addEventListener('keydown', arm, { capture: true });
    window.addEventListener('popstate', () => {
      armed = false;
      const ui = game.ui;
      const atTitle = ui?.screen === 'title' && !ui.modalKind && !ui.guide;
      if (atTitle) {
        if (!leaving) { leaving = true; ui.toast?.('Press back again to close'); setTimeout(() => { leaving = false; }, 2500); }
        return; // the second press goes past the game: the app closes
      }
      leaving = false;
      const opts = { code: 'Escape', key: 'Escape', bubbles: true };
      window.dispatchEvent(new KeyboardEvent('keydown', opts));
      setTimeout(() => window.dispatchEvent(new KeyboardEvent('keyup', opts)), 60);
      arm();
    });
  },
};
