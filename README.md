# Rifkus, a 3D flavour journey

Unofficial concept site. One 3D chip follows the scroll and changes shape for each of the eight flavours, and every flavour has its own 3D style.

**Open it: https://nounou199.github.io/rifkus_chips/**

## Run it

```sh
npm install
npm run dev
```

Then open the address it prints. `npm run build` writes the finished site to `dist/`, and `npm run preview` serves it.

## Filming

- Add `?auto` to the address, or press **P**, and the page scrolls itself from start to end in about 81 seconds. `?auto=45` makes the run last 45 seconds. Press **P** again to stop.
- For a vertical video, make the browser window tall and narrow before you start. The page switches to its phone layout.
- Press **H** to hide the logo, the sound button and the rope.
- Add `?hq` to stop the page from lowering its resolution to stay smooth (`?hq&auto=45` works too). Use it only when nothing heavy is running on the computer.
- Click the page once before filming, because browsers only allow sound after a click. The music starts with that click too.
- Press **M** to turn off only the music and keep the sound effects, for example if you want to add your own track to the video.

## Things to click

A click (or a tap on a phone) works on almost everything. Nothing on the page says so, but the cursor turns into a hand.

- **Everywhere:** the big chip gets a bite taken out of its edge, which closes again after two seconds
- **Opening:** the pack hops and crinkles, the cones wake up and jump, the name turns over
- **Inside the bag:** the loose chips can be eaten
- **Flavours:** the pack throws out its own chips, and every piece of food jumps, turns and leaves crumbs or drops. Also the hen, chicks, clouds and sun (Chicken), the sauce (Ketchup), the rings, the roast and the coals (Poulet rôti), the ground (Kornix), the tiled wall (Mhajeb) and the flames (Harissa)
- **Rooftop:** the packs swing on their pegs, the washing flaps
- **Last table:** loose chips are eaten and new ones fall from above, packs pour out their own chips, the big chip changes shape, the cones jump, the wood sounds like a darbuka, the tray rings, the neon sign goes out and comes back, and the string lights play notes. Until somebody touches something, a chip on the tray hops now and then

## Order of the page

It plays as one continuous shot. Each scene hands the chip to the next one, with no cuts or fades to black.

1. Night over the casbah, with the cone characters asleep on the wall. The pack rises behind the roofs like the sun, daylight spreads out from it and wakes them up, then it flies over the houses towards us, turning
2. The bag tears open, the chip comes out, then drops back in through the opening
3. The flight through the inside of the bag. The chip turns from a cone into a ring, then into a potato chip. It flies out of the open end into strings of melted cheese, which stretch, cover it while it changes shape, and leave it hanging in the first flavour
4. The eight flavours. The chip comes in from the top (in the first one, straight out of the bag), leaves by the bottom, and changes shape on the way

   | Flavour | Chip shape | 3D style |
   | --- | --- | --- |
   | Three Cheese | Round potato chip | Melted cheese |
   | Chicken | Long potato chip | Claymation |
   | Ketchup | Curled potato chip | Liquid |
   | Pizza | Ring | Pop-art comic |
   | Poulet rôti | Hoop | Rotisserie: the ring drops onto the steel spit, hangs, slides off the point and falls |
   | Kornix 3D | Cone | Voxels |
   | Mhajeb harrin | Corn cone | Moving zellige tiles |
   | Harissa | Lattice | Fire |

5. All eight bags on an Algiers rooftop
6. The terrace, with a table full of packs under the neon slogan

## Where things are

- Text: `index.html` and `src/flavors.js`
- Flavour worlds: `src/acts/flavors.js`
- Food in the worlds (cheese, tomatoes, chili and so on): `src/gl/sculpt.js`
- The cheese strings that catch the chip: `src/gl/strings.js`
- The ring on the spit (gravity, friction, slope of the bar): `src/gl/spit.js`
- The travelling chip and its shapes: `src/gl/herochip.js`
- The packs, inside and out: `src/gl/bag.js`
- The opening (path of the pack, size of the daylight, camera): the curves at the top of `src/acts/street.js`
- How the town turns from night to day: `src/gl/dawn.js`
- The number of packs at the end and where they sit: `PACKS` in `src/acts/terrace.js`
- Pack pictures: `public/packs/`
- What each click does: the `touch` and `poke` parts of the files in `src/acts/`. The click itself is handled in `src/poke.js`, and crumbs and flying chips in `src/gl/fx.js`
- Music and sounds: `src/sound.js` (how loud: `MUSIC`, `CUE` and `BED` at the top) and `public/sounds/`. The music follows the scroll: far away at night, muffled inside the bag, open for the flavours. It loops from second 32 to second 96, where the tune repeats itself

The logo and pack pictures belong to Rifkus. The backs of the bags are drawn for this concept and are not the real ones.

The music is "Lazy Camel" by Michael Ramir C. (Mixkit free licence). Most sound effects are Mixkit recordings, and some are by Gravity Sound (CC BY 4.0, credit needed). If you publish the site, keep `public/sounds/CREDITS.txt` with it: it lists what each licence allows.
