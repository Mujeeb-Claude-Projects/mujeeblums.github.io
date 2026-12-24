/* The Meridian file: eighteen documents and the seven claims he has to prove with them.
   kind = which paper it is on. says = what the document does show (the default answer to a wrong pin).
   <mark> is what gets the red pencil when the document proves a claim (hidden until then). */
import { N } from './numbers.js';
import { LEVELS, levelName, fmt } from './model.js';
const k = n => fmt(Math.round(n));
const tier3 = LEVELS.filter(l => l.tier === 3);
const sched = tier3.map(l => `<tr${l.floor === 30 ? ' class="hot"' : ''}><td>${levelName(l)}</td><td>${l.T > 0.5 ? k(l.T) : '0'}</td><td>${l.bolts}</td><td>${l.bolts * 8}</td></tr>`).join('');

export const DOCS = [
{ id: 'spec', tab: 'Specification 5A', kind: 'bond', date: '14 Mar 1974', from: 'Adair & Voss', says: 'That’s what we asked for. It doesn’t say what we got.', html: `
<div class="lh av"><b>ADAIR &amp; VOSS</b><span>Consulting Engineers · 14 Quay Street · Calder Point</span></div>
<h3>MERIDIAN TRUST BUILDING<br>SPECIFICATION, SECTION 5A: STRUCTURAL STEEL</h3>
<p>5A.13&nbsp; Shop splices in columns shall be milled to bear.</p>
<p>5A.14&nbsp; <mark data-c="1">Splices in the diagonal wind bracing shall be complete-penetration butt welds, developing the full strength of the member</mark>, and shall be examined over their whole length by ultrasonic.</p>
<p>5A.15&nbsp; <u>Alternatives.</u> The Fabricator may propose alternatives in writing. No alternative shall be used without the written approval of the Engineer.</p>
<p class="pg">5A - 6</p>` },

{ id: 's417', tab: 'Drawing S-417', kind: 'diazo', date: 'Rev. 3, 23 Sep 1974', from: 'Adair & Voss', says: 'It shows the detail changing. It doesn’t show anybody deciding to.', html: `
<svg viewBox="0 0 340 372" class="dwg" role="img" aria-label="Drawing S-417, brace splice, weld superseded by bolts">
<rect x="6" y="6" width="328" height="360" class="l2"/>
<text x="18" y="28" class="t1">BRACE SPLICE, TYPICAL</text>
<g transform="translate(18 42)"><rect x="0" y="22" width="128" height="46" class="l2"/><path d="M0 34H128M0 56H128" class="l1"/><path d="M64 22v46" class="l3"/><path d="M58 16l6 6 6-6" class="l1"/><path d="M66 18L104 2h36" class="l1"/><text x="106" y="-2" class="t3">C.P. WELD</text><text x="0" y="86" class="t3">ORIGINAL DETAIL  (REV. 2)</text><path d="M-4 8L134 76M-4 76L134 8" class="l1" opacity=".75"/><text x="150" y="34" class="t3">VOID</text><text x="150" y="48" class="t3">SEE BELOW</text></g>
<g transform="translate(18 166)"><rect x="0" y="26" width="112" height="50" class="l2"/><rect x="118" y="26" width="112" height="50" class="l2"/><path d="M0 38H112M0 64H112M118 38H230M118 64H230" class="l1"/><rect x="62" y="34" width="106" height="34" class="l3" style="fill:#e9ecf6"/><circle cx="82" cy="51" r="6" class="l2"/><circle cx="102" cy="51" r="6" class="l2"/><circle cx="128" cy="51" r="6" class="l2"/><circle cx="148" cy="51" r="6" class="l2"/><path d="M148 45L172 -6h12" class="l1"/><text x="188" y="-3" class="t3">1″ø A325, SEE SCHED.</text><text x="0" y="110" class="t3">MILLED TO BEAR. BOLTS TAKE NET TENSION ONLY.</text>
<path class="cloud" d="M-8 14q6-12 18-5q8-11 20-2q9-10 20 0q10-10 21 0q10-10 21 0q10-10 21 0q10-10 21 0q10-9 21 1q10-10 21 0q11-9 21 1q9-8 20 0q9-8 20 1q11-7 18 3q12-3 13 9q9 6 2 15q9 7 0 16q9 8-1 16q6 11-6 15q-3 11-16 7q-8 9-19 1q-10 9-20 0q-10 9-21 0q-10 9-21 0q-10 9-21 0q-10 9-21 0q-10 9-21 0q-10 9-21 0q-11 9-21 0q-10 9-20 0q-11 7-19-2q-13 2-13-10q-10-5-4-15q-9-7-1-16q-8-8 1-15q-6-11 5-15z"/>
<path d="M288 34l11 19h-22z" class="l2"/><text x="288" y="49" class="t3" text-anchor="middle">3</text></g>
<g transform="translate(6 288)"><path d="M0 0H328M0 17H328M0 34H328M0 51H212M34 0V78M96 0V51M212 0V78" class="l1"/><text x="10" y="12" class="t3">1</text><text x="40" y="12" class="t3">3-14-74</text><text x="102" y="12" class="t3">ISSUED FOR BIDS</text><text x="10" y="29" class="t3">2</text><text x="40" y="29" class="t3">7-1-74</text><text x="102" y="29" class="t3">FOR CONSTRUCTION</text><text x="10" y="46" class="t3">3</text><text x="40" y="46" class="t3">9-23-74</text><text x="102" y="46" class="t3">SPLICE TO BOLTED. N.A.</text><text x="218" y="13" class="t3">MERIDIAN TRUST</text><text x="218" y="30" class="t3">WIND BRACING</text><text x="218" y="64" class="t1" style="font-size:19px">S-417</text><text x="40" y="69" class="t3">DRAWN N.A.   APP. W.V.</text></g>
</svg>` },

{ id: 'bids', tab: 'Bid comparison', kind: 'ledger', date: '9 Sep 1974', from: 'Calloway & Pratt, Contractors', says: 'That’s the contractor adding things up. He has a figure. He didn’t have the idea.', html: `
<h3>MERIDIAN TRUST — ALTERNATES TO STEEL CONTRACT</h3>
<table class="led"><tr><th>Alt.</th><th>Description</th><th>$ add / (deduct)</th></tr>
<tr><td>1</td><td>Shop prime, two coats red lead</td><td>18,400</td></tr>
<tr><td>2</td><td>Lobby stair, Tessier in lieu of Marr</td><td>(6,250)</td></tr>
<tr><td>3</td><td>Bolts in lieu of field weld, brace splices, ${N.joints} locations</td><td>(238,000)</td></tr>
<tr><td>4</td><td>Omit stainless trim at legs</td><td>(41,000)</td></tr>
<tr><td>5</td><td>Winter protection, by others</td><td>nil</td></tr></table>
<p class="hand">Take 3 if the engineers will have it. Not 4. Mrs. Haldane likes the trim. — C.P.</p>` },

{ id: 'tessier', tab: 'Tessier to A&V', kind: 'bond2', date: '26 Aug 1974', from: 'Tessier Steel', says: 'That’s Tessier asking. Asking isn’t the same as getting.', html: `
<div class="lh ts"><b>TESSIER STEEL LTD.</b><span>Fabricators and Erectors · Ship Channel Road</span></div>
<p>26 August 1974</p><p>Adair &amp; Voss<br>Attention: Mr. W. Voss</p><p>Re: Meridian Trust, wind bracing</p>
<p>Your S-417 calls for full-penetration field welds at ${N.joints} brace splices, some of them forty floors up in February. We can do it. We have done it. We do not enjoy it.</p>
<p><mark data-c="2">We propose instead a splice milled to bear, with high-strength bolts for whatever tension is left over</mark>. It is a common detail and in our opinion a sound one. We offer <mark data-c="2">a credit of $238,000, and five weeks</mark>.</p>
<p>Our sketch SK-12 is enclosed.</p><p>Yours truly,</p><p class="sig">Lucien Tessier</p>` },

{ id: 'accept', tab: 'A&V to Tessier', kind: 'carbon', date: '23 Sep 1974', from: 'Adair & Voss (file copy)', says: 'That’s the yes. It’s a polite yes, and it doesn’t say what the yes was based on.', html: `
<p>23 September 1974</p><p>Tessier Steel Ltd.<br>Attention: Mr. L. Tessier</p><p>Re: Meridian Trust, S-417, your SK-12</p>
<p>We have reviewed your proposal for bolted splices in the wind bracing. The bolts have been checked for net tension under the code wind and are adequate.</p>
<p><mark data-c="3">The substitution is approved.</mark> S-417 will be reissued as Revision 3.</p>
<p>Please extend the credit to the Owner.</p><p>Yours truly,<br>ADAIR &amp; VOSS</p><p class="sig">N. Abbott</p><p>for W. Voss</p><p class="cc">cc: Calloway &amp; Pratt. File.</p>` },

{ id: 'shop', tab: 'Shop drawing T-88', kind: 'diazo', date: '4 Oct 1974', from: 'Tessier Steel', says: 'It says how many bolts. It doesn’t say why that many.', html: `
<div class="shop"><h4>TESSIER STEEL LTD.&nbsp;&nbsp; T-88&nbsp;&nbsp; SHEET 3 OF 5</h4><p>BRACE SPLICE SCHEDULE, FLOORS 26 TO 34. BOLTS 1″ø A325, DOUBLE SHEAR.</p>
<table><tr><th>FLOOR</th><th>TENSION, KIPS</th><th>BOLTS</th><th>PER FLOOR</th></tr>${sched}</table>
<p>MINIMUM ${'4'} BOLTS ANY SPLICE.<br>TENSIONS BY ENGINEER.</p>
<div class="stamp">REVIEWED<br><small>ADAIR &amp; VOSS</small><br>NO EXCEPTIONS TAKEN<br><small>N.A. &nbsp;OCT 4 1974</small></div></div>` },

{ id: 'calc', tab: 'Calculation 212', kind: 'pad', date: '19 Sep 1974', from: 'N. Abbott', says: 'That’s the arithmetic, and it’s right. It isn’t an answer to this one.', html: `
<div class="calc"><div class="ch"><span>MERIDIAN TRUST</span><span>BRACE SPLICE, FL. 30</span><span>N.A. &nbsp;9-19-74</span><span>212</span></div>
<p>Wind square to face, code pressures</p>
<p>&nbsp;W = shear ÷ (4 cos β) = <b>${N.W} k</b> tension</p>
<p>Dead load in brace, 8 floors at corner</p>
<p>&nbsp;D = <b>${N.D} k</b> compression</p>
<p><mark data-c="4">Net tension on bolts, T = W − D</mark></p>
<p>&nbsp;T = ${N.W} − ${N.D} = <b><mark data-c="4">${N.T} k</mark></b></p>
<p>1″ø A325, double shear, wind: ${40} k each</p>
<p>&nbsp;${N.T} ÷ 40 = ${(N.T / 40).toFixed(2)} &nbsp;∴ <b>USE ${N.bolts}</b></p>
<p class="r">OK. &nbsp;N.A.</p></div>` },

{ id: 'telex', tab: 'Telex, two sheets', kind: 'telex', date: '17–18 Sep 1974', from: 'Tessier / A&V', says: 'It settles which clause applied. It doesn’t settle anything else.', html: `
<pre>TESSIERSTL CPT
17 SEP 74  1612

ATTN ABBOTT / ADAIR VOSS

YR S-417 BRACES. SPEC 1.15.8 WANTS COLUMN
SPLICES GOOD FOR WIND LESS 75 PCT ONLY OF
DEAD LOAD. PLS CONFIRM BRACES ARE NOT REPEAT
NOT COLUMNS. MAKES 4 BOLTS INTO 8 AT FL 30.

LUCIEN+

ADVOSS CPT
18 SEP 74  0920

ATTN TESSIER

<mark data-c="5">CONFIRM BRACES ARE TRUSS MEMBERS.
1.15.8 DOES NOT APPLY. USE FULL DEAD LOAD.</mark>
SHEET 212 FOLLOWS.

ABBOTT+</pre>` },

{ id: 'code', tab: 'Building code, p. 118', kind: 'photo', date: '1968 edition', from: 'City of Calder Point', says: 'That’s the rule. It isn’t the person.', html: `
<h4>ARTICLE 9 — LOADS</h4>
<p><b>9-06.1 Wind.</b> Buildings shall be designed to resist wind pressures acting <u>normal to each face in turn</u>, as follows:</p>
<table class="cd"><tr><td>Street to 100 ft</td><td>20 psf</td></tr><tr><td>100 to 300 ft</td><td>25 psf</td></tr><tr><td>300 to 600 ft</td><td>30 psf</td></tr><tr><td>above 600 ft</td><td>35 psf</td></tr></table>
<p><b>9-06.2</b> In the splices of columns, not more than 75 percent of the calculated dead load shall be counted upon to offset tension due to wind.</p>
<p><b>9-06.3</b> Flagpoles, see Article 31.</p><p class="pg">118</p>` },

{ id: 'holm73', tab: 'Dr. Holm, 1973', kind: 'bond2', date: '6 Nov 1973', from: 'Boundary-Layer Wind Tunnel', says: 'That’s Holm offering a wind tunnel. Hold on to it.', html: `
<div class="lh hl"><b>BOUNDARY-LAYER WIND TUNNEL</b><span>Faculty of Engineering · Dr. A. Holm, Director</span></div>
<p>6 November 1973</p><p>J. Adair<br>Adair &amp; Voss</p>
<p>Dear Adair,</p><p>For the usual fee I will give you wind normal to the faces, two directions, damper on and off. The model will be ready in January.</p>
<p><mark data-c="7">With legs where you have put them I should like also to look at the corners.</mark> It is two more days and $1,400. The code will not ask you for it. I would sleep better, but I am not the client.</p>
<p>Yours,</p><p class="sig">Anders Holm</p>
<div class="margin">Perp. only.<br>Per code.<br>— J.A.</div>` },

{ id: 'invoice', tab: 'Wind tunnel invoice', kind: 'ledger', date: '21 Feb 1974', from: 'Boundary-Layer Wind Tunnel', says: 'Paid in thirty days. Not everything in a file is a clue.', html: `
<h3>INVOICE 7402-11</h3><p>To: Adair &amp; Voss. &nbsp; Re: Meridian Trust Building</p>
<table class="led"><tr><th></th><th>Services</th><th>$</th></tr>
<tr><td>1</td><td>Aeroelastic model, 1:500, with surroundings</td><td>9,600</td></tr>
<tr><td>2</td><td>Tests, wind normal to faces, 2 directions, <u>as instructed</u></td><td>7,150</td></tr>
<tr><td>3</td><td>Damper on / off</td><td>2,300</td></tr>
<tr><td></td><td><b>Total</b></td><td><b>19,050</b></td></tr></table>
<div class="stamp blue">PAID<br><small>MAR 20 1974</small></div>` },

{ id: 'route', tab: 'Routing slip', kind: 'slip', date: 'Sep–Oct 1974', from: 'Adair & Voss, internal', says: 'It says where the paper went. It’s only good for one question.', html: `
<div class="rt"><h4>ROUTING</h4><p>Subject: <i class="h2">Meridian, bolted splices, sheet 212</i></p>
<table><tr><td>W. Voss</td><td class="h2">seen W.V.</td><td class="h2">9-23</td></tr><tr><td>N. Abbott</td><td class="h2">N.A.</td><td class="h2">9-19</td></tr><tr class="hot"><td>J. Adair</td><td class="h2">in Caracas. Hold.</td><td></td></tr></table>
<p class="h2">Q. for J.A.: all right to call the braces a truss? — N.A.</p>
<p class="h2 dol"><mark data-c="6">Oct 21. J.A. back. Not urgent. Filed. — D.</mark></p></div>` },

{ id: 'insp', tab: 'Bolt inspection', kind: 'form', date: '11 Nov 1975', from: 'Dept. of Buildings', says: 'It proves the bolts are tight. Tight isn’t the question.', html: `
<h4>CITY OF CALDER POINT · DEPARTMENT OF BUILDINGS</h4><h3>FIELD REPORT, HIGH-STRENGTH BOLTS</h3>
<table class="fm"><tr><td>Job</td><td class="h2">Meridian Trust</td></tr><tr><td>Location</td><td class="h2">Brace splices, all floors</td></tr><tr><td>Bolts in place</td><td class="h2">${fmt(N.totalBolts)}</td></tr><tr><td>Tested by torque</td><td class="h2">${fmt(N.totalBolts)}</td></tr><tr><td>Rejected</td><td class="h2">none</td></tr></table>
<p>Remarks: <span class="h2">Never had a job with none before. Did them all twice. Best bolts in the city.</span></p><p class="sig">E. Ostrowski</p>` },

{ id: 'damper', tab: 'Damper maker', kind: 'bond2', date: '2 May 1975', from: 'Hallam Dynamics', says: 'Four hundred tons of concrete on a film of oil. Remarkable, and not what you’re looking for down here.', html: `
<div class="lh hd"><b>HALLAM DYNAMICS</b><span>Vibration control</span></div><p>2 May 1975</p><p>Adair &amp; Voss<br>Re: Tuned mass damper, 52nd floor</p>
<p>The block weighs 400 tons and floats on oil at 700 psi. As the tower sways one way the block is a little late, and pulls it back. Your tenants on the upper floors will feel about half the motion they otherwise would.</p>
<p>We draw your attention to two points. The device <u>requires mains supply</u> for the oil pumps. On loss of power the block settles onto its bearings within four minutes and does nothing whatever.</p>
<p>Secondly, it is sold for comfort. We make no claim for it as structure.</p><p class="sig">R. Hallam</p>` },

{ id: 'hall', tab: 'Landmarks Board', kind: 'photo', date: '8 Jun 1971', from: 'City of Calder Point', says: 'That’s why the legs are where they are. It’s the reason for the building, not for the bolts.', html: `
<h4>LANDMARKS BOARD</h4><p>8 June 1971</p><p>The Board has considered the application of Meridian Trust to build over, around and, in the first drawing submitted, through the Central Market Hall (1888).</p>
<p>The Hall shall remain. No column, footing, brace, or <u>other expression of the tower</u> shall stand on the parcel or touch the Hall at any point. The Applicant is reminded that the Hall was here first.</p>
<p>The Applicant’s remark that this leaves “only the air” is noted. The Board has no jurisdiction over the air.</p><p class="sig">H. Pym, Secretary</p>` },

{ id: 'coffee', tab: 'Complaint, 41st floor', kind: 'bond', date: '17 Aug 1977', from: 'Fitch & Lowe, tenants', says: 'It’s about the damper being switched off for a service. Also, and mostly, about coffee.', html: `
<div class="lh fl"><b>Fitch &amp; Lowe</b><span>Marine Insurance · 41st Floor, Meridian Trust Building</span></div><p>17 August 1977</p><p>The Building Manager</p>
<p>On Friday afternoon the coffee in my cup developed a tide. I timed it: seven seconds, in and out. My partner Mr. Lowe, who was at sea for eleven years, had to go home.</p>
<p>I am told that a machine on the roof was being serviced. I would be obliged if in future it could be serviced at night, or if we could be told, or if the building could be kept still.</p><p class="sig">Arthur Fitch</p>` },

{ id: 'prize', tab: 'Prize citation', kind: 'card', date: '4 Oct 1977', from: 'Institute of Structural Design', says: 'You’ve got a framed one upstairs. It isn’t evidence. Not of that, anyway.', html: `
<div class="pz"><p>The Institute’s Medal for 1977</p><h3>The Meridian Trust Building</h3><p>J. Adair, Adair &amp; Voss</p><p>“Fifty-two storeys stand on four legs with the ease of a person leaning on a bar. The jury admired above all the economy of the bracing. It is a structure in which nothing has been wasted.”</p></div>` },

{ id: 'minutes', tab: 'Site meeting 31', kind: 'carbon', date: '3 Oct 1974', from: 'Calloway & Pratt', says: 'Minutes are what the contractor remembers hearing. Find the paper itself.', html: `
<h3>MERIDIAN TRUST — SITE MEETING NO. 31</h3><p>3 October 1974, contractor’s hut</p><p>Present: Pratt, Tessier, Abbott (A&amp;V), Marr, Ostrowski (City)<br>Apologies: Adair (Caracas)</p>
<p>31.4 &nbsp;Pigeons. No change.</p><p>31.5 &nbsp;Hoist inspected.</p><p>31.6 &nbsp;Brace splices now bolted, per Tessier SK-12. Five weeks recovered. The Contractor recorded his thanks to all parties.</p><p>31.7 &nbsp;Any other business. None.</p>` }
];
export const DOC = Object.fromEntries(DOCS.map(d => [d.id, d]));

