/* ════════════════════════════════════════════════
   KAUFMANN — Premium Scheduling
   app.js — 3-Screen Flow · Progressive Disclosure
   ════════════════════════════════════════════════ */

'use strict';

// ─── State ─────────────────────────────────────────────────
const state = {
  step: 0,
  vehicle:       null,    // { name, plate, brand, model, year, type, vin }
  mileage:       '',
  service:       null,    // { id, label }
  observations:  new Set(),
  advisorNotes:  '',
  bookingMode:   null,    // 'advisor' | 'branch'
  region:        '',
  branch:        '',
  branchKey:     '',      // raw key for BRANCH_ADVISORS lookup
  advisor:       '',
  autoAdvisor:   '',      // assigned in branch mode
  useLastVisit:  true,
  date:          null,
  time:          null,
  customer:      null,    // { name, rut, email, phone }
  contactMethod: 'whatsapp',
  _ref:          null,
};

const TOTAL_STEPS  = 3;
const STEP_LABELS  = ['Tu Vehículo', 'Tu Cita', 'Resumen'];
const LAST_VISIT   = { branch: 'Agencia Las Condes', advisor: 'Juan Pérez Soto' };

const BRANCH_ADVISORS = {
  'las-condes':  ['Juan Pérez Soto', 'María García López'],
  'providencia': ['Pedro Silva Ramírez', 'Ana Torres Vera'],
  'vitacura':    ['Carlos Muñoz Díaz', 'María García López'],
};

const PLATE_DB = {
  'ABCD12': { name: 'Mercedes-Benz GLE 350',        brand: 'Mercedes-Benz', model: 'GLE 350',         year: '2023', type: 'SUV',              vin: 'WDC1660041A012345' },
  'BCDE34': { name: 'Mercedes-Benz GLC 300 4MATIC', brand: 'Mercedes-Benz', model: 'GLC 300 4MATIC', year: '2022', type: 'SUV',              vin: 'WDB9360571L234567' },
  'CDEF56': { name: 'Mercedes-Benz Sprinter 515',   brand: 'Mercedes-Benz', model: 'Sprinter 515',   year: '2021', type: 'Furgón Comercial', vin: 'WDB9066351N345678' },
  'DEFG78': { name: 'Freightliner Cascadia',         brand: 'Freightliner',  model: 'Cascadia',       year: '2020', type: 'Camión Pesado',    vin: '3AKJGLD56FSFA1234' },
  'EFGH90': { name: 'Mercedes-Benz Actros 2646',    brand: 'Mercedes-Benz', model: 'Actros 2646',    year: '2021', type: 'Camión Pesado',    vin: 'WDB93408310123456' },
};

const AVAILABLE_DAYS = new Set([14, 15, 16, 19, 20, 21, 22, 23, 26, 27, 28]);
const BOOKED_TIMES   = new Set(['08:30', '14:00']);

let calYear  = new Date().getFullYear();
let calMonth = new Date().getMonth();

// ─── Init ───────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  buildProgress();
  renderCalendar();
  wireUpEvents();
  showStep(0);
});

// ─── Progress Bar ────────────────────────────────────────────
function buildProgress() {
  const c = document.getElementById('progressSteps');
  STEP_LABELS.forEach((label, i) => {
    const n = i + 1;
    if (i > 0) {
      const conn = document.createElement('div');
      conn.className = 'step-connector';
      conn.id = `connector-${i}`;
      c.appendChild(conn);
    }
    const step = document.createElement('div');
    step.className = 'progress-step';
    step.innerHTML = `
      <div class="step-circle inactive" id="step-circle-${n}">${n}</div>
      <div class="step-label" id="step-label-${n}">${label}</div>`;
    c.appendChild(step);
  });
}

function updateProgress() {
  if (state.step === 0 || state.step === 4) return;
  for (let i = 1; i <= TOTAL_STEPS; i++) {
    const circle = document.getElementById(`step-circle-${i}`);
    const label  = document.getElementById(`step-label-${i}`);
    const conn   = document.getElementById(`connector-${i - 1}`);
    if (i < state.step) {
      circle.className = 'step-circle done';
      circle.textContent = '✓';
    } else if (i === state.step) {
      circle.className = 'step-circle active';
      circle.textContent = i;
    } else {
      circle.className = 'step-circle inactive';
      circle.textContent = i;
    }
    label.className = 'step-label' + (i === state.step ? ' active' : '');
    if (conn) conn.className = 'step-connector' + (i <= state.step ? ' done' : '');
  }
}

