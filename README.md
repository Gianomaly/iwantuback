# iwantuback ♡

A responsive, multi-section Christmas message and photo album.

## Project structure

- `index.html` — page content and sections
- `style.css` — responsive styling
- `script.js` — navigation, music controls, and photo album
- `assets/` — add the two MP3 files here

## Add the songs

Create an `assets` folder in the repository and upload:

1. `merry-christmas-please-dont-call.mp3`
2. `what-if-i-call.mp3`

The page already points to those filenames. The browser will only play them after the visitor taps the play button.

## Photo album note

The album uses IndexedDB in the browser. Photos and descriptions are saved locally in the browser and device where they are added. They are not uploaded to GitHub or shared automatically with another visitor/device. A shared album that both people can see will need a backend or image-storage service later.

## Publish with GitHub Pages

1. Open the repository on GitHub.
2. Go to **Settings** → **Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select branch **main** and folder **/(root)**, then click **Save**.
5. Wait for GitHub Pages to publish the site. The public address will appear in the Pages section.

The site is designed to work on both phones and laptops.