/* The chain. ok: documents that prove it. win: what he sees when it goes home. no: specific objections. */
export const CLAIMS = [
{ n: 1, t: 'We asked for welds as strong as the brace.', ok: ['spec'],
  win: 'Full strength of the member. In writing, and in the right place. That’s the building you’ve been carrying in your head for a year.',
  no: { s417: 'The weld’s on this drawing, but it’s been struck out. Revision 2 is a picture of what we meant. Find the words.', accept: 'By this date we’d already changed our minds. Go back further.', shop: 'Those are bolts.' } },
{ n: 2, t: 'Tessier offered bolts instead, to save money and time.', ok: ['tessier'],
  win: '$238,000 and five weeks. It’s a good letter. You’d have been tempted yourself.',
  no: { bids: 'The money’s here. The five weeks aren’t, and neither’s the reason. There’ll be a letter.', minutes: 'Five weeks, yes. But this is after it was settled. Who raised it, and what did it cost?', s417: 'That’s our drawing, recording the change. Whose idea was it?', accept: 'That’s the answer. You want the question.', telex: 'They’re already arguing over the details here. Find the offer.' } },
{ n: 3, t: 'Somebody here said yes.', ok: ['accept'],
  win: 'Approved, for the firm, by a man who’d checked it. The way it’s supposed to be done.',
  no: { shop: '“No exceptions taken.” That’s us agreeing they’ve drawn it properly. The permission’s earlier.', s417: 'A drawing doesn’t give permission, it records it. Somebody signed a letter.', tessier: 'That’s Tessier asking. Who said yes?', minutes: 'The contractor thanked everybody, so it had happened by then. Where does our side say so?', route: 'Walter saw it. Seeing isn’t signing.', telex: 'That’s a yes to a smaller question.' } },
{ n: 4, t: 'The bolts were sized only for what the wind has left over after dead load.', ok: ['calc'],
  win: `${N.W} up, ${N.D} down, ${N.T} for the bolts. Four bolts at forty is 160. There isn’t a mistake on the page.`,
  no: { accept: '“Net tension under the code wind.” That says it was done. Where is it done?', shop: `It has the ${N.T} and it has the 4. Tensions by Engineer, it says. So where’s the engineer’s sheet?`, tessier: '“Whatever tension is left over.” That’s the idea. Somebody had to put numbers in it.', insp: 'They’re tight. Were there enough of them?', telex: 'It mentions a sheet. Find the sheet.', s417: '“Net tension only.” That’s the note. The sum’s somewhere else.' } },
{ n: 5, t: 'The braces were called trusses, so the column rule was never applied.', ok: ['telex'],
  win: 'The column rule lets you count only three quarters of the dead load. It would have made four bolts into eight. A telex each way, and both of them correct. A brace is a truss member.',
  no: { code: 'There’s the rule: only 75 percent of dead load, for columns. Now who decided a brace isn’t a column?', calc: 'He used all of the dead load, yes. Who told him he could?', route: 'Nolan wondered about it. This is him wondering. Somewhere he stopped.', shop: 'Four bolts is the result. You want the decision.' } },
{ n: 6, t: 'Nobody told me.', ok: ['route'],
  win: 'Held for you. Then not urgent. Then filed. Dolores has been with you nineteen years and she was right about nearly everything that month.',
  no: { minutes: 'That proves you weren’t there. It doesn’t prove nobody told you when you got back.', accept: 'You’re not on the copy list. But perhaps somebody walked it down the corridor. Did they?', s417: 'Approved W.V. Not you. But somebody might have mentioned it.', holm73: 'That one was addressed to you.', prize: 'Nobody told you at the dinner either. Find the paper.' } },
{ n: 7, t: 'Nobody ever asked about the corners.', ok: ['holm73'], struck: 'Somebody asked. I said no.',
  win: '',
  no: { code: 'The code doesn’t ask. True. But a code isn’t anybody. Did a person ask?', invoice: '“As instructed.” As instructed by whom?', calc: 'Nolan did what the code asked. He was given the wind. Who chose it?', telex: 'They were asking about something else.', route: 'He asked you about trusses, not corners. Wrong question, right instinct.' } }
];