// ─── Navigation ──────────────────────────────────────────────
function goToStep(n) { showStep(n); }   // global for inline onclick

function showStep(n) {
  const prev    = document.querySelector('.screen.active');
  const goingBack = n < state.step;

  if (prev) {
    prev.classList.remove('active');
    prev.classList.add(goingBack ? 'exit-down' : 'exit-up');
    const exitClass = goingBack ? 'exit-down' : 'exit-up';
    setTimeout(() => prev.classList.remove(exitClass), 600);
  }

  state.step = n;
  updateProgress();
  updateFooter();

  setTimeout(() => {
    const target = document.getElementById(`screen-${n}`);
    if (!target) return;
    if (goingBack) target.classList.add('from-above');
    target.classList.add('active');
    // Remove from-above after transition so it doesn't persist
    if (goingBack) setTimeout(() => target.classList.remove('from-above'), 600);
    target.scrollTop = 0;
    if (n === 2) updateCtxBar();
    if (n === 3) buildSummary();
  }, 60);
}

function startBooking() { showStep(1); }  // home CTA

function nextStep() {
  if (state.step === 1 && !validateScreen1()) return;
  if (state.step === 2 && !validateScreen2()) return;
  if (state.step < TOTAL_STEPS) showStep(state.step + 1);
}

function prevStep() {
  if (state.step === 1) showStep(0);
  else if (state.step > 1) showStep(state.step - 1);
}

function updateFooter() {
  const footer  = document.getElementById('appFooter');
  const progBar = document.getElementById('progressBarWrapper');
  const btnBack = document.getElementById('btnBack');
  const btnNext = document.getElementById('btnNext');

  const hide = state.step === 0 || state.step === 4;
  footer.classList.toggle('hidden-footer', hide);
  progBar.classList.toggle('hidden-bar', hide);

  if (!hide) {
    btnBack.textContent = state.step === 1 ? 'Inicio' : '← Volver';
    btnNext.textContent = state.step === 2 ? 'Revisar resumen →' : 'Continuar →';
  }
}

// ─── Progressive Section Reveal ──────────────────────────────
function revealSection(id) {
  const el = document.getElementById(id);
  if (!el || el.dataset.revealed === '1') return;
  el.dataset.revealed = '1';
  el.style.display = '';
  requestAnimationFrame(() => {
    el.classList.add('section-reveal');
  });
  setTimeout(() => {
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, 160);
}

function hideSectionsForReset() {
  ['sectionB','sectionC','sectionD','contactSection'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    delete el.dataset.revealed;
    el.style.display = 'none';
    el.classList.remove('section-reveal');
  });
}

// ─── Context Bar (Screen 2) ──────────────────────────────────
function updateCtxBar() {
  const el  = document.getElementById('ctxItems2');
  const sep = ' <span style="color:var(--pearl);margin:0 8px">·</span> ';
  const parts = [];
  if (state.vehicle) parts.push(`<strong>${state.vehicle.name}</strong>`);
  if (state.service) parts.push(state.service.label);
  if (state.branch)  parts.push(state.branch);
  el.innerHTML = parts.join(sep);
}

// ─── Validation ──────────────────────────────────────────────
function validateScreen1() {
  if (!state.vehicle) { shake('plateInput'); flashBorder('plateInput', 'var(--red)'); return false; }
  const mileageVal = document.getElementById('mileageInput').value.trim();
  if (!mileageVal) {
    flashBorder('mileageInput', 'var(--red)'); shake('autoFields'); return false;
  }
  state.mileage = mileageVal;
  if (!state.service) { shake('serviceGrid'); return false; }
  if (!state.bookingMode) { shake('bookingModeGrid'); return false; }
  if (state.bookingMode === 'branch' && !state.branchKey) {
    shake('panelBranch'); return false;
  }
  return true;
}

function validateScreen2() {
  if (!state.date || !state.time) { shake('calendarGrid'); return false; }
  return validateContactForm();
}

