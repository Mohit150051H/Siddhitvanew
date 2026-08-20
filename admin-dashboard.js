// ===== ADMIN DASHBOARD — Supabase CRUD Logic =====

document.addEventListener('DOMContentLoaded', async () => {

  const sb = window.supabaseClient;
  // Create a secondary client for patient auth creation (doesn't persist session to avoid logging admin out)
  const adminAuthClient = supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });
  let currentProfile = null;

  // ===== AUTH GUARD =====
  currentProfile = await AuthGuard.requireRole('doctor');
  if (!currentProfile) return; // redirected

  // Display admin name
  document.getElementById('admin-name').textContent = currentProfile.full_name || 'Doctor';
  document.getElementById('topbar-avatar').textContent = getInitials(currentProfile.full_name);

  // Display date
  document.getElementById('topbar-date').textContent = new Date().toLocaleDateString('en-IN', {
    weekday: 'long', year: 'numeric', month: 'short', day: 'numeric'
  });

  // ===== SIDEBAR NAVIGATION =====
  const sidebarLinks = document.querySelectorAll('.sidebar-link[data-section]');
  const sections = document.querySelectorAll('.admin-section');

  sidebarLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const sectionId = link.getAttribute('data-section');
      switchSection(sectionId);
      closeSidebar();
    });
  });

  function switchSection(sectionId) {
    sidebarLinks.forEach(l => l.classList.remove('active'));
    sections.forEach(s => s.classList.remove('active'));

    const activeLink = document.querySelector(`[data-section="${sectionId}"]`);
    const activeSection = document.getElementById(`section-${sectionId}`);
    if (activeLink) activeLink.classList.add('active');
    if (activeSection) activeSection.classList.add('active');

    // Update title
    const titles = {
      overview: 'Overview', patients: 'Patients', appointments: 'Appointments',
      services: 'Services', testimonials: 'Testimonials', billing: 'Billing', schedule: 'Schedule'
    };
    document.getElementById('page-title').textContent = titles[sectionId] || sectionId;
  }

  // View all buttons
  document.querySelectorAll('[data-goto]').forEach(btn => {
    btn.addEventListener('click', () => switchSection(btn.getAttribute('data-goto')));
  });

  // ===== MOBILE SIDEBAR =====
  const sidebar = document.getElementById('sidebar');
  const sidebarToggle = document.getElementById('sidebar-toggle');
  const sidebarOverlay = document.getElementById('sidebar-overlay');

  sidebarToggle.addEventListener('click', () => {
    sidebar.classList.toggle('open');
    sidebarOverlay.classList.toggle('show');
  });
  sidebarOverlay.addEventListener('click', closeSidebar);
  function closeSidebar() {
    sidebar.classList.remove('open');
    sidebarOverlay.classList.remove('show');
  }

  // ===== LOGOUT =====
  document.getElementById('btn-logout').addEventListener('click', (e) => {
    e.preventDefault();
    AuthGuard.signOut();
  });

  // ===== MODAL =====
  const modalOverlay = document.getElementById('modal-overlay');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const modalClose = document.getElementById('modal-close');

  function openModal(title, bodyHTML) {
    modalTitle.textContent = title;
    modalBody.innerHTML = bodyHTML;
    modalOverlay.classList.add('show');
  }
  function closeModal() {
    modalOverlay.classList.remove('show');
  }
  modalClose.addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
  });

  // ===== TOAST =====
  const toastEl = document.getElementById('admin-toast');
  const toastMsg = document.getElementById('admin-toast-msg');
  let toastTimer;
  function showToast(msg) {
    toastMsg.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 3500);
  }

  // ===== LOAD ALL DATA =====
  // Run concurrently so one failure doesn't block the rest or the event listeners below
  loadOverview();
  loadPatients();
  loadAppointments();
  loadServices();
  loadTestimonials();
  loadBilling();
  loadSchedule();

  // ========================================================
  // OVERVIEW
  // ========================================================
  async function loadOverview() {
    try {
      // Total patients
      const { count: patientCount } = await sb.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'patient');
      document.getElementById('stat-patients').textContent = patientCount || 0;

      // Today's appointments
      const today = new Date().toISOString().split('T')[0];
      const { count: todayCount } = await sb.from('appointments').select('*', { count: 'exact', head: true }).eq('appointment_date', today);
      document.getElementById('stat-today-appts').textContent = todayCount || 0;

      // Pending
      const { count: pendingCount } = await sb.from('appointments').select('*', { count: 'exact', head: true }).eq('status', 'pending');
      document.getElementById('stat-pending').textContent = pendingCount || 0;

      // Revenue
      const { data: bills } = await sb.from('billing').select('amount, status').eq('status', 'paid');
      const totalRevenue = (bills || []).reduce((sum, b) => sum + parseFloat(b.amount), 0);
      document.getElementById('stat-revenue').textContent = '₹' + totalRevenue.toLocaleString('en-IN');

      // Recent appointments
      const { data: recentAppts } = await sb
        .from('appointments')
        .select('*, profiles:patient_id(full_name)')
        .order('created_at', { ascending: false })
        .limit(5);

      const tbody = document.getElementById('tbody-recent-appts');
      if (!recentAppts || recentAppts.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="table-empty">No appointments yet</td></tr>';
      } else {
        tbody.innerHTML = recentAppts.map(a => `
          <tr>
            <td>${a.profiles?.full_name || a.guest_name || 'Guest'}</td>
            <td>${a.service_name || '—'}</td>
            <td>${formatDate(a.appointment_date)}</td>
            <td><span class="badge badge-${a.status}">${a.status}</span></td>
            <td>${getApptActions(a)}</td>
          </tr>
        `).join('');
        attachApptActions(tbody);
      }
    } catch (err) {
      console.error('[Overview]', err);
    }
  }

  // ========================================================
  // PATIENTS
  // ========================================================
  let allPatientsData = [];

  async function loadPatients() {
    try {
      const { data: patients } = await sb.from('profiles').select('*').eq('role', 'patient').order('created_at', { ascending: false });
      allPatientsData = patients || [];
      const tbody = document.getElementById('tbody-patients');

      if (!patients || patients.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="table-empty">No patients found</td></tr>';
      } else {
        tbody.innerHTML = patients.map(p => `
          <tr>
            <td>
              <strong>${p.full_name || '—'}</strong><br>
              <small style="color:var(--text-secondary)">${p.occupation || '—'}</small>
            </td>
            <td>
              ${p.email ? `<div><small>${p.email}</small></div>` : ''}
              ${p.phone ? `<div><small>${p.phone}</small></div>` : '—'}
            </td>
            <td>${p.age || '—'} Y / ${p.gender ? p.gender.charAt(0).toUpperCase() + p.gender.slice(1) : '—'}</td>
            <td>${formatDate(p.created_at)}</td>
            <td style="white-space: nowrap;">
              <button class="btn-action btn-action-complete" data-view-patient="${p.id}">View</button>
              <button class="btn-action btn-action-edit" data-edit-patient="${p.id}">Edit</button>
              <button class="btn-action" style="background:#6366f1; color:white;" data-sessions-patient="${p.id}" data-name="${p.full_name}" data-planned="${p.total_sessions_planned || 0}">Sessions</button>
            </td>
          </tr>
        `).join('');

        // View/Edit Event Listeners
        tbody.querySelectorAll('[data-view-patient], [data-edit-patient]').forEach(btn => {
          btn.addEventListener('click', (e) => {
            const isEdit = e.target.hasAttribute('data-edit-patient');
            const id = isEdit ? e.target.getAttribute('data-edit-patient') : e.target.getAttribute('data-view-patient');
            const patient = allPatientsData.find(x => x.id === id);
            if (patient) openPatientModal(patient, !isEdit);
          });
        });

        // Sessions Event Listeners
        tbody.querySelectorAll('[data-sessions-patient]').forEach(btn => {
          btn.addEventListener('click', (e) => {
            const id = e.target.getAttribute('data-sessions-patient');
            const name = e.target.getAttribute('data-name');
            const planned = e.target.getAttribute('data-planned');
            openSessionsModal(id, name, planned);
          });
        });
      }
    } catch (err) {
      console.error('[Patients]', err);
    }
  }

  document.getElementById('btn-add-patient').addEventListener('click', () => openPatientModal());

  // ========================================================
  // SESSION SUMMARIES LOGIC
  // ========================================================
  let currentSessionPatientId = null;
  const sessionsOverlay = document.getElementById('modal-sessions-overlay');
  const sessionFormOverlay = document.getElementById('modal-session-form-overlay');
  const plannedOverlay = document.getElementById('modal-planned-sessions-overlay');
  
  // Close Modals
  document.getElementById('modal-sessions-close').addEventListener('click', () => sessionsOverlay.classList.remove('show'));
  document.getElementById('modal-session-form-close').addEventListener('click', () => sessionFormOverlay.classList.remove('show'));
  document.getElementById('modal-planned-sessions-close').addEventListener('click', () => plannedOverlay.classList.remove('show'));
  
  async function openSessionsModal(patientId, patientName, plannedSessions) {
    currentSessionPatientId = patientId;
    document.getElementById('modal-sessions-title').textContent = `Sessions: ${patientName || 'Unknown'}`;
    document.getElementById('sessions-planned-display').textContent = plannedSessions;
    sessionsOverlay.classList.add('show');
    loadPatientSessions(patientId);
  }

  async function loadPatientSessions(patientId) {
    const tbody = document.getElementById('tbody-sessions-list');
    tbody.innerHTML = '<tr><td colspan="4">Loading...</td></tr>';
    try {
      const { data, error } = await sb.from('session_summaries')
        .select('*')
        .eq('patient_id', patientId)
        .order('session_number', { ascending: false });
        
      if (error) throw error;
      
      if (!data || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="table-empty">No sessions recorded yet</td></tr>';
      } else {
        tbody.innerHTML = data.map(s => `
          <tr>
            <td>Session ${s.session_number}</td>
            <td>${formatDate(s.session_date)}</td>
            <td>${s.pain_score_before != null ? s.pain_score_before : '-'} / ${s.pain_score_after != null ? s.pain_score_after : '-'}</td>
            <td>
              <button class="btn-action" style="background:#14b8a6; color:white;" onclick="editSession('${s.id}')">Edit</button>
              <button class="btn-action" style="background:#e0f2fe; color:#0284c7; border:none;" onclick="printAdminSessionSummary('${s.id}')">Print</button>
            </td>
          </tr>
        `).join('');
        // Store for editing
        window.currentSessionsData = data;
      }
    } catch (err) {
      console.error(err);
      tbody.innerHTML = '<tr><td colspan="4" class="table-empty" style="color:red">Failed to load</td></tr>';
    }
  }

  window.printAdminSessionSummary = function(sessionId) {
    const session = window.currentSessionsData.find(s => s.id === sessionId);
    if (!session) return;
    
    // We get patient name from the modal title (or we could fetch it)
    const titleText = document.getElementById('modal-sessions-title').textContent;
    const patientName = titleText.replace('Sessions: ', '');

    document.getElementById('print-ss-patient').textContent = patientName || 'N/A';
    document.getElementById('print-ss-number').textContent = session.session_number || 'N/A';
    document.getElementById('print-ss-date').textContent = formatDate(session.session_date);
    document.getElementById('print-ss-time-dur').textContent = `${session.session_time || '--:--'} (${session.duration_mins || 45} mins)`;
    
    document.getElementById('print-ss-pain-before').textContent = session.pain_score_before != null ? session.pain_score_before + '/10' : 'N/A';
    document.getElementById('print-ss-pain-after').textContent = session.pain_score_after != null ? session.pain_score_after + '/10' : 'N/A';
    
    document.getElementById('print-ss-symptoms').textContent = session.symptoms || 'None recorded';
    document.getElementById('print-ss-observations').textContent = session.observation_notes || 'None recorded';
    
    const modTbody = document.getElementById('print-ss-modalities-body');
    if (session.electrotherapy && session.electrotherapy.length > 0) {
      modTbody.innerHTML = session.electrotherapy.map(m => `
        <tr>
          <td>${m.modality || ''}</td>
          <td>${m.duration || ''}</td>
          <td>${m.intensity || ''}</td>
          <td>${m.notes || ''}</td>
        </tr>
      `).join('');
    } else {
      modTbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:#64748b;">No modalities used</td></tr>';
    }
    
    document.getElementById('print-ss-manual-therapy').textContent = session.manual_therapy_notes || 'None recorded';
    document.getElementById('print-ss-precautions').textContent = session.precautions || 'None recorded';
    document.getElementById('print-ss-frequency').textContent = session.recommended_frequency || 'N/A';
    document.getElementById('print-ss-next-visit').textContent = formatDate(session.next_visit_date);

    // Hide invoice, show session
    const invoiceTemplate = document.getElementById('print-template');
    const sessionTemplate = document.getElementById('print-session-template');
    if (invoiceTemplate) invoiceTemplate.style.display = 'none';
    if (sessionTemplate) sessionTemplate.style.display = 'block';
    
    // Set explicit print mode for CSS
    document.body.setAttribute('data-print-mode', 'session');
    
    window.print();
    
    // Restore
    setTimeout(() => {
      if (invoiceTemplate) invoiceTemplate.style.display = '';
      if (sessionTemplate) sessionTemplate.style.display = '';
      document.body.removeAttribute('data-print-mode');
    }, 500);
  };

  // Edit Planned Sessions
  document.getElementById('btn-edit-planned-sessions').addEventListener('click', () => {
    const currentVal = document.getElementById('sessions-planned-display').textContent;
    document.getElementById('input-planned-sessions').value = currentVal === '0' ? '' : currentVal;
    plannedOverlay.classList.add('show');
  });

  document.getElementById('form-planned-sessions').addEventListener('submit', async (e) => {
    e.preventDefault();
    const planned = parseInt(document.getElementById('input-planned-sessions').value) || null;
    try {
      const { error } = await sb.from('profiles').update({ total_sessions_planned: planned }).eq('id', currentSessionPatientId);
      if (error) throw error;
      document.getElementById('sessions-planned-display').textContent = planned || 0;
      showToast('Planned sessions updated');
      plannedOverlay.classList.remove('show');
      loadPatients(); // Refresh main table underlying data
    } catch(err) {
      showToast('Error: ' + err.message);
    }
  });

  // Modality Dynamic Inputs
  const modalitiesContainer = document.getElementById('modalities-container');
  function addModalityRow(data = { modality: '', duration: '', intensity: '', notes: '' }) {
    const row = document.createElement('div');
    row.style.cssText = "display:flex; gap:10px; align-items:center; background:#fff; padding:10px; border:1px solid #e2e8f0; border-radius:4px;";
    row.innerHTML = `
      <div style="flex:2"><input type="text" placeholder="Modality (e.g. TENS)" value="${data.modality}" class="modality-name" style="margin:0"></div>
      <div style="flex:1"><input type="text" placeholder="Duration" value="${data.duration}" class="modality-duration" style="margin:0"></div>
      <div style="flex:1"><input type="text" placeholder="Intensity" value="${data.intensity}" class="modality-intensity" style="margin:0"></div>
      <div style="flex:2"><input type="text" placeholder="Notes" value="${data.notes}" class="modality-notes" style="margin:0"></div>
      <button type="button" class="btn-action" style="background:#ef4444; color:white; margin:0;" onclick="this.parentElement.remove()">X</button>
    `;
    modalitiesContainer.appendChild(row);
  }
  document.getElementById('btn-add-modality').addEventListener('click', () => addModalityRow());

  // Add/Edit Session Form
  document.getElementById('btn-add-session').addEventListener('click', async () => {
    document.getElementById('form-session-summary').reset();
    document.getElementById('session-summary-id').value = '';
    modalitiesContainer.innerHTML = '';
    
    // Auto increment session number based on existing
    let nextNum = 1;
    if (window.currentSessionsData && window.currentSessionsData.length > 0) {
      nextNum = Math.max(...window.currentSessionsData.map(s => s.session_number)) + 1;
    }
    document.getElementById('session-num').value = nextNum;
    document.getElementById('session-date').value = new Date().toISOString().split('T')[0];
    
    sessionFormOverlay.classList.add('show');
  });

  window.editSession = function(sessionId) {
    const session = window.currentSessionsData.find(s => s.id === sessionId);
    if (!session) return;
    
    document.getElementById('form-session-summary').reset();
    document.getElementById('session-summary-id').value = session.id;
    document.getElementById('session-num').value = session.session_number;
    document.getElementById('session-date').value = session.session_date;
    document.getElementById('session-time').value = session.session_time;
    document.getElementById('session-duration').value = session.duration_mins;
    document.getElementById('session-pain-before').value = session.pain_score_before !== null ? session.pain_score_before : '';
    document.getElementById('session-pain-after').value = session.pain_score_after !== null ? session.pain_score_after : '';
    document.getElementById('session-symptoms').value = session.symptoms || '';
    document.getElementById('session-observations').value = session.observation_notes || '';
    document.getElementById('session-manual-therapy').value = session.manual_therapy_notes || '';
    document.getElementById('session-precautions').value = session.precautions || '';
    document.getElementById('session-next-visit').value = session.next_visit_date || '';
    document.getElementById('session-frequency').value = session.recommended_frequency || '';
    
    modalitiesContainer.innerHTML = '';
    if (session.electrotherapy && Array.isArray(session.electrotherapy)) {
      session.electrotherapy.forEach(mod => addModalityRow(mod));
    }
    
    sessionFormOverlay.classList.add('show');
  };

  document.getElementById('form-session-summary').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    // Gather modalities
    const electrotherapy = [];
    modalitiesContainer.querySelectorAll('div[style*="display:flex"]').forEach(row => {
      const modality = row.querySelector('.modality-name').value;
      if (modality.trim()) {
        electrotherapy.push({
          modality: modality,
          duration: row.querySelector('.modality-duration').value,
          intensity: row.querySelector('.modality-intensity').value,
          notes: row.querySelector('.modality-notes').value
        });
      }
    });

    const payload = {
      patient_id: currentSessionPatientId,
      session_number: parseInt(document.getElementById('session-num').value),
      session_date: document.getElementById('session-date').value,
      session_time: document.getElementById('session-time').value,
      duration_mins: parseInt(document.getElementById('session-duration').value) || 45,
      pain_score_before: document.getElementById('session-pain-before').value ? parseInt(document.getElementById('session-pain-before').value) : null,
      pain_score_after: document.getElementById('session-pain-after').value ? parseInt(document.getElementById('session-pain-after').value) : null,
      symptoms: document.getElementById('session-symptoms').value,
      observation_notes: document.getElementById('session-observations').value,
      electrotherapy: electrotherapy,
      manual_therapy_notes: document.getElementById('session-manual-therapy').value,
      precautions: document.getElementById('session-precautions').value,
      next_visit_date: document.getElementById('session-next-visit').value || null,
      recommended_frequency: document.getElementById('session-frequency').value,
    };

    const sessionId = document.getElementById('session-summary-id').value;
    
    try {
      let error;
      if (sessionId) {
        ({ error } = await sb.from('session_summaries').update(payload).eq('id', sessionId));
      } else {
        // Find doctor_id (the logged in admin)
        const { data: userData } = await sb.auth.getUser();
        if(userData?.user) payload.doctor_id = userData.user.id;
        
        ({ error } = await sb.from('session_summaries').insert(payload));
      }
      
      if (error) throw error;
      showToast('Session summary saved successfully!');
      sessionFormOverlay.classList.remove('show');
      loadPatientSessions(currentSessionPatientId);
    } catch(err) {
      showToast('Error: ' + err.message);
    }
  });


  function openPatientModal(p = null, readOnly = false) {
    const isEdit = !!p;
    
    // Parse JSONB fields
    const emergency = p?.emergency_contact || {};
    const med = p?.medical_info || {};

    const roAttr = readOnly ? 'readonly disabled' : '';

    openModal(readOnly ? 'View Patient Profile' : (isEdit ? 'Edit Patient' : 'Add New Patient'), `
      <form id="form-patient">
        <h4 style="margin-bottom:10px; border-bottom:1px solid var(--border); padding-bottom:5px; color:var(--accent);">1. Patient Information</h4>
        <div class="modal-form-row">
          <div class="modal-form-group">
            <label>Full Name</label>
            <input type="text" id="pat-name" value="${p?.full_name || ''}" required ${roAttr} />
          </div>
          <div class="modal-form-group">
            <label>Age</label>
            <input type="number" id="pat-age" value="${p?.age || ''}" ${roAttr} />
          </div>
        </div>
        <div class="modal-form-row">
          <div class="modal-form-group">
            <label>Gender</label>
            <select id="pat-gender" ${roAttr}>
              <option value="">Select...</option>
              <option value="male" ${p?.gender === 'male' ? 'selected' : ''}>Male</option>
              <option value="female" ${p?.gender === 'female' ? 'selected' : ''}>Female</option>
              <option value="other" ${p?.gender === 'other' ? 'selected' : ''}>Other</option>
            </select>
          </div>
          <div class="modal-form-group">
            <label>Mobile Number</label>
            <input type="text" id="pat-phone" value="${p?.phone || ''}" ${roAttr} />
          </div>
        </div>
        <div class="modal-form-row">
          <div class="modal-form-group">
            <label>Email ID (Required for login)</label>
            <input type="email" id="pat-email" value="${p?.email || ''}" ${roAttr} />
          </div>
          <div class="modal-form-group">
            <label>Occupation</label>
            <input type="text" id="pat-occ" value="${p?.occupation || ''}" ${roAttr} />
          </div>
        </div>
        <div class="modal-form-group">
          <label>Address</label>
          <input type="text" id="pat-address" value="${p?.address || ''}" ${roAttr} />
        </div>

        ${(!isEdit && !readOnly) ? `
        <h4 style="margin:20px 0 10px; border-bottom:1px solid var(--border); padding-bottom:5px; color:var(--accent);">Account Credentials</h4>
        <div class="modal-form-group" style="background:#f8fafc; padding:15px; border-radius:8px; border:1px solid var(--border);">
          <label style="display:flex; align-items:center; gap:8px; font-size:0.9rem; margin-bottom:10px; text-transform:none;">
            <input type="checkbox" id="pat-create-login" style="width:auto; margin:0;" checked>
            Create login account for this patient
          </label>
          <div id="pat-login-fields">
            <div class="modal-form-group">
              <label>Temporary Password</label>
              <input type="text" id="pat-password" placeholder="e.g. Password123!" />
            </div>
          </div>
        </div>
        ` : ''}

        <h4 style="margin:20px 0 10px; border-bottom:1px solid var(--border); padding-bottom:5px; color:var(--accent);">2. Emergency Contact</h4>
        <div class="modal-form-row">
          <div class="modal-form-group">
            <label>Name</label>
            <input type="text" id="pat-em-name" value="${emergency.name || ''}" ${roAttr} />
          </div>
          <div class="modal-form-group">
            <label>Relationship</label>
            <input type="text" id="pat-em-rel" value="${emergency.relationship || ''}" ${roAttr} />
          </div>
        </div>
        <div class="modal-form-group">
          <label>Contact Number</label>
          <input type="text" id="pat-em-phone" value="${emergency.phone || ''}" ${roAttr} />
        </div>

        <h4 style="margin:20px 0 10px; border-bottom:1px solid var(--border); padding-bottom:5px; color:var(--accent);">3. Medical Information</h4>
        <div class="modal-form-group">
          <label>Chief Complaint / Reason for Visit</label>
          <textarea id="pat-med-complaint" rows="2" ${roAttr}>${med.chief_complaint || ''}</textarea>
        </div>
        <div class="modal-form-group">
          <label>Date of Injury / Onset of Pain</label>
          <input type="text" id="pat-med-injury" value="${med.injury_date || ''}" ${roAttr} />
        </div>
        <div class="modal-form-group">
          <label>Current Symptoms</label>
          <textarea id="pat-med-symptoms" rows="2" ${roAttr}>${med.symptoms || ''}</textarea>
        </div>
        <div class="modal-form-row">
          <div class="modal-form-group">
            <label>Previous Medical History</label>
            <textarea id="pat-med-history" rows="2" ${roAttr}>${med.history || ''}</textarea>
          </div>
          <div class="modal-form-group">
            <label>Previous Surgeries</label>
            <textarea id="pat-med-surgeries" rows="2" ${roAttr}>${med.surgeries || ''}</textarea>
          </div>
        </div>
        <div class="modal-form-row">
          <div class="modal-form-group">
            <label>Current Medications</label>
            <textarea id="pat-med-meds" rows="2" ${roAttr}>${med.medications || ''}</textarea>
          </div>
          <div class="modal-form-group">
            <label>Allergies</label>
            <textarea id="pat-med-allergies" rows="2" ${roAttr}>${med.allergies || ''}</textarea>
          </div>
        </div>
        <div class="modal-form-group">
          <label>Chronic Conditions</label>
          <input type="text" id="pat-med-chronic" placeholder="e.g. Diabetes, Hypertension, Asthma" value="${med.chronic_conditions || ''}" ${roAttr} />
        </div>

        <h4 style="margin:20px 0 10px; border-bottom:1px solid var(--border); padding-bottom:5px; color:var(--accent);">4. Referral Information</h4>
        <div class="modal-form-group">
          <label>Referred By</label>
          <input type="text" id="pat-referral" placeholder="Doctor, Friend, Self, Social Media, etc." value="${p?.referral_source || ''}" ${roAttr} />
        </div>

        ${!readOnly ? `<button type="submit" class="btn-admin modal-form-submit">${isEdit ? 'Update Patient' : 'Save Patient'}</button>` : ''}
      </form>
    `);

    if (!readOnly) {
      // Toggle password field visibility based on checkbox
      const createLoginCb = document.getElementById('pat-create-login');
      const loginFields = document.getElementById('pat-login-fields');
      if (createLoginCb && loginFields) {
        createLoginCb.addEventListener('change', (e) => {
          loginFields.style.display = e.target.checked ? 'block' : 'none';
        });
      }

      document.getElementById('form-patient').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const createLogin = createLoginCb ? createLoginCb.checked : false;
        const emailVal = document.getElementById('pat-email').value;
        const passVal = document.getElementById('pat-password')?.value;

        if (createLogin && (!emailVal || !passVal)) {
          showToast('Email and Password are required to create a login account.');
          return;
        }

        // Construct the update/insert payload
        const payload = {
          full_name: document.getElementById('pat-name').value,
          age: parseInt(document.getElementById('pat-age').value) || null,
          gender: document.getElementById('pat-gender').value,
          phone: document.getElementById('pat-phone').value,
          email: emailVal,
          occupation: document.getElementById('pat-occ').value,
          address: document.getElementById('pat-address').value,
          role: 'patient',
          referral_source: document.getElementById('pat-referral').value,
          emergency_contact: {
            name: document.getElementById('pat-em-name').value,
            relationship: document.getElementById('pat-em-rel').value,
            phone: document.getElementById('pat-em-phone').value
          },
          medical_info: {
            chief_complaint: document.getElementById('pat-med-complaint').value,
            injury_date: document.getElementById('pat-med-injury').value,
            symptoms: document.getElementById('pat-med-symptoms').value,
            history: document.getElementById('pat-med-history').value,
            surgeries: document.getElementById('pat-med-surgeries').value,
            medications: document.getElementById('pat-med-meds').value,
            allergies: document.getElementById('pat-med-allergies').value,
            chronic_conditions: document.getElementById('pat-med-chronic').value
          }
        };

        let error;
        if (isEdit) {
          ({ error } = await sb.from('profiles').update(payload).eq('id', p.id));
        } else {
          if (createLogin) {
            
            showToast('Creating auth account...');
            const { data: authData, error: authErr } = await adminAuthClient.auth.signUp({
              email: emailVal,
              password: passVal,
            });

            if (authErr) {
              showToast('Error creating account: ' + authErr.message);
              return;
            }

            // The Supabase handle_new_user trigger automatically creates the profiles row.
            // We need to wait a brief moment for the trigger to finish, then UPDATE that row.
            showToast('Saving patient details...');
            await new Promise(r => setTimeout(r, 1500));
            
            payload.id = authData.user.id; // ensure we target the newly created auth user
            ({ error } = await sb.from('profiles').update(payload).eq('id', authData.user.id));
            
          } else {
            // New offline patient — generate a UUID for the primary key
            payload.id = crypto.randomUUID();
            ({ error } = await sb.from('profiles').insert(payload));
          }
        }

        if (error) {
          showToast('Error: ' + error.message);
        } else {
          showToast(isEdit ? 'Patient updated!' : 'Patient saved successfully!');
          closeModal();
          loadPatients();
          loadOverview();
        }
      });
    }
  }

  // ========================================================
  // APPOINTMENTS
  // ========================================================
  async function loadAppointments(statusFilter) {
    try {
      let query = sb.from('appointments').select('*, profiles:patient_id(full_name)').order('appointment_date', { ascending: false });
      if (statusFilter) query = query.eq('status', statusFilter);

      const { data: appts } = await query;
      const tbody = document.getElementById('tbody-appointments');

      if (!appts || appts.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="table-empty">No appointments found</td></tr>';
      } else {
        tbody.innerHTML = appts.map(a => `
          <tr>
            <td>${a.profiles?.full_name || a.guest_name || 'Guest'}</td>
            <td>${a.service_name || '—'}</td>
            <td>${formatDate(a.appointment_date)}</td>
            <td>${a.time_slot || '—'}</td>
            <td>${(a.notes || '—').substring(0, 50)}</td>
            <td><span class="badge badge-${a.status}">${a.status}</span></td>
            <td>${getApptActions(a)}</td>
          </tr>
        `).join('');
        attachApptActions(tbody);
      }
    } catch (err) {
      console.error('[Appointments]', err);
    }
  }

  // Appointment status filter
  document.getElementById('filter-appt-status').addEventListener('change', (e) => {
    loadAppointments(e.target.value || undefined);
  });

  function getApptActions(a) {
    let html = '';
    if (a.status === 'pending') {
      html += `<button class="btn-action btn-action-confirm" data-id="${a.id}" data-action="confirm">Confirm</button>`;
      html += `<button class="btn-action btn-action-cancel" data-id="${a.id}" data-action="cancel">Cancel</button>`;
    }
    if (a.status === 'confirmed') {
      html += `<button class="btn-action btn-action-complete" data-id="${a.id}" data-action="complete">Complete</button>`;
      html += `<button class="btn-action btn-action-cancel" data-id="${a.id}" data-action="cancel">Cancel</button>`;
    }
    return html;
  }

  function attachApptActions(container) {
    container.querySelectorAll('.btn-action[data-action]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const action = btn.getAttribute('data-action');
        const statusMap = { confirm: 'confirmed', complete: 'completed', cancel: 'cancelled' };
        const newStatus = statusMap[action];

        const { error } = await sb.from('appointments').update({ status: newStatus }).eq('id', id);
        if (error) {
          showToast('Error: ' + error.message);
        } else {
          showToast(`Appointment ${newStatus}!`);
          await loadAppointments();
          await loadOverview();
        }
      });
    });
  }

  // ========================================================
  // BOOK APPOINTMENT (ADMIN)
  // ========================================================
  const modalBookApptOverlay = document.getElementById('modal-book-appt-overlay');
  const slotsContainer = document.getElementById('book-appt-slots-container');
  
  function createTimeSlotHTML(date = '', time = '') {
    const row = document.createElement('div');
    row.className = 'appt-slot-row';
    row.style.display = 'flex';
    row.style.gap = '10px';
    row.style.alignItems = 'flex-end';
    
    row.innerHTML = `
      <div style="flex:1;">
        <label style="font-size:12px; color:#64748b; margin-bottom:4px; display:block;">Date</label>
        <input type="date" class="slot-date" value="${date}" required style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:4px; font-family:inherit;">
      </div>
      <div style="flex:1;">
        <label style="font-size:12px; color:#64748b; margin-bottom:4px; display:block;">Time</label>
        <select class="slot-time" style="width:100%; padding:8px; border:1px solid #cbd5e1; border-radius:4px; font-family:inherit;">
          <option value="">Any time</option>
          <option value="09:00" ${time === '09:00' ? 'selected' : ''}>9:00 AM</option>
          <option value="09:30" ${time === '09:30' ? 'selected' : ''}>9:30 AM</option>
          <option value="10:00" ${time === '10:00' ? 'selected' : ''}>10:00 AM</option>
          <option value="10:30" ${time === '10:30' ? 'selected' : ''}>10:30 AM</option>
          <option value="11:00" ${time === '11:00' ? 'selected' : ''}>11:00 AM</option>
          <option value="11:30" ${time === '11:30' ? 'selected' : ''}>11:30 AM</option>
          <option value="12:00" ${time === '12:00' ? 'selected' : ''}>12:00 PM</option>
          <option value="14:00" ${time === '14:00' ? 'selected' : ''}>2:00 PM</option>
          <option value="14:30" ${time === '14:30' ? 'selected' : ''}>2:30 PM</option>
          <option value="15:00" ${time === '15:00' ? 'selected' : ''}>3:00 PM</option>
          <option value="15:30" ${time === '15:30' ? 'selected' : ''}>3:30 PM</option>
          <option value="16:00" ${time === '16:00' ? 'selected' : ''}>4:00 PM</option>
          <option value="16:30" ${time === '16:30' ? 'selected' : ''}>4:30 PM</option>
          <option value="17:00" ${time === '17:00' ? 'selected' : ''}>5:00 PM</option>
          <option value="17:30" ${time === '17:30' ? 'selected' : ''}>5:30 PM</option>
          <option value="18:00" ${time === '18:00' ? 'selected' : ''}>6:00 PM</option>
          <option value="18:30" ${time === '18:30' ? 'selected' : ''}>6:30 PM</option>
          <option value="19:00" ${time === '19:00' ? 'selected' : ''}>7:00 PM</option>
          <option value="19:30" ${time === '19:30' ? 'selected' : ''}>7:30 PM</option>
        </select>
      </div>
      <button type="button" class="btn-remove-slot" style="background:#ef4444; color:white; border:none; padding:8px 12px; border-radius:4px; cursor:pointer;" title="Remove Slot">&times;</button>
    `;
    
    row.querySelector('.btn-remove-slot').addEventListener('click', () => {
      if (slotsContainer.children.length > 1) {
        row.remove();
      } else {
        showToast('You must have at least one appointment slot.');
      }
    });
    
    return row;
  }

  document.getElementById('btn-add-appt-slot').addEventListener('click', () => {
    slotsContainer.appendChild(createTimeSlotHTML(new Date().toISOString().split('T')[0], ''));
  });

  document.getElementById('modal-book-appt-close').addEventListener('click', () => {
    modalBookApptOverlay.classList.remove('show');
  });

  document.getElementById('btn-admin-book-appt').addEventListener('click', async () => {
    document.getElementById('form-book-appt').reset();
    slotsContainer.innerHTML = '';
    slotsContainer.appendChild(createTimeSlotHTML(new Date().toISOString().split('T')[0], ''));
    
    // Fetch patients
    try {
      const { data: patients, error: pError } = await sb.from('profiles').select('id, full_name').eq('role', 'patient').order('full_name');
      const patientSelect = document.getElementById('book-appt-patient');
      if (patients) {
        patientSelect.innerHTML = '<option value="">Select patient...</option>' + patients.map(p => `<option value="${p.id}">${p.full_name || 'Unknown'}</option>`).join('');
      }
    } catch (e) {
      console.error(e);
    }
    
    // Fetch services
    try {
      const { data: services, error: sError } = await sb.from('services').select('id, name').eq('is_active', true).order('sort_order');
      const serviceSelect = document.getElementById('book-appt-service');
      if (services) {
        serviceSelect.innerHTML = '<option value="">Select service...</option>' + services.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
      }
    } catch (e) {
      console.error(e);
    }

    modalBookApptOverlay.classList.add('show');
  });

  document.getElementById('form-book-appt').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const originalText = btn.textContent;
    btn.textContent = 'Booking...';
    btn.disabled = true;

    const patientId = document.getElementById('book-appt-patient').value;
    const serviceSelect = document.getElementById('book-appt-service');
    const serviceId = serviceSelect.value;
    const serviceName = serviceSelect.options[serviceSelect.selectedIndex].text;
    const notes = document.getElementById('book-appt-notes').value;

    const slotRows = Array.from(slotsContainer.querySelectorAll('.appt-slot-row'));
    const inserts = [];

    try {
      const { data: userData } = await sb.auth.getUser();
      const doctorId = userData?.user?.id || null;

      slotRows.forEach(row => {
        const date = row.querySelector('.slot-date').value;
        const time = row.querySelector('.slot-time').value;
        inserts.push({
          patient_id: patientId,
          doctor_id: doctorId,
          service_id: serviceId,
          service_name: serviceName,
          appointment_date: date,
          time_slot: time,
          notes: notes,
          status: 'confirmed'
        });
      });

      const { error } = await sb.from('appointments').insert(inserts);

      if (error) throw error;

      showToast(`Successfully booked ${inserts.length} appointment(s)!`);
      modalBookApptOverlay.classList.remove('show');
      await loadAppointments();
      await loadOverview();
    } catch (err) {
      console.error(err);
      showToast('Error booking appointment: ' + err.message);
    } finally {
      btn.textContent = originalText;
      btn.disabled = false;
    }
  });

  // ========================================================
  // SERVICES
  // ========================================================
  async function loadServices() {
    try {
      const { data: services } = await sb.from('services').select('*').order('sort_order');
      const tbody = document.getElementById('tbody-services');

      if (!services || services.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="table-empty">No services found</td></tr>';
      } else {
        tbody.innerHTML = services.map(s => `
          <tr>
            <td><strong>${s.name}</strong></td>
            <td>${(s.description || '').substring(0, 60)}...</td>
            <td><span class="badge badge-${s.is_active ? 'active' : 'inactive'}">${s.is_active ? 'Active' : 'Inactive'}</span></td>
            <td>
              <button class="btn-action btn-action-edit" data-edit-service="${s.id}">Edit</button>
              <button class="btn-action btn-action-toggle" data-toggle-service="${s.id}" data-active="${s.is_active}">${s.is_active ? 'Deactivate' : 'Activate'}</button>
            </td>
          </tr>
        `).join('');

        // Toggle service
        tbody.querySelectorAll('[data-toggle-service]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const id = btn.getAttribute('data-toggle-service');
            const current = btn.getAttribute('data-active') === 'true';
            await sb.from('services').update({ is_active: !current }).eq('id', id);
            showToast(`Service ${current ? 'deactivated' : 'activated'}!`);
            loadServices();
          });
        });

        // Edit service
        tbody.querySelectorAll('[data-edit-service]').forEach(btn => {
          btn.addEventListener('click', () => {
            const svc = services.find(s => s.id === btn.getAttribute('data-edit-service'));
            if (svc) openServiceModal(svc);
          });
        });
      }
    } catch (err) {
      console.error('[Services]', err);
    }
  }

  document.getElementById('btn-add-service').addEventListener('click', () => openServiceModal());

  function openServiceModal(service = null) {
    const isEdit = !!service;
    openModal(isEdit ? 'Edit Service' : 'Add Service', `
      <form id="form-service">
        <div class="modal-form-group">
          <label>Service Name</label>
          <input type="text" id="svc-name" value="${service?.name || ''}" required />
        </div>
        <div class="modal-form-group">
          <label>Description</label>
          <textarea id="svc-desc" rows="3">${service?.description || ''}</textarea>
        </div>
        <div class="modal-form-row">
          <div class="modal-form-group">
            <label>Sort Order</label>
            <input type="number" id="svc-order" value="${service?.sort_order || 0}" />
          </div>
          <div class="modal-form-group">
            <label>Icon Name</label>
            <input type="text" id="svc-icon" value="${service?.icon_name || 'default'}" />
          </div>
        </div>
        <button type="submit" class="btn-admin modal-form-submit">${isEdit ? 'Update' : 'Add'} Service</button>
      </form>
    `);

    document.getElementById('form-service').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        name: document.getElementById('svc-name').value,
        description: document.getElementById('svc-desc').value,
        sort_order: parseInt(document.getElementById('svc-order').value) || 0,
        icon_name: document.getElementById('svc-icon').value || 'default'
      };

      let error;
      if (isEdit) {
        ({ error } = await sb.from('services').update(payload).eq('id', service.id));
      } else {
        ({ error } = await sb.from('services').insert(payload));
      }

      if (error) {
        showToast('Error: ' + error.message);
      } else {
        showToast(`Service ${isEdit ? 'updated' : 'added'}!`);
        closeModal();
        loadServices();
      }
    });
  }

  // ========================================================
  // TESTIMONIALS
  // ========================================================
  async function loadTestimonials() {
    try {
      const { data: testimonials } = await sb.from('testimonials').select('*').order('created_at', { ascending: false });
      const tbody = document.getElementById('tbody-testimonials');

      if (!testimonials || testimonials.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="table-empty">No testimonials found</td></tr>';
      } else {
        tbody.innerHTML = testimonials.map(t => `
          <tr>
            <td><strong>${t.patient_name}</strong></td>
            <td>${t.treatment_type || '—'}</td>
            <td>${'⭐'.repeat(t.rating)}</td>
            <td><span class="badge badge-${t.is_published ? 'active' : 'inactive'}">${t.is_published ? 'Published' : 'Draft'}</span></td>
            <td>
              <button class="btn-action btn-action-edit" data-edit-test="${t.id}">Edit</button>
              <button class="btn-action btn-action-toggle" data-toggle-test="${t.id}" data-pub="${t.is_published}">${t.is_published ? 'Unpublish' : 'Publish'}</button>
              <button class="btn-action btn-action-delete" data-delete-test="${t.id}">Delete</button>
            </td>
          </tr>
        `).join('');

        // Toggle publish
        tbody.querySelectorAll('[data-toggle-test]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const id = btn.getAttribute('data-toggle-test');
            const current = btn.getAttribute('data-pub') === 'true';
            await sb.from('testimonials').update({ is_published: !current }).eq('id', id);
            showToast(current ? 'Testimonial unpublished' : 'Testimonial published!');
            loadTestimonials();
          });
        });

        // Delete
        tbody.querySelectorAll('[data-delete-test]').forEach(btn => {
          btn.addEventListener('click', async () => {
            if (!confirm('Delete this testimonial?')) return;
            await sb.from('testimonials').delete().eq('id', btn.getAttribute('data-delete-test'));
            showToast('Testimonial deleted');
            loadTestimonials();
          });
        });

        // Edit
        tbody.querySelectorAll('[data-edit-test]').forEach(btn => {
          btn.addEventListener('click', () => {
            const t = testimonials.find(x => x.id === btn.getAttribute('data-edit-test'));
            if (t) openTestimonialModal(t);
          });
        });
      }
    } catch (err) {
      console.error('[Testimonials]', err);
    }
  }

  document.getElementById('btn-add-testimonial').addEventListener('click', () => openTestimonialModal());

  function openTestimonialModal(t = null) {
    const isEdit = !!t;
    openModal(isEdit ? 'Edit Testimonial' : 'Add Testimonial', `
      <form id="form-testimonial">
        <div class="modal-form-row">
          <div class="modal-form-group">
            <label>Patient Name</label>
            <input type="text" id="test-name" value="${t?.patient_name || ''}" required />
          </div>
          <div class="modal-form-group">
            <label>Initials</label>
            <input type="text" id="test-initials" value="${t?.patient_initials || ''}" maxlength="3" />
          </div>
        </div>
        <div class="modal-form-row">
          <div class="modal-form-group">
            <label>Treatment Type</label>
            <input type="text" id="test-treatment" value="${t?.treatment_type || ''}" />
          </div>
          <div class="modal-form-group">
            <label>Rating (1-5)</label>
            <input type="number" id="test-rating" min="1" max="5" value="${t?.rating || 5}" />
          </div>
        </div>
        <div class="modal-form-group">
          <label>Testimonial Text</label>
          <textarea id="test-text" rows="4" required>${t?.text || ''}</textarea>
        </div>
        <button type="submit" class="btn-admin modal-form-submit">${isEdit ? 'Update' : 'Add'} Testimonial</button>
      </form>
    `);

    document.getElementById('form-testimonial').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('test-name').value;
      const payload = {
        patient_name: name,
        patient_initials: document.getElementById('test-initials').value || getInitials(name),
        treatment_type: document.getElementById('test-treatment').value,
        rating: parseInt(document.getElementById('test-rating').value) || 5,
        text: document.getElementById('test-text').value
      };

      let error;
      if (isEdit) {
        ({ error } = await sb.from('testimonials').update(payload).eq('id', t.id));
      } else {
        ({ error } = await sb.from('testimonials').insert(payload));
      }

      if (error) {
        showToast('Error: ' + error.message);
      } else {
        showToast(`Testimonial ${isEdit ? 'updated' : 'added'}!`);
        closeModal();
        loadTestimonials();
      }
    });
  }

  // ========================================================
  // BILLING
  // ========================================================
  async function loadBilling() {
    try {
      const { data: bills } = await sb.from('billing').select('*, profiles:patient_id(full_name, uhid, age, gender, phone)').order('bill_date', { ascending: false });
      const tbody = document.getElementById('tbody-billing');

      if (!bills || bills.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="table-empty">No billing records</td></tr>';
      } else {
        tbody.innerHTML = bills.map(b => `
          <tr>
            <td>
              <strong>${b.profiles?.full_name || b.guest_name || '—'}</strong><br>
              <small style="color:var(--text-secondary)">${b.invoice_no || 'Draft'}</small>
            </td>
            <td>${b.diagnosis || b.description || '—'}</td>
            <td><strong>₹${parseFloat(b.amount).toLocaleString('en-IN')}</strong></td>
            <td>${formatDate(b.bill_date)}</td>
            <td>${b.payment_method || '—'}</td>
            <td><span class="badge badge-${b.status}">${b.status}</span></td>
            <td>
              <button class="btn-action btn-action-complete" data-print-bill="${b.id}" style="color:var(--success)">Print PDF</button>
              <button class="btn-action btn-action-edit" data-edit-bill="${b.id}">Edit</button>
              ${b.status !== 'paid' ? `<button class="btn-action btn-action-confirm" data-pay-bill="${b.id}">Mark Paid</button>` : ''}
            </td>
          </tr>
        `).join('');

        // Print PDF
        tbody.querySelectorAll('[data-print-bill]').forEach(btn => {
          btn.addEventListener('click', () => {
            const b = bills.find(x => x.id === btn.getAttribute('data-print-bill'));
            if (b) generateInvoicePDF(b);
          });
        });

        // Mark paid
        tbody.querySelectorAll('[data-pay-bill]').forEach(btn => {
          btn.addEventListener('click', async () => {
            await sb.from('billing').update({ status: 'paid' }).eq('id', btn.getAttribute('data-pay-bill'));
            showToast('Marked as paid!');
            loadBilling();
            loadOverview();
          });
        });

        // Edit
        tbody.querySelectorAll('[data-edit-bill]').forEach(btn => {
          btn.addEventListener('click', () => {
            const b = bills.find(x => x.id === btn.getAttribute('data-edit-bill'));
            if (b) openBillModal(b);
          });
        });
      }
    } catch (err) {
      console.error('[Billing]', err);
    }
  }

  document.getElementById('btn-add-bill').addEventListener('click', () => openBillModal());

  async function openBillModal(bill = null) {
    try {
      const isEdit = !!bill;
      const items = Array.isArray(bill?.items) && bill.items.length > 0 ? bill.items : [{ desc: '', sac: '9993', amt: 0 }];

      // Get patient list for dropdown
      const { data: patients, error: patientsError } = await sb.from('profiles').select('id, full_name, age, gender').eq('role', 'patient');
      if (patientsError) throw patientsError;

      const patientOptions = (patients || []).map(p =>
        `<option value="${p.id}" data-age="${p.age || ''}" data-gender="${p.gender || ''}" ${bill?.patient_id === p.id ? 'selected' : ''}>${p.full_name}</option>`
      ).join('');

      openModal(isEdit ? 'Edit Bill' : 'Add Bill', `
      <form id="form-bill">
        <div class="modal-form-row">
          <div class="modal-form-group">
            <label>Patient</label>
            <select id="bill-patient" style="margin-bottom: 8px;">
              <option value="">-- Custom / Guest Patient --</option>
              ${patientOptions}
            </select>
            <input type="text" id="bill-guest-name" value="${bill?.guest_name || ''}" placeholder="Or type patient name here" />
          </div>
          <div class="modal-form-group">
            <label>Age & Gender (Auto-filled)</label>
            <input type="text" id="bill-age-gender" readonly placeholder="Select patient first" />
          </div>
        </div>

        <div class="modal-form-row">
          <div class="modal-form-group">
            <label>Diagnosis</label>
            <input type="text" id="bill-diagnosis" value="${bill?.diagnosis || ''}" placeholder="e.g. Tibial plateau fracture" />
          </div>
          <div class="modal-form-group">
            <label>Treatment Period</label>
            <input type="text" id="bill-period" value="${bill?.treatment_period || ''}" placeholder="e.g. 22-May to 22-Jun" />
          </div>
        </div>

        <div class="modal-form-group">
          <label>Services</label>
          <div id="bill-items-container" class="bill-items-container">
            <!-- Items injected by JS -->
          </div>
          <button type="button" class="btn-add-item" id="btn-add-bill-service">+ Add Another Service</button>
        </div>

        <div class="modal-form-row" style="margin-top:20px;">
          <div class="modal-form-group">
            <label>Total Amount (₹)</label>
            <input type="number" id="bill-amount" step="0.01" value="${bill?.amount || '0'}" readonly style="background:#eef2ff; font-weight:bold; color:var(--info);"/>
          </div>
          <div class="modal-form-group">
            <label>Date</label>
            <input type="date" id="bill-date" value="${bill?.bill_date || new Date().toISOString().split('T')[0]}" required />
          </div>
        </div>

        <div class="modal-form-row">
          <div class="modal-form-group">
            <label>Payment Method</label>
            <select id="bill-method">
              <option value="">Select...</option>
              <option value="cash" ${bill?.payment_method === 'cash' ? 'selected' : ''}>Cash</option>
              <option value="upi" ${bill?.payment_method === 'upi' ? 'selected' : ''}>UPI / Digital Wallet</option>
              <option value="card" ${bill?.payment_method === 'card' ? 'selected' : ''}>Card</option>
              <option value="online" ${bill?.payment_method === 'online' ? 'selected' : ''}>Online Bank Transfer</option>
            </select>
          </div>
          <div class="modal-form-group">
            <label>Status</label>
            <select id="bill-status">
              <option value="unpaid" ${bill?.status === 'unpaid' ? 'selected' : ''}>Unpaid</option>
              <option value="paid" ${bill?.status === 'paid' ? 'selected' : ''}>Paid / Settled</option>
            </select>
          </div>
        </div>
        <button type="submit" class="btn-admin modal-form-submit">${isEdit ? 'Update & Generate' : 'Generate'} Bill</button>
      </form>
    `);

    // Dynamic auto-fill for patient Age/Gender
    const patientSelect = document.getElementById('bill-patient');
    const ageGenderInput = document.getElementById('bill-age-gender');
    
    function updatePatientDetails() {
      const selectedOption = patientSelect.options[patientSelect.selectedIndex];
      if (selectedOption && selectedOption.value) {
        const age = selectedOption.getAttribute('data-age') || 'N/A';
        const gender = selectedOption.getAttribute('data-gender') || 'N/A';
        ageGenderInput.value = `${age} Y / ${gender.charAt(0).toUpperCase() + gender.slice(1)}`;
      } else {
        ageGenderInput.value = '';
      }
    }
    patientSelect.addEventListener('change', updatePatientDetails);
    updatePatientDetails(); // run once on load

    // Dynamic Services Logic
    const itemsContainer = document.getElementById('bill-items-container');
    const totalInput = document.getElementById('bill-amount');
    
    let currentItems = [...items];

    function renderItems() {
      itemsContainer.innerHTML = '';
      let total = 0;
      currentItems.forEach((item, index) => {
        total += parseFloat(item.amt) || 0;
        const row = document.createElement('div');
        row.className = 'bill-item-row';
        row.innerHTML = `
          <input type="text" placeholder="Description of Service" class="item-desc" value="${item.desc}" data-idx="${index}">
          <input type="text" placeholder="SAC Code" class="item-sac" value="${item.sac}" data-idx="${index}">
          <input type="number" placeholder="Amount" class="item-amt" value="${item.amt}" step="0.01" data-idx="${index}">
          <button type="button" class="btn-remove-item" data-idx="${index}">X</button>
        `;
        itemsContainer.appendChild(row);
      });
      totalInput.value = total.toFixed(2);
      attachItemListeners();
    }

    function attachItemListeners() {
      document.querySelectorAll('.item-desc').forEach(el => el.addEventListener('input', e => {
        currentItems[e.target.dataset.idx].desc = e.target.value;
      }));
      document.querySelectorAll('.item-sac').forEach(el => el.addEventListener('input', e => {
        currentItems[e.target.dataset.idx].sac = e.target.value;
      }));
      document.querySelectorAll('.item-amt').forEach(el => el.addEventListener('input', e => {
        currentItems[e.target.dataset.idx].amt = parseFloat(e.target.value) || 0;
        let total = 0;
        currentItems.forEach(item => total += parseFloat(item.amt) || 0);
        totalInput.value = total.toFixed(2);
      }));
      document.querySelectorAll('.btn-remove-item').forEach(el => el.addEventListener('click', e => {
        if (currentItems.length === 1) return alert('At least one service is required.');
        currentItems.splice(e.target.dataset.idx, 1);
        renderItems();
      }));
    }

    document.getElementById('btn-add-bill-service').addEventListener('click', () => {
      currentItems.push({ desc: '', sac: '9993', amt: 0 });
      renderItems();
    });

    renderItems();

    document.getElementById('form-bill').addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const patientSelectValue = document.getElementById('bill-patient').value;
      const guestNameValue = document.getElementById('bill-guest-name').value;
      
      if (!patientSelectValue && !guestNameValue.trim()) {
        showToast("Please select a patient or enter a custom name.");
        return;
      }
      
      const payload = {
        patient_id: patientSelectValue || null,
        guest_name: guestNameValue || null,
        amount: parseFloat(document.getElementById('bill-amount').value),
        bill_date: document.getElementById('bill-date').value,
        diagnosis: document.getElementById('bill-diagnosis').value,
        treatment_period: document.getElementById('bill-period').value,
        payment_method: document.getElementById('bill-method').value,
        status: document.getElementById('bill-status').value,
        items: currentItems,
        description: currentItems.map(i => i.desc).join(', ')
      };

      let error, returnedBill;
      if (isEdit) {
        const res = await sb.from('billing').update(payload).eq('id', bill.id).select('*, profiles:patient_id(full_name, uhid, age, gender, phone)').single();
        error = res.error;
        returnedBill = res.data;
      } else {
        const res = await sb.from('billing').insert(payload).select('*, profiles:patient_id(full_name, uhid, age, gender, phone)').single();
        error = res.error;
        returnedBill = res.data;
      }

      // Legacy fallback
      if (error && error.message && error.message.includes('Could not find')) {
        delete payload.diagnosis;
        delete payload.treatment_period;
        delete payload.items;
        
        const res2 = isEdit
          ? await sb.from('billing').update(payload).eq('id', bill.id).select('*, profiles:patient_id(full_name, uhid, age, gender, phone)').single()
          : await sb.from('billing').insert(payload).select('*, profiles:patient_id(full_name, uhid, age, gender, phone)').single();
        
        error = res2.error;
        returnedBill = res2.data;
        if (!error && returnedBill) {
          returnedBill.diagnosis = document.getElementById('bill-diagnosis').value;
          returnedBill.treatment_period = document.getElementById('bill-period').value;
          returnedBill.items = currentItems;
          console.warn('Saved in legacy schema mode.');
        }
      }

      if (error) {
        showToast('Error: ' + error.message);
      } else {
        showToast(`Bill ${isEdit ? 'updated' : 'generated'}!`);
        closeModal();
        await loadBilling();
        await loadOverview();
        
        if (returnedBill) {
           // Inject guest_name for PDF generator if present
           if (payload.guest_name && !returnedBill.profiles) returnedBill.profiles = {};
           if (payload.guest_name) returnedBill.profiles.full_name = payload.guest_name;
        }

        // Ask if they want to print immediately
        if (confirm('Bill saved! Do you want to print the invoice now?')) {
          generateInvoicePDF(returnedBill);
        }
      }
    });
    
    } catch (err) {
      alert("Error opening bill modal: " + err.message);
      console.error(err);
    }
  }

  // ========================================================
  // PDF GENERATION LOGIC
  // ========================================================
  function numberToWords(num) {
    if (num === 0) return 'Zero';
    const a = ['','One ','Two ','Three ','Four ', 'Five ','Six ','Seven ','Eight ','Nine ','Ten ','Eleven ','Twelve ','Thirteen ','Fourteen ','Fifteen ','Sixteen ','Seventeen ','Eighteen ','Nineteen '];
    const b = ['', '', 'Twenty','Thirty','Forty','Fifty', 'Sixty','Seventy','Eighty','Ninety'];
    
    if ((num = num.toString()).length > 9) return 'overflow';
    const n = ('000000000' + num).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
    if (!n) return '';
    let str = '';
    str += (n[1] != 0) ? (a[Number(n[1])] || b[n[1][0]] + ' ' + a[n[1][1]]) + 'Crore ' : '';
    str += (n[2] != 0) ? (a[Number(n[2])] || b[n[2][0]] + ' ' + a[n[2][1]]) + 'Lakh ' : '';
    str += (n[3] != 0) ? (a[Number(n[3])] || b[n[3][0]] + ' ' + a[n[3][1]]) + 'Thousand ' : '';
    str += (n[4] != 0) ? (a[Number(n[4])] || b[n[4][0]] + ' ' + a[n[4][1]]) + 'Hundred ' : '';
    str += (n[5] != 0) ? ((str != '') ? 'and ' : '') + (a[Number(n[5])] || b[n[5][0]] + ' ' + a[n[5][1]]) : '';
    return str.trim() + ' Only';
  }

  function generateInvoicePDF(bill) {
    // Populate the hidden template
    document.getElementById('print-inv-no').textContent = bill.invoice_no || 'DRAFT';
    
    // Format Date / Time (using current time if bill_date is just a date)
    const dDate = new Date(bill.bill_date);
    const dStr = dDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const tStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    document.getElementById('print-date').textContent = `${dStr} / ${tStr}`;

    const profile = bill.profiles || {};
    document.getElementById('print-patient').textContent = profile.full_name || 'N/A';
    document.getElementById('print-age-gender').textContent = `${profile.age || 'N/A'} Y / ${profile.gender ? profile.gender.charAt(0).toUpperCase() + profile.gender.slice(1) : 'N/A'}`;
    
    document.getElementById('print-uhid').textContent = profile.uhid || 'N/A';
    document.getElementById('print-contact').textContent = profile.phone || '----';

    document.getElementById('print-diagnosis').textContent = bill.diagnosis || '—';
    document.getElementById('print-period').textContent = bill.treatment_period || '—';

    // Populate Table
    const tbody = document.getElementById('print-items-body');
    const items = bill.items || [{ desc: bill.description || 'Consultation', sac: '9993', amt: bill.amount }];
    
    tbody.innerHTML = items.map((item, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${item.desc}</td>
        <td>${item.sac || '9993'}</td>
        <td>${parseFloat(item.amt).toLocaleString('en-IN', {minimumFractionDigits: 2})}</td>
      </tr>
    `).join('');

    const totalAmt = parseFloat(bill.amount);
    document.getElementById('print-total').textContent = '₹ ' + totalAmt.toLocaleString('en-IN', {minimumFractionDigits: 2});
    document.getElementById('print-words').textContent = 'INR ' + numberToWords(totalAmt);

    // Footer Info
    const statusEl = document.getElementById('print-status');
    if (bill.status === 'paid') {
      statusEl.textContent = 'SUCCESSFULLY PAID / SETTLED';
      statusEl.className = 'status-success';
      statusEl.style.color = '#4CAF50';
    } else {
      statusEl.textContent = 'PAYMENT PENDING';
      statusEl.className = '';
      statusEl.style.color = '#ef4444';
    }

    const methodMap = {
      'upi': 'UPI / Digital Wallet',
      'cash': 'Cash',
      'card': 'Credit / Debit Card',
      'online': 'Online Bank Transfer',
      'insurance': 'Insurance'
    };
    document.getElementById('print-method').textContent = methodMap[bill.payment_method] || 'N/A';

    // Trigger Print
    const invTemp = document.getElementById('print-template');
    const sessTemp = document.getElementById('print-session-template');
    if (invTemp) invTemp.style.display = 'block';
    if (sessTemp) sessTemp.style.display = 'none';

    // Set explicit print mode for CSS
    document.body.setAttribute('data-print-mode', 'invoice');

    window.print();

    setTimeout(() => {
      if (invTemp) invTemp.style.display = '';
      if (sessTemp) sessTemp.style.display = '';
      document.body.removeAttribute('data-print-mode');
    }, 500);
  }

  // ========================================================
  // SCHEDULE
  // ========================================================
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  async function loadSchedule() {
    const grid = document.getElementById('schedule-grid');
    const { data: schedule } = await sb.from('doctor_schedule').select('*').eq('doctor_id', currentProfile.id);

    const scheduleMap = {};
    (schedule || []).forEach(s => { scheduleMap[s.day_of_week] = s; });

    grid.innerHTML = DAYS.map((day, i) => {
      const s = scheduleMap[i];
      const available = s ? s.is_available : (i >= 1 && i <= 6); // default Mon-Sat
      const start = s ? s.start_time?.substring(0, 5) : '09:00';
      const end = s ? s.end_time?.substring(0, 5) : '20:00';

      return `
        <div class="schedule-day ${available ? 'available' : 'unavailable'}" data-day="${i}">
          <div class="schedule-day-name">${day}</div>
          <label>
            <input type="checkbox" class="sched-available" ${available ? 'checked' : ''} />
            Available
          </label>
          <div class="schedule-time-inputs">
            <input type="time" class="sched-start" value="${start}" />
            <input type="time" class="sched-end" value="${end}" />
          </div>
        </div>
      `;
    }).join('');

    // Toggle visual state
    grid.querySelectorAll('.sched-available').forEach(cb => {
      cb.addEventListener('change', () => {
        const dayEl = cb.closest('.schedule-day');
        dayEl.classList.toggle('available', cb.checked);
        dayEl.classList.toggle('unavailable', !cb.checked);
      });
    });
  }

  document.getElementById('btn-save-schedule').addEventListener('click', async () => {
    const dayEls = document.querySelectorAll('.schedule-day');
    const upserts = [];

    dayEls.forEach(el => {
      upserts.push({
        doctor_id: currentProfile.id,
        day_of_week: parseInt(el.getAttribute('data-day')),
        is_available: el.querySelector('.sched-available').checked,
        start_time: el.querySelector('.sched-start').value + ':00',
        end_time: el.querySelector('.sched-end').value + ':00'
      });
    });

    const { error } = await sb.from('doctor_schedule').upsert(upserts, { onConflict: 'doctor_id,day_of_week' });
    if (error) {
      showToast('Error saving: ' + error.message);
    } else {
      showToast('Schedule saved!');
    }
  });

  // ========================================================
  // HELPERS
  // ========================================================
  function formatDate(d) {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function getInitials(name) {
    if (!name) return '??';
    return name.split(' ').map(w => w[0]).join('').toUpperCase().substring(0, 2);
  }

});
