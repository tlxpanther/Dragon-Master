import { createSupabaseClient, supabaseConfigured } from './supabase-client.js';

const accountForm = document.querySelector('#account-form');
const accountEmailInput = document.querySelector('#account-email');
const accountPasswordInput = document.querySelector('#account-password');
const accountRememberMe = document.querySelector('#account-remember-me');
const accountSubmit = document.querySelector('#account-submit');
const googleSignInButton = document.querySelector('#account-google');
const accountReset = document.querySelector('#account-reset');
const signOutButton = document.querySelector('#sign-out');
const accountPasswordActions = document.querySelector('#account-password-actions');
const accountCurrentPassword = document.querySelector('#account-current-password');
const accountNewPassword = document.querySelector('#account-new-password');
const accountConfirmPassword = document.querySelector('#account-confirm-password');
const accountChangePassword = document.querySelector('#account-change-password');
const accountEmailReset = document.querySelector('#account-email-reset');
const accountDialogTitle = document.querySelector('#account-dialog-title');
const accountButton = document.querySelector('#open-account-dialog');
const accountButtonPhoto = document.querySelector('#account-button-photo');
const accountButtonName = document.querySelector('#account-button-name');
const accountButtonEmail = document.querySelector('#account-button-email');
const accountMessage = document.querySelector('#account-message');
const accountProfile = document.querySelector('#account-profile');
const accountUser = document.querySelector('#account-user');
const accountProfilePhoto = document.querySelector('#account-profile-photo');
const profilePhotoInput = document.querySelector('#profile-photo-file');
const uploadProfilePhotoButton = document.querySelector('#upload-profile-photo');
const useGooglePhotoButton = document.querySelector('#use-google-photo');
const historyList = document.querySelector('#watch-history');
const watchMessage = document.querySelector('#watch-message');
const fallbackAvatar = new URL('./avatar.png.jpg', import.meta.url).href;
const rememberedAccountEmailKey = 'dragon-master-remembered-account-email';
let supabase;
let currentUser = null;
let displayName = '';

function showAccountMessage(message, state = 'info') {
  accountMessage.textContent = message;
  accountMessage.dataset.state = state;
}

function showWatchMessage(message) {
  watchMessage.textContent = message;
}

function getUserName(user) {
  return displayName ||
    user.user_metadata?.display_name?.trim() ||
    user.user_metadata?.full_name?.trim() ||
    user.email?.split('@')[0] ||
    'Your account';
}

function getGooglePhoto(user) {
  const photo = user.user_metadata?.avatar_url ?? user.user_metadata?.picture;
  if (!photo) return '';
  try {
    const parsedPhotoUrl = new URL(photo);
    return parsedPhotoUrl.protocol === 'https:' ? parsedPhotoUrl.href : '';
  } catch {
    return '';
  }
}

function getStoredProfilePhoto(user) {
  try {
    const storedPhoto = localStorage.getItem(`dragon-master-profile-photo-${user.id}`);
    return storedPhoto?.startsWith('data:image/') ? storedPhoto : '';
  } catch {
    return '';
  }
}

function setAccountPhotos(user) {
  const googlePhoto = getGooglePhoto(user);
  const photo = getStoredProfilePhoto(user) || googlePhoto || fallbackAvatar;
  accountButtonPhoto.src = photo;
  accountProfilePhoto.src = photo;
  useGooglePhotoButton.hidden = !googlePhoto;
}

function addHistoryItem(entry) {
  const item = document.createElement('li');
  const title = document.createElement('span');
  const time = document.createElement('time');
  title.textContent = entry.title;
  time.textContent = entry.created_at ? new Date(entry.created_at).toLocaleString() : 'Just now';
  item.append(title, time);
  historyList.append(item);
}

