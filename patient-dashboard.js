// ===== PATIENT DASHBOARD — Supabase Logic =====

document.addEventListener('DOMContentLoaded', async () => {

  const sb = window.supabaseClient;
  let profile = null;

  // ===== AUTH GUARD =====
  profile = await AuthGuard.requireRole('patient');
  if (!profile) return;

  // Display patient info
  const firstName = profile.full_name ? profile.full_name.split(' ')[0] : 'Patient';
  document.getElementById('patient-name').textContent = firstName;
  document.getElementById('patient-greeting').textContent = `Hi, ${firstName}`;

  // ===== TAB NAVIGATION =====
  const tabLinks = document.querySelectorAll('.patient-nav-link[data-tab]');
  const tabPanels = document.querySelectorAll('.patient-tab');

  tabLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const tabId = link.getAttribute('data-tab');

      tabLinks.forEach(l => l.classList.remove('active'));
      tabPanels.forEach(p => p.classList.remove('active'));

      link.classList.add('active');
      document.getElementById(`panel-${tabId}`).classList.add('active');
    });
  });

  // ===== SIGN OUT =====
  document.getElementById('btn-signout').addEventListener('click', () => {
    AuthGuard.signOut();
  });

  // ===== TOAST =====
  const toastEl = document.getElementById('patient-toast');
  const toastMsg = document.getElementById('patient-toast-msg');
  let toastTimer;
  function showToast(msg) {
    toastMsg.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 3500);
  }

  // ===== LOAD DATA =====
  await loadAppointments();
  await loadServices();
  await loadProfile();
  await loadBilling();
  await loadProgress();

  // ========================================================
  // APPOINTMENTS
  // ========================================================
  async function loadAppointments() {
    try {
      const { data: appts } = await sb
        .from('appointments')
        .select('*')
        .eq('patient_id', profile.id)
        .order('appointment_date', { ascending: false });

      const tbody = document.getElementById('tbody-my-appts');

      if (!appts || appts.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="table-empty">No appointments yet. Book your first one!</td></tr>';
      } else {
        tbody.innerHTML = appts.map(a => `
          <tr>
            <td>${a.service_name || '—'}</td>
            <td>${formatDate(a.appointment_date)}</td>
            <td>${a.time_slot || 'Any'}</td>
            <td><span class="badge badge-${a.status}">${a.status}</span></td>
            <td>${(a.notes || '—').substring(0, 50)}</td>
          </tr>
        `).join('');
      }
    } catch (err) {
      console.error('[Appointments]', err);
    }
  }

  // ========================================================
  // SERVICES (for booking dropdown)
  // ========================================================
  async function loadServices() {
    try {
      const { data: services } = await sb.from('services').select('id, name').eq('is_active', true).order('sort_order');
      const select = document.getElementById('book-service');

      if (services && services.length > 0) {
        services.forEach(s => {
          const opt = document.createElement('option');
          opt.value = s.name;
          opt.textContent = s.name;
          opt.setAttribute('data-id', s.id);
          select.appendChild(opt);
        });
      }
    } catch (err) {
      console.error('[Services]', err);
    }
  }

  // ========================================================
  // BOOK APPOINTMENT
  // ========================================================
  const bookForm = document.getElementById('book-form');

  // Set minimum date to today
  const dateInput = document.getElementById('book-date');
  dateInput.min = new Date().toISOString().split('T')[0];

  bookForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const serviceSelect = document.getElementById('book-service');
    const serviceName = serviceSelect.value;
    const serviceId = serviceSelect.selectedOptions[0]?.getAttribute('data-id') || null;
    const date = document.getElementById('book-date').value;
    const time = document.getElementById('book-time').value;
    const notes = document.getElementById('book-notes').value;

    if (!serviceName || !date) {
      showToast('Please select a service and date.');
      return;
    }

    const submitBtn = document.getElementById('btn-book-appt');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Booking...';

    try {
      const { error } = await sb.from('appointments').insert({
        patient_id: profile.id,
        service_id: serviceId,
        service_name: serviceName,
        appointment_date: date,
        time_slot: time,
        notes: notes,
        status: 'pending'
      });

      if (error) {
        showToast('Error: ' + error.message);
      } else {
        showToast('✓ Appointment booked! The clinic will confirm shortly.');
        bookForm.reset();
        await loadAppointments();

        // Switch to appointments tab
        tabLinks.forEach(l => l.classList.remove('active'));
        tabPanels.forEach(p => p.classList.remove('active'));
        document.getElementById('tab-appointments').classList.add('active');
        document.getElementById('panel-appointments').classList.add('active');
      }
    } catch (err) {
      showToast('Something went wrong. Please try again.');
      console.error('[Book]', err);
    }

    submitBtn.disabled = false;
    submitBtn.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" width="18" height="18"><path stroke-linecap="round" stroke-linejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" /></svg>
      Book Appointment
    `;
  });

  // ========================================================
  // PROFILE
  // ========================================================
  async function loadProfile() {
    document.getElementById('prof-name').value = profile.full_name || '';
    document.getElementById('prof-email').value = profile.email || '';
    document.getElementById('prof-phone').value = profile.phone || '';
    document.getElementById('prof-age').value = profile.age || '';
    document.getElementById('prof-gender').value = profile.gender || '';
    document.getElementById('prof-address').value = profile.address || '';
  }

  document.getElementById('profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();

    const updates = {
      full_name: document.getElementById('prof-name').value,
      phone: document.getElementById('prof-phone').value,
      age: parseInt(document.getElementById('prof-age').value) || null,
      gender: document.getElementById('prof-gender').value,
      address: document.getElementById('prof-address').value
    };

    const { error } = await sb.from('profiles').update(updates).eq('id', profile.id);

    if (error) {
      showToast('Error: ' + error.message);
    } else {
      showToast('✓ Profile updated!');
      // Update local profile data
      Object.assign(profile, updates);
      const newFirst = updates.full_name ? updates.full_name.split(' ')[0] : firstName;
      document.getElementById('patient-name').textContent = newFirst;
      document.getElementById('patient-greeting').textContent = `Hi, ${newFirst}`;
    }
  });

  // ========================================================
  // BILLING
  // ========================================================
  async function loadBilling() {
    try {
      const { data: bills } = await sb
        .from('billing')
        .select('*')
        .eq('patient_id', profile.id)
        .order('bill_date', { ascending: false });

      const tbody = document.getElementById('tbody-my-bills');

      if (!bills || bills.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="table-empty">No billing records yet.</td></tr>';
      } else {
        tbody.innerHTML = bills.map(b => `
          <tr>
            <td>${b.description || '—'}</td>
            <td><strong>₹${parseFloat(b.amount).toLocaleString('en-IN')}</strong></td>
            <td>${formatDate(b.bill_date)}</td>
            <td>${b.payment_method || '—'}</td>
            <td><span class="badge badge-${b.status}">${b.status}</span></td>
            <td><button class="btn-action" data-print-bill="${b.id}" style="padding:4px 10px; background:#e0f2fe; color:#0284c7; border:none; border-radius:4px; cursor:pointer; font-size:0.8rem; font-weight:600;">Print PDF</button></td>
          </tr>
        `).join('');

        tbody.querySelectorAll('[data-print-bill]').forEach(btn => {
          btn.addEventListener('click', () => {
            const b = bills.find(x => x.id === btn.getAttribute('data-print-bill'));
            if (b) {
              b.profiles = profile; // Attach current profile details
              generateInvoicePDF(b);
            }
          });
        });
      }
    } catch (err) {
      console.error('[Billing]', err);
    }
  }

  // ========================================================
  // HELPERS
  // ========================================================
  function formatDate(d) {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  // ========================================================
  // PDF GENERATION LOGIC
  // ========================================================
  function numberToWords(num) {
    if (num === 0) return 'Zero';
    const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
    const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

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
    document.getElementById('print-inv-no').textContent = bill.invoice_no || 'DRAFT';

    const dDate = new Date(bill.bill_date);
    const dStr = dDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const tStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    document.getElementById('print-date').textContent = `${dStr} / ${tStr}`;

    const profileData = bill.profiles || {};
    document.getElementById('print-patient').textContent = profileData.full_name || 'N/A';
    document.getElementById('print-age-gender').textContent = `${profileData.age || 'N/A'} Y / ${profileData.gender ? profileData.gender.charAt(0).toUpperCase() + profileData.gender.slice(1) : 'N/A'}`;

    document.getElementById('print-uhid').textContent = profileData.uhid || 'N/A';
    document.getElementById('print-contact').textContent = profileData.phone || '----';

    document.getElementById('print-diagnosis').textContent = bill.diagnosis || '—';
    document.getElementById('print-period').textContent = bill.treatment_period || '—';

    const tbody = document.getElementById('print-items-body');
    const items = bill.items || [{ desc: bill.description || 'Consultation', sac: '9993', amt: bill.amount }];

    tbody.innerHTML = items.map((item, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${item.desc}</td>
        <td>${item.sac || '9993'}</td>
        <td>${parseFloat(item.amt).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
      </tr>
    `).join('');

    const totalAmt = parseFloat(bill.amount);
    document.getElementById('print-total').textContent = '₹ ' + totalAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 });
    document.getElementById('print-words').textContent = 'INR ' + numberToWords(totalAmt);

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
  // PROGRESS & SESSION SUMMARIES
  // ========================================================
  async function loadProgress() {
    try {
      const { data: sessions, error } = await sb
        .from('session_summaries')
        .select('*')
        .eq('patient_id', profile.id)
        .order('session_number', { ascending: false });

      if (error) throw error;

      const planned = profile.total_sessions_planned || 0;
      const completed = sessions ? sessions.length : 0;
      const remaining = Math.max(0, planned - completed);

      document.getElementById('stat-progress-completed').textContent = completed;
      document.getElementById('stat-progress-remaining').textContent = planned > 0 ? remaining : '-';

      // Calc Avg Pain Reduction
      let totalPainReduction = 0;
      let validPainSessions = 0;
      
      if (sessions && sessions.length > 0) {
        sessions.forEach(s => {
          if (s.pain_score_before != null && s.pain_score_after != null) {
            totalPainReduction += (s.pain_score_before - s.pain_score_after);
            validPainSessions++;
          }
        });
      }
      
      const avgPainReduction = validPainSessions > 0 ? (totalPainReduction / validPainSessions).toFixed(1) : '-';
      document.getElementById('stat-progress-pain').textContent = validPainSessions > 0 ? `-${avgPainReduction} pts` : '-';

      // Calc Improvement %
      if (validPainSessions > 0 && sessions.length > 0) {
        const firstSession = sessions[sessions.length - 1]; // oldest
        const latestSession = sessions[0]; // newest
        if (firstSession.pain_score_before > 0 && latestSession.pain_score_after != null) {
          const imp = ((firstSession.pain_score_before - latestSession.pain_score_after) / firstSession.pain_score_before) * 100;
          document.getElementById('stat-progress-improvement').textContent = Math.round(imp) + '%';
        } else {
          document.getElementById('stat-progress-improvement').textContent = '-';
        }
      } else {
        document.getElementById('stat-progress-improvement').textContent = '-';
      }

      // Render Timeline
      const timelineContainer = document.getElementById('progress-timeline');
      if (!sessions || sessions.length === 0) {
        timelineContainer.innerHTML = '<p class="table-empty">No sessions recorded yet.</p>';
      } else {
        timelineContainer.innerHTML = sessions.map(s => {
          const modStr = s.electrotherapy && s.electrotherapy.length > 0 
            ? s.electrotherapy.map(m => m.modality).join(', ') 
            : 'None';
          
          return `
          <div style="position:relative; margin-bottom:20px; background:#fff; border:1px solid #e2e8f0; border-radius:8px; padding:15px; box-shadow:0 1px 3px rgba(0,0,0,0.05);">
            <div style="position:absolute; left:-29px; top:15px; width:16px; height:16px; border-radius:50%; background:var(--accent); border:3px solid #fff; box-shadow:0 0 0 1px var(--accent);"></div>
            <div style="display:flex; justify-content:space-between; align-items:flex-start;">
              <div>
                <h4 style="color:var(--text-primary); margin:0 0 5px 0;">Session ${s.session_number}</h4>
                <p style="color:var(--text-secondary); font-size:13px; margin:0 0 10px 0;">${formatDate(s.session_date)} ${s.session_time ? 'at ' + s.session_time : ''}</p>
              </div>
              <button class="btn-action" data-print-session="${s.id}" style="padding:4px 10px; background:#e0f2fe; color:#0284c7; border:none; border-radius:4px; cursor:pointer; font-size:0.8rem; font-weight:600;">Print Report</button>
            </div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; font-size:13px; background:#f8fafc; padding:10px; border-radius:6px;">
              <div><strong>Pain Score:</strong> ${s.pain_score_before != null ? s.pain_score_before : '-'} → ${s.pain_score_after != null ? s.pain_score_after : '-'}</div>
              <div><strong>Modalities:</strong> ${modStr}</div>
              <div style="grid-column: 1 / -1;"><strong>Observation:</strong> ${s.observation_notes || '—'}</div>
            </div>
          </div>
        `}).join('');

        timelineContainer.querySelectorAll('[data-print-session]').forEach(btn => {
          btn.addEventListener('click', () => {
            const s = sessions.find(x => x.id === btn.getAttribute('data-print-session'));
            if (s) {
              s.patientName = profile.full_name;
              printSessionSummary(s);
            }
          });
        });
      }
    } catch (err) {
      console.error('[Progress]', err);
    }
  }

  function printSessionSummary(session) {
    document.getElementById('print-ss-patient').textContent = session.patientName || 'N/A';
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
    const invTemp = document.getElementById('print-template');
    const sessTemp = document.getElementById('print-session-template');
    if (invTemp) invTemp.style.display = 'none';
    if (sessTemp) sessTemp.style.display = 'block';
    
    // Set explicit print mode for CSS
    document.body.setAttribute('data-print-mode', 'session');
    
    window.print();
    
    // Restore
    setTimeout(() => {
      if (invTemp) invTemp.style.display = '';
      if (sessTemp) sessTemp.style.display = '';
      document.body.removeAttribute('data-print-mode');
    }, 500);
  }

});
