# CIRCT profile artwork

## @circtai

Upload the [1500 × 600 header](../../brand/x/circt-agentic-hardware.png) at default zoom. The headline fits between the phone controls. See the [mobile profile](../../brand/x/mobile-preview.png) and [crop preview](../../brand/x/crop-preview.png). The previews are for checking placement only.

## Original half-adder artwork

Upload the [1500 × 600 header](../../brand/header.png) at its default zoom and keep it centered. It fits the 540 × 216 mobile crop exactly. A centered 3:1 profile removes 50 px of background from the top and bottom. The headline, gates and output labels stay visible in both layouts.

Use the [square avatar](../../brand/avatar.png) for the profile picture. The [preview](../../brand/preview/profile.png) shows a 600 × 200 desktop header and a 360 × 144 mobile header, each with an overlapping avatar 26% as wide as the profile. The [profile text](../../brand/profile.txt) contains the handle, display name, bio and website.

### Regenerate the half-adder artwork

From the site repository, use the same provisioned `circt-web` checkout, Playwright and Chromium as the site tests. `CIRCT_WEB` can point to another checkout. The script reads Geist and Geist Mono directly from the widget sources. It has no network or account dependency.

```sh
node site/brand/render.mjs
node site/brand/render.mjs --check
```

The renderer checks the mobile aspect ratio, the desktop crop and avatar clearance. Use `node site/brand/render.mjs --vectors /tmp/circt-art` to export standalone SVGs and the accompanying font license. The editable header template takes the same mark as the site. The avatar reverses the mark on a blue field with room for a circular crop.

### Circuit

The header depicts the half adder in `site/workflow.mjs`. Both inputs are 1. XOR outputs 0 for the sum, AND outputs 1 for the carry. Blue indicates a high signal. Dots join wires. The gap at the crossing keeps the input nets separate.
