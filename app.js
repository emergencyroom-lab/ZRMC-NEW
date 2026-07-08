// app.js - ZRMC Operation Center Application Controller

let currentUser = null;
let currentTab = 'dashboard';
let selectedWardFilter = 'all';
let activeCharts = {};
let clockInterval = null;

document.addEventListener('DOMContentLoaded', () => {
  window.initializeState();
  checkSession();
  setupEventListeners();
  startHeaderClock();
});

// Live dynamic clock updater
function startHeaderClock() {
  updateClockDisplay();
  clockInterval = setInterval(updateClockDisplay, 1000);
}

function updateClockDisplay() {
  const clockEl = document.getElementById('header-time-date');
  if (!clockEl) return;
  const now = new Date();
  clockEl.innerText = now.toLocaleString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });
}

function stopHeaderClock() {
  if (clockInterval) {
    clearInterval(clockInterval);
    clockInterval = null;
  }
}

// Session Management
function checkSession() {
  const session = localStorage.getItem('zrmc_session');
  if (session) {
    currentUser = JSON.parse(session);
    if (currentUser.role === 'Public') {
      currentTab = 'public';
      showAppScreen();
      switchTab('public');
    } else if (currentUser.role === 'Admin') {
      currentTab = 'dashboard';
      showAppScreen();
      switchTab('dashboard');
    } else {
      currentTab = 'dashboard';
      showAppScreen();
      switchTab('dashboard');
    }
  } else {
    showGatewayScreen();
  }
}

function showGatewayScreen() {
  document.getElementById('gateway-screen').style.display = 'flex';
  document.getElementById('app-screen').style.display = 'none';
  stopHeaderClock();
}

function showAppScreen() {
  document.getElementById('gateway-screen').style.display = 'none';
  document.getElementById('app-screen').style.display = 'flex';
  startHeaderClock();
  renderHeader();
  renderNavigation();
  renderEnvironmentalTelemetry();

  const printBtn = document.getElementById('admin-print-btn');
  if (printBtn) {
    printBtn.style.display = (currentUser && currentUser.role === 'Admin') ? 'inline-block' : 'none';
  }
}

function renderHeader() {
  const profileDiv = document.getElementById('header-profile');
  if (currentUser) {
    const roleClass = currentUser.role.toLowerCase().replace(/\s+/g, '-');
    const areaText = (currentUser.assignedWard && currentUser.assignedWard !== 'None' && currentUser.assignedWard !== 'All Wards') 
      ? ` | ${currentUser.assignedWard}` 
      : '';
    
    profileDiv.innerHTML = `
      <div class="user-profile">
        <i class="fas fa-user-md"></i>
        <div class="flex flex-col text-left">
          <span class="user-name">${currentUser.name}</span>
          <span class="text-muted" style="font-size: 0.75rem;">
            <span class="user-role-badge ${roleClass}">${currentUser.role}</span>${areaText}
          </span>
        </div>
      </div>
      <button id="logout-btn" class="logout-btn" title="Sign Out">
        <i class="fas fa-sign-out-alt"></i>
      </button>
    `;
    document.getElementById('logout-btn').addEventListener('click', handleLogout);
  } else {
    profileDiv.innerHTML = '';
  }
}

function renderEnvironmentalTelemetry() {
  const currentTemp = localStorage.getItem('zrmc_current_temp') || "28.5";
  const forecastTemp = localStorage.getItem('zrmc_forecast_temp') || "31.0";
  const weatherReport = localStorage.getItem('zrmc_weather_report') || "Sunny";
  
  document.getElementById('header-current-temp').innerText = `${parseFloat(currentTemp).toFixed(1)}°C`;
  document.getElementById('header-forecast-temp').innerText = `${parseFloat(forecastTemp).toFixed(1)}°C`;
  
  const weatherWidget = document.getElementById('header-weather-report');
  if (weatherWidget) weatherWidget.innerText = weatherReport;
}

function renderNavigation() {
  const navContainer = document.getElementById('app-nav-menu');
  navContainer.innerHTML = '';
  
  if (!currentUser) return;
  
  const tabsList = [];
  
  if (currentUser.role === 'Admin') {
    tabsList.push(
      { id: 'dashboard', label: 'Command Center', icon: 'fa-tachometer-alt' },
      { id: 'beds', label: 'Bed Management', icon: 'fa-bed' },
      { id: 'admin', label: 'Admin Panel', icon: 'fa-sliders-h' }
    );
  } else if (currentUser.role === 'Ward Staff' || currentUser.role === 'Office Staff') {
    tabsList.push(
      { id: 'dashboard', label: 'Command Center', icon: 'fa-tachometer-alt' },
      { id: 'beds', label: 'Bed Management', icon: 'fa-bed' }
    );
    if (currentUser.assignedEntityId && currentUser.assignedEntityId !== 'none') {
      tabsList.push({ id: 'my-entity', label: 'My Workspace', icon: 'fa-user-md' });
    }
  }
  
  tabsList.forEach(tab => {
    const a = document.createElement('a');
    a.className = `nav-tab ${currentTab === tab.id ? 'active' : ''}`;
    a.innerHTML = `<i class="fas ${tab.icon}"></i> ${tab.label}`;
    a.addEventListener('click', () => switchTab(tab.id));
    navContainer.appendChild(a);
  });
}

