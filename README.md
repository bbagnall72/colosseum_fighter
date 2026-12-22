# Colosseum Fighter

A sword, shield and bow game for the Meta Quest 3. It runs in the headset's own browser through WebXR, so there is nothing to install: open the page and press **Enter VR**. It also plays on a computer with a mouse and keyboard.

Choose an arena, beat three waves, then walk through the doors to the next one. You start with a sword, earn a shield in the first arena and pick up a bow at the start of the second. The hall has every control on a board, a practice dummy and a bullseye.

| | Quest | Computer |
|---|---|---|
| Move / turn | Left stick / right stick | WASD / mouse |
| Sword | Swing it | Left click |
| Shield | Hold it toward the attack | Hold right click |
| Bow | Hold the trigger at the string, pull back, let go | Hold left click, let go |
| Switch weapons | A or X | Q |
| Menu | B or Y | Tab |

## Development

```
npm install
npm run dev        # http://localhost:5173, and gallery.html for single models
npm run build      # type-check and build to dist/
npm test           # needs Playwright; set PW to its path if it is not in this project
```

Everything is made in code: models (`src/models`), textures and sound (`src/core`), and arenas (`src/arenas`). The exceptions are a few recordings from Freesound, all CC0:

- Squeaky wheel: [577320](https://freesound.org/s/577320/) by TRP.
- Crowd and cheers, layered from [384401](https://freesound.org/s/384401/) by FillMat (a stage mob from Henry VI), [867053](https://freesound.org/s/867053/) by IENBA, [621374](https://freesound.org/s/621374/) by WelvynZPorterSamples (Viking warriors) and [829453](https://freesound.org/s/829453/) by itmightgetloud (a stadium).

The controller pictures come from the Meta Quest Touch Plus model in [webxr-input-profiles](https://github.com/immersive-web/webxr-input-profiles) (MIT, Copyright (c) 2019 Amazon; see `src/assets/CONTROLLER-LICENSE.txt`).

Enemy behaviour is in `src/enemies` and the waves are listed in `src/game/waves.ts`.

`npm test` checks the game rules, has a robot play the whole game, and runs it through Meta's simulated Quest 3 (IWER).