function validateContactForm() {
  let ok = true;
  const fields = [
    { input: 'fname',  error: 'fnameError',  test: v => v.split(' ').filter(Boolean).length >= 2, msg: 'Ingresa tu nombre completo' },
    { input: 'rut',    error: 'rutError',    test: v => v.replace(/[^0-9kK]/g,'').length >= 7,    msg: 'Ingresa un RUT válido' },
    { input: 'email',  error: 'emailError',  test: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),    msg: 'Ingresa un correo válido' },
    { input: 'phone',  error: 'phoneError',  test: v => v.replace(/\D/g,'').length >= 8,         msg: 'Ingresa un teléfono válido' },
  ];
  fields.forEach(f => {
    const el  = document.getElementById(f.input);
    const err = document.getElementById(f.error);
    const val = el.value.trim();
    if (!val || !f.test(val)) {
      err.textContent = f.msg;
      el.classList.add('error');
      el.classList.remove('valid');
      ok = false;
    } else {
      err.textContent = '';
      el.classList.remove('error');
      el.classList.add('valid');
    }
  });
  if (ok) {
    state.customer = {
      name:  document.getElementById('fname').value.trim(),
      rut:   document.getElementById('rut').value.trim(),
      email: document.getElementById('email').value.trim(),
      phone: document.getElementById('phone').value.trim(),
    };
  }
  return ok;
}

// ─── Plate Search (async with loading state) ─────────────────
function searchByPlate() {
  const input  = document.getElementById('plateInput');
  const btn    = document.getElementById('btnSearch');
  const raw    = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '');

  if (!raw) { shake('plateInput'); return; }

  // Loading state
  btn.disabled = true;
  btn.classList.add('loading');
  btn.innerHTML = '<span class="loading-dots"><span></span><span></span><span></span></span>';

  setTimeout(() => {
    btn.disabled = false;
    btn.classList.remove('loading');
    btn.textContent = 'Buscar';

    const found = PLATE_DB[raw];
    if (found) {
      state.vehicle = { ...found, plate: raw };
      document.getElementById('autoType').textContent  = found.type;
      document.getElementById('autoBrand').textContent = found.brand;
      document.getElementById('autoModel').textContent = found.model;
      document.getElementById('autoVin').textContent   = found.vin;
      document.getElementById('autoYear').textContent  = found.year;
      document.getElementById('autoFields').classList.add('visible');
      document.getElementById('plateOk').classList.add('visible');
      input.classList.remove('error');
      input.classList.add('verified');
      setTimeout(() => document.getElementById('mileageInput').focus(), 400);
    } else {
      state.vehicle = null;
      document.getElementById('autoFields').classList.remove('visible');
      document.getElementById('plateOk').classList.remove('visible');
      input.classList.remove('verified');
      input.classList.add('error');
      shake('plateInput');
      setTimeout(() => input.classList.remove('error'), 2000);
    }
  }, 620);
}

// ─── Section D — Assignment ──────────────────────────────────
function initAssignment() {
  const panelAdvisor = document.getElementById('panelAdvisor');
  const panelBranch  = document.getElementById('panelBranch');
  const card         = document.getElementById('lastVisitCard');
  const dropdowns    = document.getElementById('assignDropdowns');
  dropdowns.style.display = 'none';

  // Mode toggle
  document.querySelectorAll('.mode-option').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mode-option').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      state.bookingMode = btn.dataset.mode;

      if (state.bookingMode === 'advisor') {
        panelAdvisor.style.display = '';
        panelBranch.style.display  = 'none';
        state.branchKey = ''; state.autoAdvisor = '';
        document.getElementById('branchSelectAuto').value = '';
        document.getElementById('autoAssignNote').style.display = 'none';
      } else {
        panelBranch.style.display  = '';
        panelAdvisor.style.display = 'none';
        state.region = ''; state.branch = ''; state.advisor = '';
        state.useLastVisit = true;
        card.style.display = '';
        dropdowns.style.display = 'none';
        ['regionSelect','branchSelect','advisorSelect'].forEach(id => {
          document.getElementById(id).value = '';
        });
      }
    });
  });

  // Advisor panel: last visit card
  document.getElementById('btnModify').addEventListener('click', () => {
    card.style.display = 'none';
    dropdowns.style.display = '';
    state.useLastVisit = false;
  });
  document.getElementById('regionSelect').addEventListener('change', e => { state.region = e.target.value; });
  document.getElementById('branchSelect').addEventListener('change', e => {
    state.branch = e.target.options[e.target.selectedIndex]?.text || '';
  });
  document.getElementById('advisorSelect').addEventListener('change', e => {
    state.advisor = e.target.value ? (e.target.options[e.target.selectedIndex]?.text || '') : '';
  });

  // Branch panel
  document.getElementById('branchSelectAuto').addEventListener('change', e => {
    state.branchKey = e.target.value;
    state.branch    = e.target.options[e.target.selectedIndex]?.text || '';
    document.getElementById('autoAssignNote').style.display = e.target.value ? '' : 'none';
  });
}

