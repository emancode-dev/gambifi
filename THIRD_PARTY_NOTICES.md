# Third-party notices

Quest Within includes art and code from the following open projects.

## Ninja Adventure Asset Pack (Pixel-boy and AAA)

Source: https://pixel-boy.itch.io/ninja-adventure-asset-pack
Licence: Creative Commons Zero v1.0 Universal (CC0). Attribution is not required, but it is appreciated, so here it is.
Used in: `public/art/` (tilesets, furniture, creatures, effects and item icons, copied by `scripts/copy-art.mts`).
The game recolours this art per world at runtime (`game/engine/art.ts`) and combines it with original art:
the player character and its gear (`game/assets/paperdoll.ts`), the story machines (`game/render/props.ts`),
item icons (`game/render/icons.ts`), and the world layouts, weather and lighting.

## Pixel Quest (StarKnightt)

Source: https://github.com/StarKnightt/Pixel-Quest
Used in: `game/engine/audio.ts` (Web Audio chiptune sound effects and music engine, adapted).

```
MIT License

Copyright (c) 2026 StarKnightt (Pixel Quest)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Ideas only (no code or assets copied)

- Hearthlight (MIT): the idea of a gloom that rolls back across the world map as story chapters are finished.

Code or assets from these repositories were reviewed but **not** used, because their licences do not allow reuse: Scars of Ash (all rights reserved), PixelGame-Public (no licence), Elusion RPG art (proprietary; code is MIT), Bionic Blue art and writing (proprietary).
