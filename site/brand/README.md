# CIRCT profile artwork

`brand/avatar.png` and `brand/header.png` are the two upload images. The four lines in `brand/profile.txt` give the handle, display name, bio and website. Use the separate `brand/preview/profile.png` to review the crops. It models a 600 px profile and a 360 px profile with a 26% avatar overlap. It is a local layout study.

## Regenerate

From the site repository, use the same provisioned `circt-web` checkout, Playwright and Chromium as the site tests. `CIRCT_WEB` can point to another checkout. The script reads Geist and Geist Mono directly from the widget sources. It has no network or account dependency.

```sh
node site/brand/render.mjs
node site/brand/render.mjs --check
```

Use `node site/brand/render.mjs --vectors /tmp/circt-art` to export standalone SVGs and the accompanying font license. The editable header template takes the same mark as the site. The avatar reverses the mark on a blue field with room for a circular crop.

## Circuit

The header depicts the half adder in `site/workflow.mjs`. Both inputs are 1. XOR outputs 0 for the sum, AND outputs 1 for the carry. Blue indicates a high signal. Dots join wires. The gap at the crossing keeps the input nets separate.
