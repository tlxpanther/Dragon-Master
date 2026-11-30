# Website accounts and Firebase setup

The site uses Firebase Authentication for ordinary user accounts. Firebase
handles passwords; the website never stores them. Firestore stores account
profiles and the video ID, title, and time when a signed-in user opens a video
link. It does not measure playback on YouTube.

Accounts can be created and used immediately; administrator approval is not
required. The separate `admin-control.html` page requires a verified sign-in
for the designated admin account. Firestore Security Rules restrict dashboard
operations to that account. The dashboard can revoke website access and review
recent sign-ins without requiring Cloud Functions.

## Initial Firebase setup

1. Create a Firebase project in the
   [Firebase Console](https://console.firebase.google.com/) and register a Web
   app.
2. In **Authentication → Sign-in method**, enable **Email/Password** and
   **Google**. Add the website hosting domain under
   **Authentication → Settings → Authorized domains**. For local testing,
   `localhost` is authorized by default; `127.0.0.1` is a different domain and
   must be added explicitly if you use it.
3. Create a Cloud Firestore database. This enables the Cloud Firestore API
   required by the website. For the existing `dragon-master-c8db1` project, if
   the dashboard says the client is offline, enable the API in the
   [Google Cloud API Library](https://console.developers.google.com/apis/api/firestore.googleapis.com/overview?project=dragon-master-c8db1),
   then create the database in the
   [Firebase Console](https://console.firebase.google.com/project/dragon-master-c8db1/firestore).
4. Set the Web app values in `firebase-config.js` (`apiKey`, `authDomain`,
   `projectId`, and `appId`). These are public client identifiers, not admin
   secrets.
5. Publish the contents of `firestore.rules` in **Firestore Database → Rules**.
   The rules allow signed-in users to access their own website data, except
   when their account has explicitly been rejected or revoked. Dashboard
   operations remain limited to the verified administrator. If the Firebase
   CLI is installed, deploy them with:

   ```sh
   firebase deploy --only firestore:rules
   ```

6. Serve the website over localhost or HTTPS. Firebase authentication does not
   work from a `file://` URL. For local testing, open
   `http://localhost:4173` (not `http://127.0.0.1:4173`) unless
   `127.0.0.1` has been added to authorized domains.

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

- Accounts created through the website can sign in and use their accounts
  immediately; no approval request is required. The dashboard's registration
  pause setting cannot prevent Firebase Authentication account creation
  without a server-side blocking service.
- Existing account-request records can still be reviewed. Explicitly rejecting
  or revoking a request blocks that account's website data; it does not delete
  the Firebase Auth account.
- **Revoke access** blocks the selected user from this website. **Sign out
  all users** asks active website pages to sign out. These controls do not
  revoke Firebase refresh tokens and cannot block access through other apps.
- **Recent sign-ins** shows up to 50 sign-ins recorded by this website with
  user ID, provider, and time. Recording starts after Firestore is enabled,
  the database is created, and the rules are published; older sessions are
  not backfilled. No IP addresses or location are stored.

Firebase Authentication account creation works without Firestore. Firestore
must still be enabled and the rules published for saved profiles, watch
history, admin controls, and website-level revocation.

Admin access requires the verified designated account. Anyone who controls
that account can use the admin controls.
