/* Every spoken scene. Plain data, so that it can be read and edited like a script.
   A line is [SPEAKER, 'text'].  ['', 'text'] is a stage direction.  {c:'...'} is a caption (time and place).
   {shot:'name'} changes the picture.  {ask, opts:[{t, set(S), then:[...]}]} is a choice.
   A function (S) => [...] is resolved when the scene reaches it.
   Figures come from numbers.js, never typed by hand. */
import { N, words } from './numbers.js';
const W = words;
const cap = s => s[0].toUpperCase() + s.slice(1);
export const litFloor = S => +((S.lastWeek || []).at(-1) || '3-30').split('-')[1];      // where the welding shows from the street

export const NAMES = {
  YOU: 'You', LEILA: 'Leila Marsh', DOLORES: 'Dolores', VOSS: 'Walter Voss', ABBOTT: 'Nolan Abbott', HOLM: 'Anders Holm', KWAN: 'Iris Kwan',
  HALDANE: 'Margaret Haldane', DUARTE: 'Frank Duarte', CASTELLAN: 'Ray Castellan', FERRANTE: 'Paul Ferrante'
};

export const SCENES = {

/* ---------------- 1. THE QUESTION ---------------- */
call: [
  { shot: 'office' },
  { c: 'Thursday 29 June 1978, 5.52 pm. Adair & Voss, Consulting Engineers, Calder Point.' },
  ['DOLORES', 'Student on two. She says it’s about Meridian.'],
  ['YOU', 'Take a number.'],
  ['DOLORES', 'I took one Tuesday. I took one yesterday.'],
  { shot: 'phone' },
  ['LEILA', 'Is that J. Adair? The one on the drawings?'],
  ['YOU', 'There’s only the one.'],
  ['LEILA', 'Leila Marsh, at the Institute. I’m writing my thesis on your tower. Professor Hale says you put the legs in the wrong place.'],
  { shot: 'office' },
  ['YOU', 'Professor Hale should try buying the corner. There’s a market hall on it, 1888, and the city won’t let anyone breathe on it. So the tower stands on the middles of its sides, nine storeys up, and the hall stays where it is.'],
  ['LEILA', 'I’ve got that. That’s the chapter he likes.'],
  ['YOU', 'And the middle’s a good place for a leg. When the wind comes at a corner …'],
  ['LEILA', 'That’s my question, actually. Did you check the wind from the corners?'],
  ['YOU', 'The code asks for wind square to a face. Each face in turn.'],
  ['LEILA', 'Yes. But did you check it from the corners?'],
  { ask: 'She waits.', opts: [
    { t: 'Of course we did.', set: S => { S.bluff = 1; }, then: [
      ['LEILA', 'Oh, good. Which sheet is it on? I’ve been through the whole set.'],
      ['YOU', '… I’ll have it looked out for you.']] },
    { t: 'The code doesn’t ask for it.', then: [
      ['LEILA', 'No. I was asking you.']] },
    { t: 'I’d have to look.', then: [
      ['LEILA', 'Would you? Nobody says that. People say “of course”.']] } ] },
  { shot: 'phone' },
  ['LEILA', 'Only I get a number I don’t like. It’s probably my mistake.'],
  ['YOU', 'What number?'],
  ['LEILA', 'I’d rather not say till you’ve done it. Professor Hale says if you tell an engineer the answer he’ll find you a reason for it.'],
  ['YOU', 'When’s it due, this thesis?'],
  ['LEILA', 'First of August. It’s only one section. I can take it out.'],
  ['YOU', 'Don’t take anything out.'],
  { shot: 'office' },
  ['DOLORES', 'Walter said goodnight. He said it to your door.'],
  ['', 'It’s an evening’s arithmetic. You could give it to one of the juniors as an exercise.'],
  ['', 'You find a pencil.']
],

footnote: [
  { shot: 'officeDay' },
  { c: 'Friday 30 June, 9.10 am.' },
  ['VOSS', 'Dolores says you were here till eleven.'],
  ['YOU', 'A student asked me a good question.'],
  ['VOSS', 'I hope you sent her a good invoice.'],
  ['YOU', `Wind on the corner puts ${W(N.up)} percent more into four of the braces. The other four go slack. The code never asks.`],
  ['VOSS', 'And?'],
  ['YOU', 'And nothing. The splices are full-penetration welds. They’re as strong as the braces. We’ve got three times what we need.'],
  ['VOSS', 'So it’s a footnote.'],
  ['YOU', 'It’s a very nice footnote.'],
  ['VOSS', 'Buy her lunch. I’ve got the Mercer Hospital people at two.'],
  ['', 'He goes. Dolores has left a slip on the blotter.'],
  { insert: 'slip' },
  ['', 'You read it twice.'],
  ['', 'Same as Meridian.']
],

/* ---------------- 2. SAME AS MERIDIAN ---------------- */
files: [
  { shot: 'files' },
  { c: 'Monday 3 July, 6.40 am. The basement, 14 Quay Street.' },
  ['', 'Meridian Trust is nine drawers. Nobody has opened them since the party.'],
  ['', 'A weld doesn’t turn into a bolt by itself. Somebody wrote a letter. Somebody always writes a letter.']
],

abbott: [
  { shot: 'officeDay' },
  { c: 'Monday 3 July, 8.15 am. The drawing office.' },
  ['YOU', 'Nolan. You did the Meridian splices.'],
  ['ABBOTT', 'Seventy-four. Wind less dead load. Is it wrong?'],
  ['YOU', 'No. It’s right. That’s what’s bothering me.'],
  ['ABBOTT', 'I put a question on the cover sheet for you. You were in Caracas.'],
  ['YOU', 'What was the question?'],
  ['ABBOTT', 'Whether you minded me calling it a truss.'],
  ['', 'You’ve signed four hundred sheets with him. He has never once been late with one.'],
  ['YOU', 'Get me the sheet for thirty. And a clean pad.']
],

/* ---------------- 3. WHAT'S LEFT OVER ---------------- */
afterSlice: [
  { shot: 'officeDay' },
  ['ABBOTT', 'Is there a version of this where I’m wrong?'],
  ['YOU', 'I’ve been looking for one for an hour.'],
  ['ABBOTT', 'What do I do?'],
  ['YOU', 'Go home at five. Don’t talk about it. And Nolan. It was a good sheet.'],
  ['', 'He takes it back to his board, and then doesn’t seem to know where to put it.'],
  ['YOU', 'Dolores. Dr. Holm, at the wind tunnel. I’ll wait.']
],

/* ---------------- 4. FORTY POINTS ---------------- */
holm: [
  { shot: 'tunnel' },
  { c: 'Wednesday 12 July. Boundary-layer wind tunnel, nine hours’ drive north.' },
  ['HOLM', 'You came yourself.'],
  ['YOU', 'I didn’t want to say it on the telephone.'],
  ['HOLM', 'People who don’t want to say it on the telephone usually sit down first.'],
  ['', 'He has kept the model. Balsa, sixteen inches high, with the whole of downtown glued round its feet.'],
  ['HOLM', 'I offered you the corners in 1973.'],
  ['YOU', 'I know. I found the letter.'],
  ['HOLM', 'Fourteen hundred dollars.'],
  ['YOU', 'I know what I wrote on it, Anders.'],
  ['HOLM', 'I’m not scolding. Everyone writes it. I ran them last night, after you rang.'],
  ['', 'He turns the table by hand until a corner faces the fan.'],
  ['HOLM', `Your ${W(N.up)} percent is right. For still air. But she sways, and when she sways she leans on the same four braces.`],
  ['YOU', 'With the damper running?'],
  ['HOLM', `${cap(W(N.gOn))} percent worse than your arithmetic. I’d shake hands on that.`],
  ['YOU', 'And if the damper’s dead?'],
  ['HOLM', `${cap(W(N.gOff))}. It needs the mains, your damper. When does the power go out, in your city?`],
  ['YOU', 'In storms.'],
  ['', 'The fan runs down. It takes a long time to stop.'],
  ['HOLM', 'So. Now you don’t ask how much. You ask: how strong a wind?']
],

kwan: [
  { shot: 'tunnel' },
  ['HOLM', `${cap(W(N.uOff))} miles an hour at the airport, with the lights out. That’s a number. How often do you get it?`],
  ['YOU', 'I don’t know.'],
  ['HOLM', 'No. That isn’t my department. Ring Iris Kwan at your weather office. Don’t tell her why.'],
  ['YOU', 'Won’t she ask?'],
  ['HOLM', 'She won’t have to.'],
  { shot: 'phone' },
  { c: 'Friday 14 July, 4.30 pm.' },
  ['KWAN', 'Forty years. One number for each, the worst minute at the airport. It’s on its way over. What are you hoping it says?'],
  ['YOU', 'I’m trying not to hope.'],
  ['KWAN', 'Good. Put it on Gumbel paper. If it makes a line you can read off the years. And don’t believe the top right corner.'],
  ['YOU', 'Why not?'],
  ['KWAN', 'Nobody’s ever been there.']
],

three: [
  { shot: 'office' },
  { c: 'Friday 14 July, past eleven.' },
  ['', `One in ${W(N.TOff)}. Not once every ${W(N.TOff)} years, like a birthday. One in ${W(N.TOff)} this year, and then again next year, and it won’t remember.`],
  ['', 'There are three people who know what that line means. You. Holm, who has guessed. Kwan, who didn’t have to.'],
  ['', 'The hurricane peak is the tenth of September. That’s eight weeks from Sunday.'],
  { shot: 'files' },
  { c: 'Sunday 16 July.' },
  ['', 'You know which drawer the letter’s in. A person could take out one sheet and the file would close behind it like water.'],
  ['', 'You consider this for eleven minutes.'],
  ['', 'On the twelfth you go upstairs and look for a clean pad.']
],

/* ---------------- 5. WHO'S TOLD ---------------- */
due: [
  { shot: 'phone' },
  { c: 'Monday 31 July, 5.52 pm.' },
  ['LEILA', 'It’s due tomorrow at four. I wondered if you’d had a chance to look.'],
  { ask: 'Dolores has put her straight through. She’s stopped asking.', opts: [
    { t: `You were right. It’s ${W(N.up)} percent. I can’t say more than that yet, and I’d ask you not to. Leave it in.`, set: S => { S.leila = 'told'; }, then: [
      ['', 'The line hums for a while.'],
      ['LEILA', `${cap(W(N.up))}. I got ${W(N.up)}. I’ve had it crossed out for a week.`],
      ['LEILA', 'Is it all right? The building?'],
      ['YOU', 'It will be.'],
      ['LEILA', 'That’s a different tense.']] },
    { t: 'I’m still looking.', set: S => { S.leila = 'looking'; }, then: [
      ['LEILA', 'It’s been a month.'],
      ['YOU', 'It has.'],
      ['LEILA', 'Is that a long time? For you, to look at something?'],
      ['YOU', 'Yes.'],
      ['LEILA', 'Okay. Then I’ll leave it in, and say you’re looking.']] },
    { t: 'It’s covered. Those joints are welded.', set: S => { S.leila = 'lied'; }, then: [
      ['', 'A month ago it was true. Or you thought so, which on the telephone sounds the same.'],
      ['LEILA', 'Oh. Good. That’s good. I’ll take it out, then. It’s tidier without it.'],
      ['YOU', 'You’ve got a good eye, Miss Marsh.'],
      ['LEILA', 'Thanks. That’s what people say when you’re wrong.']] } ] },
  ['', 'She hangs up first.']
],

/* ---------------- 6. TWO HUNDRED JOINTS ---------------- */
castellan: [
  { shot: 'joint' },
  S => [{ c: `Monday ${S.start}. Thirtieth floor, 8.20 pm. The cleaners have gone.` }],
  ['', 'He’s had the wallboard off and a plywood box built round the brace, so the carpet won’t know.'],
  ['CASTELLAN', 'That’s it?'],
  ['YOU', 'That’s it.'],
  ['CASTELLAN', 'Four bolts.'],
  ['YOU', 'They’re good bolts. They were inspected.'],
  ['CASTELLAN', 'I’ve got a gate with four bolts.'],
  ['YOU', 'Two-inch plate, six feet long, welded all round.'],
  ['CASTELLAN', `Times ${W(N.joints / 100)} hundred. We start at eight, stop at four, and the smoke’s out before the elevator music comes on. My people get tired like anybody’s people, so don’t give me a list. Give me an order.`]
],

week1: [
  { shot: 'night' },
  ['CASTELLAN', 'Lady on thirty-one wants to know if we’re making a film.'],
  ['YOU', 'What did you tell her?'],
  ['CASTELLAN', 'I said yeah.']
],
week2: [
  { shot: 'office' },
  { c: 'The office, late.' },
  ['VOSS', 'I rang the underwriters. I said, we’ve found a mistake in one of ours and nobody’s been hurt. There was quite a silence.'],
  ['YOU', 'What did they say?'],
  ['VOSS', 'They asked me to spell “found”.']
],
ferrante: [
  { shot: 'street' },
  { c: 'Quay Street, 2.40 am.' },
  ['', 'There’s a man by the market hall with his head tipped back, counting.'],
  S => [['FERRANTE', `Paul Ferrante, the Ledger. That’s a welder, on ${W(litFloor(S))}. My wife thinks it’s a television.`]],
  S => [['FERRANTE', S.policy === 'open' ? 'I’ve got the bank’s notice. “To meet a wind condition not considered in the original design.” It’s a good sentence. I’ve read it four times. What was the condition?'
    : S.policy === 'partial' ? 'The bank says reinforcement. Nobody reinforces a building that’s a year old, not at double time.'
    : 'The bank says carpets. I’ve covered this city nineteen years. Nobody lays carpet with a blue light.']],
  { ask: 'He isn’t writing anything down. He wants you to see that.', opts: [
    { t: 'Wind on the corner. We missed it, we found it, and we’re fixing it. You can print that if you print all of it.', set: S => { S.press = 'print'; S.public = 1; }, then: [
      ['FERRANTE', 'How much is all of it?'],
      ['YOU', `One chance in ${W(N.TOff)}, any year, if the power fails. Less every night they’re up there.`],
      ['', 'It runs on Thursday, page one, below the fold. He prints all of it.'],
      ['', 'Haldane rings at seven. “I’d have liked to read it second,” she says. By noon four hundred people have asked to work somewhere else for a while, and she lets them.']] },
    { t: 'Hold it until the last plate’s on and you can have everything. The letters, the sheets, my handwriting.', set: S => { S.press = 'hold'; }, then: [
      ['FERRANTE', 'And if there’s a storm?'],
      ['YOU', 'Then you’re the second call I make.'],
      ['FERRANTE', 'Who’s the first?'],
      ['YOU', 'The person who tells me whether to make the second.'],
      ['', 'He thinks about it for as long as it takes the light to go out and come on again.'],
      ['FERRANTE', 'October. Then I ring your doorbell.']] },
    { t: 'It’s routine.', set: S => { S.press = 'routine'; }, then: [
      ['FERRANTE', 'Routine never cost anybody overtime.'],
      ['', 'He writes that down. It’s the first thing he’s written.']] } ] }
],
week4: [
  { shot: 'night' },
  ['', 'From your window you can tell where they are. A blue star on a dark floor. It goes out. It comes on again two feet to the left.'],
  ['', 'You’ve started sleeping when it does.']
],

/* ---------------- 7. CORINNE ---------------- */
corinne: [
  { shot: 'phone' },
  { c: 'Tuesday 5 September, 6.10 am.' },
  ['KWAN', 'You never told me why you wanted those forty numbers.'],
  ['YOU', 'You never asked.'],
  ['KWAN', 'There’s a hurricane six hundred and fifty miles south of you. She’s been called Corinne since midnight. There’s a trough coming across that ought to turn her out to sea. They nearly all turn.'],
  ['YOU', 'Nearly.'],
  ['KWAN', 'It isn’t whether, it’s when. Every twelve hours she doesn’t, I like her less. Now give me your number.'],
  ['YOU', 'What number?'],
  ['KWAN', 'I won’t forecast “bad”. Bad for what? Give me the wind you can’t have, and I’ll tell you the chance of getting it.'],
  S => [['YOU', S.gen ? `With ${N.joints - S.left} joints plated and the damper on its own generators: ${S.uOn} miles an hour. If we lose the generators, ${S.uOff}.` : `With ${N.joints - S.left} joints plated and the mains out: ${S.uOff} miles an hour. If the damper keeps running, ${S.uOn}.`]],
  ['', 'You can hear her write it down.'],
  { shot: 'city' },
  { c: '9.00 am. The Commissioner’s office.' },
  ['DUARTE', 'Ten blocks. Eleven thousand four hundred people. Eleven hours, start to finish. We did half that many in seventy-one, for a gas main. Nineteen of them got hurt and nobody did a thing wrong.'],
  ['DUARTE', 'So I want a number too, and I want it now, while the sun’s out. How likely does it have to be before I send the buses? I’m not going to feel like working it out at midnight. Neither are you.']
]
};

