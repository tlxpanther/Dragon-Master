import { firebaseConfig, firebaseConfigured } from './firebase-config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const accountSection = document.querySelector('#admin-account-access');
const signInForm = document.querySelector('#admin-signin-form');
const emailInput = document.querySelector('#admin-email');
const passwordInput = document.querySelector('#admin-password');
const togglePasswordButton = document.querySelector('#toggle-admin-password');
const signInButton = document.querySelector('#admin-signin-button');
const passwordResetButton = document.querySelector('#admin-password-reset');
const googleSignInButton = document.querySelector('#admin-google-signin');
const signOutButton = document.querySelector('#admin-signout');
const panel = document.querySelector('#admin-panel');
const historyBody = document.querySelector('#admin-history');
const pendingBody = document.querySelector('#pending-accounts');
const status = document.querySelector('#admin-status');
const refreshButton = document.querySelector('#refresh-history');
const logoutAllButton = document.querySelector('#logout-all-users');
const logoutUserForm = document.querySelector('#logout-user-form');
const logoutUserIdInput = document.querySelector('#logout-user-id');
const enableRegistrationButton = document.querySelector('#enable-registration');
const disableRegistrationButton = document.querySelector('#disable-registration');
const signInCount = document.querySelector('#sign-in-count');
const pendingCount = document.querySelector('#pending-count');
const registrationStatus = document.querySelector('#registration-status');
const adminEmail = 'pasinduj958@gmail.com';

function showStatus(message, state = 'info') {
  status.textContent = message;
  status.dataset.state = state;
}

function showFirestoreSetupLinks() {
  const links = document.createElement('span');
  const enableApi = document.createElement('a');
  const openDatabase = document.createElement('a');
  links.className = 'status-help';
  links.append(document.createTextNode(' Set up Firestore: '));
  enableApi.href = 'https://console.developers.google.com/apis/api/firestore.googleapis.com/overview?project=dragon-master-c8db1';
  enableApi.target = '_blank';
  enableApi.rel = 'noopener noreferrer';
  enableApi.textContent = 'enable the API';
  openDatabase.href = 'https://console.firebase.google.com/project/dragon-master-c8db1/firestore';
  openDatabase.target = '_blank';
  openDatabase.rel = 'noopener noreferrer';
  openDatabase.textContent = 'create/open the database';
  links.append(enableApi, document.createTextNode(' · '), openDatabase);
  status.append(links);
}

function showDashboardLoadError(error) {
  const message = error?.message ?? String(error);
  console.error('Admin dashboard load failed:', error);

  if (error?.code === 'permission-denied') {
    showStatus('Dashboard access was denied. Publish the current Firestore rules and confirm you are signed in with the verified administrator account.', 'error');
    return;
  }

  if (
    error?.code === 'unavailable'
    || error?.code === 'failed-precondition'
    || /client is offline|offline|network|service_disabled/i.test(message)
  ) {
    showStatus('The dashboard cannot reach Cloud Firestore. The Firestore API is currently disabled for this project; enable it and create the Firestore database to continue.', 'error');
    showFirestoreSetupLinks();
    return;
  }

  showStatus(`Could not load dashboard: ${message}`, 'error');
}

function createEmptyRow(body, message, columns) {
  const row = document.createElement('tr');
  const cell = document.createElement('td');
  cell.colSpan = columns;
  cell.textContent = message;
  row.append(cell);
  body.append(row);
}

function isAuthorizedAdmin(user) {
  return user?.email?.toLowerCase() === adminEmail && user.emailVerified;
}

