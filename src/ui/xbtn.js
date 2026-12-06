// The close button of a pop-up or a drawer: the top-right corner of its box, and it stays there while the
// box scrolls (styles.css .m-x). attrs: what a tap does, the same as the box's own close button.
// screen: a whole-screen menu's: the top-right corner of the screen
export const xBtn = (attrs, { label = 'Close', screen = false } = {}) => `<button class="m-x ${screen ? 'scr-x' : ''}" ${attrs} aria-label="${label}">✕</button>`;
