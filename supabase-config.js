// ===== SUPABASE CLIENT CONFIGURATION =====
//
// This file initializes the Supabase client for use across the entire site.
// Every page that needs Supabase should include this script AFTER the Supabase CDN.
//
// USAGE IN HTML:
//   <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
//   <script src="supabase-config.js"></script>
//
// Then in any subsequent script:
//   const { data, error } = await window.supabaseClient.from('table').select('*');
//

const SUPABASE_URL = 'https://gofuimirpczpoiifactz.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdvZnVpbWlycGN6cG9paWZhY3R6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODcyMjEwNTEsImV4cCI6MjEwMjc5NzA1MX0.iT2hUalRkgOvBmVYeEPNhlhuLOVlTWjwH2NdrDDzP24';

window.SUPABASE_URL = SUPABASE_URL;
window.SUPABASE_ANON_KEY = SUPABASE_ANON_KEY;

// Initialize the Supabase client
// This creates a singleton client instance available as window.supabaseClient
window.supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

console.log('[Supabase] Client initialized successfully.');
