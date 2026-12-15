# Amazon Appstore listing images (Fire TV)

Amazon needs these for the Fire TV listing (one set serves both the Fire OS and the Vega app;
[spec](https://developer.amazon.com/docs/app-submission/add-store-listing-information.html)):

| File (in `final/`) | Size | Rules |
|---|---|---|
| `app-icon-1280x720.png` | 1280 x 720, PNG, **no transparency** | Subject and title inside the middle **882 x 448** (badges cover the rest). Art to the edge: no border, no rounded corners. No marketing slogans. |
| `background-1920x1080.png` | 1920 x 1080, **no transparency** | Main subject inside the middle **1214 x 830**. No logo, text, people, TV or room. |
| `screenshot-1.png` ... (3 to 10) | 1920 x 1080 | Must show the app itself (taken from the Cube with `adb`; Claude does these, see the end). |
| `launcher-banner-640x360.png`, `icon-512.png` | | Used inside the apps (Android TV launcher row, Vega app icon), made from the icon by the script. |

## Current assets (what is in `final/` now)

Made from the maintainer's own photos (taken by them, so no third-party rights are involved):

| File | Made from |
|---|---|
| `app-icon-1280x720.png` | Marina Bay Sands and the Merlion (`source/merlion.jpg`, cropped so the heads along the bottom edge are out), with the app name in the safe area: `ICON_TITLE="Picture of the Day"` |
| `background-1920x1080.png` | winter sunset over a fjord (`source/fjord.jpg`) |
| `launcher-banner-640x360.png`, `icon-512.png` | made from the icon by the script; they are also the Android launcher banner/icons and the Vega app icon |
| `screenshot-1..4.png` | captured with `adb screencap` (1920 x 1080) from the real app on a Fire TV Cube: three photos with their captions, and the settings panel with the focus ring. The photos were shown through the app's own display code, because the live slideshow only has third-party pictures. |

The files are stripped of metadata (no GPS or camera data from the originals).

Rebuild: `ICON_TITLE="Picture of the Day" ./make-assets.sh source/icon-art.jpg source/fjord.jpg`
(`source/icon-art.jpg` is the Merlion picture cropped with `magick source/merlion.jpg -auto-orient -crop 3019x1698+920+0 +repage source/icon-art.jpg`).

## Use only pictures you have the right to use

Amazon expects you to own, or be licensed to use, everything in the listing. Check before you use a picture:

- The two pictures from the app that were first suggested are **not** safe: the Sun is an APOD picture by
  Alessandro Ravagnin (Unione Astrofili Italiani), copyrighted, not NASA's; the Himalaya panorama is a Bing image
  (credited to a Getty photographer). Do not upload them to Higgsfield as references either: a generated "variation" of
  a copyrighted picture is still a copy of it.
- Safe sources: a picture you **generate from a text prompt only** (no reference image), a picture you took yourself,
  public-domain pictures (e.g. NASA images whose credit is NASA itself, Wikimedia Commons files marked CC0 / public domain).
- Check that your Higgsfield plan lets you use generated images commercially (account settings / terms).

## Part 1: generate the two pictures in Higgsfield

You only need two images. Do them one at a time.

1. Sign in at higgsfield.ai. In the top bar click **Image**.
2. Pick the model. **Nano Banana 3** is on your home page ("Google's next-gen flagship image model") and is a good choice
   for clean, text-free scenes. If another image model is shown as the default, either is fine; the model name matters less
   than the settings below. Check the credit cost shown next to the Generate button.
3. Do **not** upload any reference image. Type the prompt only.
4. Settings: aspect ratio **16:9**; the **highest resolution** the model offers (2K or 4K if there is a choice);
   **4 images** per run if it lets you, so you can pick the best.
5. Paste the prompt below, click **Generate**, wait.
6. Open the one you like at full size and check it against the checklist. If it fails, change one thing in the
   prompt and generate again (do not keep a picture "that nearly works"; the rules are strict).
7. **Download the original** (not a screenshot) as PNG if offered, and save it as shown below.

### Picture A: the app icon (`source/icon-art.png`)
A bold, simple subject that still reads when small. Prompt (adjust the subject to your taste):

> A single glowing sun-like sphere in deep red and orange with fine white plasma filaments, perfectly centred on a pure
> black background, large empty black margin around it on all sides, sharp detail, high contrast, 16:9. No text, no
> letters, no logo, no watermark, no people, no frame, no border.

Checklist: one subject, centred; the area around it is plain; no text of any kind; the subject is not larger than
about half the picture height (the script can also shrink it).

### Picture B: the background (`source/background-art.png`)
A beautiful scene with the main subject in the middle. Prompt:

> Cinematic wide photograph of a snow-capped mountain range at sunrise, the highest peak in the centre catching warm
> orange light, soft layered clouds, deep blue foothills in the foreground, natural colours, ultra sharp, 16:9. No
> text, no letters, no logo, no watermark, no people, no buildings, no frame, no border.

Checklist: no text or watermark anywhere (Higgsfield sometimes adds one in a corner; if so, generate again), the peak
in the middle, nothing that looks like a person, a TV or a room.

## Part 2: put the pictures in the folder

```
firetv/store-assets/source/icon-art.png         <- picture A
firetv/store-assets/source/background-art.png   <- picture B
```

(`source/` is git-ignored, so the raw downloads are never committed.)

## Part 3: make the exact-size files

From the repository root (needs ImageMagick, `magick`):

```bash
cd firetv/store-assets
./make-assets.sh source/icon-art.png source/background-art.png
```

Options when the icon needs adjusting (settings go in front of the command):

- `ICON_SHRINK=0.8 ./make-assets.sh ...`: the subject is too big for the red box, make the art smaller.
- `ICON_TITLE="Picture of the Day" ./make-assets.sh ...`: add the app name under the art (the generator is bad at text,
  so the name is added here instead of in the prompt).
- `BG_BOTTOM_CROP=40 ICON_BOTTOM_CROP=40 ...`: cut a strip off the bottom first (only if a picture has a caption).

The script writes `final/*.png` and, in `preview/`, copies with the safe areas drawn in red.

## Part 4: check by eye

Open `preview/app-icon-safe-area.png` and `preview/background-safe-area.png`:

- Icon: the whole subject (and the title, if you added one) is inside the red box.
- Background: the main subject is inside the red box; nothing in it looks like text or a logo.
- Both look good when shrunk to a thumbnail (that is how they are shown on the Fire TV home screen).
- Run `magick identify -format "%f %wx%h %[channels]\n" final/*.png`: sizes as in the table, channels `srgb` (no `a` = no
  transparency).

## Part 5: tell Claude

Say "assets are ready". Claude will check the files, copy the launcher banner and icons into the two apps, take the
1920 x 1080 screenshots from the Fire TV Cube (slideshow, caption, settings; only pictures that may be shown) and
commit everything in `final/`.
