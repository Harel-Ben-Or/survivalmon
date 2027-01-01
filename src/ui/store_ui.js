// The game's own small window about Google Play, mixed into UI (systems/playstore.js says who gets it, once):
// 'rate' in the older app, 'get' on the website on an Android phone. Google's own rating card isn't drawn here.
import { PlayStore } from '../systems/playstore.js';
import { STORE } from '../content/store.js';
import { Cloud } from '../systems/cloud.js';
import { Analytics } from '../systems/analytics.js';
import { Audio } from '../core/audio.js';
import { xBtn } from './xbtn.js';

const STAR = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.2l2.1 4.4 4.8.6-3.5 3.3.9 4.8L8 12 3.7 14.3l.9-4.8L1.1 6.2l4.8-.6z"/></svg>';

export const StoreUI = {
  // in town with nothing open, nobody talking and no reward still to come
  storeQuiet() {
    const g = this.g;
    return g.mode === 'town' && this.screen === 'town' && !g.modal && !g.scene && !g.townRoom && !this.modalKind && !this.guide && !this.guideQ?.length && !this.arriving;
  },
  showStore(kind) {
    if (kind === 'test') { this.toast("Test: Google's own rating card opens here. It only shows in the app from Google Play."); return; }
    const g = this.g, get = kind === 'get';
    this.toggleTDrop?.(false);
    g.modal = 'store';
    // how the game comes along: by itself from Chrome, with the Cloud save from any other browser
    const save = PlayStore.sameSave ? 'Your progress comes along by itself.'
      : Cloud.on ? 'Your progress comes along: sign in to ☁️ Cloud save there.'
        : 'To bring your progress along, turn on ☁️ Cloud save here first, then sign in there.';
    this.openModal(`<div class="modal-box panel u5-bldbox off-box sto-box">${xBtn('data-act="close"')}<div class="u5-bldt">${get ? 'Survivalmon is on Google Play' : 'Rate Survivalmon'}</div>
      <div class="sto-mid"><img src="icons/starters-192.png" alt=""><div>${get ? '' : `<div class="sto-stars">${STAR.repeat(5)}</div>`}
        <p class="off-p">${get ? 'The same game as an app: free, no ads, with its own icon on your phone.' : 'Your stars on Google Play help other players find the game.'}</p>${get ? `<p class="off-p sto-save">${save}</p>` : ''}</div></div>
      <div class="off-foot sto-foot"><button class="u5-b gh" data-act="close">Not now</button><a class="u5-b y off-go" href="${STORE.url}" target="_blank" rel="noopener" data-act="store-go" data-v="window">Open Google Play</a></div></div>`);
    this.modalKind = 'store';
    Audio.play('chest');
    Analytics.track('star_ask', { kind });
  },
  // a tap on one of our links to Google Play (from: the window, or Settings)
  storeOpened(from) {
    Analytics.track('star_open', { kind: PlayStore.button, from });
    if (this.modalKind === 'store') setTimeout(() => { if (this.modalKind === 'store') { this.closeModal(); this.g.modal = null; } }, 300); // (after the link has opened)
  },
};