/* ---------------- 8. AFTER ---------------- */
export const LAST = [
  { shot: 'joint' },
  S => [{ c: `${S.finish}. The last plate.` }],
  ['CASTELLAN', 'What about the bolts?'],
  ['YOU', 'Leave them in.'],
  ['CASTELLAN', 'What do they do now?'],
  ['YOU', 'Nothing.'],
  ['CASTELLAN', 'Good bolts, though.'],
  S => S.out?.fail ? [['YOU', `All but ${W(S.out.nb || 4)} of them.`]] : [],
  { shot: 'board' },
  { c: 'The forty-eighth floor.' },
  ['HALDANE', 'My chairman has decided not to sue. He was going to. Then he asked counsel what it would be for, and counsel said, “For telling us.”'],
  { shot: 'voss' },
  { c: 'Walter’s office.' },
  ['VOSS', 'The underwriters rang. They say in thirty years no engineer’s ever rung them first. They don’t know what to charge for that.'],
  ['YOU', 'What did you tell them?'],
  ['VOSS', 'I said less.'],
  { shot: 'officeDay' },
  S => S.press === 'hold' && !S.wasPublic ? [['', 'Ferrante rings your doorbell on a Saturday. You give him the letters, the sheets, and the margin with your handwriting in it. He reads the margin twice.'], ['FERRANTE', 'How long did that take you to write?'], ['YOU', 'About four seconds.'], ['', 'He prints that too.']]
    : S.press === 'routine' && !S.wasPublic ? [['', 'Ferrante’s piece runs on page nine. It’s mostly a question. It has the word “overtime” in it, and it doesn’t have your name.']]
    : [['', 'The Ledger prints a photograph of the last plate. Four people write in to ask what it’s a photograph of.']],
  ['', 'Nolan puts sheet 212 back in the file with the new one clipped on top. He’s written “superseded” on the old one, very small.'],
  ['VOSS', 'Write it up. For the file. Nobody’ll read it.'],
  ['YOU', 'Somebody will. Somebody always opens a drawer.']
];
export const POST = [
  { shot: 'phone' },
  { c: 'Tuesday 14 November. The second post.' },
  ['DOLORES', 'There’s one here that isn’t a bill.']
];
export const REPLY = [
  { shot: 'office' },
  { ask: 'She’s put a stamped envelope in with it.', opts: [
    { t: 'Write back: “It is. Thank you.”', set: S => { S.reply = 'word'; }, then: [['', 'Four words on a card. It takes five cards to get it right.']] },
    { t: 'Send her the file. All of it.', set: S => { S.reply = 'file'; }, then: [['', 'She has it for a week. It comes back with one correction, in pencil, on a sheet everybody had checked. She’s right about that as well.']] },
    { t: 'Put it in the drawer with the others.', set: S => { S.reply = 'drawer'; }, then: [['', 'Meridian is ten drawers now. You file it correctly, under M, and walk home past the tower without looking up.'], ['', 'It’s the not looking up that you notice.']] } ] },
  { c: 'Past eleven.' },
  ['', 'The braces on the sunny side. The braces in the shade.'],
  ['', 'It’s an evening’s arithmetic.'],
  ['', 'You find a pencil.']
];

