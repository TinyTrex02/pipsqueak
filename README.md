# Pipsqueak

Pipsqueak turns a photo of a person or a pet into a small animated character. Crop the face, pick a style and choose its tricks. It walks in, does something silly, wanders off and comes back.

**Try it here: [tinytrex02.github.io/pipsqueak](https://tinytrex02.github.io/pipsqueak/)** (runs in a modern browser on a computer or phone)

![An orange cartoon cat waving on a small desktop and saying "You got this!", next to the photo and style picker](docs/screenshot.jpg)

| | |
|---|---|
| ![A bunny in shades riding a skateboard next to the list of tricks](docs/tricks.jpg) | ![A pixel dog in a crown floating under a red balloon next to the five styles](docs/styles.jpg) |
| **Tricks:** press one to see it, untick the ones it should never do. | **Styles:** bobblehead, cartoon, pixel, comic or jelly. |
| ![A person with glasses and headphones dancing next to the colour, hair and hat choices](docs/details.jpg) | ![A comic bear in a beanie typing on a tiny laptop next to the visit settings](docs/visits.jpg) |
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

To use a photo, choose a file, drop one on the page or paste it. Line up the face in the oval, or draw around the head yourself.

## How it works

- **Photo:** the crop becomes the character's head, and its colours are used for the body.
- **Privacy:** on the public page, photos are handled in your browser and are not uploaded.
- **Drawing:** every body, hat and trick is drawn in code on a canvas. There are no sprite sheets.
- **Behaviour:** it chooses its next move from the tricks you allow, and naps more late at night.
- **Saving:** the character is kept in your browser. You can also save it as a file and send it to a friend.
- **Desktop mode:** `desk.js` lets it walk over the whole screen. This needs a host app that can open a see-through window, so the public page shows the preview only. The longer gaps between visits and the water and stretch reminders only apply in desktop mode.

## Run locally

You need Git and Python 3. There is nothing to install or build.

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
| `pet.js` | Character options, drawing, styles and animation poses |
| `life.js` | Visits, tricks, dragging, throwing and speech |
| `studio.js` | Photo cropper, settings and pet files |
| `desk.js` | Desktop mode |

## Credits

- Fonts: [Grandstander](https://fonts.google.com/specimen/Grandstander) and [Figtree](https://fonts.google.com/specimen/Figtree), from Google Fonts.
- Inspired by classic desktop pets.
