# Code signing (fastlane match)

Apple signing in this repo uses [fastlane match](https://docs.fastlane.tools/actions/match/) —
the "keep your keys in-sync with git" approach from
[codesigning.guide](https://codesigning.guide/): certificates and provisioning
profiles are generated once, encrypted, and stored in a **separate private
git repository**. CI installs them read-only using your team ID, so no
manually exported `.p12` files and no passwords on runners beyond the match
repo password.

- fastlane: <https://fastlane.tools/> · docs: <https://docs.fastlane.tools/>
- The lanes live in [`fastlane/Fastfile`](../fastlane/Fastfile):
  `macos certs` (Developer ID for the Tauri app) and `ios certs` / `ios build`
  (App Store certificate + profile, then `gym` exports the IPA).

## Secrets

Add these under **Settings → Secrets and variables → Actions** in the
`tanzir-ai` repository. Nothing is signed until all three match secrets exist;
without them every Apple build stays **unsigned**, exactly as before.

| Secret | Meaning |
|---|---|
| `APPLE_TEAM_ID` | Your 10-character Apple Developer Team ID (developer.apple.com/account → Membership). Used by match as `team_id` and by Tauri for notarization. |
| `MATCH_GIT_URL` | URL of the private certificates repo (e.g. `https://x-access-token:<PAT>@github.com/<you>/mrrobot-certificates.git` or an SSH deploy-key URL). |
| `MATCH_PASSWORD` | Password match uses to encrypt that repo. Choose it once during first-time setup and reuse the same value here. |
| `APPLE_ID`, `APPLE_PASSWORD` | Optional, only for macOS notarization: Apple ID + app-specific password. |

## First-time setup (once, on your own Mac)

CI never creates certificates (`readonly: ci?` in the Fastfile). Generate
them locally once:

1. Create a new **private, empty** git repository for the certificates
   (match will be the only thing committing there).
2. Install Ruby 3.3+ and fastlane (`gem install fastlane`), then from a
   checkout of this repo:

   ```bash
   export APPLE_TEAM_ID=XXXXXXXXXX
   export MATCH_GIT_URL=<your certificates repo URL>
   export MATCH_PASSWORD='<a long password you will save as the CI secret>'
   fastlane macos certs   # Developer ID certificate -> encrypted, pushed
   fastlane ios certs     # App Store certificate + profile -> encrypted, pushed
   ```

   match signs in to the Apple Developer Portal with your Apple ID
   (`FASTLANE_USER` if needed) — complete the 2FA prompt once locally.
3. Add the three secrets above to GitHub. The next **Release all platforms**
   run detects them (`HAS_MATCH`) and signs.

## How CI uses it

- **macOS desktop:** `fastlane macos certs` installs the Developer ID
  certificate read-only; the workflow exports its identity as
  `APPLE_SIGNING_IDENTITY` and unsets any `.p12` import variables, so Tauri
  signs (and, with `APPLE_ID` + `APPLE_PASSWORD`, notarizes) with the
  keychain identity match installed.
- **iOS:** `fastlane ios build` runs match, then `gym` archives and exports a
  signed `MrRobot-iOS.ipa`. The unsigned `xcodebuild` path is skipped when
  match secrets are present and remains the fallback otherwise.
- **Legacy manual mode still works:** if `APPLE_CERTIFICATE` (base64 `.p12`)
  + `APPLE_CERTIFICATE_PASSWORD` are set without match secrets, Tauri imports
  them as before.
- Release notes reflect the mode actually used: signed/notarized wording only
  appears when the matching secrets were present for that run.

> The first signed CI run should be watched end-to-end (the unsigned path is
> the proven default; `gym` profile-name wiring can only be verified against
> a real team). A failed signed run never blocks the unsigned fallback on the
> next dispatch without the secrets.

## Troubleshooting

- **`failed to import the signing certificate as a PKCS#12 file`** — an empty
  `APPLE_CERTIFICATE` variable is still "set" for Tauri. The workflow unsets
  every empty `APPLE_*` variable before building; keep that behaviour if you
  edit the build steps.
- **match asks for a password / wrong password** — `MATCH_PASSWORD` must be
  the password chosen when the certificates repo was first created.
- **Certificate expired** — run the lane locally once (non-CI = writable) to
  renew into the same repo; CI picks it up read-only afterwards.

## Security

- The certificates repo must stay **private**; its contents are encrypted
  with `MATCH_PASSWORD`, but treat a leaked password + repo as a compromised
  signing identity: revoke the certificate in the Developer Portal, delete
  the repo, regenerate.
- Never commit certificates, profiles or passwords into this repository —
  `fastlane/` here contains only the Fastfile.
