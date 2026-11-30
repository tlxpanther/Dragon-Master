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
import { getFunctions, httpsCallable } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-functions.js';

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
const status = document.querySelector('#admin-status');
const refreshButton = document.querySelector('#refresh-history');
const lockButton = document.querySelector('#lock-admin');
const logoutAllButton = document.querySelector('#logout-all-users');
const logoutUserForm = document.querySelector('#logout-user-form');
const logoutUserIdInput = document.querySelector('#logout-user-id');
const enableRegistrationButton = document.querySelector('#enable-registration');
const disableRegistrationButton = document.querySelector('#disable-registration');
const signInCount = document.querySelector('#sign-in-count');
const registrationStatus = document.querySelector('#registration-status');

let app;
let auth;
let adminControl;

function showStatus(message, state = 'info') {
  status.textContent = message;
  status.dataset.state = state;
}

togglePasswordButton.addEventListener('change', () => {
  passwordInput.type = togglePasswordButton.checked ? 'text' : 'password';
});

async function callAdmin(action, values = {}) {
  const callable = httpsCallable(adminControl, 'adminControl');
  const result = await callable({ action, ...values });
  return result.data;
}

async function loadDashboard() {
  try {
    showStatus('Loading dashboard…');
    const [history, settings] = await Promise.all([
      callAdmin('getHistory'),
      callAdmin('getStatus')
    ]);

    historyBody.replaceChildren();
    if (!history.entries.length) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.colSpan = 4;
      cell.textContent = 'No recent sign-ins have been recorded yet.';
      row.append(cell);
      historyBody.append(row);
    } else {
      history.entries.forEach((entry) => {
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
        timeCell.textContent = entry.signedInAt
          ? new Date(entry.signedInAt).toLocaleString()
          : 'Time unavailable';
        revokeButton.type = 'button';
        revokeButton.className = 'icon-button';
        revokeButton.textContent = 'Sign out';
        revokeButton.disabled = !entry.userId;
        revokeButton.addEventListener('click', () => revokeUser(entry.userId));
        actionCell.append(revokeButton);
        row.append(userCell, methodCell, timeCell, actionCell);
        historyBody.append(row);
      });
    }

    signInCount.textContent = String(history.entries.length);
    registrationStatus.textContent = settings.registrationEnabled ? 'Open' : 'Paused';
    enableRegistrationButton.disabled = settings.registrationEnabled !== false;
    disableRegistrationButton.disabled = settings.registrationEnabled === false;
    showStatus(`Dashboard loaded. Showing ${history.entries.length} recent sign-ins.`, 'success');
  } catch (error) {
    console.error('Unable to load admin dashboard:', error);
    showStatus(`Could not load dashboard: ${error.message}`, 'error');
  }
}

async function revokeUser(userId) {
  if (!userId) return;
  if (!window.confirm(`End all website sessions for this user?\n\n${userId}`)) return;
  try {
    const result = await callAdmin('revokeUserSessions', { uid: userId });
    showStatus(`Revoked ${result.revokedCount} session(s).`, 'success');
  } catch (error) {
    console.error('Unable to revoke user sessions:', error);
    showStatus(`Could not revoke sessions: ${error.message}`, 'error');
  }
}

async function setRegistration(enabled) {
  enableRegistrationButton.disabled = true;
  disableRegistrationButton.disabled = true;
  try {
    const result = await callAdmin('setRegistrationEnabled', { enabled });
    registrationStatus.textContent = result.registrationEnabled ? 'Open' : 'Paused';
    enableRegistrationButton.disabled = result.registrationEnabled === true;
    disableRegistrationButton.disabled = result.registrationEnabled === false;
    showStatus(result.registrationEnabled
      ? 'New account registration is enabled.'
      : 'New account registration is paused.', 'success');
  } catch (error) {
    console.error('Could not change registration setting:', error);
    showStatus(`Could not change registration: ${error.message}`, 'error');
    enableRegistrationButton.disabled = false;
    disableRegistrationButton.disabled = false;
  }
}

if (!firebaseConfigured) {
  signInButton.disabled = true;
  passwordResetButton.disabled = true;
  googleSignInButton.disabled = true;
  showStatus('Firebase is not configured. See FIREBASE_SETUP.md.', 'error');
} else {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  adminControl = getFunctions(app);

  signInForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    signInButton.disabled = true;
    try {
      await signInWithEmailAndPassword(auth, emailInput.value.trim(), passwordInput.value);
      emailInput.value = '';
      passwordInput.value = '';
    } catch (error) {
      console.error('Admin account sign-in failed:', error);
      showStatus(error.code === 'auth/invalid-credential'
        ? 'The email or password is incorrect.'
        : `Could not sign in: ${error.message}`, 'error');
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
      showStatus('Could not send the reset email.', 'error');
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

  signOutButton.addEventListener('click', () => signOut(auth));
  lockButton.addEventListener('click', () => signOut(auth));
  refreshButton.addEventListener('click', loadDashboard);
  enableRegistrationButton.addEventListener('click', () => setRegistration(true));
  disableRegistrationButton.addEventListener('click', () => setRegistration(false));

  logoutAllButton.addEventListener('click', async () => {
    if (!window.confirm('End all website sessions? Users will need to sign in again.')) return;
    logoutAllButton.disabled = true;
    showStatus('Revoking website sessions…');
    try {
      const result = await callAdmin('revokeAllSessions');
      showStatus(`Revoked ${result.revokedCount} session(s).`, 'success');
    } catch (error) {
      console.error('Could not revoke all sessions:', error);
      showStatus(`Could not revoke all sessions: ${error.message}`, 'error');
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
    const isSignedIn = Boolean(user);
    accountSection.hidden = isSignedIn;
    signOutButton.hidden = !isSignedIn;
    panel.hidden = !isSignedIn;

    if (isSignedIn) {
      showStatus('Signed in. Loading admin dashboard…');
      await loadDashboard();
    } else {
      historyBody.replaceChildren();
      signInCount.textContent = '0';
      registrationStatus.textContent = 'Open';
      showStatus('Sign in to the authorized admin account.');
    }
  });
}
