/* The list behind the homepage. To add something: make a folder with an index.html in it,
   put a 900 x 600 picture in img/, and add an entry anywhere in this list. The homepage puts it on the
   shelf for its youngest age; within a shelf, things show in the order they have here.
   ages: [youngest, oldest]; use 99 for "and up".   kind: 'Game', 'Puzzle', 'Story' or 'Explore' (new kinds get their own button). */
const PROJECTS = [
  { folder: 'hello-elephant', title: 'Hello, elephant', about: 'A baby elephant to touch and play with, on a grown-up’s lap. It waves goodbye at the end.', ages: [1, 3], kind: ['Game'] },
  { folder: 'goodnight-garden', title: 'Goodnight garden', about: 'Find six hiding animals, then tuck each one in for the night.', ages: [1, 3], kind: ['Game'] },
  { folder: 'fluff-salon', title: 'Fluff salon', about: 'Six very fluffy animals need a haircut. Comb, cut, grow, colour and curl. No reading needed.', ages: [4, 6], kind: ['Game'] },
  { folder: 'moon-bakery', title: 'Moon bakery', about: 'Bake cakes for six moon creatures, or invent your own. No reading needed.', ages: [4, 6], kind: ['Game'] },
  { folder: 'wanted-one-illustrator', title: 'Wanted: one illustrator', about: 'A storybook with no pictures. Draw them, and your drawings come alive.', ages: [7, 10], kind: ['Story', 'Puzzle'] },
  { folder: 'who-stole-the-e', title: 'Who stole the letter E?', about: 'Every E has vanished, even from the story. Six puzzles bring them back.', ages: [7, 10], kind: ['Story', 'Puzzle'] },
  { folder: 'math-hop', title: 'Math Hop', about: 'Add and take away in your head. Stuck? A hint hops along a number line, one step at a time.', ages: [7, 10], kind: ['Game'] },
  { folder: 'the-students-question', title: 'The student’s question', about: '1978. A student rings about your tower, and she may be right. Investigate, then decide who to tell.', ages: [14, 99], kind: ['Story', 'Puzzle'] },
  { folder: 'keep-the-road-open', title: 'Keep the road open', about: 'One storm, three road crews and BC’s highways. Can you beat the simple rules?', ages: [11, 99], kind: ['Game'] },
  { folder: 'the-sky-that-night', title: 'The sky that night', about: 'The real sky over any place, on any night you choose. Add a night that mattered, and make a poster of it.', ages: [11, 99], kind: ['Explore'] },
  { folder: 'a-loom-for-sentences', title: 'A loom for sentences', about: 'Type a sentence and watch it woven into a cloth of its own.', ages: [11, 99], kind: ['Explore'] },
  { folder: 'how-long-questions-take', title: 'How long questions take', about: 'Twenty real questions, from the year they were asked to the year they were answered.', ages: [9, 99], kind: ['Explore'] },
];