/* ------- 5. The three conversations. k: x = says exactly what is known, o = overclaims, h = hedges ------- */
export const EXHIBITS = {
  splice: { n: 'Splice sheet, floor 30', d: `${N.cT} kips on bolts that break at ${N.breakGroup}`, p: 'the splice sheet for thirty' },
  gumbel: { n: 'The forty years', d: `One in ${N.TOff}, and how sure`, p: 'the forty years, on Gumbel paper' },
  chain: { n: 'The letters', d: 'How a weld became four bolts', p: 'the letters' },
  holm: { n: 'Holm’s record', d: 'Sway, damper on and off', p: 'Holm’s strip chart' },
  damper: { n: 'Damper maker’s letter', d: '“Requires mains supply”', p: 'the damper maker’s letter' },
  plate: { n: 'Repair sketch', d: `${N.joints} cover plates, nights`, p: 'your sketch of the repair' },
  code: { n: 'The code page', d: '“Normal to each face in turn”', p: 'page 118 of the code' },
  bolts: { n: 'Bolt inspection', d: 'Every one of them tight', p: 'the bolt inspection' }
};
const nums = `The brace splices on thirty let go at ${W(N.uOff)} miles an hour if the wind’s on the corner and the damper’s dead.`;
export const TALKS = {
  voss: {
    name: 'Walter Voss', role: 'Your partner. His name’s on the door too, and on the letter.', shot: 'voss', at: 'Walter’s office',
    open: S => [
      ...(S.told.includes('haldane') ? [['VOSS', 'Margaret Haldane rang me at home. To ask what I thought. I said I thought she had the wrong number.']] : S.told.includes('duarte') ? [['VOSS', 'I’ve had the Buildings Department on. They were very kind. It was terrifying.']] : []),
      ['YOU', 'Can I close the door?'],
      ['VOSS', 'Last time you closed that door we bought a photocopier.'] ],
    rounds: [
      { ask: [['VOSS', 'Well?']],
        opts: [
          { k: 'x', t: `${nums} We get that wind one year in ${W(N.TOff)}.`, re: [['', 'He doesn’t say anything. He’s an engineer. He’s doing it in his head.']] },
          { k: 'o', t: 'Meridian’s going to come down. The splices are bolted, there aren’t enough bolts, and the first big wind out of the north-east will have it over on its side.', re: [['VOSS', 'When?'], ['YOU', 'I don’t know when.'], ['VOSS', 'Then that’s not what you know. You’ll have to say it better than that by lunchtime. What do you know?'], ['YOU', nums]] },
          { k: 'h', t: 'There may be a question about some of the connections at Meridian.', re: [['VOSS', 'There’s always a question about some of the connections. Is it a Tuesday question, or a closed-door question?'], ['YOU', nums]] }],
        ex: { good: { splice: [['', `He runs a thumbnail down the column. Stops. Goes back up. “${N.cT} on ${N.breakGroup},” he says. “That’s not a margin. That’s a coincidence.”`]] },
          ok: { holm: [['VOSS', 'I believe Anders. I always believe Anders. Show me the steel.']], gumbel: [['VOSS', 'Very pretty. That’s the weather. Show me the steel.']] },
          bad: { chain: [['VOSS', 'That’s my name on that letter. I asked you what’s wrong, and you’ve handed me who.']], bolts: [['VOSS', 'It says here the bolts are fine.'], ['YOU', 'The bolts are fine. There aren’t enough of them.']], damper: [['VOSS', 'You closed the door to talk about the damper?']], plate: [['VOSS', 'You’re selling me the cure. I haven’t met the disease.']], code: [['VOSS', 'I know what the code says. I was on the committee.']] } } },
      { ask: [['VOSS', 'How sure are you?']],
        opts: [
          { k: 'x', t: `Of the statics, sure. I’ve done it three ways. Of the ${W(N.TOff)}, less. It could be ${W(N.lo)}. It could be ${W(N.hi)}.`, re: [['VOSS', `Take ${W(N.hi)}, then. Would you put a school in it?`], ['YOU', 'No.'], ['VOSS', 'No. So it doesn’t much matter which.']] },
          { k: 'o', t: 'Completely. I’ve been through it three times, start to finish, and it comes out the same to the last figure. There’s nothing in it I’d take back.', re: [['VOSS', 'Nobody’s completely. I’ve watched you check a restaurant bill three times.'], ['YOU', `The statics, completely. The ${W(N.TOff)} could be ${W(N.lo)}. It could be ${W(N.hi)}.`]] },
          { k: 'h', t: 'It’s all very preliminary.', re: [['VOSS', 'Then why’s my door shut?']] }] },
      { ask: [['VOSS', 'So what do you want to do?']],
        opts: [
          { k: 'x', t: 'Tell them. Weld a plate over every splice, at night, before September.', re: [['VOSS', `All ${W(N.joints / 100)} hundred.`], ['YOU', 'The bad ones first.']] },
          { k: 'o', t: 'Empty the building. Today.', re: [['VOSS', `In July? For a wind we get one year in ${W(N.TOff)}? They’ll empty it, and ask what you propose, and you’ll say plates, and they’ll ask why you didn’t start with plates.`], ['YOU', 'Plates, then. Over every splice. At night.']] },
          { k: 'h', t: 'Get a second opinion, quietly, from somebody who owes us a favour. Then sit down in September and think about who needs to hear.', re: [['VOSS', 'You’ve had a second opinion. He’s six foot four and he lives in a tunnel.'], ['YOU', 'Then plates. Over every splice. At night.']] }],
        ex: { good: { plate: [['', 'He turns the sketch round, picks up a red pencil and makes the weld an eighth bigger. You let him.']] },
          ok: { gumbel: [['VOSS', 'I’ve seen when. I’m asking what.']], splice: [['VOSS', 'I’ve seen that one. I’ll be seeing it for a while.']] },
          bad: { chain: [['VOSS', 'Later. There’ll be lawyers. They’ll want something to read.']] } } }],
    close: (S, g) => [
      ['VOSS', 'Nolan signed for me. That’s my name.'],
      ['YOU', 'It’s my building.'],
      g > 0 ? ['VOSS', 'It says Adair and Voss on the door. Give me a minute to find my hat.'] : S.told.length ? ['VOSS', 'It says Adair and Voss on the door. I’d better ring the insurers. I expect they’d have liked to hear before other people did. So would I.'] : ['VOSS', 'It says Adair and Voss on the door. Let me talk to our insurers before you talk to anybody else. … All right. After, then.'] ]
  },
  haldane: {
    name: 'Margaret Haldane', role: 'Vice-chair of Meridian Trust. It’s her building. She works on the forty-eighth floor of it.', shot: 'board', at: 'Meridian Trust, forty-eighth floor',
    open: S => [
      ['HALDANE', 'You asked for ten minutes and wouldn’t say why. My secretary thinks you’re resigning.'],
      ...(S.told.includes('duarte') ? [['HALDANE', 'And at nine the Commissioner’s office rang to ask for my floor plans. So I’ve had an hour to guess.']] : []),
      ['HALDANE', 'Say it the way you’d say it to an engineer. I’ll stop you when I’m lost.'] ],
    rounds: [
      { ask: [],
        opts: [
          { k: 'x', t: `There are ${W(N.joints / 100)} hundred bolted joints in the wind bracing. The weakest are on thirty. A ${W(N.uOff)}-mile wind on the corner, with the power out, can break them, and if they go the building can go. The chance of that wind is one in ${W(N.TOff)}, every year.`, re: [['', 'She looks at the window, and then at the floor, and then at you.'], ['HALDANE', 'I followed that.']] },
          { k: 'o', t: 'This building isn’t safe. I’m sorry to be the one to say it. I designed it, I’ve looked at it again, and I wouldn’t put my own office in it.', re: [['HALDANE', 'There are six thousand people in it. If you mean that, I pull the fire alarm. Do you mean that?'], ['YOU', `Not today. I mean there’s a wind that can break it, and the chance of that wind is one in ${W(N.TOff)}, every year.`], ['HALDANE', 'Then say that. I nearly stood up.']] },
          { k: 'h', t: 'We’ve identified an opportunity to strengthen certain connections.', re: [['HALDANE', 'I was a lawyer for nineteen years. I’ve written that sentence. What’s underneath it?'], ['YOU', `A ${W(N.uOff)}-mile wind on the corner can break the joints on thirty. The chance of it is one in ${W(N.TOff)}, every year.`]] }],
        ex: { good: { gumbel: [['', 'She puts on her glasses. A banker knows what to do with a line through points. She follows it up with one finger, to where the points stop, and taps the paper there.']] },
          ok: { holm: [['HALDANE', 'I see two squiggles, and I see that you don’t like the second one.']], splice: [['HALDANE', 'I’m sure it’s very good. Tell me what it costs me not to understand it.']] },
          bad: { chain: [['HALDANE', 'This is whose fault. I’ll want it. Not first.']], bolts: [['HALDANE', 'This says they passed.'], ['YOU', 'They did.'], ['HALDANE', 'I see. Then that’s rather worse.']], code: [['HALDANE', 'So we’re legal. How nice for whoever’s left.']], damper: [['HALDANE', 'Is it the damper?'], ['YOU', 'It’s the bolts.'], ['HALDANE', 'Then why am I holding the damper?']], plate: [['HALDANE', 'You’re quoting me for a repair and I don’t yet know what’s broken.']] } } },
      { ask: [['HALDANE', `One in ${W(N.TOff)}. How good is that number?`]],
        opts: [
          { k: 'x', t: `It rests on forty years of records. Honestly drawn, it’s somewhere between one in ${W(N.lo)} and one in ${W(N.hi)}. While the damper runs it’s nearer one in ${W(N.TOn)}.`, re: [['HALDANE', 'And what keeps the damper running?'], ['YOU', 'The mains.'], ['HALDANE', 'In a storm.'], ['YOU', 'Yes.']] },
          { k: 'o', t: 'It’s exact.', re: [['HALDANE', 'We lend money on forty years of records. It is never exact.'], ['YOU', `Between one in ${W(N.lo)} and one in ${W(N.hi)}. Better than that while the damper has power.`]] },
          { k: 'h', t: 'It’s only a model. There are a great many assumptions in it, and I’d hate anyone to lean on the figure before it’s been through a proper review.', re: [['HALDANE', 'So’s my balance sheet. I still have to sign it.'], ['YOU', `Between one in ${W(N.lo)} and one in ${W(N.hi)}. Better than that while the damper has power.`]] }],
        ex: { good: { damper: [['HALDANE', '“Requires mains supply.” What does a generator cost?'], ['YOU', 'Less than the lobby.'], ['HALDANE', 'Buy two.']] }, set: { damper: S => { S.gen = 1; } },
          ok: { holm: [['HALDANE', 'On, and off. And which are we, in a storm?'], ['YOU', 'It needs the mains.'], ['', 'She writes something down, but not a cheque.']], gumbel: [['HALDANE', 'You’ve shown me that. I’m asking what you’d do about it.']] },
          bad: { splice: [['HALDANE', 'That’s the wall. I’m asking about the weather.']], chain: [['HALDANE', 'Later. In front of counsel.']], plate: [['HALDANE', 'We’ll get to what it costs. I’m asking what it’s worth.']] } } },
      { ask: [['HALDANE', 'What do you need from me?']],
        opts: [
          { k: 'x', t: 'Your floors, from eight at night till four in the morning. Walls open and closed again before your people come in. About nine weeks, and I’d like to start before the hurricanes do.', re: [['HALDANE', 'You’ll be welding in my building at night, and at nine I’ll be selling people mortgages in it.'], ['YOU', 'Yes.']] },
          { k: 'o', t: 'A blank cheque.', re: [['HALDANE', 'We’re a bank. We’ve heard of those. What do you need?'], ['YOU', 'Your floors, eight till four, for nine weeks.']] },
          { k: 'h', t: 'Perhaps we could begin by opening up one or two and inspecting. If those look sound we might open a few more, and see where we are by Christmas.', re: [['HALDANE', 'What would you learn that you don’t know this morning?'], ['YOU', '… Nothing.'], ['HALDANE', 'Then don’t waste my elevators.'], ['YOU', 'Your floors, eight till four, for nine weeks.']] }],
        ex: { good: { plate: [['HALDANE', 'It’s only a plate.'], ['YOU', 'It’s two hundred plates.'], ['HALDANE', 'I meant that I expected it to look like more.']] },
          ok: { gumbel: [['HALDANE', 'I know why. I’m asking what.']] },
          bad: { chain: [['HALDANE', 'You do keep trying to give me that. I’ll read it when it’s finished, and I’ll be angry then.']] } } }],
    close: (S, g) => g > 0 ? [
      ['HALDANE', 'My chairman will want to know if we should sue you.'], ['YOU', 'What will you say?'],
      ['HALDANE', 'That you’re the only person who’s ever come up here to tell me something before I found it out. You’ll have your floors. You’ll have a third crew too, if there is one.'] ] : [
      ['HALDANE', 'I believe you. I also believe I’ve heard it three different ways in ten minutes. I’m going to have someone else look at it.'], ['YOU', 'That’s a week.'],
      ['HALDANE', 'It is. I’d have liked not to need it.'] ]
  },
  duarte: {
    name: 'Frank Duarte', role: 'Building commissioner. Came up through elevators. He can close the street.', shot: 'city', at: 'City Hall annexe, room 211',
    open: S => [
      ['DUARTE', 'Adair. Sit down. Move the files. Not those, those are holding up the window.'],
      ...(!S.told.includes('haldane') ? [['DUARTE', 'Does the owner know you’re here?'], ['YOU', 'Not yet.'], ['DUARTE', 'Then I didn’t see you until after you’ve seen her. Go on.']] : []) ],
    rounds: [
      { ask: [['DUARTE', 'What did I approve?']],
        opts: [
          { k: 'x', t: `A building that meets your code, and still does. The code doesn’t ask about corners. On the corner, the splices on thirty let go at ${W(N.uOff)} miles an hour.`, re: [['DUARTE', 'It doesn’t ask.'], ['YOU', 'No.'], ['DUARTE', 'Huh. I’ve got that page on my wall.']] },
          { k: 'o', t: 'The code’s wrong, and Meridian’s dangerous. It has nothing to say about corners, it never has, and every tower you’ve stamped was checked against it.', re: [['DUARTE', 'It’s four hundred pages, you’ll want to be more specific. I’ve got eleven others over forty storeys. Are they dangerous?'], ['YOU', 'I don’t know.'], ['DUARTE', 'Then start with what you do know.'], ['YOU', nums]] },
          { k: 'h', t: 'I want to stress that it’s fully compliant.', re: [['DUARTE', 'In eleven years nobody’s crossed town to tell me that.'], ['YOU', nums]] }],
        ex: { good: { splice: [['DUARTE', 'I was elevators. In elevators, whatever the rope has to hold, you give it eight times that. What’s this got?'], ['YOU', 'One.']] },
          ok: { code: [['', 'He reads it with his lips moving, gets to “in turn”, and reads it again. “Who wrote ‘in turn’?” he says. Nobody ever knows who wrote anything.']], gumbel: [['DUARTE', 'That’s how often. How bad?']], holm: [['DUARTE', 'I’ll take the professor’s word. What’s it do to the steel?']] },
          bad: { chain: [['DUARTE', 'If I read that I have to do something about it. Put it back in your bag.']], bolts: [['DUARTE', 'That’s my inspector’s signature. He did his job.'], ['YOU', 'He did.']], damper: [['DUARTE', 'I never heard of one of those till you built it. What’s wrong with the building?']], plate: [['DUARTE', 'Fixing what?']] } } },
      { ask: [['DUARTE', 'If it goes, where does it go?']],
        opts: [
          { k: 'x', t: 'I know the wind that breaks the joint. I don’t know what the building does after that. It might stand on what’s left. I’d plan for ten blocks.', re: [['', 'He draws a circle on the back of an envelope, looks at what’s inside it, and rubs one edge out with his thumb. Then he puts it back.']] },
          { k: 'o', t: 'It’ll take ten blocks with it.', re: [['DUARTE', 'You’ve worked that out?'], ['YOU', 'No. I’ve worked out the joint. After the joint I don’t know. I’d plan for ten blocks.']] },
          { k: 'h', t: 'I wouldn’t like to speculate. There are a number of possible outcomes, and it wouldn’t be responsible to single one out before the analysis is complete.', re: [['DUARTE', 'Speculating’s all I’m for. There’s a school on Bell Street.'], ['YOU', 'Plan for ten blocks.']] }] },
      { ask: [['DUARTE', 'What do you want off me?']],
        opts: [
          { k: 'x', t: 'Permits by Friday. An inspector on nights who’ll say no to a bad weld. And a plan for clearing the streets that we never use.', re: [['DUARTE', 'I’ve got a drawer full of plans we never use. It’s my favourite drawer.']] },
          { k: 'o', t: 'Whatever it takes.', re: [['DUARTE', 'That’s what people say when they want me to pick. What do you want?'], ['YOU', 'Permits, a night inspector, and a plan for the streets.']] },
          { k: 'h', t: 'Nothing, for now. I thought you should know, that’s all. If it turns into something I’ll have my office write to your office.', re: [['DUARTE', 'Now I know. Now it’s two of us that knew. What do you want?'], ['YOU', 'Permits, a night inspector, and a plan for the streets.']] }],
        ex: { good: { plate: [['DUARTE', 'I can read this one. Who’s welding?'], ['YOU', 'Ray Castellan.'], ['DUARTE', 'He did my elevators.']] },
          ok: { gumbel: [['DUARTE', 'I’ve got the odds. Give me something I can stamp.']] },
          bad: { chain: [['DUARTE', 'Still no.']] } } }],
    policy: { ask: [['DUARTE', 'There’s six thousand people go in and out of there. Somebody’s got to decide what they’re told. She’ll ask you, and I’m asking you.']],
      opts: [
        { t: 'Tell them what we’re doing and why, in plain words.', v: 'open', re: [['DUARTE', 'Some of them’ll stop coming in.'], ['YOU', 'Some of them should be allowed to.'], ['DUARTE', 'I’m not arguing. I’m counting.']] },
        { t: 'Say it’s reinforcement. It is. Leave out the number.', v: 'partial', re: [['DUARTE', 'That’ll hold.'], ['YOU', 'It’s true.'], ['DUARTE', 'I know it’s true. I said it’ll hold.']] },
        { t: 'Nothing, unless there’s a storm with a name.', v: 'silent', re: [['DUARTE', 'And if one of them asks me?'], ['YOU', 'Send them to me.'], ['DUARTE', 'I’ll send them to you.'], ['', 'He writes that down, with the date.']] }] },
    close: (S, g) => g > 0 ? [['DUARTE', 'Permits Friday. I’ll put Ostrowski on nights. He once failed his own brother’s porch.']] : [['DUARTE', 'You’ll get your permits. They’ll want it all again upstairs, in order. Call it a week.']]
  }
};

