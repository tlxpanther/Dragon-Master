# Website accounts and Firebase setup

The site uses Firebase Authentication for ordinary user accounts. Firebase
handles passwords; the website never stores them. Firestore stores account
profiles and the video ID, title, and time when a signed-in user opens a video
link. It does not measure playback on YouTube.

The separate `admin-control.html` page requires a verified sign-in for the
designated admin account. Firestore Security Rules restrict admin operations
to that account. The dashboard can review account requests, pause sign-ups,
revoke access to this website, and review recent sign-ins without requiring
Cloud Functions.

## Initial Firebase setup

1. Create a Firebase project in the
   [Firebase Console](https://console.firebase.google.com/) and register a Web
   app.
2. In **Authentication → Sign-in method**, enable **Email/Password** and
   **Google**. Add the website hosting domain under
   **Authentication → Settings → Authorized domains**.
3. Create a Cloud Firestore database.
4. Set the Web app values in `firebase-config.js` (`apiKey`, `authDomain`,
   `projectId`, and `appId`). These are public client identifiers, not admin
   secrets.
5. Publish the contents of `firestore.rules` in **Firestore Database → Rules**.
   The rules protect pending requests and limit dashboard actions to the
   verified administrator. If the Firebase CLI is installed, deploy them with:

   ```sh
   firebase deploy --only firestore:rules
   ```

6. Serve the website over localhost or HTTPS. Firebase authentication does not
   work from a `file://` URL.

Open `admin-control.html` and sign in to the designated verified account.
The designated admin email is `pasinduj958@gmail.com`; the same address is
checked in `admin-control.js` and enforced by `isAdmin()` in `firestore.rules`.
If you change it, update both places. Google sign-in or a verified
email/password account can be used.

For an email/password admin account, use **Forgot password? Send reset email**
on the admin page and enter the account email. Firebase sends its standard
password-reset email; the page uses a generic confirmation so it does not
reveal whether an address has an account. Google-only accounts do not use a
Firebase password-reset flow.

## Admin controls and limitations

- **Allow sign-ups** toggles whether requests submitted through this website
  are accepted.
  Existing users can continue to sign in while registrations are paused.
- **Account requests** lists new website accounts awaiting approval. Pending
  accounts cannot access profile or watch-history data. Rejecting a request
  blocks site access; it does not delete the Firebase Auth account.
- **Revoke access** blocks the selected user from this website. **Sign out
  all users** asks active website pages to sign out. These controls do not
  revoke Firebase refresh tokens and cannot block access through other apps.
- **Recent sign-ins** shows up to 50 sign-ins recorded by this website with
  user ID, provider, and time. No IP addresses or location are stored.

The free, client-side setup cannot stop someone from creating an unused
Firebase Auth account outside the website while sign-ups are paused. Firestore
rules still prevent accounts without approval from accessing website data.
Server-side blocking of Auth account creation requires additional Firebase
services and may require a paid plan.

Admin access requires the verified designated account. Anyone who controls
that account can use the admin controls.
