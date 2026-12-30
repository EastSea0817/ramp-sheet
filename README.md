# RampSheet

Measure a step with a folded sheet of paper and a phone photo. Get a wheelchair ramp plan with a cut list that wastes little lumber.

**Live app:** https://eastsea0817.github.io/ramp-sheet/  
**Demo video:** https://youtu.be/zp2CO6JrjCo

Made for the Code for Humanity hackathon.

## Why

Only 54% of occupied US homes have a step-free entry, and about 1 in 8 households includes someone who uses a mobility device for a long-term condition ([US Census Bureau, American Housing Survey](https://www.census.gov/content/dam/Census/library/visualizations/2021/demo/AHS-Home%20Accessibility%202021.pdf)).

A ramp starts with one number, the height of the step. At a 1:12 slope, reading that height one inch too low makes the ramp a foot too short. RampSheet lets the person who needs the ramp take the measurement without a tape measure, then turns it into drawings and a shopping list that a volunteer, relative or builder can work from.

## What it does

1. **Measure.** Stand a folded sheet of paper against the step, take a photo and tap six points. The app shows the height with its margin of error. Doorway width works the same way.
2. **Fit the yard.** Enter the room you have. The app compares straight, along-the-wall, one-turn and switchback layouts.
3. **Build.** It draws the ramp from the side and from above, and shows how to cut each store-length board. Print it, share it as a link, or copy a letter to a US landlord.

English, Spanish and Korean. Feet and inches or metric. Works offline after the first visit.

## How it works

- **Measurement** (`src/geometry.js`): the paper's four corners give a homography from photo pixels to real inches on the face of the step, so the photo can be taken from an angle. Each point is then moved slightly to see how much the answer changes. That gives the margin, and the plan uses the high end of it.
- **Layout** (`src/ramp.js`): 1:12 slope, 30 inch maximum rise per run, 36 inch clear width and 60 inch landings, from sections 404 and 405 of the 2010 ADA Standards.
- **Cutting** (`src/cuts.js`): a cutting-stock search compares several packings and keeps the one that buys the least lumber. The app also tries deck widths from 39 to 42 inches and picks the one with the least offcut.
- **Privacy**: there is no server. Photos never leave the device, and a shared plan is stored inside its link. Links hold measurements only.

Plain JavaScript modules, no runtime dependencies and no build step.

## Accuracy

`test/poses.json` holds 40 computer-rendered views of steps 6.5 and 7.0 inches high, seen from different angles and with different lenses. With random tap errors of 2 pixels (standard deviation) on 1200 pixel wide images, the median error is 0.12 inch and the worst is 0.37 inch. These are renders. Real phone photos add lens distortion, so the app asks people to confirm with a tape measure before building. The sample porch in the app is also a render.

## Run it

```
npm start    # http://localhost:8080
npm test     # Node 20 or later
```

## Accessibility

- Every point can be placed by tapping, then moved by dragging, arrow keys or on-screen buttons.
- Typing a height replaces the photo step completely.
- Drawings and cut bars have text descriptions, and every cut also appears in a table.
- Text is set in Atkinson Hyperlegible, a typeface designed for low vision readers.

## Limits

This is a planning tool. It does not size footings, fasteners or lumber for load. Check the height, ask your city about permits, and have someone with building experience review the plan.

## Credits

Built with [Claude Code](https://claude.com/claude-code). Font: Atkinson Hyperlegible by the Braille Institute (license in `fonts/`). Code: MIT.