function switchTab(tabId) {
  currentTab = tabId;
  renderNavigation();
  
  document.querySelectorAll('.tab-content').forEach(view => {
    view.classList.remove('active');
  });
  
  const targetView = document.getElementById(`view-${tabId}`);
  if (targetView) {
    targetView.classList.add('active');
  }
  
  destroyCharts();
  
  if (tabId === 'dashboard') {
    renderDashboardView();
  } else if (tabId === 'beds') {
    renderBedsView();
  } else if (tabId === 'admin') {
    renderAdminView();
  } else if (tabId === 'my-entity') {
    renderMyEntityView();
  }
}

function destroyCharts() {
  Object.keys(activeCharts).forEach(key => {
    if (activeCharts[key]) {
      activeCharts[key].destroy();
      activeCharts[key] = null;
    }
  });
}

// Event Listeners & Actions
function setupEventListeners() {
  document.getElementById('login-form').addEventListener('submit', handleLogin);
  
  document.getElementById('theme-toggle-btn').addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    
    const themeIcon = document.querySelector('#theme-toggle-btn i');
    themeIcon.className = newTheme === 'light' ? 'fas fa-moon' : 'fas fa-sun';
    
    if (currentTab === 'dashboard') renderDashboardCharts();
  });
  
  // Close Modals
  document.querySelectorAll('.modal-close').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('edit-entity-modal').classList.remove('active');
    });
  });
  
  // Admin creations
  document.getElementById('admin-create-entity-form').addEventListener('submit', executeCreateEntity);
  document.getElementById('admin-create-user-form').addEventListener('submit', executeCreateUser);

  // Dynamic Emergency Code registration
  const codeForm = document.getElementById('admin-create-code-form');
  if (codeForm) {
    codeForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const nameInput = document.getElementById('new-emergency-code-name');
      const newCode = nameInput.value.trim();
      if (newCode) {
        let codes = window.getState('emergency_codes_list') || ["Code White", "Code Red", "Code Blue"];
        if (!codes.includes(newCode)) {
          codes.push(newCode);
          window.saveState('emergency_codes_list', codes);
          showToast(`Emergency code added: ${newCode}`, "success");
          nameInput.value = '';
          renderDashboardView();
        } else {
          showToast("Code already exists.", "error");
        }
      }
    });
  }
  
  // Entity toggle capacity input helper
  document.getElementById('entity-class').addEventListener('change', (e) => {
    const val = e.target.value;
    document.getElementById('entity-ward-only-inputs').style.display = val === 'ward' ? 'block' : 'none';
  });
  
  // Standard user workspace submit
  document.getElementById('my-entity-status-form').addEventListener('submit', executeSaveEntityStatusAndCensus);

  // Print button click listener
  const printBtn = document.getElementById('admin-print-btn');
  if (printBtn) {
    printBtn.addEventListener('click', () => {
      const timeSpan = document.getElementById('print-report-time');
      if (timeSpan) {
        timeSpan.innerText = "Report Generated: " + new Date().toLocaleString();
      }
      window.print();
    });
  }
}

function handleLogin(e) {
  e.preventDefault();
  const usernameInput = document.getElementById('login-username').value.trim();
  const passwordInput = document.getElementById('login-password').value;
  
  const users = window.getState('users') || [];
  const user = users.find(u => u.username === usernameInput && u.password === passwordInput);
  
  if (user) {
    let assignedName = "All Wards";
    if (user.assignedEntityId !== 'all' && user.assignedEntityId !== 'none') {
      if (user.assignedEntityType === 'ward') {
        const w = (window.getState('wards') || []).find(x => x.id === user.assignedEntityId);
        assignedName = w ? w.name : user.assignedEntityId;
      } else {
        const o = (window.getState('offices') || []).find(x => x.id === user.assignedEntityId);
        assignedName = o ? o.name : user.assignedEntityId;
      }
    } else if (user.assignedEntityId === 'none') {
      assignedName = "None";
    }
    
    currentUser = {
      username: user.username,
      name: user.name,
      role: user.role,
      assignedEntityId: user.assignedEntityId,
      assignedEntityType: user.assignedEntityType,
      assignedWard: assignedName,
      permissions: user.permissions || []
    };
    
    localStorage.setItem('zrmc_session', JSON.stringify(currentUser));
    showToast(`Welcome back, ${user.name}!`, "success");
    
    currentTab = 'dashboard';
    showAppScreen();
    switchTab('dashboard');
  } else {
    showToast("Invalid credentials. Try admin / password.", "error");
  }
}

function handleLogout() {
  localStorage.removeItem('zrmc_session');
  currentUser = null;
  showToast("Logged out successfully.", "success");
  showGatewayScreen();
}

