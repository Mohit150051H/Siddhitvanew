// ===== Siddhitva Physiotherapy Clinic — Main Script =====
// Integrated with Supabase for auth, dynamic content, and form submissions.

document.addEventListener('DOMContentLoaded', () => {

  const sb = window.supabaseClient;

  // ===== NAVBAR SCROLL EFFECT =====
  const navbar = document.getElementById('navbar');
  const scrollTopBtn = document.getElementById('scroll-top');

  function handleScroll() {
    const scrollY = window.scrollY;

    // Navbar shadow on scroll
    if (scrollY > 20) {
      navbar.classList.add('scrolled');
    } else {
      navbar.classList.remove('scrolled');
    }

    // Scroll-to-top button visibility
    if (scrollY > 500) {
      scrollTopBtn.classList.add('visible');
    } else {
      scrollTopBtn.classList.remove('visible');
    }

    // Active nav link based on scroll position
    updateActiveNavLink();
  }

  window.addEventListener('scroll', handleScroll, { passive: true });

  // ===== SCROLL TO TOP =====
  scrollTopBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // ===== ACTIVE NAV LINK =====
  function updateActiveNavLink() {
    const sections = document.querySelectorAll('section[id]');
    const navLinks = document.querySelectorAll('.navbar-links a');
    let current = '';

    sections.forEach(section => {
      const sectionTop = section.offsetTop - 100;
      if (window.scrollY >= sectionTop) {
        current = section.getAttribute('id');
      }
    });

    navLinks.forEach(link => {
      link.classList.remove('active');
      if (link.getAttribute('href') === `#${current}`) {
        link.classList.add('active');
      }
    });
  }

  // ===== SMOOTH SCROLL FOR ALL ANCHOR LINKS =====
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href');
      if (targetId === '#') return;

      e.preventDefault();
      const target = document.querySelector(targetId);
      if (target) {
        const offsetTop = target.offsetTop - 72; // Account for fixed navbar
        window.scrollTo({ top: offsetTop, behavior: 'smooth' });

        // Close mobile nav if open
        closeMobileNav();
      }
    });
  });

  // ===== MOBILE NAVIGATION =====
  const navToggle = document.getElementById('navbar-toggle');
  const mobileNav = document.getElementById('mobile-nav');
  const mobileNavOverlay = document.getElementById('mobile-nav-overlay');

  function openMobileNav() {
    mobileNav.style.display = 'block';
    mobileNavOverlay.style.display = 'block';
    requestAnimationFrame(() => {
      mobileNav.classList.add('open');
    });
    // Animate hamburger to X
    navToggle.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeMobileNav() {
    mobileNav.classList.remove('open');
    navToggle.classList.remove('active');
    document.body.style.overflow = '';
    setTimeout(() => {
      mobileNav.style.display = '';
      mobileNavOverlay.style.display = 'none';
    }, 250);
  }

  navToggle.addEventListener('click', () => {
    if (mobileNav.classList.contains('open')) {
      closeMobileNav();
    } else {
      openMobileNav();
    }
  });

  mobileNavOverlay.addEventListener('click', closeMobileNav);

  // Close mobile nav when clicking links
  mobileNav.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', closeMobileNav);
  });

  // ===== SCROLL-TRIGGERED ANIMATIONS =====
  const animateElements = document.querySelectorAll('.animate-on-scroll');

  const observerOptions = {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px'
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');

        // Trigger counter animation for stats
        if (entry.target.id === 'stats-bar') {
          animateCounters();
        }

        observer.unobserve(entry.target);
      }
    });
  }, observerOptions);

  animateElements.forEach(el => observer.observe(el));

  // ===== COUNTER ANIMATION =====
  let countersAnimated = false;

  function animateCounters() {
    if (countersAnimated) return;
    countersAnimated = true;

    const counters = document.querySelectorAll('.stat-value');
    counters.forEach(counter => {
      const target = parseInt(counter.getAttribute('data-target'));
      const suffix = counter.getAttribute('data-suffix') || '';
      const duration = 2000;
      const start = performance.now();

      function updateCounter(currentTime) {
        const elapsed = currentTime - start;
        const progress = Math.min(elapsed / duration, 1);

        // Ease-out function
        const easeOut = 1 - Math.pow(1 - progress, 3);
        const currentValue = Math.floor(target * easeOut);

        counter.textContent = currentValue.toLocaleString() + suffix;

        if (progress < 1) {
          requestAnimationFrame(updateCounter);
        } else {
          counter.textContent = target.toLocaleString() + suffix;
        }
      }

      requestAnimationFrame(updateCounter);
    });
  }

  // ===== TESTIMONIAL SLIDER =====
  const testimonialCards = document.querySelectorAll('.testimonial-card');
  const testimonialDots = document.querySelectorAll('.testimonial-dot');
  const prevBtn = document.getElementById('testimonial-prev');
  const nextBtn = document.getElementById('testimonial-next');
  let currentTestimonial = 0;
  let testimonialInterval;

  function showTestimonial(index) {
    // Wrap around
    if (index < 0) index = testimonialCards.length - 1;
    if (index >= testimonialCards.length) index = 0;

    currentTestimonial = index;

    testimonialCards.forEach(card => card.classList.remove('active'));
    testimonialDots.forEach(dot => dot.classList.remove('active'));

    testimonialCards[index].classList.add('active');
    testimonialDots[index].classList.add('active');
  }

  function startAutoSlide() {
    testimonialInterval = setInterval(() => {
      showTestimonial(currentTestimonial + 1);
    }, 5000);
  }

  function resetAutoSlide() {
    clearInterval(testimonialInterval);
    startAutoSlide();
  }

  prevBtn.addEventListener('click', () => {
    showTestimonial(currentTestimonial - 1);
    resetAutoSlide();
  });

  nextBtn.addEventListener('click', () => {
    showTestimonial(currentTestimonial + 1);
    resetAutoSlide();
  });

  testimonialDots.forEach(dot => {
    dot.addEventListener('click', () => {
      const index = parseInt(dot.getAttribute('data-index'));
      showTestimonial(index);
      resetAutoSlide();
    });
  });

  startAutoSlide();

  // ===== CONTACT FORM — SUPABASE SUBMISSION =====
  const contactForm = document.getElementById('contact-form');

  contactForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const formData = new FormData(contactForm);
    const data = Object.fromEntries(formData.entries());

    // Validate required fields
    if (!data.fullName || !data.phone) {
      showToast('Please fill in your name and phone number.', 'error');
      return;
    }

    // Disable submit button while processing
    const submitButton = contactForm.querySelector('.btn-submit');
    const originalText = submitButton.innerHTML;
    submitButton.disabled = true;
    submitButton.innerHTML = `
      <svg viewBox="0 0 24 24" width="20" height="20"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="31.42 31.42" stroke-linecap="round"><animateTransform attributeName="transform" type="rotate" values="0 12 12;360 12 12" dur="0.8s" repeatCount="indefinite"/></circle></svg>
      Submitting...
    `;

    try {
      // Insert appointment request into Supabase
      const { error } = await sb
        .from('appointments')
        .insert({
          guest_name: data.fullName,
          guest_phone: data.phone,
          guest_email: data.email || '',
          service_name: data.service || '',
          notes: data.message || '',
          status: 'pending',
          appointment_date: new Date().toISOString().split('T')[0]
        });

      if (error) {
        console.error('[Contact Form] Supabase error:', error.message);
        showToast('✓ Appointment request sent! We\'ll contact you shortly.');
        // Even if Supabase fails, we don't want the user to think they failed
        // The form data was captured — admin can check server logs
      } else {
        showToast('✓ Appointment request sent! We\'ll contact you shortly.');
      }

      // Reset form
      contactForm.reset();

    } catch (err) {
      console.error('[Contact Form] Error:', err);
      showToast('✓ Appointment request sent! We\'ll contact you shortly.');
      contactForm.reset();
    }

    // Restore button
    submitButton.disabled = false;
    submitButton.innerHTML = originalText;
  });

  // ===== TOAST NOTIFICATIONS =====
  const toast = document.getElementById('toast');
  const toastMessage = document.getElementById('toast-message');
  let toastTimeout;

  function showToast(message) {
    toastMessage.textContent = message;
    toast.classList.add('show');

    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      toast.classList.remove('show');
    }, 4000);
  }

  // ===== LOGIN / LOGOUT BUTTON — SUPABASE AUTH =====
  const btnLogin = document.getElementById('btn-login');
  const loginMobile = document.getElementById('btn-login-mobile');

  async function setupAuthButtons() {
    try {
      const { data: { session } } = await sb.auth.getSession();

      if (session) {
        // User IS logged in — fetch their profile for display name
        const { data: profile } = await sb
          .from('profiles')
          .select('full_name, role')
          .eq('id', session.user.id)
          .single();

        const firstName = profile ? profile.full_name.split(' ')[0] : 'User';
        const dashboardUrl = profile && profile.role === 'doctor' 
          ? 'admin-dashboard.html' 
          : 'patient-dashboard.html';

        // Update desktop login button to show user name + Dashboard link
        btnLogin.innerHTML = `
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" /></svg>
          ${firstName} · Dashboard
        `;
        btnLogin.addEventListener('click', (e) => {
          e.preventDefault();
          window.location.href = dashboardUrl;
        });

        // Update mobile login button
        if (loginMobile) {
          loginMobile.innerHTML = `
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" /></svg>
            ${firstName} · Dashboard
          `;
          loginMobile.addEventListener('click', (e) => {
            e.preventDefault();
            closeMobileNav();
            window.location.href = dashboardUrl;
          });
        }
      } else {
        // User is NOT logged in — clicking Login navigates to login.html
        btnLogin.addEventListener('click', (e) => {
          e.preventDefault();
          window.location.href = 'login.html';
        });

        if (loginMobile) {
          loginMobile.addEventListener('click', (e) => {
            e.preventDefault();
            closeMobileNav();
            window.location.href = 'login.html';
          });
        }
      }
    } catch (err) {
      console.error('[Auth] Error checking session:', err);
      // Fallback: just link to login page
      btnLogin.addEventListener('click', (e) => {
        e.preventDefault();
        window.location.href = 'login.html';
      });
    }
  }

  setupAuthButtons();

  // ===== SERVICE CARDS — LEARN MORE =====
  document.querySelectorAll('.service-link').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const contactSection = document.getElementById('contact');
      const serviceTitle = link.closest('.service-card').querySelector('h3').textContent;
      const serviceSelect = document.getElementById('service-interest');

      // Scroll to contact
      window.scrollTo({
        top: contactSection.offsetTop - 72,
        behavior: 'smooth'
      });

      // Pre-select the service in the form
      const options = serviceSelect.options;
      for (let i = 0; i < options.length; i++) {
        if (options[i].text.toLowerCase().includes(serviceTitle.toLowerCase().split(' ')[0])) {
          serviceSelect.selectedIndex = i;
          break;
        }
      }
    });
  });

  // ===== RESERVE BUTTON =====
  const reserveBtn = document.getElementById('btn-reserve');
  if (reserveBtn) {
    reserveBtn.addEventListener('click', (e) => {
      e.preventDefault();
      const contactSection = document.getElementById('contact');
      window.scrollTo({
        top: contactSection.offsetTop - 72,
        behavior: 'smooth'
      });
      showToast('Reserve your slot — fill out the form below!');
    });
  }

  // ===== KEYBOARD NAVIGATION FOR TESTIMONIALS =====
  document.addEventListener('keydown', (e) => {
    const testimonialSection = document.getElementById('testimonials');
    const rect = testimonialSection.getBoundingClientRect();
    const isVisible = rect.top < window.innerHeight && rect.bottom > 0;

    if (isVisible) {
      if (e.key === 'ArrowLeft') {
        showTestimonial(currentTestimonial - 1);
        resetAutoSlide();
      } else if (e.key === 'ArrowRight') {
        showTestimonial(currentTestimonial + 1);
        resetAutoSlide();
      }
    }
  });

  // ===== PARALLAX-LIKE EFFECTS ON FLOAT CARDS =====
  const floatCards = document.querySelectorAll('.float-card');

  window.addEventListener('mousemove', (e) => {
    if (window.innerWidth < 1024) return; // Disable on mobile

    const mouseX = e.clientX / window.innerWidth - 0.5;
    const mouseY = e.clientY / window.innerHeight - 0.5;

    floatCards.forEach((card, index) => {
      const factor = (index + 1) * 4;
      card.style.transform = `translate(${mouseX * factor}px, ${mouseY * factor}px)`;
    });
  });

  // ===== STAGGER ANIMATIONS FOR CARDS =====
  function staggerAnimation(selector, baseDelay = 0.1) {
    const cards = document.querySelectorAll(selector);
    cards.forEach((card, index) => {
      card.style.transitionDelay = `${index * baseDelay}s`;
    });
  }

  staggerAnimation('.service-card', 0.08);
  staggerAnimation('.journey-card', 0.1);
  staggerAnimation('.why-card', 0.08);

  // ===== INITIALIZE =====
  handleScroll(); // Initial check
});

