# THE IMPACT CODE

صُنّاع الأثر | نوفمبر 2026

A single cinematic page for nine PAIC members. The visitor enters a WebGL space, opens nine glass signatures, and watches a real AES-GCM decryption reveal each Arabic name. After all nine unique discoveries, the cubes assemble into one shared structure.

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`). `predev` regenerates the encrypted vault before the server starts.

## Production

```bash
npm run build
npm run preview
```

`dist/` is a static site (`base: ./`). Upload that folder to any static host. No server-side runtime is required. Serve it over HTTPS or localhost so Web Crypto is available.

## Update the nine names

1. Edit `data/members.source.json`. Keep exactly nine Arabic names, unchanged in spelling.
2. Run `npm run vault` (also runs automatically before `dev` and `build`).
3. The generator rewrites `src/data/vault.data.js`. Do not edit that file by hand.

The existing AES key is reused when the vault file is already present, so previously saved discovery ids stay valid. Each record gets a fresh IV derived from the key, id, and plaintext.

## Logos

Replace the files in place. Do not rename them.

- `public/logos/paic.png`
- `public/logos/software-development.png`
- `public/favicon.png`

Keep the original proportions. The page does not recolor them.

## Audio and rendering

Audio is synthesized in the browser and stays off until the visitor chooses **ابدأ التجربة**. **بدون صوت** enters in silence. The sound control can be changed at any time.

Rendering quality is chosen from the device, then lowered once if a high-tier scene stays under 38 fps. Override it with:

- `?quality=high`
- `?quality=medium`
- `?quality=low`
- `?motion=reduce` or `?motion=full`
- `?render=dom` for the non-WebGL layout

The same nine decryptions and the finale are available in the DOM fallback.

## Discovery progress

Progress is stored in `localStorage` under `paic-impact-code-v1`. **إعادة التجربة** asks for **تأكيد الإعادة**, then clears that progress and returns to the title.
