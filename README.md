# bymujeeb.github.io

Small games, stories and curiosities, made with Claude: https://bymujeeb.github.io/

## Adding something new

1. Make a folder, such as `my-new-game/`, with its page saved as `index.html`.
2. Put a 900 x 600 picture in `img/` with the same name, such as `img/my-new-game.jpg`.
3. Add an entry to the list in `projects.js`, with its age range and type. The homepage puts it on the shelf for its youngest age.
4. Give the page a Home link: `<a href="../">Home</a>`.
5. Copy the GoatCounter line from the bottom of another page, just before `</body>`, so its visits are counted.

The homepage and its filter buttons update themselves from `projects.js`.

A page that offers a file to download can load `../save.js` first; see the note in that file.

## Other people's work used here

- three.js (MIT), in `hello-elephant`, `the-students-question` and `a-loom-for-sentences`.
- Astronomy Engine by Don Cross (MIT), HYG star database by David Nash (CC BY-SA 4.0), d3-celestial by Olaf Frohn (BSD) and GeoNames (CC BY 4.0), in `the-sky-that-night`. The star files in its `data` folder are shared under CC BY-SA 4.0.
- Fonts in the `fonts` folders are under the SIL Open Font License 1.1.
- Spoken lines were made with the Kokoro voice model (Apache 2.0).
