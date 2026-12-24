/* The handful of figures that people say aloud, taken from the model so that the script can never disagree with it. */
import * as M from './model.js';
const { L30, B, fmt } = M;
const none = new Set();
const uOff = M.breakSpeed(L30, false), uOn = M.breakSpeed(L30, true);
const TOff = M.returnPeriod(uOff), TOn = M.returnPeriod(uOn);
const [lo, hi] = M.profileInterval(uOff);
const cornerW = L30.W * Math.SQRT2, cornerT = cornerW - L30.D, colT = cornerW - .75 * L30.D;
const even = x => 2 * Math.ceil(x / 2 - 1e-9);
export const N = {
  W: Math.round(L30.W), D: Math.round(L30.D), T: Math.round(L30.T),                       // 599, 450, 150
  bolts: L30.bolts, allowGroup: L30.bolts * B.boltAllow, breakGroup: L30.bolts * B.boltBreak,
  cW: Math.round(cornerW), cT: Math.round(cornerT), up: Math.round((Math.SQRT2 - 1) * 100), upT: Math.round((M.net(Math.SQRT2) - 1) * 100),
  boltsCorner: even(cornerT / B.boltAllow), boltsColumn: even(colT / B.boltAllow), colT: Math.round(colT),
  uOff: Math.round(uOff), uOn: Math.round(uOn), TOff: Math.round(TOff), TOn: Math.round(TOn),
  uOffx: uOff, uOnx: uOn, TOffx: TOff, TOnx: TOn, lo: Math.round(lo), hi: Math.round(hi),
  gOn: Math.round((B.gustOn - 1) * 100), gOff: Math.round((B.gustOff - 1) * 100),
  joints: M.LEVELS.length * 8, totalBolts: M.LEVELS.reduce((a, l) => a + l.bolts * 8, 0),
  yearPct: (100 / TOff).toFixed(1), life50: Math.round(100 * (1 - M.survive(TOff, 50))),
  weldCap: Math.round(80 * B.weldYield), season: Math.round(100 * M.seasonShare(8, 10)),
  finalOff: Math.round(M.returnPeriod(M.frameSpeed(false))), finalOn: Math.round(M.returnPeriod(M.frameSpeed(true)))
};
export const words = n => ['nought', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'][n]
  ?? (n < 100 ? ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'][Math.floor(n / 10)] + (n % 10 ? '-' + words(n % 10) : '') : fmt(n));
