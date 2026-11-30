# Website accounts and Firebase setup

This website uses Firebase Authentication with email and password for its own
accounts. Visitors create a separate account for this website; they do not need
a Google account. Firebase securely handles passwords, and the website never
stores them. Cloud Firestore stores the account name and email, plus the YouTube
video ID, title, and time a signed-in user clicked a video link. It does not
measure playback time on YouTube.

1. Create a Firebase project at [Firebase Console](https://console.firebase.google.com/).
2. Register a Web app in the project and copy its Firebase web configuration.
3. In **Authentication → Sign-in method**, enable **Email/Password** and
   **Google**. Add the website's hosting domain under
   **Authentication → Settings → Authorized domains**.
4. Create a Cloud Firestore database.
5. Replace the four `YOUR_FIREBASE_...` values in `firebase-config.js` with the
   Web app's `apiKey`, `authDomain`, `projectId`, and `appId`. These web app
   settings are public identifiers, not private keys.
6. Publish the contents of `firestore.rules` in **Firestore Database → Rules**.
   The rules restrict each account to reading and writing only its own profile
   and watch history.
7. Serve the site over localhost or HTTPS. Firebase authentication will not work
   when opening the HTML directly using a `file://` URL.

Visitors can create their website account on `create-account.html` with a name,
any email address, and password. Firebase Authentication securely handles the
password. The profile and watch history are written to Firestore after the user
signs in. Users can request a password-reset link from the sign-in popup.

The sign-in popup also offers Google sign-in. Google displays its own approval
screen before sharing the account's basic profile with this website. The
account button uses that Google profile photo when available. An uploaded photo
is saved only in the current browser, per signed-in account; it does not sync to
other devices.
