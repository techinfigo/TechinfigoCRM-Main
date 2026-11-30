# Techinfigo App (Android)

This is the Techinfigo agency app. Right now it opens the client portal
(`https://www.techinfigo.com/portal`) full-screen, like a real app. Next steps
add phone-call lead capture (detect a finished call → save as a lead by voice).

It is built with **Capacitor** so we can add native Android features (call
detection, contacts, microphone) later — things the old "website shortcut"
app could not do.

## How the app file (APK) is made

You do **not** need any tools on your computer. A free builder on GitHub
(`.github/workflows/build-mobile-app.yml`) builds the installable app file
automatically whenever this folder changes on the `agency-app` branch.

The finished app file appears on the **`mobile-app-build`** branch as
`app-debug.apk`. Download it from GitHub and install it on an Android phone
(allow "install from unknown sources" — it is not from the Play Store).

- App name: **Techinfigo**
- App id: `com.techinfigo.app` (installs separately from the old app, so both
  can sit on the phone during testing)

This is a **test (debug) build** — fine for installing and trying. A signed
release build for wider sharing comes later.
