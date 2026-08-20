// ===== AUTH GUARD — Shared Authentication Utility =====
//
// This file provides authentication helper functions used
// by both the admin and patient dashboards.
//
// USAGE:
//   <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
//   <script src="supabase-config.js"></script>
//   <script src="auth-guard.js"></script>
//
// Then in your page script:
//   const user = await AuthGuard.getCurrentUser();
//   const profile = await AuthGuard.getUserProfile();
//   await AuthGuard.requireRole('doctor'); // redirects if not doctor
//

const AuthGuard = {

  // -------------------------------------------------------
  // Get the currently logged-in Supabase auth user
  // Returns the user object or null if not logged in
  // -------------------------------------------------------
  async getCurrentUser() {
    const { data: { session }, error } = await window.supabaseClient.auth.getSession();
    if (error || !session) return null;
    return session.user;
  },

  // -------------------------------------------------------
  // Get the profile row from public.profiles for the current user
  // Returns { id, full_name, email, role, phone, ... } or null
  // -------------------------------------------------------
  async getUserProfile() {
    const user = await this.getCurrentUser();
    if (!user) return null;

    const { data, error } = await window.supabaseClient
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    if (error) {
      console.error('[AuthGuard] Error fetching profile:', error.message);
      return null;
    }

    return data;
  },

  // -------------------------------------------------------
  // Require that the user is logged in.
  // If not logged in, redirects to login.html.
  // Returns the user object if logged in.
  // -------------------------------------------------------
  async requireAuth() {
    const user = await this.getCurrentUser();
    if (!user) {
      window.location.href = 'login.html';
      return null;
    }
    return user;
  },

  // -------------------------------------------------------
  // Require that the logged-in user has a specific role.
  // If not logged in or wrong role, redirects appropriately.
  //   role: 'doctor' or 'patient'
  // Returns the profile object if authorized.
  // -------------------------------------------------------
  async requireRole(role) {
    const profile = await this.getUserProfile();

    if (!profile) {
      // Not logged in at all
      window.location.href = 'login.html';
      return null;
    }

    if (profile.role !== role) {
      // Logged in but wrong role — redirect to correct dashboard
      if (profile.role === 'doctor') {
        window.location.href = 'admin-dashboard.html';
      } else {
        window.location.href = 'patient-dashboard.html';
      }
      return null;
    }

    return profile;
  },

  // -------------------------------------------------------
  // Sign out the current user and redirect to login
  // -------------------------------------------------------
  async signOut() {
    await window.supabaseClient.auth.signOut();
    // Also clear legacy localStorage session if it exists
    localStorage.removeItem('siddhitva_session');
    window.location.href = 'login.html';
  },

  // -------------------------------------------------------
  // Listen for auth state changes (login/logout)
  // callback receives (event, session)
  // -------------------------------------------------------
  onAuthStateChange(callback) {
    window.supabaseClient.auth.onAuthStateChange((event, session) => {
      callback(event, session);
    });
  }
};
