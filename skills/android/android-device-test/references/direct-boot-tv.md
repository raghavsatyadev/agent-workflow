# Direct Boot TV launchers

> Read when: a launcher/app is `directBootAware`, or settings/favourites vanish or reset after a TV reboot before unlock.

A `directBootAware` launcher runs before user unlock, when only device-protected (DE) storage is readable:

- Cache one `applicationContext.createDeviceProtectedStorageContext()` for settings and favourites;
  guard helpers that may already receive a DE-only context (never wrap twice).
- Migrate credential-protected data once, then write a `_de_migrated` sentinel; never overwrite values
  the app already wrote to DE storage during Direct Boot.
- Register for `Intent.ACTION_USER_UNLOCKED` and reload cached settings/favourites after unlock.