// ─── Observation Chips ───────────────────────────────────────
function toggleObs(chip) {
  const key = chip.dataset.obs;
  if (state.observations.has(key)) {
    state.observations.delete(key); chip.classList.remove('selected');
  } else {
    state.observations.add(key); chip.classList.add('selected');
  }
  const n = state.observations.size;
  document.getElementById('obsCount').textContent = n > 0
    ? `${n} observación${n > 1 ? 'es' : ''} seleccionada${n > 1 ? 's' : ''}`
    : '';
}

// ─── Calendar ────────────────────────────────────────────────
const MONTHS = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const DOW    = ['L','M','X','J','V','S','D'];

function renderCalendar() {
  const grid  = document.getElementById('calendarGrid');
  const label = document.getElementById('calMonthLabel');
  const today = new Date(); today.setHours(0,0,0,0);

  label.textContent = `${MONTHS[calMonth]} ${calYear}`;
  grid.innerHTML = '';

  DOW.forEach(d => {
    const h = document.createElement('div'); h.className = 'cal-header'; h.textContent = d; grid.appendChild(h);
  });

  const firstDay = new Date(calYear, calMonth, 1).getDay();
  const offset   = firstDay === 0 ? 6 : firstDay - 1;
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

  for (let i = 0; i < offset; i++) {
    const e = document.createElement('div'); e.className = 'cal-day empty'; grid.appendChild(e);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(calYear, calMonth, d); date.setHours(0,0,0,0);
    const dow  = date.getDay();
    const cell = document.createElement('div');
    cell.textContent = d;

    if (date < today) {
      cell.className = 'cal-day past';
    } else {
      const isSelected = state.date && state.date.getTime() === date.getTime();
      const isWeekend  = dow === 0 || dow === 6;
      const isToday    = date.getTime() === today.getTime();
      const isAvail    = AVAILABLE_DAYS.has(d) && !isWeekend;

      if (isSelected) {
        cell.className = 'cal-day selected';
        cell.addEventListener('click', () => {
          state.date = null; state.time = null; hideTimeSlots(); renderCalendar(); updateDateSummary();
        });
      } else if (isAvail) {
        cell.className = 'cal-day available';
        cell.addEventListener('click', () => {
          state.date = date; state.time = null; renderCalendar(); showTimeSlots(); updateDateSummary();
        });
      } else {
        cell.className = 'cal-day' + (isToday ? ' today' : '');
      }
    }
    grid.appendChild(cell);
  }
}

function showTimeSlots() {
  const amSlots    = ['08:00','08:30','09:00','09:30','10:00','10:30'];
  const pmSlots    = ['14:00','14:30','15:00','15:30','16:00','16:30'];
  const slotsAM    = document.getElementById('slotsAM');
  const slotsPmLbl = document.getElementById('slotsPmLbl');
  const slotsPM    = document.getElementById('slotsPM');
  const timeHdr    = document.getElementById('timeHdr');

  timeHdr.textContent = `Horarios disponibles — ${state.date.getDate()} de ${MONTHS[state.date.getMonth()].toLowerCase()}`;

  const makeSlot = (time, container) => {
    const btn = document.createElement('button');
    btn.className = 'time-slot-btn'; btn.textContent = time;
    if (BOOKED_TIMES.has(time)) { btn.classList.add('booked'); btn.disabled = true; }
    else {
      if (state.time === time) btn.classList.add('selected');
      btn.addEventListener('click', () => selectTime(time));
    }
    container.appendChild(btn);
  };

  slotsAM.innerHTML = ''; slotsPM.innerHTML = '';
  amSlots.forEach(t => makeSlot(t, slotsAM));
  pmSlots.forEach(t => makeSlot(t, slotsPM));
  slotsAM.classList.remove('hidden');
  slotsPmLbl.classList.remove('hidden');
  slotsPM.classList.remove('hidden');
}

