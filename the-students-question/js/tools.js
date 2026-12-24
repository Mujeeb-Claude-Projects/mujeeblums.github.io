import { h } from './dom.js';
import { model } from './t_model.js';
import { files } from './t_files.js';
import { slice } from './t_slice.js';
import { breaker } from './t_breaker.js';
import { gumbel } from './t_gumbel.js';
import { nights } from './t_nights.js';
import { trigger, storm } from './t_storm.js';
import { account, letter, truth } from './t_after.js';
export const TOOLS = { model, files, slice, breaker, gumbel, nights, trigger, storm, account, letter, truth };
export const INSERTS = {
  slip: () => h('div', { cls: 'pinkslip', role: 'button', tabindex: 0, html: `<h4>While you were out</h4><div>To <i>J.A.</i></div><div>Mr. <i>Tessier’s office</i></div><div>Of <i>Tessier Steel</i></div><div>Re <i>Mercer Hospital</i></div><p>Wants to know if you’ll take bolted splices in the bracing. <u>Same as Meridian.</u></p>` })
};
