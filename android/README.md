# Moozik App for Android

Written in Java, for Android 7.0 and newer. It shares its accounts and data with the web version.

## Try it without a Firebase account

You need Android Studio, plus Node.js and Java 21 as for the web version.

1. In the main folder run `npm install`, then `npm run emulators`. Keep that window open.
2. Open Android Studio, choose **Open** and pick this `android` folder. Start a virtual phone.
3. In the `android` folder run:

```
gradlew installDebug -Pdemo
```

On Mac and Linux, type `./gradlew` instead of `gradlew`.

This build only works on a virtual phone, because it connects to the Firebase emulators on your computer.

## Run it with your own Firebase

1. Create a Firebase project by following the [main README](../README.md).
2. In **Project settings > Your apps**, add an **Android app** with the package name `vn.music143`.
3. Download `google-services.json` and put it in `android/app`.
4. Press **Run** in Android Studio.

### To log in with Google

Google only allows logins from apps whose signing key it knows, and every computer has its own key.

1. Turn on **Google** in **Firebase > Authentication**.
2. Run `gradlew signingReport` and copy the SHA-1 line.
3. In **Project settings**, choose the Android app, press **Add fingerprint** and paste it.
4. Download `google-services.json` again and replace the old file.

## Common problems

- **"File google-services.json is missing":** you skipped step 3 above, or forgot `-Pdemo` when trying the app.
- **Windows says a path is too long:** move the project somewhere shorter, such as `D:\moozik`.

## Where the code is

Everything is in `app/src/main/java/vn/music143/`.

- `ui/`: the screens
- `dao/`: writes data to Firebase
- `data/`: reads data and holds the list of sample songs
- `player/`: playback, the queue, playing with the screen off
- `art/`: draws covers and discs from the notes
- `model/`: data types

The sample songs are in `app/src/main/assets/audio`, and their list is in `assets/catalog.json`.