if (!firebaseConfigured) {
  signInButton.disabled = true;
  passwordResetButton.disabled = true;
  googleSignInButton.disabled = true;
  showStatus('Firebase is not configured. See FIREBASE_SETUP.md.', 'error');
} else {
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const settingsRef = doc(db, 'adminControl', 'settings');

  async function getSettings() {
    const snapshot = await getDoc(settingsRef);
    if (!snapshot.exists()) {
      return { registrationEnabled: true, forceSignoutVersion: 0 };
    }
    return {
      ...snapshot.data(),
      registrationEnabled: snapshot.get('registrationEnabled') !== false,
      forceSignoutVersion: snapshot.get('forceSignoutVersion') ?? 0
    };
  }

  async function loadDashboard() {
    showStatus('Loading account requests and recent sign-ins…');
    const [historySnapshot, settings, requestSnapshot] = await Promise.all([
      getDocs(query(collection(db, 'adminSignInHistory'), orderBy('signedInAt', 'desc'), limit(50))),
      getSettings(),
      getDocs(query(
        collection(db, 'adminAccountRequests'),
        where('status', '==', 'pending'),
        limit(100)
      ))
    ]);

    const history = historySnapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
    const requests = requestSnapshot.docs
      .map((entry) => ({ id: entry.id, ...entry.data() }))
      .sort((left, right) => (right.requestedAt?.toMillis() ?? 0) - (left.requestedAt?.toMillis() ?? 0))
      .slice(0, 50);

    historyBody.replaceChildren();
    if (!history.length) {
      createEmptyRow(historyBody, 'No sign-ins have been recorded yet.', 4);
    } else {
      history.forEach((entry) => {
        const row = document.createElement('tr');
        const userCell = document.createElement('td');
        const methodCell = document.createElement('td');
        const timeCell = document.createElement('td');
        const actionCell = document.createElement('td');
        const revokeButton = document.createElement('button');

        userCell.className = 'uid';
        userCell.title = entry.userId ?? '';
        userCell.textContent = entry.userId ?? 'Unknown account';
        methodCell.className = 'method';
        methodCell.textContent = entry.provider ?? 'Firebase Authentication';
        timeCell.textContent = entry.signedInAt?.toDate
          ? entry.signedInAt.toDate().toLocaleString()
          : 'Time unavailable';
        revokeButton.type = 'button';
        revokeButton.className = 'icon-button';
        revokeButton.textContent = 'Revoke access';
        revokeButton.disabled = !entry.userId;
        revokeButton.addEventListener('click', () => revokeUser(entry.userId));
        actionCell.append(revokeButton);
        row.append(userCell, methodCell, timeCell, actionCell);
        historyBody.append(row);
      });
    }

    pendingBody.replaceChildren();
    if (!requests.length) {
      createEmptyRow(pendingBody, 'No account requests are waiting for approval.', 3);
    } else {
      requests.forEach((request) => {
        const row = document.createElement('tr');
        const accountCell = document.createElement('td');
        const requestedCell = document.createElement('td');
        const actionCell = document.createElement('td');
        const actions = document.createElement('div');
        const approveButton = document.createElement('button');
        const rejectButton = document.createElement('button');

        accountCell.textContent = `${request.displayName || 'New account'} · ${request.email || 'Email unavailable'}`;
        accountCell.title = request.id;
        requestedCell.textContent = request.requestedAt?.toDate
          ? request.requestedAt.toDate().toLocaleString()
          : 'Time unavailable';
        actions.className = 'request-actions';
        approveButton.type = 'button';
        approveButton.className = 'icon-button approve-button';
        approveButton.textContent = 'Approve';
        approveButton.addEventListener('click', () => reviewRequest(request.id, 'approved'));
        rejectButton.type = 'button';
        rejectButton.className = 'icon-button reject-button';
        rejectButton.textContent = 'Reject';
        rejectButton.addEventListener('click', () => reviewRequest(request.id, 'rejected'));
        actions.append(approveButton, rejectButton);
        actionCell.append(actions);
        row.append(accountCell, requestedCell, actionCell);
        pendingBody.append(row);
      });
    }

    signInCount.textContent = String(history.length);
    pendingCount.textContent = String(requests.length);
    registrationStatus.textContent = settings.registrationEnabled ? 'Open' : 'Paused';
    enableRegistrationButton.disabled = settings.registrationEnabled === true;
    disableRegistrationButton.disabled = settings.registrationEnabled === false;
    showStatus(`Dashboard loaded. ${requests.length} request(s) awaiting approval.`, 'success');
  }

  async function reviewRequest(userId, decision) {
    if (decision === 'rejected' && !window.confirm('Reject this account request?')) return;
    try {
      await updateDoc(doc(db, 'adminAccountRequests', userId), {
        status: decision,
        reviewedAt: serverTimestamp()
      });
      await loadDashboard();
      showStatus(decision === 'rejected'
        ? 'Account request rejected. The account cannot access website data.'
        : 'Account approved. The user can now access the website.', 'success');
    } catch (error) {
      console.error(`Could not ${decision} account request:`, error);
      showStatus(`Could not ${decision} account request: ${error.message}`, 'error');
    }
  }

  async function revokeUser(userId) {
    if (!userId) return;
    if (!window.confirm(`Revoke website access for this user?\n\n${userId}`)) return;
    try {
      await setDoc(doc(db, 'adminAccountRequests', userId), {
        status: 'revoked',
        reviewedAt: serverTimestamp()
      }, { merge: true });
      showStatus('Website access revoked. Active site pages will sign out when they detect the change.', 'success');
    } catch (error) {
      console.error('Unable to revoke account access:', error);
      showStatus(`Could not revoke access: ${error.message}`, 'error');
    }
  }

  async function setRegistration(enabled) {
    enableRegistrationButton.disabled = true;
    disableRegistrationButton.disabled = true;
    try {
      await setDoc(settingsRef, {
        registrationEnabled: enabled,
        updatedAt: serverTimestamp()
      }, { merge: true });
      await loadDashboard();
      showStatus(enabled
        ? 'New account requests are enabled.'
        : 'New account requests are paused.', 'success');
    } catch (error) {
      console.error('Could not change registration setting:', error);
      showStatus(`Could not change registration: ${error.message}`, 'error');
    } finally {
      enableRegistrationButton.disabled = false;
      disableRegistrationButton.disabled = false;
    }
  }

  togglePasswordButton.addEventListener('change', () => {
    passwordInput.type = togglePasswordButton.checked ? 'text' : 'password';
  });

  signInForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    signInButton.disabled = true;
    try {
      await signInWithEmailAndPassword(auth, emailInput.value.trim(), passwordInput.value);
      passwordInput.value = '';
    } catch (error) {
      console.error('Admin account sign-in failed:', error);
      const messages = {
        'auth/invalid-credential': 'The email or password is incorrect.',
        'auth/unauthorized-domain': 'This website address is not authorized in Firebase. Use localhost or add this domain under Firebase Authentication → Settings → Authorized domains.',
        'auth/network-request-failed': 'Could not reach Firebase Authentication. Check your internet connection and try again.'
      };
      showStatus(messages[error.code] ?? `Could not sign in: ${error.message}`, 'error');
    } finally {
      signInButton.disabled = false;
    }
  });

  passwordResetButton.addEventListener('click', async () => {
    const email = emailInput.value.trim();
    if (!email || !emailInput.checkValidity()) {
      emailInput.focus();
      showStatus('Enter a valid email address first.');
      return;
    }
    passwordResetButton.disabled = true;
    try {
      await sendPasswordResetEmail(auth, email);
      showStatus('If an account matches that address, password-reset instructions have been sent.', 'success');
    } catch (error) {
      console.error('Admin password reset failed:', error);
      showStatus('Could not send the reset email. Check the email provider settings.', 'error');
    } finally {
      passwordResetButton.disabled = false;
    }
  });

  googleSignInButton.addEventListener('click', async () => {
    googleSignInButton.disabled = true;
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (error) {
      console.error('Google admin sign-in failed:', error);
      showStatus(`Could not sign in with Google: ${error.message}`, 'error');
    } finally {
      googleSignInButton.disabled = false;
    }
  });

  async function signOutAdmin() {
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Could not sign out admin:', error);
      showStatus(`Could not sign out: ${error.message}`, 'error');
    }
  }

  signOutButton.addEventListener('click', signOutAdmin);
  refreshButton.addEventListener('click', async () => {
    try {
      await loadDashboard();
    } catch (error) {
      showDashboardLoadError(error);
    }
  });
  enableRegistrationButton.addEventListener('click', () => setRegistration(true));
  disableRegistrationButton.addEventListener('click', () => setRegistration(false));

  logoutAllButton.addEventListener('click', async () => {
    if (!window.confirm('Sign out all users from the Dragon Master website?')) return;
    logoutAllButton.disabled = true;
    showStatus('Sending sign-out request to active website pages…');
    try {
      const settings = await getSettings();
      await setDoc(settingsRef, {
        registrationEnabled: settings.registrationEnabled,
        forceSignoutVersion: (settings.forceSignoutVersion ?? 0) + 1,
        updatedAt: serverTimestamp()
      }, { merge: true });
      showStatus('Active website pages will sign out when they detect the change.', 'success');
    } catch (error) {
      console.error('Could not request sign-out for all users:', error);
      showStatus(`Could not sign out all users: ${error.message}`, 'error');
    } finally {
      logoutAllButton.disabled = false;
    }
  });

  logoutUserForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const userId = logoutUserIdInput.value.trim();
    if (!userId) return;
    await revokeUser(userId);
    logoutUserIdInput.value = '';
  });

  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      accountSection.hidden = false;
      panel.hidden = true;
      signOutButton.hidden = true;
      historyBody.replaceChildren();
      pendingBody.replaceChildren();
      signInCount.textContent = '0';
      pendingCount.textContent = '0';
      registrationStatus.textContent = 'Open';
      showStatus('Sign in to the authorized Firebase admin account.');
      return;
    }

    if (user.email?.toLowerCase() !== adminEmail || !user.emailVerified) {
      accountSection.hidden = false;
      panel.hidden = true;
      signOutButton.hidden = false;
      showStatus('This account is not authorized to use admin controls. You can sign out or switch accounts.', 'error');
      return;
    }

    accountSection.hidden = true;
    panel.hidden = false;
    signOutButton.hidden = false;
    try {
      await loadDashboard();
    } catch (error) {
      showDashboardLoadError(error);
    }
  });
}
