# Moozik App - Music Player

Moozik App is a music player for Android and the web. You can find songs, make playlists, like songs and add your own music. Both versions use the same account and data on Firebase.

<img src="docs/moozik-app.png" alt="Moozik App on Android" width="480">

## Tech Stack

### Android:

- **Java**: App code.
- **Material Components**: UI components.
- **Media3 ExoPlayer**: Playing music, also with the screen off.

### Web:

- **ReactJS** and **TypeScript**: UI development.
- **Vite**: Dev server and build.
- **CSS**: Styling.

### Backend:

- **Firebase Authentication**: Log in with email or Google.
- **Cloud Firestore**: Database.
- **Firebase Storage**: Music files (optional).
- **Firebase Hosting**: Deployment.

## Live Demo

[Moozik App - Live Demo](https://music143-2a9bb.web.app)

## How to Run the Project

You need Node.js 22.12+ and Java 21+. For Android you also need Android Studio.

### Web (no Firebase account needed)

1. Clone the repository:

   ```
   git clone https://github.com/hettokenroi/moozik-app.git
   ```

2. Go to the project folder and install the dependencies:

   ```
   cd moozik-app
   npm install
   ```

3. Start the app:

   ```
   npm run local
   ```

4. Open http://localhost:5143 and sign up with any email. The test data is deleted when you stop the app.

### Android (no Firebase account needed)

1. Do steps 1 and 2 above, then start the Firebase emulators and keep the window open:

   ```
   npm run emulators
   ```

2. Open the `android` folder in Android Studio and start a virtual phone.

3. In the `android` folder, install the app:

   ```
   gradlew installDebug -Pdemo
   ```

More details are in [android/README.md](android/README.md).

### With your own Firebase

1. Create a project on [Firebase](https://console.firebase.google.com). Turn on **Authentication** (Email/Password, and Google if you want it) and create a **Firestore Database** in production mode.

2. In **Project settings**, add a **Web app**. Copy `.env.example` to `.env.local` and fill in the values from Firebase.

3. Connect the project and deploy:

   ```
   npx firebase login
   npx firebase use --add
   npm run deploy
   ```

4. Run it on your computer with your own data:

   ```
   npm run dev
   ```

## Project Structure

```
moozik-app/
├── android/          Android app
│   └── app/src/main/java/vn/music143/
│       ├── ui/       screens
│       ├── player/   music player
│       ├── dao/      writes data to Firebase
│       ├── data/     reads data, song list
│       ├── model/
│       └── art/      song covers
├── src/              web app
│   ├── screens/
│   ├── components/
│   ├── data/         song list
│   ├── store.ts      accounts, playlists, likes
│   └── player.ts     music player
├── public/           songs and icons
├── firebase/         security rules
├── scripts/          makes the sample songs, tests the rules
├── docs/
├── .env.example
└── package.json
```

## Additional Notes

- Do not upload `.env.local`, `.firebaserc`, `google-services.json` or signing keys to GitHub.
- Run `npm test` after changing the security rules in `firebase/`.
- Storing music files online and logging in with Facebook are optional. See [docs/extras.md](docs/extras.md).

For any issues or questions, please create an issue.
