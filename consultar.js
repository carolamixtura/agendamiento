/* ════════════════════════════════════════════════
   KAUFMANN — Consultar Reserva
   consultar.js — Single-page state flow
   ════════════════════════════════════════════════ */

'use strict';

const BOOKING_DB = {
  'KFM-2026-12345': {
    ref:     'KFM-2026-12345',
    name:    'Carlos Pérez Morales',
    rut:     '12.345.678-9',
    plate:   'ABCD12',
    vehicle: 'Mercedes-Benz GLE 350',
    service: 'Mantenimiento',
    date:    new Date(2026, 6, 15),
    time:    '09:00',
    branch:  'Agencia Las Condes',
    advisor: 'Juan Pérez Soto',
  },
  'KFM-2026-67890': {
    ref:     'KFM-2026-67890',
    name:    'Ana Torres Vera',
    rut:     '11.222.333-4',
    plate:   'BCDE34',
    vehicle: 'Mercedes-Benz GLC 300 4MATIC',
    service: 'Reparación',
    date:    new Date(2026, 6, 19),
    time:    '10:30',
    branch:  'Agencia Providencia',
    advisor: 'Pedro Silva Ramírez',
  },
};

const MONTHS = [
  'Enero','Febrero','Marzo','Abril','Mayo','Junio',
  'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre',
];
const DAYS = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];

let currentBooking = null;

// ─── Init ────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  wireEvents();
});

function wireEvents() {
  const rutEl  = document.getElementById('cqRut');
  const plateEl= document.getElementById('cqPlate');
  const codeEl = document.getElementById('cqCode');

  rutEl.addEventListener('input', e => {
    e.target.value = formatRut(e.target.value);
    clearFieldState('cqRut', 'cqRutError');
  });
  plateEl.addEventListener('input', e => {
    e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    clearFieldState('cqPlate', 'cqPlateError');
  });
  codeEl.addEventListener('input', () => clearFieldState('cqCode', 'cqCodeError'));

  [rutEl, plateEl, codeEl].forEach(el => {
    el.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doSearch(); } });
  });

  document.getElementById('btnConsultar').addEventListener('click', doSearch);

  document.getElementById('btnReschedule').addEventListener('click', () => {
    window.location.href = './index.html';
  });
  document.getElementById('btnCancelInit').addEventListener('click', showCancelConfirm);
  document.getElementById('btnCancelBack').addEventListener('click', showFound);
  document.getElementById('btnCancelConfirm').addEventListener('click', doCancel);
}

// ─── Search ──────────────────────────────────────────────────
function doSearch() {
  const rut   = document.getElementById('cqRut').value.trim();
  const plate = document.getElementById('cqPlate').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const code  = document.getElementById('cqCode').value.trim().toUpperCase();

  let ok = true;
  if (!rut || rut.replace(/[^0-9kK]/g, '').length < 7) {
    markError('cqRut', 'cqRutError', 'Ingresa un RUT válido'); ok = false;
  }
  if (!plate || plate.length < 5) {
    markError('cqPlate', 'cqPlateError', 'Ingresa una patente válida'); ok = false;
  }
  if (!code || code.length < 5) {
    markError('cqCode', 'cqCodeError', 'Ingresa el código de reserva'); ok = false;
  }
  if (!ok) return;

  const btn = document.getElementById('btnConsultar');
  btn.disabled = true;
  btn.innerHTML = '<span class="loading-dots"><span></span><span></span><span></span></span>';

  setTimeout(() => {
    btn.disabled    = false;
    btn.textContent = 'Consultar Reserva';

    const normalized = code.startsWith('KFM-') ? code : `KFM-${code}`;
    const booking    = BOOKING_DB[normalized] || BOOKING_DB[code];

    if (booking && booking.plate === plate) {
      currentBooking = booking;
      showFound();
    } else {
      markError('cqCode', 'cqCodeError', 'No encontramos una reserva con estos datos');
      shake('cqCode');
    }
  }, 720);
}

// ─── State transitions ────────────────────────────────────────
function transitionTo(targetId) {
  const all = document.querySelectorAll('.cq-state');
  all.forEach(el => {
    if (el.id === targetId) {
      el.style.display = '';
      el.classList.remove('cq-enter');
      requestAnimationFrame(() => el.classList.add('cq-enter'));
    } else {
      el.classList.remove('cq-enter');
      el.style.display = 'none';
    }
  });
  document.getElementById('cqScreen').scrollTop = 0;
}

