# Extras you can turn on

The app works without any of these.

## Store music files on Firebase

Until you turn this on, music you add stays on the device that added it. Firebase requires the Blaze plan for this, which needs a payment card.

1. In Firebase press **Upgrade** and choose **Blaze**. Set a budget alert while you are there.
2. Open **Storage** and press **Get started**. Choose `us-central1`, `us-east1` or `us-west1` as the location to get the free allowance. You can't change it later.
3. Fill in `VITE_FIREBASE_STORAGE_BUCKET` in `.env.local`.
4. Run `npx firebase deploy --only storage` to put the security rules online, then `npm run deploy`.
5. For the Android app, change `UPLOAD` in `App.java` to `true` and build it again.

## Add songs for everyone

Turn on Storage first. Only managers can add songs to the shared library.

To make someone a manager, open **Firestore**, create a collection named `admins` and add an empty document whose ID is that person's User UID (you can find it in **Authentication**). After they reload the web app, the plus button in Library shows "Add to the shared library".

Only add music you have the right to share.

## Log in with Facebook

Web version only.

1. Create an app at https://developers.facebook.com.
2. Enter its App ID and App Secret in **Firebase > Authentication > Facebook**. Never put the App Secret in the code.
3. Change `VITE_FACEBOOK` to `true` in `.env.local`.

## Where the data is kept

| What | Where | Who can see it |
|---|---|---|
| Logins | Firebase Authentication | Only the account owner |
| Profile, liked songs, playlists, last position, notifications | Firestore `users/{uid}` | Only the account owner |
| Music people add | Storage `music/{uid}/`, up to 100 songs of 25 MB each | Only the account owner |
| Shared library | Firestore `songs`, Storage `library/` | Anyone signed in can listen |
| Total plays and likes | Firestore `stats` | Anyone signed in |

The owner of the Firebase project can see all of this data in the Firebase console, except passwords.