function hideTimeSlots() {
  ['slotsAM','slotsPmLbl','slotsPM'].forEach(id => document.getElementById(id).classList.add('hidden'));
  document.getElementById('timeHdr').textContent = 'Selecciona una fecha para ver horarios disponibles';
  const badge = document.getElementById('autoAdvisorBadge');
  if (badge) { badge.classList.add('hidden'); badge.innerHTML = ''; }
  state.autoAdvisor = '';
}

function autoAssignAdvisor(branchKey, time) {
  const list = BRANCH_ADVISORS[branchKey] || ['Juan Pérez Soto'];
  const idx  = parseInt(time.replace(':', ''), 10) % list.length;
  return list[idx];
}

function selectTime(time) {
  state.time = time;
  document.querySelectorAll('.time-slot-btn:not(.booked)').forEach(b => {
    b.classList.toggle('selected', b.textContent === time);
  });

  if (state.bookingMode === 'branch') {
    state.autoAdvisor = autoAssignAdvisor(state.branchKey, time);
    const badge = document.getElementById('autoAdvisorBadge');
    badge.innerHTML = `<span class="aai">&#10003;</span> Asesor asignado: <strong>${state.autoAdvisor}</strong>`;
    badge.classList.remove('hidden');
  }

  updateDateSummary();
  revealSection('contactSection');
}

function updateDateSummary() {
  const el = document.getElementById('dateSummary');
  if (state.date && state.time) {
    el.textContent = `${formatDateShort(state.date)} · ${state.time} hrs`;
  } else if (state.date) {
    el.textContent = `${formatDateShort(state.date)} — elige un horario`;
  } else {
    el.textContent = '';
  }
}

// ─── Summary Builder (Screen 3) ──────────────────────────────
function buildSummary() {
  let branchLabel, advisorLabel;
  if (state.bookingMode === 'branch') {
    branchLabel  = state.branch       || '—';
    advisorLabel = state.autoAdvisor  || 'Auto-asignado';
  } else {
    branchLabel  = state.useLastVisit ? LAST_VISIT.branch  : (state.branch  || '—');
    advisorLabel = state.useLastVisit ? LAST_VISIT.advisor : (state.advisor || 'Sin preferencia');
  }

  const obsText = state.observations.size
    ? Array.from(state.observations).map(k => {
        const chip = document.querySelector(`.obs-chip[data-obs="${k}"]`);
        return chip ? chip.textContent.trim() : k;
      }).join(', ')
    : 'Ninguna';

  const sections = [
    { title: 'Vehículo', rows: [
        { label: 'Vehículo',    value: state.vehicle?.name  || '—' },
        { label: 'Patente',     value: state.vehicle?.plate || '—' },
        { label: 'Kilometraje', value: state.mileage        || '—' },
    ]},
    { title: 'Servicio', rows: [
        { label: 'Tipo',           value: state.service?.label || '—' },
        { label: 'Observaciones',  value: obsText },
        ...(state.advisorNotes ? [{ label: 'Comentarios', value: state.advisorNotes }] : []),
    ]},
    { title: 'Agencia y Asesor', rows: [
        { label: 'Sucursal', value: branchLabel },
        { label: 'Asesor',   value: advisorLabel },
    ]},
    { title: 'Fecha y Hora', rows: [
        { label: 'Fecha', value: state.date ? formatDateFull(state.date) : '—' },
        { label: 'Hora',  value: state.time ? `${state.time} hrs`        : '—' },
    ]},
    { title: 'Contacto', rows: [
        { label: 'Nombre',   value: state.customer?.name  || '—' },
        { label: 'RUT',      value: state.customer?.rut   || '—' },
        { label: 'Correo',   value: state.customer?.email || '—' },
        { label: 'Teléfono', value: state.customer?.phone || '—' },
    ]},
  ];

  document.getElementById('summaryBody').innerHTML = sections.map(sec => `
    <div class="summary-section">
      <div class="sum-section-label">${sec.title}</div>
      ${sec.rows.map(r => `
        <div class="summary-row">
          <div class="summary-label">${r.label}</div>
          <div class="summary-value">${r.value}</div>
        </div>`).join('')}
    </div>`).join('');

  if (state.date) {
    const days = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
    document.getElementById('apptDay').textContent  = days[state.date.getDay()];
    document.getElementById('apptDate').textContent = `${state.date.getDate()} de ${MONTHS[state.date.getMonth()]}`;
    document.getElementById('apptTime').textContent = state.time ? `${state.time} hrs` : '—';
  }
  document.getElementById('apptBranch').textContent = branchLabel;

  if (!state._ref) state._ref = `KFM-${calYear}-${String(Math.floor(Math.random() * 90000) + 10000)}`;
  document.getElementById('refBadge').textContent = `Ref. ${state._ref}`;
}

