# Pipsqueak

Pipsqueak turns a photo of a person or a pet into a small animated character. It studies the face and redraws it the way a caricature artist would, as a bobblehead, a toy-brick figure or a cartoon. Then it walks in, does something silly, wanders off and comes back.

**Try it here: [tinytrex02.github.io/pipsqueak](https://tinytrex02.github.io/pipsqueak/)** (runs in a modern browser on a computer or phone)

![A bobblehead with curly hair and glasses on a small desktop, next to the same character in six styles](docs/screenshot.jpg)

| | |
|---|---|
| ![A toy-brick bunny in shades on a skateboard next to the list of tricks](docs/tricks.jpg) | ![A pixel dog in a crown floating under a red balloon next to the six styles](docs/styles.jpg) |
| **Tricks:** press one to see it, untick the ones it should never do. | **Styles:** bobblehead, brick, cartoon, pixel, comic or jelly. |
| ![A toy-brick person with a red beard and headphones dancing next to the colour and hair choices](docs/details.jpg) | ![A bobblehead bear in a beanie typing on a tiny laptop next to the visit settings](docs/visits.jpg) |
| **Details:** change the name, body, colours, hair, markings and hat. | **Visits:** write what it says and set its birthday. |

## Controls

Touch works the same way as a mouse.

| Action | What happens |
|---|---|
| Click the character | It shows you some love |
| Click it five times quickly | It gets dizzy |
| Drag it | Picks it up |
| Let go while moving | Throws it |
| Click a speech bubble | Closes it |
| Send away / Call back | Makes it leave or return |
| Pause / Play | Freezes or restarts the preview |

To use a photo, choose a file, drop one on the page or paste it. A photo looking at the camera works best. For a pet, line up its head in the oval and pick the nearest animal.

## How it works

- **Measuring:** it reads the jaw, eyes, brows, nose, mouth and hair outline, plus the colours of the skin, hair, eyes and clothes. It also looks for glasses, a beard or a moustache.
- **Caricature:** each measurement is compared with an average face, and the differences are pushed further. You choose how far: a little, a lot or wild.
- **Toys:** the bobblehead and brick figure are 3D shapes built from those measurements. No part of the photo is pasted on.
- **Pets:** animals are not measured. They take their colours from the photo, and you choose the animal and its markings.
- **Privacy:** on the public page, photos are handled in your browser and are not uploaded. Only the measurements are saved.
- **Behaviour:** it chooses its next move from the tricks you allow, and naps more late at night.
- **Saving:** the character is kept in your browser. You can also save it as a file and send it to a friend.
- **Desktop mode:** `desk.js` lets it walk over the whole screen. This needs a host app that can open a see-through window, so the public page shows the preview only. The longer gaps between visits and the water and stretch reminders only apply in desktop mode.

## Run locally

You need Git and Python 3. There is nothing to install or build. The first photo loads about 18 MB of face-reading files.

```bash
git clone https://github.com/TinyTrex02/pipsqueak.git
cd pipsqueak
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Code

| File | Purpose |
|---|---|
| `index.html` | Page layout and the small preview desktop |
| `style.css` | Page styling |
| `face.js` | Measures a face in a photo |
| `toon.js` | Turns the measurements into a caricature and draws it |
| `toy.js` | 3D bobbleheads, brick figures, hats and props |
| `pet.js` | Character options, flat styles and animation poses |
| `life.js` | Visits, tricks, dragging, throwing and speech |
| `studio.js` | Photo cropper, settings and pet files |
| `desk.js` | Desktop mode |
| `vendor/` | Three.js, and the face and hair models |

## Credits

- Fonts: [Grandstander](https://fonts.google.com/specimen/Grandstander) and [Figtree](https://fonts.google.com/specimen/Figtree), from Google Fonts.
- 3D: [Three.js](https://threejs.org), MIT licence.
- Face and hair reading: [MediaPipe](https://ai.google.dev/edge/mediapipe) by Google, Apache 2.0 licence.
- Inspired by classic desktop pets.
