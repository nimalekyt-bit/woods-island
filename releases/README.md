# Publishing updates

Publish a new Windows installer through the complete Windows acceptance run and **Publish accepted Windows release**. Every installer carries a new stable version. Installation at exit is opt-in and uses the already downloaded installer. Portable users update with the new archive.

For a quiet installer release, put `{"notice":"quiet"}` in `releases/<version>/update-policy.json` before building. Clients from 1.4.7 show its status in Settings without a card on the island. Full releases without this file use the normal notice. The packaging step signs the policy separately from the installer.

A required policy uses `"notice":"required"` and a `requirement` with `minimumVersion`, a UTC Unix `deadline` in seconds and a `reason` with `ru` and `en` text. Omit `service` for a warning and deadline only. The supported service `releaseClips` applies the minimum version to uncached release clips after the deadline. Use it only when that service actually requires the new client.

For an interface-only fix, start from the installed stable tag and change files under `runtime/`. Push the source commit and dispatch **Publish interface patch** from main with the base version, full commit SHA and a higher patch revision. Run with publication off to verify the bundle. Run with publication on to sign the complete frontend archive and atomically update its feed. The client checks the signature, version, archive digest and file manifest. A new revision activates at the next launch. A runtime that fails to initialize returns to the built-in interface. The tray also offers manual recovery. Keep the same native version for interface patches and use a new installer for changes to Rust or its IPC contract.