// ─── Confirm Booking ─────────────────────────────────────────
function confirmBooking() {
  const check    = document.getElementById('privacyCheck');
  const privCard = document.querySelector('.privacy-card');
  if (!check.checked) {
    privCard.style.borderColor = 'var(--red)';
    setTimeout(() => privCard.style.borderColor = '', 2000);
    const custom = privCard.querySelector('.prv-custom');
    if (custom) {
      custom.style.animation = 'none';
      requestAnimationFrame(() => { custom.style.animation = 'shake 0.42s ease'; });
      custom.addEventListener('animationend', () => { custom.style.animation = ''; }, { once: true });
    }
    return;
  }

  const methodLabels = { telefono: 'teléfono', whatsapp: 'WhatsApp', correo: 'correo electrónico' };
  document.getElementById('successContactMethod').textContent = methodLabels[state.contactMethod] || 'WhatsApp';
  document.getElementById('successEmail').textContent =
    `Recibirás una confirmación en ${state.customer?.email || 'tu correo'}`;
  document.getElementById('successRef').textContent = state._ref ? `Referencia: ${state._ref}` : '';

  document.getElementById('successSummary').innerHTML = `
    <div class="sn-title">Resumen de tu cita</div>
    <div class="sn-steps" style="gap:12px">
      ${[
        ['Vehículo',    state.vehicle?.name  || '—'],
        ['Servicio',    state.service?.label || '—'],
        ['Fecha y hora', state.date ? `${formatDateFull(state.date)} · ${state.time || '—'} hrs` : '—'],
        ['Sucursal',    state.bookingMode === 'branch' ? state.branch : (state.useLastVisit ? LAST_VISIT.branch : (state.branch || '—'))],
        ['Asesor',      state.bookingMode === 'branch' ? (state.autoAdvisor || 'Auto-asignado') : (state.useLastVisit ? LAST_VISIT.advisor : (state.advisor || 'Sin preferencia'))],
      ].map(([l,v]) => `
        <div class="summary-row" style="grid-template-columns:120px 1fr">
          <div class="summary-label">${l}</div>
          <div class="summary-value">${v}</div>
        </div>`).join('')}
    </div>`;

  showStep(4);
}

