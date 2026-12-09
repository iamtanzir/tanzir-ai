# Code signing (macOS & iOS)

Two signing paths are wired into CI. Both need a paid **Apple Developer
Program** membership — the Team ID below cannot be invented. Unsigned builds
need none of this; signing only removes the macOS Gatekeeper warning (and,
with notarization, removes it completely).

- **Path A — manual `.p12` (simplest for one maintainer, macOS desktop):**
  you create one Developer ID certificate and give CI the `.p12` as secrets.
- **Path B — fastlane `match` (multi-machine / signed iOS too):**
  certificates live encrypted in a separate private git repo — the
  "keep your keys in-sync with git" approach from
  [codesigning.guide](https://codesigning.guide/). fastlane:
  <https://fastlane.tools/> · docs: <https://docs.fastlane.tools/> ·
  `match` action: <https://docs.fastlane.tools/actions/match/>.

Either way the certificate itself comes from your paid Developer Program
account. Never commit certificates, passwords, provisioning profiles or
Tauri private keys into this repository — GitHub Actions secrets only.

## Getting `APPLE_TEAM_ID`

Your 10-character Developer **Team ID** (uppercase letters/digits, e.g.
`XXXXXXXXXX`). It is not a password. Fastest ways to find it:

- <https://developer.apple.com/account> → *Membership* → **Team ID**; or
- Xcode → *Settings → Accounts* → your Apple ID/team → Team ID is shown in
  the account details; or
- fastlane shows it automatically (`fastlane spaceships`, `pilot`) and
  `match` takes it as the `team_id` option.

Set it as the `APPLE_TEAM_ID` repository secret exactly as shown. It is used
by match as `team_id`, by Tauri for notarization, and it is the bracketed
part of your signing identity name: `Developer ID Application: Your Name (TEAMID)`.

## Path A — manual Developer ID certificate (`.p12` secrets)

1. **Create a CSR** on your Mac: Keychain Access → *Certificate Assistant →
   Request a Certificate from a Certificate Authority* (name + your email,
   "Saved to disk" — this creates the private key in your login keychain).
2. <https://developer.apple.com/account/resources/certificates> →
   *Developer ID Application* → create, upload the CSR, download the `.cer`.
3. Double-click the `.cer` to import it into your login keychain — it pairs
   with the private key from step 1, forming the full identity.
4. In Keychain Access, right-click the identity (*Developer ID Application:
   Your Name (TEAMID)*) → *Export…* as **Personal Information Exchange
   (.p12)** with a password you choose. Then set the secrets:

   ```bash
   # macOS: base64 the .p12 (single line), then paste/set it
   base64 -i developer-id.p12 | pbcopy
   # …or straight into GitHub from this machine:
   base64 -i developer-id.p12 -o cert.b64 && gh secret set APPLE_CERTIFICATE < cert.b64
   ```
   ```powershell
   # Windows PowerShell equivalent
   [IO.File]::WriteAllText("cert.b64", [Convert]::ToBase64String([IO.File]::ReadAllBytes("developer-id.p12")), [Text.Encoding]::ASCII)
   ```
   - `APPLE_CERTIFICATE` = that base64 string
   - `APPLE_CERTIFICATE_PASSWORD` = the `.p12` export password from step 4
   - `APPLE_SIGNING_IDENTITY` = the exact name in Keychain Access, e.g.
     `Developer ID Application: Tanzir Ahmed (XXXXXXXXXX)`
5. **Notarization (optional, removes the remaining Gatekeeper prompt):**
   - `APPLE_ID` = your Apple ID email
   - `APPLE_PASSWORD` = an *app-specific password* from
     <https://appleid.apple.com> → *Sign-In and Security → App-Specific
     Passwords* (never your normal password)
   - `APPLE_TEAM_ID` from above

CI then imports the `.p12`, signs with that identity, notarizes when the
notarization secrets are present, and verifies the result
(`codesign --verify`, plus Authenticode checks on Windows). Release notes
say "signed"/"notarized" only when this run actually had the secrets.

## Path B — fastlane `match` (recommended if several machines sign)

`match` automates the codesigning.guide workflow: it creates/renews the
certificate and stores it encrypted in a private git repo that CI clones
read-only. The lanes live in [`fastlane/Fastfile`](../fastlane/Fastfile):
`macos certs` (Developer ID) and `ios certs` / `ios build` (App Store
certificate + profile, then `gym` exports the IPA).

Secrets: `APPLE_TEAM_ID`, `MATCH_GIT_URL` (private certificates repo),
`MATCH_PASSWORD` (the password match encrypts that repo with, chosen at
first-time setup below). CI never creates certificates (`readonly: ci?`).

First-time setup, once on your own Mac:

1. Create a new **private, empty** git repository for the certificates.
2. Install Ruby 3.3+ and fastlane (`gem install fastlane`), then:

   ```bash
   export APPLE_TEAM_ID=XXXXXXXXXX
   export MATCH_GIT_URL=<your certificates repo URL>
   export MATCH_PASSWORD='<a long password you will save as the CI secret>'
   fastlane macos certs   # Developer ID certificate -> encrypted, pushed
   fastlane ios certs     # App Store certificate + profile -> encrypted, pushed
   ```

   match signs in to the Apple Developer Portal with your Apple ID
   (`FASTLANE_USER` if needed) — complete the 2FA prompt once locally.
3. Add the three secrets to GitHub. The next **Release all platforms** run
   detects them (`HAS_MATCH`) and signs: on macOS it installs the Developer
   ID certificate and exports its identity as `APPLE_SIGNING_IDENTITY` (the
   `.p12` import variables are unset, so nothing is imported twice); on iOS
   `fastlane ios build` runs match then `gym`.

> The first signed CI run should be watched end-to-end (`gym` profile-name
> wiring can only be verified against a real team). Removing the match
> secrets always falls back to the proven unsigned/manual paths on the next
> dispatch.

## Secrets summary

| Secret | Used by |
|---|---|
| `APPLE_TEAM_ID` | match `team_id`; Tauri notarization |
| `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY` | Path A manual macOS signing |
| `APPLE_ID`, `APPLE_PASSWORD` | Optional macOS notarization (app-specific password) |
| `MATCH_GIT_URL`, `MATCH_PASSWORD` | Path B fastlane match (macOS + signed iOS) |
| `WINDOWS_CERTIFICATE`, `WINDOWS_CERTIFICATE_PASSWORD` | Windows Authenticode signing |

## Troubleshooting

- **`failed to import the signing certificate as a PKCS#12 file`** — an empty
  `APPLE_CERTIFICATE` variable is still "set" for Tauri. The workflow unsets
  every empty `APPLE_*` variable before building; keep that behaviour if you
  edit the build steps.
- **Wrong signing identity name** — copy it character-for-character from
  Keychain Access, including the `(TEAMID)` suffix.
- **match asks for a password / wrong password** — `MATCH_PASSWORD` must be
  the password chosen when the certificates repo was first created.
- **Certificate expired** — Path A: repeat the export with a renewed cert.
  Path B: run the lane locally once (non-CI = writable) to renew into the
  same repo; CI picks it up read-only afterwards.

## Security

- The certificates repo must stay **private**; its contents are encrypted
  with `MATCH_PASSWORD`, but treat a leaked password + repo as a compromised
  signing identity: revoke the certificate in the Developer Portal, delete
  the repo, regenerate.
- A leaked `.p12` + password is equally compromised: revoke the certificate
  and issue a new one.
- Never commit certificates, profiles, passwords or Tauri private keys —
  GitHub Actions secrets only. `fastlane/` in this repo contains only the
  Fastfile.
