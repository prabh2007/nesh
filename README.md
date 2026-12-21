# Nesh

**Private, end-to-end encrypted chat. No phone number, email or account.**

[Web app](https://nesh.guhya.space) · [Android APK](https://github.com/prabh2007/nesh/releases) · [Documentation](https://nesh.guhya.space/docs/) · [Read the code](https://nesh.guhya.space/docs/code/) · [Report a bug](mailto:reports@guhya.space)

Nesh lets you start a private conversation by sharing a link. Create a room, send the invite to the people you trust, and talk. Messages are encrypted on your device before they are sent.

## Features

- No sign-up of any kind
- End-to-end encrypted group and two-person rooms
- Safety codes to confirm you are in the same room
- Burn rooms and vanishing messages
- Replies and reactions
- Metadata removal from media
- Android: app PIN, duress PIN, scrambled keyboard and screenshot blocking

## Project layout

| Folder | Contents |
|---|---|
| `web/` | Website and web app (PHP and JavaScript) |
| `android/` | Android app (Kotlin and WebView) |

## Getting started

**Web:** serve the `web/` folder from a PHP 8 host with the `mbstring` extension and HTTPS.

**Android:** open `android/` in Android Studio with JDK 21. Edit sources in `webapp-src/`, run `sh tools/build-assets.sh`, then build the release APK.

## Privacy notes

Messages are encrypted, but your internet provider and the servers that pass messages along can still see that a connection is being made. Use Tor or a VPN if you need to hide your IP address.

## Contributing and support

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md). To support the project, visit [guhya.space/donate-us](https://guhya.space/donate-us).

## License

[GNU AGPL v3.0](LICENSE). Bundled libraries and fonts keep their own licenses.

Built by Guhya Technologies.