// ─── Calendar export ─────────────────────────────────────────
function addToCalendar() {
  if (!state.date || !state.time) return;
  const [h, m] = state.time.split(':').map(Number);
  const start  = new Date(state.date); start.setHours(h, m, 0);
  const end    = new Date(start.getTime() + 2 * 3600000);
  const pad    = n => String(n).padStart(2, '0');
  const fmt    = d => `${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const title  = encodeURIComponent(`Servicio ${state.service?.label || 'Kaufmann'} — Kaufmann`);
  const loc    = encodeURIComponent(state.useLastVisit ? LAST_VISIT.branch : (state.branch || 'Kaufmann Chile'));
  window.open(`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${fmt(start)}/${fmt(end)}&location=${loc}`, '_blank');
}

// ─── Reset Flow ───────────────────────────────────────────────
function resetFlow() {
  Object.assign(state, {
    step: 0, vehicle: null, mileage: '', service: null,
    observations: new Set(), advisorNotes: '',
    bookingMode: null, region: '', branch: '', branchKey: '',
    advisor: '', autoAdvisor: '', useLastVisit: true,
    date: null, time: null, customer: null,
    contactMethod: 'whatsapp', _ref: null,
  });

  const plateInput = document.getElementById('plateInput');
  plateInput.value = '';
  plateInput.classList.remove('verified', 'error');
  document.getElementById('plateOk').classList.remove('visible');
  document.getElementById('autoFields').classList.remove('visible');
  document.getElementById('mileageInput').value = '';

  hideSectionsForReset();

  document.querySelectorAll('.svc-card').forEach(c => c.classList.remove('selected'));
  document.querySelectorAll('.obs-chip').forEach(c => c.classList.remove('selected'));
  document.getElementById('obsCount').textContent = '';
  document.getElementById('advisorNotes').value = '';
  document.getElementById('charCount').textContent = '0';

  document.getElementById('lastVisitCard').style.display = '';
  document.getElementById('assignDropdowns').style.display = 'none';
  ['regionSelect','branchSelect','advisorSelect'].forEach(id => { document.getElementById(id).value = ''; });

  document.querySelectorAll('.mode-option').forEach(b => b.classList.remove('selected'));
  document.getElementById('panelAdvisor').style.display = 'none';
  document.getElementById('panelBranch').style.display  = 'none';
  document.getElementById('branchSelectAuto').value = '';
  document.getElementById('autoAssignNote').style.display = 'none';
  const badge = document.getElementById('autoAdvisorBadge');
  if (badge) { badge.classList.add('hidden'); badge.innerHTML = ''; }

  ['fname','rut','email','phone'].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.value = ''; el.classList.remove('error', 'valid'); }
  });
  document.querySelectorAll('.field-error').forEach(e => e.textContent = '');

  document.querySelectorAll('.method-chip').forEach(c => {
    c.classList.toggle('active', c.dataset.method === 'whatsapp');
  });
  document.getElementById('privacyCheck').checked = false;

  calYear = new Date().getFullYear(); calMonth = new Date().getMonth();
  hideTimeSlots(); renderCalendar(); updateDateSummary();

  showStep(0);
}

// ─── Date Formatters ──────────────────────────────────────────
function formatDateShort(d) {
  const months = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}
function formatDateFull(d) {
  const days   = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
  const months = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  return `${days[d.getDay()]} ${d.getDate()} de ${months[d.getMonth()]}`;
}

// ─── Input Formatters ─────────────────────────────────────────
function formatRut(raw) {
  const v = raw.replace(/[^0-9kK]/g, '').toUpperCase();
  if (v.length <= 1) return v;
  const body = v.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return body + '-' + v.slice(-1);
}

function formatPhone(raw) {
  const digits = raw.replace(/\D/g, '');
  // Strip leading 56 if present
  const num = digits.startsWith('56') ? digits.slice(2) : digits;
  // Strip leading 9 if present (mobile)
  const local = num.startsWith('9') ? num.slice(1) : num;
  const d = local.slice(0, 8);
  if (d.length <= 4) return d.length ? `+56 9 ${d}` : '';
  return `+56 9 ${d.slice(0, 4)} ${d.slice(4)}`;
}

// ─── Inline validation (green border on valid) ────────────────
function liveValidate(inputId, test) {
  const el  = document.getElementById(inputId);
  const err = document.getElementById(`${inputId}Error`);
  const val = el.value.trim();
  if (val && test(val)) {
    el.classList.remove('error');
    el.classList.add('valid');
    if (err) err.textContent = '';
  } else {
    el.classList.remove('valid');
  }
}

// ─── Utilities ────────────────────────────────────────────────
function shake(id) {
  const el = document.getElementById(id); if (!el) return;
  el.style.animation = 'none';
  requestAnimationFrame(() => { el.style.animation = 'shake 0.42s ease'; });
  el.addEventListener('animationend', () => { el.style.animation = ''; }, { once: true });
}
function flashBorder(id, color) {
  const el = document.getElementById(id); if (!el) return;
  el.style.borderColor = color;
  setTimeout(() => { el.style.borderColor = ''; }, 2000);
}

// ─── Event Wiring ─────────────────────────────────────────────
function wireUpEvents() {
  // Home CTA
  document.getElementById('btnHomeStart').addEventListener('click', startBooking);

  // Footer navigation
  document.getElementById('btnNext').addEventListener('click', nextStep);
  document.getElementById('btnBack').addEventListener('click', prevStep);

  // Plate search
  document.getElementById('btnSearch').addEventListener('click', searchByPlate);
  document.getElementById('plateInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); searchByPlate(); }
  });
  document.getElementById('plateInput').addEventListener('input', e => {
    e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    e.target.classList.remove('verified', 'error');
    state.vehicle = null;
    document.getElementById('autoFields').classList.remove('visible');
    document.getElementById('plateOk').classList.remove('visible');
  });

  // Mileage: enter → reveal service; blur → also reveal
  const mileageInput = document.getElementById('mileageInput');
  const triggerMileageReveal = () => {
    if (state.vehicle && mileageInput.value.trim()) {
      state.mileage = mileageInput.value.trim();
      revealSection('sectionB');
    }
  };
  mileageInput.addEventListener('blur', triggerMileageReveal);
  mileageInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); mileageInput.blur(); }
  });

  // Service cards → reveal observations + assignment
  document.querySelectorAll('.svc-card').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.svc-card').forEach(c => c.classList.remove('selected'));
      btn.classList.add('selected');
      state.service = { id: btn.dataset.service, label: btn.dataset.label };
      revealSection('sectionC');
      revealSection('sectionD');
    });
  });

  // Observation chips
  document.querySelectorAll('.obs-chip').forEach(chip => {
    chip.addEventListener('click', () => toggleObs(chip));
  });

  // Textarea char counter
  const ta = document.getElementById('advisorNotes');
  ta.addEventListener('input', () => {
    document.getElementById('charCount').textContent = ta.value.length;
    state.advisorNotes = ta.value;
  });

  // Section D assignment
  initAssignment();

  // Calendar navigation
  document.getElementById('calPrev').addEventListener('click', () => {
    calMonth--; if (calMonth < 0) { calMonth = 11; calYear--; } renderCalendar();
  });
  document.getElementById('calNext').addEventListener('click', () => {
    calMonth++; if (calMonth > 11) { calMonth = 0; calYear++; } renderCalendar();
  });

  // Contact method chips
  document.querySelectorAll('.method-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.method-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      state.contactMethod = chip.dataset.method;
    });
  });

  // Name field: live validate + keyboard nav
  const fnameEl = document.getElementById('fname');
  fnameEl.addEventListener('input', () => {
    liveValidate('fname', v => v.split(' ').filter(Boolean).length >= 2);
  });
  fnameEl.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); document.getElementById('rut').focus(); }
  });

  // Email: live validate + keyboard nav
  const emailEl = document.getElementById('email');
  emailEl.addEventListener('input', () => {
    liveValidate('email', v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
  });
  emailEl.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); document.getElementById('phone').focus(); }
  });

  // Phone: auto-format + live validate + keyboard nav
  const phoneEl = document.getElementById('phone');
  phoneEl.addEventListener('input', e => {
    const pos = e.target.selectionStart;
    const prev = e.target.value;
    const fmt = formatPhone(e.target.value);
    e.target.value = fmt;
    // Restore caret to end if the formatted value grew (user typed)
    const delta = fmt.length - prev.length;
    if (delta >= 0) {
      try { e.target.setSelectionRange(pos + delta, pos + delta); } catch (_) {}
    }
    liveValidate('phone', v => v.replace(/\D/g,'').length >= 8);
  });
  phoneEl.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); phoneEl.blur(); }
  });

  // RUT: auto-format + live validate + keyboard nav
  const rutEl = document.getElementById('rut');
  rutEl.addEventListener('input', e => {
    const formatted = formatRut(e.target.value);
    e.target.value = formatted;
    e.target.classList.remove('error');
    const err = document.getElementById('rutError'); if (err) err.textContent = '';
    liveValidate('rut', v => v.replace(/[^0-9kK]/g,'').length >= 7);
  });
  rutEl.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); document.getElementById('email').focus(); }
  });

  // Confirm button
  document.getElementById('btnConfirm').addEventListener('click', confirmBooking);
}
