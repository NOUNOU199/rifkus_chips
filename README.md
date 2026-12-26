# Rifkus, a 3D flavour journey

Unofficial concept site. One 3D chip follows the scroll and changes shape for each of the eight flavours, and every flavour has its own 3D style.

## Run it

```sh
npm install
npm run dev
```

Then open the address it prints. `npm run build` writes the finished site to `dist/`, and `npm run preview` serves it.

## Filming

- Add `?auto` to the address, or press **P**, and the page scrolls itself from start to end in about 73 seconds. `?auto=45` makes the run last 45 seconds. Press **P** again to stop.
- For a vertical video, make the browser window tall and narrow before you start. The page switches to its phone layout.
- Press **H** to hide the logo, the sound button and the rope.
- Add `?hq` to stop the page from lowering its resolution to stay smooth (`?hq&auto=45` works too). Use it only when nothing heavy is running on the computer.
- Click the page once before filming, because browsers only allow sound after a click.

## Order of the page

1. Night over the casbah, the bag on its rope
2. The bag tears open and the chip comes out
3. The flight through the inside of the bag
4. The eight flavours

   | Flavour | Chip shape | 3D style |
   | --- | --- | --- |
   | Three Cheese | Potato chip | Melted cheese |
   | Chicken | Potato chip | Claymation |
   | Ketchup | Potato chip | Liquid |
   | Pizza | Ring | Pop-art comic |
   | Poulet rôti | Ring | Chrome rotisserie |
   | Kornix 3D | Cone | Voxels |
   | Mhajeb harrin | Cone | Moving zellige tiles |
   | Harissa | Lattice | Fire |

5. All eight bags on an Algiers rooftop
6. The terrace with the neon slogan

## Where things are

- Text: `index.html` and `src/flavors.js`
- Flavour worlds: `src/acts/flavors.js`
- The travelling chip: `src/gl/herochip.js`
- Pack pictures: `public/packs/`

The logo and pack pictures belong to Rifkus. The backs of the bags are drawn for this concept and are not the real ones.