function showToast(message, type = "success") {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  let icon = "fa-info-circle";
  if (type === "success") icon = "fa-check-circle";
  if (type === "error") icon = "fa-times-circle";
  
  toast.innerHTML = `
    <i class="fas ${icon}"></i>
    <div style="flex: 1;">${message}</div>
  `;
  container.appendChild(toast);
  
  setTimeout(() => {
    toast.style.animation = "toast-in 0.3s ease reverse forwards";
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// TAB 1: Dashboard Controller
function renderDashboardView() {
  const Wards = window.getState('wards') || [];
  const Offices = window.getState('offices') || [];
  const Utilities = window.getState('utilities') || {};
  const Supplies = window.getState('supplies') || {};
  const activeCode = localStorage.getItem('zrmc_emergency_code') || 'Code White';
  const codesList = window.getState('emergency_codes_list') || ["Code White", "Code Red", "Code Blue"];
  
  // Render Emergency Code Active Bar Dynamically
  const badgesContainer = document.getElementById('dashboard-emergency-badges');
  if (badgesContainer) {
    badgesContainer.innerHTML = codesList.map(code => {
      const activeClass = (code === activeCode) ? 'active' : '';
      const baseClass = code.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
      return `<span class="code-badge ${baseClass} ${activeClass}">${code}</span>`;
    }).join('');
  }

  // RBAC for Emergency Code status
  const codeControl = document.getElementById('code-control-section');
  if (currentUser && currentUser.permissions.includes('emergency')) {
    codeControl.style.display = 'block';
    const selectEl = document.getElementById('select-emergency-code');
    if (selectEl) {
      selectEl.innerHTML = codesList.map(code => `<option value="${code}">${code}</option>`).join('');
      selectEl.value = activeCode;
      selectEl.onchange = (e) => {
        localStorage.setItem('zrmc_emergency_code', e.target.value);
        showToast(`Emergency code updated to ${e.target.value}`, "success");
        renderDashboardView();
      };
    }
  } else {
    codeControl.style.display = 'none';
  }

  // RBAC for Temperature & Weather Controls
  const tempControl = document.getElementById('temp-control-section');
  if (currentUser && currentUser.permissions.includes('temperature')) {
    tempControl.style.display = 'flex';
    document.getElementById('input-current-temp').value = localStorage.getItem('zrmc_current_temp') || "28.5";
    document.getElementById('input-forecast-temp').value = localStorage.getItem('zrmc_forecast_temp') || "31.0";
    document.getElementById('input-weather-report').value = localStorage.getItem('zrmc_weather_report') || "Sunny";
    
    document.getElementById('save-temp-btn').onclick = () => {
      const c = parseFloat(document.getElementById('input-current-temp').value);
      const f = parseFloat(document.getElementById('input-forecast-temp').value);
      const wRep = document.getElementById('input-weather-report').value.trim();
      if (!isNaN(c) && !isNaN(f)) {
        localStorage.setItem('zrmc_current_temp', c);
        localStorage.setItem('zrmc_forecast_temp', f);
        localStorage.setItem('zrmc_weather_report', wRep);
        showToast("Environmental telemetry & weather advisory updated.", "success");
        renderEnvironmentalTelemetry();
      }
    };
  } else {
    tempControl.style.display = 'none';
  }

  // Render Utilities UI
  const utilPower = document.getElementById('status-util-power');
  const utilWater = document.getElementById('status-util-water');
  const utilGen = document.getElementById('status-util-generator');
  
  if (utilPower) utilPower.innerText = Utilities.power || 'Active';
  if (utilWater) utilWater.innerText = Utilities.water || 'Active';
  if (utilGen) utilGen.innerText = Utilities.generator || 'Backup';
  
  updateCardColorClass('card-util-power', Utilities.power);
  updateCardColorClass('card-util-water', Utilities.water);
  updateCardColorClass('card-util-generator', Utilities.generator);

  // RBAC for Utilities Status
  const utilEditSection = document.getElementById('utility-edit-section');
  if (currentUser && currentUser.permissions.includes('utilities')) {
    utilEditSection.style.display = 'block';
    document.getElementById('edit-power-status').value = Utilities.power || 'Active';
    document.getElementById('edit-water-status').value = Utilities.water || 'Active';
    document.getElementById('edit-generator-status').value = Utilities.generator || 'Backup';
    
    document.getElementById('save-utilities-btn').onclick = () => {
      const powerVal = document.getElementById('edit-power-status').value;
      const waterVal = document.getElementById('edit-water-status').value;
      const genVal = document.getElementById('edit-generator-status').value;
      window.saveState('utilities', { power: powerVal, water: waterVal, generator: genVal });
      showToast("Infrastructure Utilities status updated.", "success");
      renderDashboardView();
    };
  } else {
    utilEditSection.style.display = 'none';
  }

  // Render Supplies UI including Fuel
  document.getElementById('status-supply-medical').innerText = Supplies.medical || 'Stable';
  document.getElementById('status-supply-medicine').innerText = Supplies.medicine || 'Stable';
  document.getElementById('status-supply-dietary').innerText = Supplies.dietary || 'Stable';
  document.getElementById('status-supply-oxygen').innerText = Supplies.oxygen || 'Stable';
  document.getElementById('status-supply-office').innerText = Supplies.office || 'Stable';
  document.getElementById('status-supply-fuel').innerText = Supplies.fuel || 'Stable';

  updateCardColorClass('card-supply-medical', Supplies.medical, true);
  updateCardColorClass('card-supply-medicine', Supplies.medicine, true);
  updateCardColorClass('card-supply-dietary', Supplies.dietary, true);
  updateCardColorClass('card-supply-oxygen', Supplies.oxygen, true);
  updateCardColorClass('card-supply-office', Supplies.office, true);
  updateCardColorClass('card-supply-fuel', Supplies.fuel, true);

  // RBAC for Supplies Status
  const supplyEditSection = document.getElementById('supply-edit-section');
  if (currentUser && currentUser.permissions.includes('supplies')) {
    supplyEditSection.style.display = 'block';
    document.getElementById('edit-supply-medical').value = Supplies.medical || 'Stable';
    document.getElementById('edit-supply-medicine').value = Supplies.medicine || 'Stable';
    document.getElementById('edit-supply-dietary').value = Supplies.dietary || 'Stable';
    document.getElementById('edit-supply-oxygen').value = Supplies.oxygen || 'Stable';
    document.getElementById('edit-supply-office').value = Supplies.office || 'Stable';
    document.getElementById('edit-supply-fuel').value = Supplies.fuel || 'Stable';

    document.getElementById('save-supplies-btn').onclick = () => {
      window.saveState('supplies', {
        medical: document.getElementById('edit-supply-medical').value,
        medicine: document.getElementById('edit-supply-medicine').value,
        dietary: document.getElementById('edit-supply-dietary').value,
        oxygen: document.getElementById('edit-supply-oxygen').value,
        office: document.getElementById('edit-supply-office').value,
        fuel: document.getElementById('edit-supply-fuel').value
      });
      showToast("Supply Chain stock levels saved.", "success");
      renderDashboardView();
    };
  } else {
    supplyEditSection.style.display = 'none';
  }

  // Clinical Staffing duty counts
  const totalClinicalStaff = Wards.reduce((sum, w) => sum + parseInt(w.staffCount || 0), 0);
  document.getElementById('staffing-total-count').innerText = totalClinicalStaff;

  // New KPI Calculations
  const totalPatients = Wards.reduce((sum, w) => sum + parseInt(w.patientCount || 0), 0);
  const totalOfficeStaff = Offices.reduce((sum, o) => sum + parseInt(o.staffCount || 0), 0);
  const totalStaff = totalClinicalStaff + totalOfficeStaff;

  const totalPatientsEl = document.getElementById('kpi-total-patients');
  if (totalPatientsEl) totalPatientsEl.innerText = totalPatients;

  const totalStaffEl = document.getElementById('kpi-total-staff');
  if (totalStaffEl) totalStaffEl.innerText = totalStaff;

  const officeRosterEl = document.getElementById('kpi-offices-roster');
  if (officeRosterEl) {
    if (Offices.length > 0) {
      officeRosterEl.innerHTML = Offices.map(o => `
        <div style="font-size:0.85rem; margin-bottom:4px; display:flex; justify-content:space-between; border-bottom: 1px dashed rgba(255,255,255,0.05); padding-bottom:2px;">
          <span>${o.name}</span>
          <span style="font-weight:700; color:var(--color-primary);">${o.staffCount}</span>
        </div>
      `).join('');
    } else {
      officeRosterEl.innerHTML = `<span class="text-muted" style="font-size:0.85rem;">No offices registered</span>`;
    }
  }

  // Wards analytics table
  const tbody = document.getElementById('dashboard-wards-table-body');
  tbody.innerHTML = '';
  
  Wards.forEach(w => {
    const ratioVal = w.capacity > 0 ? (w.patientCount / w.capacity) : 0;
    const ratioPercentage = Math.round(ratioVal * 100);
    
    // Choose progress bar and text color based on occupancy
    let progressColor = 'var(--color-emerald)';
    if (ratioVal >= 0.85) progressColor = 'var(--triage-1)';
    else if (ratioVal >= 0.70) progressColor = 'var(--triage-3)';

    // Edit permission validation for this row
    const canEditThisWard = (currentUser && currentUser.role === 'Admin') || 
                            (currentUser && currentUser.permissions.includes('census') && 
                             (currentUser.assignedEntityId === 'all' || currentUser.assignedEntityId === w.id));

    const actionBtn = canEditThisWard 
      ? `<button class="btn btn-secondary btn-small" onclick="window.editWardInline('${w.id}')"><i class="fas fa-edit"></i> Edit</button>`
      : `<span class="text-muted" style="font-size:0.75rem;"><i class="fas fa-lock"></i> Locked</span>`;

    tbody.innerHTML += `
      <tr>
        <td style="font-weight: 600;">${w.name}</td>
        <td><span class="badge" style="text-transform:lowercase; font-weight:600;">${w.status}</span></td>
        <td>
          <span style="font-weight:700;">${w.patientCount}</span> Patients
        </td>
        <td>${w.capacity} Beds</td>
        <td>
          <div style="display:flex; align-items:center; gap:8px;">
            <div class="progress-bar-bg" style="flex:1;">
              <div class="progress-bar-fill" style="width:${ratioPercentage}%; background-color:${progressColor};"></div>
            </div>
            <span style="font-size:0.8rem; font-weight:600;">${ratioPercentage}%</span>
          </div>
        </td>
        <td><i class="fas fa-user-nurse"></i> ${w.staffCount} Staff</td>
        <td class="no-print">${actionBtn}</td>
      </tr>
    `;
  });

  // Offices analytics table
  const officeTbody = document.getElementById('dashboard-offices-table-body');
  if (officeTbody) {
    officeTbody.innerHTML = '';
    Offices.forEach(o => {
      const canEditThisOffice = (currentUser && currentUser.role === 'Admin') || 
                              (currentUser && currentUser.permissions.includes('census') && 
                               (currentUser.assignedEntityId === 'all' || currentUser.assignedEntityId === o.id));

      const actionBtn = canEditThisOffice 
        ? `<button class="btn btn-secondary btn-small" onclick="window.editOfficeInline('${o.id}')"><i class="fas fa-edit"></i> Edit</button>`
        : `<span class="text-muted" style="font-size:0.75rem;"><i class="fas fa-lock"></i> Locked</span>`;

      officeTbody.innerHTML += `
        <tr>
          <td style="font-weight: 600;">${o.name}</td>
          <td><span class="badge" style="text-transform:lowercase; font-weight:600;">${o.status}</span></td>
          <td><i class="fas fa-user-nurse"></i> ${o.staffCount} Staff</td>
          <td class="no-print">${actionBtn}</td>
        </tr>
      `;
    });
  }

  const officeStaffBadge = document.getElementById('office-staffing-total-count');
  if (officeStaffBadge) officeStaffBadge.innerText = totalOfficeStaff;

  renderDashboardCharts();
}

function updateCardColorClass(cardId, statusText, isSupply = false) {
  const card = document.getElementById(cardId);
  if (!card) return;
  
  card.className = isSupply ? 'supply-card' : 'utility-card';
  
  if (statusText === 'Active' || statusText === 'Stable') {
    card.classList.add('status-ok');
  } else if (statusText === 'Backup' || statusText === 'Low') {
    card.classList.add('status-warn');
  } else if (statusText === 'Critical' || statusText === 'Offline') {
    card.classList.add('status-critical');
  }
}

window.editWardInline = function(wardId) {
  const Wards = window.getState('wards') || [];
  const ward = Wards.find(w => w.id === wardId);
  if (!ward) return;
  
  // Prompt input
  const newPatients = prompt(`Update Patient Count for ${ward.name} (Max: ${ward.capacity}):`, ward.patientCount);
  if (newPatients === null) return;
  const pCount = parseInt(newPatients);
  if (isNaN(pCount) || pCount < 0 || pCount > ward.capacity) {
    alert("Invalid patient count.");
    return;
  }
  
  const newStaff = prompt(`Update Staff Count for ${ward.name}:`, ward.staffCount);
  if (newStaff === null) return;
  const sCount = parseInt(newStaff);
  if (isNaN(sCount) || sCount < 0) {
    alert("Invalid staff count.");
    return;
  }

  const allowedStatuses = ["fully operational", "near full capacity", "full capacity", "over capacity", "under maintenance", "closed"];
  const newStatus = prompt(`Update Status for ${ward.name} (${allowedStatuses.join(', ')}):`, ward.status);
  if (newStatus === null) return;
  const normalizedStatus = newStatus.trim().toLowerCase();
  if (!allowedStatuses.includes(normalizedStatus)) {
    alert("Invalid operational status. Must be one of the pre-defined options.");
    return;
  }
  
  ward.patientCount = pCount;
  ward.staffCount = sCount;
  ward.status = normalizedStatus;
  window.saveState('wards', Wards);
  showToast(`${ward.name} metrics updated successfully.`, "success");
  renderDashboardView();
};

function renderDashboardCharts() {
  const isLight = document.documentElement.getAttribute('data-theme') === 'light';
  const labelColor = isLight ? '#475569' : '#94a3b8';
  
  const Wards = window.getState('wards') || [];
  const wardNames = Wards.map(w => w.name);
  const wardOccupied = Wards.map(w => w.patientCount);
  const wardCapacities = Wards.map(w => w.capacity);

  const ctxCensus = document.getElementById('chart-census-dist').getContext('2d');
  activeCharts['census'] = new Chart(ctxCensus, {
    type: 'bar',
    data: {
      labels: wardNames,
      datasets: [
        {
          label: 'Occupied Beds',
          data: wardOccupied,
          backgroundColor: 'rgba(13, 148, 136, 0.75)',
          borderColor: 'rgba(13, 148, 136, 1)',
          borderWidth: 1
        },
        {
          label: 'Total Capacity',
          data: wardCapacities,
          backgroundColor: isLight ? '#cbd5e1' : '#1e293b',
          borderWidth: 0
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { ticks: { color: labelColor } },
        y: { ticks: { color: labelColor } }
      },
      plugins: { legend: { labels: { color: labelColor } } }
    }
  });

  const ctxStaff = document.getElementById('chart-triage-dist').getContext('2d');
  const staffCounts = Wards.map(w => w.staffCount);
  
  activeCharts['staff'] = new Chart(ctxStaff, {
    type: 'doughnut',
    data: {
      labels: wardNames,
      datasets: [{
        data: staffCounts,
        backgroundColor: [
          '#0d9488', '#0284c7', '#8b5cf6', '#eab308', '#ec4899', '#f97316'
        ],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'right', labels: { color: labelColor } } }
    }
  });
}

// TAB 2: Bed Management Interactive Map
function renderBedsView() {
  const filterContainer = document.getElementById('ward-filter-container');
  filterContainer.innerHTML = '';
  
  const Wards = window.getState('wards') || [];
  
  const allBtn = document.createElement('button');
  allBtn.className = `pill-btn ${selectedWardFilter === 'all' ? 'active' : ''}`;
  allBtn.innerText = 'All Wards';
  allBtn.addEventListener('click', () => {
    selectedWardFilter = 'all';
    renderBedsView();
  });
  filterContainer.appendChild(allBtn);
  
  Wards.forEach(w => {
    const btn = document.createElement('button');
    btn.className = `pill-btn ${selectedWardFilter === w.id ? 'active' : ''}`;
    btn.innerText = w.name;
    btn.addEventListener('click', () => {
      selectedWardFilter = w.id;
      renderBedsView();
    });
    filterContainer.appendChild(btn);
  });
  
  const mapGrid = document.getElementById('ward-map-grid');
  mapGrid.innerHTML = '';
  
  Wards.forEach(w => {
    if (selectedWardFilter !== 'all' && selectedWardFilter !== w.id) return;
    
    const card = document.createElement('div');
    card.className = 'ward-card';
    
    const occupancyRatio = w.capacity > 0 ? Math.round((w.patientCount / w.capacity) * 100) : 0;
    
    let editButtonHeader = '';
    if (currentUser && currentUser.role === 'Admin') {
      editButtonHeader = `
        <button class="btn btn-secondary btn-small" onclick="window.openEditEntityModal('ward', '${w.id}')">
          <i class="fas fa-edit"></i> Configure
        </button>
      `;
    }

    card.innerHTML = `
      <div class="ward-card-header">
        <div>
          <h3>${w.name}</h3>
          <span style="font-size:0.8rem; color:var(--text-secondary);">${w.status} | ${w.details}</span>
        </div>
        <div style="display:flex; align-items:center; gap:10px;">
          <span class="badge">${w.patientCount} / ${w.capacity} Beds (${occupancyRatio}%)</span>
          ${editButtonHeader}
        </div>
      </div>
      <div class="beds-grid" id="beds-grid-${w.id}" style="margin-top:15px;"></div>
    `;
    
    mapGrid.appendChild(card);
    const bedsContainer = document.getElementById(`beds-grid-${w.id}`);
    
    for (let i = 1; i <= w.capacity; i++) {
      const bedDiv = document.createElement('div');
      if (i <= w.patientCount) {
        bedDiv.className = 'bed-item occupied';
        bedDiv.innerHTML = `
          <div class="bed-number">B${i}</div>
          <span class="bed-status-indicator"></span>
          <div class="bed-patient-name">Occupied</div>
        `;
      } else {
        bedDiv.className = 'bed-item available';
        bedDiv.innerHTML = `
          <div class="bed-number">B${i}</div>
          <span class="bed-status-indicator"></span>
          <div class="bed-patient-name">Empty</div>
        `;
      }
      bedsContainer.appendChild(bedDiv);
    }
  });
}

// TAB 3: Staff Workspace View
function renderMyEntityView() {
  if (!currentUser || currentUser.role === 'Admin' || currentUser.role === 'Public') return;
  
  const isWard = currentUser.assignedEntityType === 'ward';
  const entityId = currentUser.assignedEntityId;
  
  const entity = isWard 
    ? (window.getState('wards') || []).find(w => w.id === entityId)
    : (window.getState('offices') || []).find(o => o.id === entityId);
    
  if (!entity) {
    document.getElementById('my-entity-profile-details').innerHTML = `<p class="text-critical">Assigned area details not found.</p>`;
    return;
  }
  
  document.getElementById('my-entity-title').innerText = `${entity.name} Workspace`;
  
  const patientRow = isWard ? `
    <p><strong>Patient Occupancy:</strong> <span style="color:var(--color-primary); font-weight:700;">${entity.patientCount}</span> / ${entity.capacity} Beds</p>
    <p><strong>Bed Occupancy Ratio:</strong> <span style="font-weight:700;">${Math.round((entity.patientCount / entity.capacity) * 100)}%</span></p>
  ` : '';
  
  document.getElementById('my-entity-profile-details').innerHTML = `
    <p><strong>Assigned Role:</strong> ${currentUser.role}</p>
    ${patientRow}
    <p><strong>Active Staff On Duty:</strong> ${entity.staffCount} present</p>
    <p><strong>Current Operational Status:</strong> <span class="badge">${entity.status}</span></p>
    <p><strong>Notice / Notes:</strong> ${entity.details || 'None.'}</p>
  `;
  
  // Fill inputs
  const patientGroup = document.getElementById('my-entity-patients-group');
  if (isWard) {
    patientGroup.style.display = 'block';
    const patientInput = document.getElementById('my-entity-patients-input');
    patientInput.value = entity.patientCount;
    patientInput.max = entity.capacity;
  } else {
    patientGroup.style.display = 'none';
  }
  
  document.getElementById('my-entity-staff-input').value = entity.staffCount;
  document.getElementById('my-entity-status-select').value = entity.status;
  document.getElementById('my-entity-details-input').value = entity.details || '';
}

function executeSaveEntityStatusAndCensus(e) {
  e.preventDefault();
  const isWard = currentUser.assignedEntityType === 'ward';
  const entityId = currentUser.assignedEntityId;
  
  if (isWard) {
    const Wards = window.getState('wards') || [];
    const idx = Wards.findIndex(w => w.id === entityId);
    if (idx !== -1) {
      const pVal = parseInt(document.getElementById('my-entity-patients-input').value) || 0;
      if (pVal > Wards[idx].capacity) {
        showToast(`Patient count cannot exceed ward capacity (${Wards[idx].capacity}).`, "error");
        return;
      }
      Wards[idx].patientCount = pVal;
      Wards[idx].staffCount = parseInt(document.getElementById('my-entity-staff-input').value) || 0;
      Wards[idx].status = document.getElementById('my-entity-status-select').value;
      Wards[idx].details = document.getElementById('my-entity-details-input').value.trim();
      window.saveState('wards', Wards);
    }
  } else {
    const Offices = window.getState('offices') || [];
    const idx = Offices.findIndex(o => o.id === entityId);
    if (idx !== -1) {
      Offices[idx].staffCount = parseInt(document.getElementById('my-entity-staff-input').value) || 0;
      Offices[idx].status = document.getElementById('my-entity-status-select').value;
      Offices[idx].details = document.getElementById('my-entity-details-input').value.trim();
      window.saveState('offices', Offices);
    }
  }
  
  showToast("Workspace statuses saved.", "success");
  renderMyEntityView();
}

// TAB 4: Admin Panel View
function renderAdminView() {
  renderAdminEntities();
  renderAdminUsers();
  populateAdminUserDropdown();
  renderAdminEmergencyCodes();
}

function populateAdminUserDropdown() {
  const select = document.getElementById('user-entity-select');
  select.innerHTML = '';
  select.innerHTML += `<option value="none:none">None (General Staff / Supplies)</option>`;
  
  const Wards = window.getState('wards') || [];
  const Offices = window.getState('offices') || [];
  
  Wards.forEach(w => {
    select.innerHTML += `<option value="ward:${w.id}">Clinical: ${w.name}</option>`;
  });
  Offices.forEach(o => {
    select.innerHTML += `<option value="office:${o.id}">Office: ${o.name}</option>`;
  });
}

function renderAdminEntities() {
  const tbody = document.getElementById('admin-entities-list-body');
  tbody.innerHTML = '';
  
  const Wards = window.getState('wards') || [];
  const Offices = window.getState('offices') || [];
  
  Wards.forEach(w => {
    tbody.innerHTML += `
      <tr>
        <td style="font-weight: 600;">${w.name}</td>
        <td>Clinical</td>
        <td>
          <button class="btn btn-secondary btn-small" onclick="window.openEditEntityModal('ward', '${w.id}')"><i class="fas fa-edit"></i> Edit</button>
          <button class="btn btn-danger btn-small" onclick="window.deleteEntity('ward', '${w.id}')"><i class="fas fa-trash"></i> Delete</button>
        </td>
      </tr>
    `;
  });

  Offices.forEach(o => {
    tbody.innerHTML += `
      <tr>
        <td style="font-weight: 600;">${o.name}</td>
        <td>Office</td>
        <td>
          <button class="btn btn-secondary btn-small" onclick="window.openEditEntityModal('office', '${o.id}')"><i class="fas fa-edit"></i> Edit</button>
          <button class="btn btn-danger btn-small" onclick="window.deleteEntity('office', '${o.id}')"><i class="fas fa-trash"></i> Delete</button>
        </td>
      </tr>
    `;
  });
}

function renderAdminUsers() {
  const tbody = document.getElementById('admin-users-list-body');
  tbody.innerHTML = '';
  
  const users = window.getState('users') || [];
  users.forEach(u => {
    if (u.username === 'admin') return; // Hide master admin from delete lists
    tbody.innerHTML += `
      <tr>
        <td><strong>${u.name}</strong> (${u.username})</td>
        <td>${(u.permissions || []).join(', ')}</td>
        <td>
          <button class="btn btn-danger btn-small" onclick="window.deleteUser('${u.username}')"><i class="fas fa-user-slash"></i> Delete</button>
        </td>
      </tr>
    `;
  });
}

function executeCreateEntity(e) {
  e.preventDefault();
  const name = document.getElementById('entity-name').value.trim();
  const type = document.getElementById('entity-class').value;
  const id = name.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
  
  if (type === 'ward') {
    const Wards = window.getState('wards') || [];
    const capacity = parseInt(document.getElementById('entity-capacity').value) || 10;
    Wards.push({
      id,
      name,
      status: "Normal Operations",
      details: "New Ward initialized.",
      patientCount: 0,
      staffCount: 0,
      capacity
    });
    window.saveState('wards', Wards);
  } else {
    const Offices = window.getState('offices') || [];
    Offices.push({
      id,
      name,
      status: "Normal Operations",
      details: "New Office initialized.",
      staffCount: 0
    });
    window.saveState('offices', Offices);
  }
  
  showToast(`Registered new unit: ${name}`, "success");
  document.getElementById('entity-name').value = '';
  renderAdminView();
}

function executeCreateUser(e) {
  e.preventDefault();
  const fullname = document.getElementById('user-fullname').value.trim();
  const username = document.getElementById('user-username').value.trim();
  const password = document.getElementById('user-password').value;
  const selectVal = document.getElementById('user-entity-select').value;
  
  const [type, id] = selectVal.split(':');
  
  // Collect checked permissions
  const permissions = [];
  if (document.getElementById('perm-census').checked) permissions.push('census');
  if (document.getElementById('perm-utilities').checked) permissions.push('utilities');
  if (document.getElementById('perm-supplies').checked) permissions.push('supplies');
  if (document.getElementById('perm-emergency').checked) permissions.push('emergency');
  if (document.getElementById('perm-temp').checked) permissions.push('temperature');

  const users = window.getState('users') || [];
  if (users.some(u => u.username === username)) {
    showToast("Username already exists.", "error");
    return;
  }
  
  users.push({
    username,
    password,
    name: fullname,
    role: type === 'ward' ? 'Ward Staff' : (type === 'office' ? 'Office Staff' : 'General Staff'),
    assignedEntityId: id,
    assignedEntityType: type,
    permissions
  });
  
  window.saveState('users', users);
  showToast(`Registered user: ${username}`, "success");
  
  document.getElementById('user-fullname').value = '';
  document.getElementById('user-username').value = '';
  document.getElementById('user-password').value = '';
  
  renderAdminView();
}

window.deleteEntity = function(type, id) {
  if (!confirm("Are you sure you want to delete this clinical entity? This updates metrics immediately.")) return;
  
  if (type === 'ward') {
    let Wards = window.getState('wards') || [];
    Wards = Wards.filter(w => w.id !== id);
    window.saveState('wards', Wards);
  } else {
    let Offices = window.getState('offices') || [];
    Offices = Offices.filter(o => o.id !== id);
    window.saveState('offices', Offices);
  }
  
  showToast("Entity deleted successfully.", "success");
  renderAdminView();
};

window.deleteUser = function(username) {
  if (!confirm("Are you sure you want to delete this user?")) return;
  let users = window.getState('users') || [];
  users = users.filter(u => u.username !== username);
  window.saveState('users', users);
  showToast("User account deleted.", "success");
  renderAdminView();
};

window.openEditEntityModal = function(type, id) {
  const modal = document.getElementById('edit-entity-modal');
  document.getElementById('edit-entity-id').value = id;
  document.getElementById('edit-entity-type').value = type;
  
  const isWard = type === 'ward';
  modal.querySelector('.modal-title').innerText = isWard ? 'Edit Clinical Unit Settings' : 'Edit Office Settings';
  
  const entity = isWard 
    ? (window.getState('wards') || []).find(w => w.id === id)
    : (window.getState('offices') || []).find(o => o.id === id);
    
  if (!entity) return;
  
  document.getElementById('edit-entity-name').value = entity.name;
  
  const capGroup = document.getElementById('edit-capacity-group');
  if (isWard) {
    capGroup.style.display = 'block';
    document.getElementById('edit-entity-capacity').value = entity.capacity;
  } else {
    capGroup.style.display = 'none';
  }
  
  modal.classList.add('active');
  
  document.getElementById('edit-entity-details-form').onsubmit = (e) => {
    e.preventDefault();
    const newName = document.getElementById('edit-entity-name').value.trim();
    
    if (type === 'ward') {
      const Wards = window.getState('wards') || [];
      const idx = Wards.findIndex(w => w.id === id);
      if (idx !== -1) {
        Wards[idx].name = newName;
        Wards[idx].capacity = parseInt(document.getElementById('edit-entity-capacity').value) || Wards[idx].capacity;
        window.saveState('wards', Wards);
      }
    } else {
      const Offices = window.getState('offices') || [];
      const idx = Offices.findIndex(o => o.id === id);
      if (idx !== -1) {
        Offices[idx].name = newName;
        window.saveState('offices', Offices);
      }
    }
    
    showToast("Entity configurations saved.", "success");
    modal.classList.remove('active');
    renderAdminView();
  };
};



window.editOfficeInline = function(officeId) {
  const Offices = window.getState('offices') || [];
  const office = Offices.find(o => o.id === officeId);
  if (!office) return;
  
  const newStaff = prompt(`Update Staff Count for ${office.name}:`, office.staffCount);
  if (newStaff === null) return;
  const sCount = parseInt(newStaff);
  if (isNaN(sCount) || sCount < 0) {
    alert("Invalid staff count.");
    return;
  }

  const allowedStatuses = ["fully operational", "near full capacity", "full capacity", "over capacity", "under maintenance", "closed"];
  const newStatus = prompt(`Update Status for ${office.name} (${allowedStatuses.join(', ')}):`, office.status);
  if (newStatus === null) return;
  const normalizedStatus = newStatus.trim().toLowerCase();
  if (!allowedStatuses.includes(normalizedStatus)) {
    alert("Invalid operational status. Must be one of the pre-defined options.");
    return;
  }
  
  office.staffCount = sCount;
  office.status = normalizedStatus;
  window.saveState('offices', Offices);
  showToast(`${office.name} metrics updated successfully.`, "success");
  renderDashboardView();
};

function renderAdminEmergencyCodes() {
  const container = document.getElementById('admin-emergency-codes-list');
  if (!container) return;
  
  const codes = window.getState('emergency_codes_list') || ["Code White", "Code Red", "Code Blue"];
  const activeCode = localStorage.getItem('zrmc_emergency_code') || 'Code White';
  
  container.innerHTML = codes.map(code => {
    const isDeleteable = code !== activeCode;
    const deleteBtn = isDeleteable 
      ? `<button class="btn btn-danger btn-small" onclick="window.deleteEmergencyCode('${code}')" style="padding: 2px 6px !important;"><i class="fas fa-trash"></i></button>`
      : `<span class="text-muted" style="font-size:0.75rem;"><i class="fas fa-lock"></i> Active</span>`;
      
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; background: var(--bg-primary); padding: 8px 12px; border-radius: 6px; border: 1px solid var(--border-color);">
        <span style="font-weight:600;">${code}</span>
        ${deleteBtn}
      </div>
    `;
  }).join('');
}

window.deleteEmergencyCode = function(code) {
  if (!confirm(`Are you sure you want to delete "${code}"?`)) return;
  let codes = window.getState('emergency_codes_list') || [];
  codes = codes.filter(c => c !== code);
  window.saveState('emergency_codes_list', codes);
  showToast(`Emergency code deleted: ${code}`, "success");
  
  renderAdminView();
  renderDashboardView();
};