/* ------- 7. Lines used while the storm is out there ------- */
export const CORINNE = {
  waiting: [
    'Still coming north. The trough’s over the lakes. If it keeps its appointment she’ll feel it tonight.',
    'She hasn’t turned. I’d hoped to be ringing you with something else.',
    'Still north. I’ve taken a sleeping bag out of my car, if that tells you anything.',
    'She’s late. That’s all I can say about her. The ones that turn late turn close.'
  ],
  turning: [
    'She’s started to lean. North by a little bit east. Give me one more fix before you breathe.',
    'She’s turning. Now it’s how fast.'
  ],
  turned: ['She’s going. North-east, and picking up speed.', 'She’s somebody else’s now. Mostly fish.'],
  close: ['She’s turned, but she’s turned close. You’ll have the edge of her.'],
  trigger: ['That’s your number. You gave it to me when the sun was out.', 'You said it. I wrote it down.'],
  sendRe: 'Right. You’ll hear the buses.',
  holdRe: 'All right. I’ll keep them running. But I’m writing down the time.'
};

export const LETTERS = {
  date: '14 November 1978',
  told: S => [
    'My thesis came back. B plus. In the margin of Section 4 Professor Hale wrote: “Careful, but labours a point of no practical consequence. The engineers will certainly have considered this.”',
    'I have read that sentence a good many times.',
    S.public ? 'He hadn’t made the connection when the Ledger ran its story. I cut it out and put it under his door. He hasn’t mentioned it. He has started saying good morning.' : 'I kept my word and haven’t said anything to him. But I walk past the tower to the streetcar, and in August I started counting the blue lights. I got to nine floors one night and stopped, because I’d worked out what I was counting.',
    'I asked if the building was all right and you said “It will be.” I’d like to know if it is. One word would do.',
    'I had been going to do something sensible after this. I’ve signed on for another two years instead.'
  ],
  looking: S => [
    'My thesis came back. B plus. I had put that Section 4 was “under review by the engineer of record.” Professor Hale took two marks off and wrote: “One assumes the engineer had already looked.”',
    S.public ? 'Then I read the Ledger. So you had been, all that time. You could have said. I do see why you couldn’t have said.' : 'So I hope you were. I walk past the tower to the streetcar, and in August there were blue lights, a different floor each week. I drew them on my copy of your elevation. It took me until September to see that I was drawing Section 4.',
    'I’m not asking you to tell me anything. I would only like my two marks back, and you’re the one person who could say.',
    'I had been going to do something sensible after this. I’ve signed on for another two years instead.'
  ],
  lied: S => [
    'My thesis came back. A minus. I took Section 4 out, since you’d said it was covered, and Professor Hale wrote: “Admirably concise.”',
    S.public ? 'Then I read the Ledger. I read it standing up, in the kitchen. Forty-one percent.' : 'My aunt cleans on thirty-six. She says there’s a wall there that was opened and shut again in one night, and behind it she saw a plate as long as she is. I went and looked up what a plate like that is for.',
    'I’m not writing to complain. It’s the best mark I’ve ever had. I’d just like to be told what was wrong with Section 4, as I’m the one who wrote it and I’m the one who took it out.',
    'I had been going to do something sensible after this. I’ve signed on for another two years instead.'
  ],
  ps: 'P.S. While I had your drawings out: did anybody check the braces for one side of the building being in the sun and the other in the shade? It’s probably nothing.'
};
