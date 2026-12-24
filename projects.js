/* The list behind the homepage. To add something: make a folder with an index.html in it,
   put a 900 x 600 picture in img/, and add an entry at the TOP of this list.
   ages: [youngest, oldest]; use 99 for "and up".   kind: 'Game', 'Puzzle', 'Story' or 'Explore' (new kinds get their own button). */
const PROJECTS = [
  { folder: 'who-stole-the-e', title: 'Who stole the letter E?', about: 'Every E has vanished, even from the story. Six puzzles bring them back.', ages: [7, 10], kind: ['Story', 'Puzzle'] },
  { folder: 'moon-bakery', title: 'Moon bakery', about: 'Bake cakes for six moon creatures, or invent your own. No reading needed.', ages: [4, 6], kind: ['Game'] },
  { folder: 'goodnight-garden', title: 'Goodnight garden', about: 'Find six hiding animals, then tuck each one in for the night.', ages: [1, 3], kind: ['Game'] },
  { folder: 'keep-the-road-open', title: 'Keep the road open', about: 'One storm, three road crews and BC’s highways. Can you beat the simple rules?', ages: [11, 99], kind: ['Game'] },
  { folder: 'how-long-questions-take', title: 'How long questions take', about: 'Twenty real questions, from the year they were asked to the year they were answered.', ages: [9, 99], kind: ['Explore'] },
];
