# Publishing and updating the browser extension

How to ship a new version of the Picture of the Day extension. Follow it top to bottom for every release.

## What gets built

The **Release extension** workflow builds one package per browser and attaches them to a GitHub Release:

| File | Where it goes |
|---|---|
| `picture-of-the-day-<version>-chrome.zip` | **Chrome Web Store** (also serves Brave and Edge users, see below) |
| `picture-of-the-day-<version>-firefox.zip` | **Firefox Add-ons (AMO)** |
| `picture-of-the-day-<version>-edge.zip` | Microsoft Edge Add-ons, only if you decide to list there |
| `picture-of-the-day-<version>-brave.zip` | Nothing to upload. Brave has no store of its own |
| `SHA256SUMS.txt` | Checksums for the files above |

Chrome, Edge and Brave packages are the same Chromium package. Firefox additionally keeps the
`browser_specific_settings` block (add-on id, data-collection declaration) that Chrome does not use.
All packages use the production config (`extension/config.production.js`, API at
`https://picture.learntosolveit.com/api`) and the production manifest, never the localhost ones.

**Where users install from today** (see the links in `extension/newtab.html`):

- Chrome, Brave and Edge users all install the one **Chrome Web Store** listing
  (<https://chromewebstore.google.com/detail/picture-of-the-day/conkiboijidpjkmflbmagmcebddpphli>), so
  **publishing the Chrome package updates all three browsers.**
- Firefox users install from <https://addons.mozilla.org/en-US/firefox/addon/picture-of-the-day/>.
- Everyone can also take a zip from the GitHub Releases page.

So a normal release means two uploads: Chrome Web Store and Firefox AMO.

## One-time setup

- A Chrome Web Store developer account (one-time registration fee) that owns the existing listing.
- A Firefox Add-ons developer account that owns the add-on `picture-of-the-day@learntosolveit.com`.
- Nothing needs to be configured in GitHub for the release workflow. It uses the built-in `GITHUB_TOKEN`.
- **Extension analytics.** `extension/config.production.js` needs `ANALYTICS_API_SECRET`: in Google
  Analytics go to Admin -> Data streams -> your web stream -> Measurement Protocol API secrets ->
  Create, and paste it there. The extension sends one anonymous `page_view` per new tab to the same
  GA4 property as the website (Measurement ID `G-DDQ4BNX83M`). The secret can only send events and is
  visible inside the packaged extension, so it is fine to commit. If it is empty the build still
  works, but `package-extension.sh` prints a warning and the extension sends nothing. To rotate it,
  create a new secret, replace it here, release, then delete the old one.

## Releasing a new version

### 1. Make sure the code is ready

- Everything for the release is merged to `main` and the **CI** workflow is green on `main`.
- If the release depends on a backend change (new API field, etc.), **deploy the backend first**
  (`k8s/deploy.sh`). The extension talks to the production API, and users who already have it keep
  running the old extension against whatever the server returns.
- The site also has to be deployed whenever `pictures/templates/pictures/privacy.html` changed, because
  the store listings link to `https://picture.learntosolveit.com/privacy/`.

### 2. Bump the version

The version lives in two files that must match: `extension/manifest.json` and
`extension/manifest.production.json`. Use the script, which edits both:

```bash
git checkout -b release-0.0.8
./bump-extension-version.sh 0.0.8
git commit -am "Bump extension version to 0.0.8"
```

Open a PR and merge it. Stores reject a version that is not higher than the one already published,
so always increase it (`0.0.7` -> `0.0.8`).

### 3. Run the release workflow

1. On GitHub open **Actions -> Release extension -> Run workflow**.
2. Branch: `main`. Version: `0.0.8` (no leading `v`).
3. Tick **Create the release as a draft** if you want to review the release page before it is public.
4. Run it. It checks that both manifests say `0.0.8`, runs the Python and JavaScript tests, builds the
   packages, and creates the release `v0.0.8` with the zips and `SHA256SUMS.txt` attached.

If it fails on "version" or "already exists", see Troubleshooting below.

### 4. Check the build

Open the new release, download `picture-of-the-day-0.0.8-chrome.zip`, unzip it, and load it unpacked
(`chrome://extensions` -> Developer mode -> Load unpacked). Open a new tab and confirm a picture shows.
Do the same with the Firefox zip via `about:debugging#/runtime/this-firefox` -> Load Temporary Add-on
(select `manifest.json` inside the unzipped folder).

With the Chrome build loaded, open a few new tabs and check **Realtime** in Google Analytics: a page
view from the extension (page location `chrome-extension://...`) should show up within a minute.

If you made it a draft, press **Publish release** once you are happy.

### 5. Publish to the Chrome Web Store (updates Chrome, Brave and Edge)

1. Open the [Chrome Web Store developer dashboard](https://chrome.google.com/webstore/devconsole) and
   select **Picture of the Day**.
2. Go to **Package -> Upload new package** and choose the `...-chrome.zip` from the release.
3. If the store listing text or screenshots changed, update them under **Store listing**
   (images are in `extension/store-assets/`). The privacy policy URL is
   `https://picture.learntosolveit.com/privacy/`.
4. If asked, re-confirm the **Privacy practices** answers. The extension uses **no remote code**
   (it loads no scripts from other sites; analytics are plain requests sent by our own code), and the
   only data it sends out is the anonymous usage statistics described in the privacy policy.
5. Click **Submit for review**. Review usually takes from a few hours to a few days. Updates
   that add permissions or host access take longer and may disable the extension for existing
   users until they accept the new permissions, so avoid changing permissions unless you need to.
6. When it is approved it publishes automatically (or press **Publish** if you chose deferred publishing).
   Users receive the update within hours to a day or so through the browser's automatic updates.

### 6. Publish to Firefox Add-ons

1. Open the [Add-on Developer Hub](https://addons.mozilla.org/developers/) and select **Picture of the Day**.
2. Choose **Upload New Version**, keep the **On this site** (listed) channel, and upload the `...-firefox.zip`.
3. Fix any validation errors it shows. The add-on id `picture-of-the-day@learntosolveit.com` must not change.
4. Our code is plain JavaScript with no build step, so no separate source-code upload is needed.
   If the form asks for source code, upload the zip of this repository at the release tag.
5. Add release notes (optional) and submit. Updates are reviewed, often within a day, and Firefox
   users then get the update automatically.

### 7. (Optional) Microsoft Edge Add-ons

Edge users can already install the Chrome Web Store listing. If you want a native Edge listing:
open the [Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/overview), create the
extension once, upload `...-edge.zip`, and for later releases choose **Update** and upload the new zip.

### 8. Announce and verify

- Once both stores show the new version, check that a fresh install shows a picture on a new tab.
- Update the changelog or release notes on the GitHub release page if you want them to be nicer than
  the auto-generated list.

## Things to remember

- **Same version only once.** Each store accepts a version number once. If a review is rejected and you
  have to fix and resubmit, bump the version again (`0.0.9`) and run the workflow again.
- **Permissions.** Keep the manifest permissions as small as possible: adding or widening host
  permissions triggers a slower review and can prompt existing users to re-approve. The extension only
  needs **no** `permissions` entry, only host access to our own API (`picture.learntosolveit.com`).
  Settings and the picture cache live in `localStorage`, which needs no permission. Do not add
  `storage` unless the code actually calls `chrome.storage`: the Chrome Web Store's automated review
  rejected 0.0.8 for requesting `storage` without using it (violation "Purple Potassium"). Google Tag
  Manager and `api.nasa.gov` were removed earlier, so each release now asks for fewer permissions.
- **No remote scripts.** Chrome's Manifest V3 rejects a `content_security_policy` that allows scripts
  from other sites (`'self'` only), and the Web Store bans remotely hosted code. Do not add Google
  Tag Manager, `gtag.js` or any CDN `<script>` to the extension. Analytics go through
  `extension/analytics.js` instead (the website keeps its normal `gtag.js`).
- **Dev vs production manifests.** `extension/manifest.json` and `extension/config.js` point at
  localhost for development. The production files (`manifest.production.json`, `config.production.js`)
  are what get packaged. If you change permissions or the API URL, change both pairs.
- **Local build.** `./package-extension.sh` builds the same zips into `dist/` (all browsers, or e.g.
  `./package-extension.sh chrome`). CI runs it on every PR and uploads the zips as a build artifact.
  Chrome 137+ no longer has the `--load-extension` switch, so test a build by loading the unzipped
  folder from `chrome://extensions`.

## Troubleshooting

| Problem | Fix |
|---|---|
| Workflow says `extension/manifest.json is version X, not Y` | The version bump PR is not merged yet, or only one manifest was changed. Run `./bump-extension-version.sh Y`, merge, rerun. |
| Workflow says `Release vY already exists` | Pick a new version, or delete the release **and** its tag on GitHub if it was a mistake: `gh release delete vY --cleanup-tag`. |
| Workflow shows as skipped | It only runs on `main`. Choose the `main` branch when you press Run workflow. |
| Store says the version must be higher | Bump again (step 2) and release again. |
| Chrome Web Store rejects the upload or the review | Read the message in the dashboard. Common causes: a version that was not increased, a permission that is requested but not used ("Use of permissions": remove it from **both** manifests), or a permission that needs a justification in **Privacy practices**. A version the store rejected but never published can be submitted again; otherwise bump it. Either way delete the old GitHub release first (`gh release delete vX.Y.Z --cleanup-tag`) or the workflow stops with "already exists". |
| Firefox validation error about the manifest | Use the `...-firefox.zip` (not the Chrome one). The `browser_specific_settings` block is only in the Firefox package. |
| New tab is blank after installing a build | Open the extension's page console. It usually means the API at `https://picture.learntosolveit.com/api` is not reachable or has no pictures for today. |