function showFound() {
  if (!currentBooking) return;
  buildFoundView(currentBooking);
  transitionTo('stateFound');
}

function showCancelConfirm() {
  const b = currentBooking;
  const dateStr = `${DAYS[b.date.getDay()]} ${b.date.getDate()} de ${MONTHS[b.date.getMonth()].toLowerCase()} · ${b.time} hrs`;
  document.getElementById('cancelRef').textContent = `${b.ref} — ${dateStr} — ${b.branch}`;
  transitionTo('stateCancel');
}

function doCancel() {
  const btn = document.getElementById('btnCancelConfirm');
  btn.disabled = true;
  btn.innerHTML = '<span class="loading-dots"><span></span><span></span><span></span></span>';
  setTimeout(() => {
    buildCancelledView(currentBooking);
    transitionTo('stateCancelled');
  }, 640);
}

// ─── View builders ────────────────────────────────────────────
function buildFoundView(b) {
  document.getElementById('foundRef').textContent = `Código: ${b.ref}`;

  document.getElementById('foundDay').textContent    = DAYS[b.date.getDay()];
  document.getElementById('foundDate').textContent   = `${b.date.getDate()} de ${MONTHS[b.date.getMonth()]}`;
  document.getElementById('foundTime').textContent   = `${b.time} hrs`;
  document.getElementById('foundBranch').textContent = b.branch;

  const sections = [
    { title: 'Cliente', rows: [
      { label: 'Nombre', value: b.name  },
      { label: 'RUT',    value: b.rut   },
    ]},
    { title: 'Vehículo', rows: [
      { label: 'Patente',  value: b.plate   },
      { label: 'Vehículo', value: b.vehicle },
    ]},
    { title: 'Servicio', rows: [
      { label: 'Tipo',     value: b.service },
      { label: 'Sucursal', value: b.branch  },
      { label: 'Asesor',   value: b.advisor },
    ]},
    { title: 'Cita', rows: [
      { label: 'Fecha', value: `${DAYS[b.date.getDay()]} ${b.date.getDate()} de ${MONTHS[b.date.getMonth()].toLowerCase()}` },
      { label: 'Hora',  value: `${b.time} hrs` },
    ]},
  ];

  document.getElementById('foundBody').innerHTML = sections.map(sec => `
    <div class="summary-section">
      <div class="sum-section-label">${sec.title}</div>
      ${sec.rows.map(r => `
        <div class="summary-row">
          <div class="summary-label">${r.label}</div>
          <div class="summary-value">${r.value}</div>
        </div>`).join('')}
    </div>`).join('');
}

function buildCancelledView(b) {
  document.getElementById('cancelledRef').textContent = b.ref;

  document.getElementById('cancelledDetail').innerHTML = `
    <div class="sn-title" style="padding:var(--s-5) var(--s-6) var(--s-3)">Detalle de la reserva anulada</div>
    <div style="padding:0 var(--s-6) var(--s-6);display:flex;flex-direction:column;gap:var(--s-2)">
      ${[
        ['Código',   b.ref],
        ['Fecha',    `${DAYS[b.date.getDay()]} ${b.date.getDate()} de ${MONTHS[b.date.getMonth()].toLowerCase()}`],
        ['Hora',     `${b.time} hrs`],
        ['Sucursal', b.branch],
      ].map(([l, v]) => `
        <div class="summary-row" style="grid-template-columns:100px 1fr">
          <div class="summary-label">${l}</div>
          <div class="summary-value">${v}</div>
        </div>`).join('')}
    </div>`;
}

// ─── Helpers ──────────────────────────────────────────────────
function formatRut(raw) {
  const v = raw.replace(/[^0-9kK]/g, '').toUpperCase();
  if (v.length <= 1) return v;
  const body = v.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return body + '-' + v.slice(-1);
}

function markError(inputId, errorId, msg) {
  const el  = document.getElementById(inputId);
  const err = document.getElementById(errorId);
  el.classList.add('error'); el.classList.remove('valid');
  if (err) err.textContent = msg;
}

function clearFieldState(inputId, errorId) {
  const el  = document.getElementById(inputId);
  const err = document.getElementById(errorId);
  el.classList.remove('error', 'valid');
  if (err) err.textContent = '';
}

function shake(id) {
  const el = document.getElementById(id); if (!el) return;
  el.style.animation = 'none';
  requestAnimationFrame(() => { el.style.animation = 'shake 0.42s ease'; });
  el.addEventListener('animationend', () => { el.style.animation = ''; }, { once: true });
}
