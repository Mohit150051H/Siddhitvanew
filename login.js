// ===== LOGIN PAGE — Supabase Authentication =====
//
// This file handles user login using Supabase Auth.
//
// HOW IT WORKS:
//   1. User enters email + password
//   2. We call supabase.auth.signInWithPassword()
//   3. On success, we fetch the user's profile from the 'profiles' table
//   4. Based on role → redirect to admin-dashboard.html or patient-dashboard.html
//   5. On failure → show error message
//
// PREREQUISITES:
//   - supabase-config.js must be loaded (provides window.supabaseClient)
//   - Users must be created in Supabase Dashboard → Authentication → Users
//

document.addEventListener('DOMContentLoaded', () => {

  // ==========================================================
  // DOM REFERENCES
  // ==========================================================

  const loginForm = document.getElementById('login-form');
  const emailInput = document.getElementById('login-email');
  const passwordInput = document.getElementById('login-password');
  const passwordToggle = document.getElementById('login-password-toggle');
  const submitBtn = document.getElementById('login-submit-btn');
  const errorDiv = document.getElementById('login-error');
  const errorText = document.getElementById('login-error-text');
  const successDiv = document.getElementById('login-success');
  const successText = document.getElementById('login-success-text');

  const sb = window.supabaseClient;

  // ==========================================================
  // STEP A: PASSWORD VISIBILITY TOGGLE
  // ==========================================================

  passwordToggle.addEventListener('click', () => {
    const isPassword = passwordInput.type === 'password';
    passwordInput.type = isPassword ? 'text' : 'password';

    const eyeOpen = passwordToggle.querySelector('.eye-open');
    const eyeClosed = passwordToggle.querySelector('.eye-closed');
    eyeOpen.style.display = isPassword ? 'none' : 'block';
    eyeClosed.style.display = isPassword ? 'block' : 'none';
  });

  // ==========================================================
  // STEP B: FORM SUBMISSION — SUPABASE LOGIN
  // ==========================================================

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideMessages();

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    // Basic validation
    if (!email) {
      showError('Please enter your email.');
      return;
    }
    if (!password) {
      showError('Please enter your password.');
      return;
    }

    // Show loading state
    submitBtn.classList.add('loading');
    submitBtn.disabled = true;

    try {
      // ---- AUTHENTICATE WITH SUPABASE ----
      const { data: authData, error: authError } = await sb.auth.signInWithPassword({
        email: email,
        password: password
      });

      if (authError) {
        submitBtn.classList.remove('loading');
        submitBtn.disabled = false;
        showError(mapAuthError(authError.message));
        return;
      }

      // ---- FETCH USER PROFILE TO GET ROLE ----
      const { data: profile, error: profileError } = await sb
        .from('profiles')
        .select('*')
        .eq('id', authData.user.id)
        .single();

      if (profileError) {
        submitBtn.classList.remove('loading');
        submitBtn.disabled = false;
        showError('Login successful but could not load your profile. Please contact the clinic.');
        console.error('[Login] Profile fetch error:', profileError.message);
        return;
      }

      // ---- SUCCESS! REDIRECT BASED ON ROLE ----
      submitBtn.classList.remove('loading');
      submitBtn.disabled = false;

      showSuccess(`Welcome back, ${profile.full_name || 'User'}! Redirecting...`);

      // Short delay so user sees the success message
      await delay(1500);

      if (profile.role === 'doctor') {
        window.location.href = 'admin-dashboard.html';
      } else {
        window.location.href = 'patient-dashboard.html';
      }

    } catch (err) {
      submitBtn.classList.remove('loading');
      submitBtn.disabled = false;
      showError('An unexpected error occurred. Please try again.');
      console.error('[Login] Unexpected error:', err);
    }
  });

  // ==========================================================
  // STEP C: CHECK IF ALREADY LOGGED IN
  // ==========================================================

  (async () => {
    const { data: { session } } = await sb.auth.getSession();

    if (session) {
      // User already has an active session — fetch role and redirect
      const { data: profile } = await sb
        .from('profiles')
        .select('full_name, role')
        .eq('id', session.user.id)
        .single();

      if (profile) {
        showSuccess(`You're already logged in as ${profile.full_name}. Redirecting...`);
        setTimeout(() => {
          if (profile.role === 'doctor') {
            window.location.href = 'admin-dashboard.html';
          } else {
            window.location.href = 'patient-dashboard.html';
          }
        }, 1500);
      }
    }
  })();

  // ==========================================================
  // HELPER FUNCTIONS
  // ==========================================================

  function showError(message) {
    errorText.textContent = message;
    errorDiv.classList.add('show');
    successDiv.classList.remove('show');

    // Re-trigger shake animation
    errorDiv.style.animation = 'none';
    void errorDiv.offsetHeight;
    errorDiv.style.animation = '';
  }

  function showSuccess(message) {
    successText.textContent = message;
    successDiv.classList.add('show');
    errorDiv.classList.remove('show');
  }

  function hideMessages() {
    errorDiv.classList.remove('show');
    successDiv.classList.remove('show');
  }

  function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Map Supabase auth error messages to user-friendly text
  function mapAuthError(message) {
    const msg = message.toLowerCase();
    if (msg.includes('invalid login credentials') || msg.includes('invalid_credentials')) {
      return 'Invalid email or password. Please try again.';
    }
    if (msg.includes('email not confirmed')) {
      return 'Your email is not confirmed. Please check your inbox.';
    }
    if (msg.includes('too many requests') || msg.includes('rate limit')) {
      return 'Too many login attempts. Please wait a minute and try again.';
    }
    if (msg.includes('network') || msg.includes('fetch')) {
      return 'Network error. Please check your internet connection.';
    }
    return `Login failed: ${message}`;
  }

});
