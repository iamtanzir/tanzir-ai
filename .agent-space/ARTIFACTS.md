# ARTIFACTS

| Artifact | File | Version | Size (bytes) | SHA256 | Built by | Verified |
|---|---|---|---|---|---|---|
| Android APK (direct, updater handoff) | `downloads/MrRobot.apk` | 1.1.53 | 45072752 | `2D7926519CFE8218E14DF0A40BF264DA9526A4C163224AE338AF89A0AE49662C` | `gradlew assembleDirectRelease` (local), attached by release-all run `50806295349` | Hash matches release `SHA256SUMS.txt` (`evidence/SHA256SUMS.txt`) |
| Android AAB (Play bundle) | `downloads/MrRobot.aab` | 1.1.53 | 28389421 | `BEE4E32F3FEB6E3DB59C6642C31B46D2A0527F670CA30238053840D1DA47F2A5` | `gradlew bundlePlayRelease` (local) | Hash matches release `SHA256SUMS.txt` |

The full release set (19 assets: Windows/macOS/Linux installers, iOS IPA, Web,
Source, all-platform bundle, checksums) is registered by the release's own
`SHA256SUMS.txt`, saved as `evidence/SHA256SUMS.txt`. Those bytes were hashed
by the release workflow, not by me, so they are referenced rather than
re-registered here.

Rules: hash the exact shipped bytes yourself; new bytes = new line; never
overwrite a published version in place.
