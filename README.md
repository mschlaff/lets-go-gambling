# Let's go gambling!!!

A series of homemade gaming machines I plan to host locally for game nights with friends/family.

## Play

Play online: https://mschlaff.github.io/lets-go-gambling/

Or open `game/index.html` in Chrome. It works offline, with no build step. For the cabinet, run Chrome with `--kiosk`.
An arcade button wired as a keyboard Space key works as ROLL.

## Files

- `game/rules.js`: the rules engine. No screen code; money is integer cents.
- `game/dome.js`: the 3D dice bubble.
- `game/index.html`: the screen, betting and round flow.
- `game/lib.js`: three.js and cannon-es, bundled from `lib-entry.js`.
- `test.js`: checks the house edge of the bets and key roll sequences. Run `node test.js`.

## Real dice

Replace `readDice()` in `game/index.html` with code that fires the shaker and returns the two numbers read, such as `[3, 4]`.

## Rebuild lib.js

    npm install --no-save three@0.188.0 cannon-es@0.20.0 esbuild@0.28.2
    npx esbuild lib-entry.js --bundle --minify --format=iife --global-name=LIB --outfile=game/lib.js

## License

MIT, see `LICENSE`. Licenses for the bundled libraries and fonts are in `licenses/`.