async function loadHistory(user) {
  historyList.replaceChildren();
  const { data, error } = await supabase
    .from('watch_history')
    .select('video_id, title, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) throw error;
  if (!data.length) {
    const item = document.createElement('li');
    item.textContent = 'Videos you open from this site will appear here.';
    historyList.append(item);
    return;
  }
  data.forEach(addHistoryItem);
}

async function updateAuthState(session) {
  currentUser = session?.user ?? null;
  displayName = '';
  accountProfile.hidden = !currentUser;
  accountForm.hidden = Boolean(currentUser);
  accountDialogTitle.textContent = currentUser ? 'Your account' : 'Sign in';
  historyList.replaceChildren();

  if (!currentUser) {
    accountUser.textContent = '';
    accountButtonName.textContent = 'Sign in';
    accountButtonEmail.textContent = '';
    accountButtonEmail.hidden = true;
    accountButtonPhoto.src = fallbackAvatar;
    accountProfilePhoto.src = fallbackAvatar;
    accountPasswordActions.hidden = true;
    useGooglePhotoButton.hidden = true;
    accountButton.setAttribute('aria-label', 'Sign in');
    return;
  }

  const { data: currentSession, error: sessionError } = await supabase.rpc('is_current_session');
  if (sessionError || currentSession !== true) {
    await supabase.auth.signOut({ scope: 'local' });
    showAccountMessage('This session was signed out by the website administrator. Please sign in again.', 'error');
    return;
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name')
    .eq('id', currentUser.id)
    .maybeSingle();
  displayName = profile?.display_name?.trim() || '';
  const name = getUserName(currentUser);
  const email = currentUser.email || '';
  const providers = currentUser.app_metadata?.providers ?? [];
  accountPasswordActions.hidden = !providers.includes('email');
  accountButtonName.textContent = name;
  accountButtonEmail.textContent = email;
  accountButtonEmail.hidden = !email;
  setAccountPhotos(currentUser);
  accountProfilePhoto.alt = `${name}'s profile photo`;
  accountButton.setAttribute('aria-label', `Account: ${name}${email ? `, ${email}` : ''}`);
  accountUser.textContent = email ? `${name} · ${email}` : name;

  try {
    await loadHistory(currentUser);
  } catch (error) {
    console.error('Unable to load watch history:', error);
    const item = document.createElement('li');
    item.textContent = 'Could not load watch history. Please try again.';
    historyList.append(item);
  }
}

function passwordResetRedirect() {
  return new URL('./update-password.html', import.meta.url).href;
}

if (!supabaseConfigured) {
  accountSubmit.disabled = true;
  accountReset.disabled = true;
  googleSignInButton.disabled = true;
  showAccountMessage('Set up Supabase to enable sign-in and saved history. See SUPABASE_SETUP.md.');
} else {
  try {
    supabase = createSupabaseClient();
    try {
      const rememberedEmail = localStorage.getItem(rememberedAccountEmailKey);
      if (rememberedEmail) accountEmailInput.value = rememberedEmail;
    } catch (error) {
      console.warn('Could not read the remembered account email.', error);
    }

    accountForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      accountSubmit.disabled = true;
      showAccountMessage('Signing in…');
      const email = accountEmailInput.value.trim();
      try {
        supabase.setRememberMe(accountRememberMe.checked);
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password: accountPasswordInput.value
        });
        if (error) throw error;
        try {
          if (accountRememberMe.checked) localStorage.setItem(rememberedAccountEmailKey, email);
          else localStorage.removeItem(rememberedAccountEmailKey);
        } catch (error) {
          console.warn('Could not save the remember-me preference.', error);
        }
        showAccountMessage('Signed in. Your video history is saved to this account.', 'success');
      } catch (error) {
        console.error('Website account sign-in failed:', error);
        const message = /invalid login credentials/i.test(error.message)
          ? 'That email and password combination was not found.'
          : error.message;
        showAccountMessage(`Could not sign in: ${message}`, 'error');
      } finally {
        accountSubmit.disabled = false;
      }
    });

    googleSignInButton.addEventListener('click', async () => {
      googleSignInButton.disabled = true;
      showAccountMessage('Google will ask you to approve sign-in to this website…');
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.href, queryParams: { prompt: 'select_account' } }
      });
      if (error) {
        console.error('Google sign-in failed:', error);
        showAccountMessage(`Google sign-in failed: ${error.message}`, 'error');
        googleSignInButton.disabled = false;
      }
    });

    accountReset.addEventListener('click', async () => {
      const email = accountEmailInput.value.trim();
      if (!email || !accountEmailInput.checkValidity()) {
        showAccountMessage('Enter your email address first, then choose Forgot password.');
        accountEmailInput.focus();
        return;
      }
      accountReset.disabled = true;
      try {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: passwordResetRedirect()
        });
        if (error) throw error;
        showAccountMessage('If an account exists for that email, a password reset link has been sent.');
      } catch (error) {
        console.error('Password reset request failed:', error);
        showAccountMessage('Could not send the reset email. Check your connection and email provider settings.', 'error');
      } finally {
        accountReset.disabled = false;
      }
    });

    signOutButton.addEventListener('click', async () => {
      const { error } = await supabase.auth.signOut();
      if (error) showAccountMessage(`Sign-out failed: ${error.message}`, 'error');
      else showAccountMessage('You have signed out.', 'success');
    });

    uploadProfilePhotoButton.addEventListener('click', () => profilePhotoInput.click());
    profilePhotoInput.addEventListener('change', async () => {
      const [file] = profilePhotoInput.files ?? [];
      profilePhotoInput.value = '';
      if (!file) return;
      if (!currentUser) {
        showAccountMessage('Sign in before uploading a profile photo.', 'error');
        return;
      }
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 1024 * 1024) {
        showAccountMessage('Choose a JPG, PNG, or WebP image smaller than 1 MB.', 'error');
        return;
      }
      try {
        const photoData = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.addEventListener('load', () => resolve(reader.result));
          reader.addEventListener('error', () => reject(reader.error ?? new Error('Could not read this image.')));
          reader.readAsDataURL(file);
        });
        if (typeof photoData !== 'string' || !photoData.startsWith('data:image/')) {
          throw new Error('The selected file is not a supported image.');
        }
        localStorage.setItem(`dragon-master-profile-photo-${currentUser.id}`, photoData);
        accountButtonPhoto.src = photoData;
        accountProfilePhoto.src = photoData;
        showAccountMessage('Profile photo saved in this browser for this account.', 'success');
      } catch (error) {
        console.error('Profile photo could not be saved:', error);
        showAccountMessage(`Could not save your profile photo: ${error.message}`, 'error');
      }
    });

    useGooglePhotoButton.addEventListener('click', () => {
      if (!currentUser) return;
      localStorage.removeItem(`dragon-master-profile-photo-${currentUser.id}`);
      setAccountPhotos(currentUser);
      showAccountMessage('Your Google profile photo is now being used.', 'success');
    });

    accountPasswordActions.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!currentUser) return;
      const currentPassword = accountCurrentPassword.value;
      const newPassword = accountNewPassword.value;
      if (newPassword !== accountConfirmPassword.value) {
        showAccountMessage('The new passwords do not match.', 'error');
        accountConfirmPassword.focus();
        return;
      }
      if (newPassword === currentPassword) {
        showAccountMessage('Choose a new password that is different from your current password.', 'error');
        accountNewPassword.focus();
        return;
      }
      accountChangePassword.disabled = true;
      showAccountMessage('Changing your password…');
      try {
        const { error: verifyError } = await supabase.auth.signInWithPassword({
          email: currentUser.email,
          password: currentPassword
        });
        if (verifyError) throw new Error('Your current password is incorrect.');
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        if (error) throw error;
        accountCurrentPassword.value = '';
        accountNewPassword.value = '';
        accountConfirmPassword.value = '';
        showAccountMessage('Your password has been changed.', 'success');
      } catch (error) {
        console.error('Password change failed:', error);
        showAccountMessage(`Could not change your password: ${error.message}`, 'error');
      } finally {
        accountChangePassword.disabled = false;
      }
    });

    accountEmailReset.addEventListener('click', async () => {
      if (!currentUser?.email) {
        showAccountMessage('This account does not have an email address for a password reset.');
        return;
      }
      accountEmailReset.disabled = true;
      const { error } = await supabase.auth.resetPasswordForEmail(currentUser.email, {
        redirectTo: passwordResetRedirect()
      });
      if (error) showAccountMessage('Could not send the reset email. Check your email provider settings.', 'error');
      else showAccountMessage(`A password reset link was sent to ${currentUser.email}.`, 'success');
      accountEmailReset.disabled = false;
    });

    supabase.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => updateAuthState(session).catch((error) => {
        console.error('Could not update account state:', error);
        showAccountMessage('Could not load account data. Please try again.', 'error');
      }), 0);
    });
  } catch (error) {
    console.error('Supabase initialization failed:', error);
    accountSubmit.disabled = true;
    accountReset.disabled = true;
    googleSignInButton.disabled = true;
    showAccountMessage(`Supabase could not start: ${error.message}`, 'error');
  }
}

document.querySelectorAll('.video-card .thumb').forEach((link) => {
  link.addEventListener('click', async () => {
    const videoId = new URL(link.href).searchParams.get('v');
    if (!videoId) return;
    if (!supabaseConfigured || !supabase) {
      showWatchMessage('Supabase is not configured yet, so watch history cannot be saved.');
      return;
    }
    if (!currentUser) {
      showWatchMessage('Sign in to save the videos you open from this site.');
      return;
    }
    const title = link.closest('.video-card').querySelector('h3')?.textContent?.trim() || 'YouTube video';
    showWatchMessage('Saving this video to your history…');
    const { error } = await supabase.from('watch_history').insert({
      user_id: currentUser.id,
      video_id: videoId,
      title
    });
    if (error) {
      console.error('Unable to save video history:', error);
      showWatchMessage(`Could not save this video: ${error.message}`);
      return;
    }
    showWatchMessage('Video saved to your account history.');
    try {
      await loadHistory(currentUser);
    } catch (error) {
      console.error('Unable to refresh video history:', error);
    }
  });
});
