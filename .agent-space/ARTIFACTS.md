# ARTIFACTS

| Artifact | File | Version | Size (bytes) | SHA256 | Built by | Verified |
|---|---|---|---|---|---|---|
| Android APK (direct, in-app updater handoff) | `downloads/MrRobot.apk` | 1.1.51 | 45071696 | `4FCA2335EF0FD171C5FAA393FBAE55A75A1429862B052D83EEB68069EF6D4D45` | `gradlew assembleDirectRelease` (local), attached by release-all run `50281060690` | Hash matches release `SHA256SUMS.txt` (`evidence/SHA256SUMS.txt`) |
| Android AAB (Play bundle) | `downloads/MrRobot.aab` | 1.1.51 | 28388357 | `A670F60D542CAC15DAD4E5EA167D67BBBD637A04CF91C6259FA4C47499D49E8D` | `gradlew bundlePlayRelease` (local) | Hash matches release `SHA256SUMS.txt` |

The full release set (19 assets: Windows/macOS/Linux installers, iOS IPA, Web,
Source, all-platform bundle, checksums) is registered by the release's own
`SHA256SUMS.txt`, saved as `evidence/SHA256SUMS.txt`. Those bytes were hashed
by the release workflow, not by me, so they are referenced rather than
re-registered here.

Rules: hash the exact shipped bytes yourself; new bytes = new line; never
overwrite a published version in place.
