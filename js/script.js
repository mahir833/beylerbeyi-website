// ===== Loader =====
window.addEventListener('load', () => {
  const loader = document.getElementById('loader');
  setTimeout(() => loader.classList.add('hide'), 400);
});

// ===== Custom cursor (desktop only) =====
const cursorDot = document.getElementById('cursorDot');
if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
  window.addEventListener('mousemove', (e) => {
    cursorDot.style.left = e.clientX + 'px';
    cursorDot.style.top = e.clientY + 'px';
  });
  document.querySelectorAll('a, button').forEach(el => {
    el.addEventListener('mouseenter', () => cursorDot.style.transform = 'translate(-50%, -50%) scale(2.2)');
    el.addEventListener('mouseleave', () => cursorDot.style.transform = 'translate(-50%, -50%) scale(1)');
  });
}

// ===== Nav scroll state =====
const nav = document.getElementById('nav');
const backToTop = document.getElementById('backToTop');
window.addEventListener('scroll', () => {
  const scrolled = window.scrollY > 40;
  nav.classList.toggle('scrolled', scrolled);
  backToTop.classList.toggle('show', window.scrollY > 600);
});

// ===== Mobile nav toggle =====
const navToggle = document.getElementById('navToggle');
const navLinks = document.getElementById('navLinks');
navToggle.addEventListener('click', () => {
  navToggle.classList.toggle('open');
  navLinks.classList.toggle('open');
});
navLinks.querySelectorAll('a').forEach(a => {
  a.addEventListener('click', () => {
    navToggle.classList.remove('open');
    navLinks.classList.remove('open');
  });
});

// ===== Back to top =====
backToTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

// ===== Hero parallax float + 3D tilt on hero content =====
const floats = document.querySelectorAll('.hero-float');
const heroContent = document.querySelector('.hero-content');
window.addEventListener('mousemove', (e) => {
  const x = (e.clientX / window.innerWidth - 0.5);
  const y = (e.clientY / window.innerHeight - 0.5);
  floats.forEach(el => {
    const speed = parseFloat(el.dataset.speed) || 1;
    el.style.transform = `translate(${x * speed * 20}px, ${y * speed * 20}px)`;
  });
  if (heroContent) {
    heroContent.style.transform = `perspective(1200px) rotateX(${(-y * 4).toFixed(2)}deg) rotateY(${(x * 4).toFixed(2)}deg)`;
  }
});

// ===== Hero floating particles (steam/coffee bean drift) =====
const heroCanvas = document.getElementById('heroParticles');
const heroSection = document.getElementById('home');
if (heroCanvas && heroSection && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const ctx = heroCanvas.getContext('2d');
  let particles = [];
  function resizeParticleCanvas() {
    heroCanvas.width = heroSection.offsetWidth;
    heroCanvas.height = heroSection.offsetHeight;
  }
  function initParticles() {
    const count = window.innerWidth < 768 ? 16 : 32;
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * heroCanvas.width,
      y: heroCanvas.height + Math.random() * 200,
      r: Math.random() * 5 + 2,
      speed: Math.random() * 0.6 + 0.2,
      drift: Math.random() * 0.6 - 0.3,
      opacity: Math.random() * 0.35 + 0.1,
      color: Math.random() > 0.5 ? '212,162,76' : '231,154,171'
    }));
  }
  function animateParticles() {
    ctx.clearRect(0, 0, heroCanvas.width, heroCanvas.height);
    particles.forEach(p => {
      p.y -= p.speed;
      p.x += p.drift;
      if (p.y < -20) {
        p.y = heroCanvas.height + 20;
        p.x = Math.random() * heroCanvas.width;
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${p.color}, ${p.opacity})`;
      ctx.fill();
    });
    requestAnimationFrame(animateParticles);
  }
  resizeParticleCanvas();
  initParticles();
  animateParticles();
  window.addEventListener('resize', () => {
    resizeParticleCanvas();
    initParticles();
  });
}

// ===== 3D tilt on cards/tiles (desktop only) =====
if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.querySelectorAll('.tilt').forEach(el => {
    el.addEventListener('pointermove', (e) => {
      const rect = el.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      el.style.transform = `perspective(700px) rotateX(${(-y * 12).toFixed(2)}deg) rotateY(${(x * 12).toFixed(2)}deg) translateY(-6px) scale(1.02)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });

  // ===== Magnetic buttons =====
  document.querySelectorAll('.btn').forEach(btn => {
    btn.addEventListener('pointermove', (e) => {
      const rect = btn.getBoundingClientRect();
      const x = e.clientX - rect.left - rect.width / 2;
      const y = e.clientY - rect.top - rect.height / 2;
      btn.style.transform = `translate(${(x * 0.25).toFixed(1)}px, ${(y * 0.25).toFixed(1)}px) scale(1.05)`;
    });
    btn.addEventListener('pointerleave', () => { btn.style.transform = ''; });
  });
}

// ===== Scroll reveal via IntersectionObserver =====
const revealEls = document.querySelectorAll('.reveal');
const io = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('in-view');
      io.unobserve(entry.target);
    }
  });
}, { threshold: 0.15 });
revealEls.forEach(el => io.observe(el));

// ===== Animated stat counters =====
const stats = document.querySelectorAll('.stat');
const statIO = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    const el = entry.target;
    const target = parseFloat(el.dataset.count);
    const isDecimal = el.dataset.decimal === 'true';
    const numEl = el.querySelector('.stat-num');
    let current = 0;
    const duration = 1400;
    const start = performance.now();
    function tick(now) {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      current = target * eased;
      numEl.textContent = isDecimal ? current.toFixed(1) : Math.floor(current).toLocaleString();
      if (progress < 1) requestAnimationFrame(tick);
      else numEl.textContent = isDecimal ? target.toFixed(1) : target.toLocaleString();
    }
    requestAnimationFrame(tick);
    statIO.unobserve(el);
  });
}, { threshold: 0.5 });
stats.forEach(el => statIO.observe(el));

// ===== Menu tabs =====
const tabBtns = document.querySelectorAll('.tab-btn');
const panels = document.querySelectorAll('.menu-panel');
tabBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    tabBtns.forEach(b => b.classList.remove('active'));
    panels.forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('panel-' + btn.dataset.tab).classList.add('active');
  });
});

// ===== Contact form (placeholder submit) =====
const contactForm = document.getElementById('contactForm');
contactForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const btn = contactForm.querySelector('button[type="submit"]');
  const original = btn.textContent;
  btn.textContent = 'Message sent! 🎉';
  contactForm.reset();
  setTimeout(() => btn.textContent = original, 2500);
});

// ===== WhatsApp button placeholder guard =====
const whatsappBtn = document.getElementById('whatsappBtn');
whatsappBtn.addEventListener('click', (e) => {
  if (whatsappBtn.getAttribute('href') === '#') {
    e.preventDefault();
    alert('Add your WhatsApp number in js/script.js (or the href of #whatsappBtn in index.html) to activate this button.');
  }
});

// ===== Footer year =====
document.getElementById('year').textContent = new Date().getFullYear();
