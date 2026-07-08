// mockData.js - Baseline Data for ZRMC Hospital Monitoring Dashboard

window.INITIAL_USERS = [
  {
    username: "admin",
    password: "password",
    name: "Dr. Maria Santos, MD",
    role: "Admin",
    assignedEntityId: "all",
    assignedEntityType: "all",
    permissions: ["census", "utilities", "supplies", "emergency", "temperature"]
  },
  {
    username: "nurse_er",
    password: "password",
    name: "Staff Nurse Alvin Cruz",
    role: "Ward Staff",
    assignedEntityId: "er",
    assignedEntityType: "ward",
    permissions: ["census"]
  },
  {
    username: "nurse_icu",
    password: "password",
    name: "Staff Nurse Beatrice Lim",
    role: "Ward Staff",
    assignedEntityId: "icu",
    assignedEntityType: "ward",
    permissions: ["census"]
  },
  {
    username: "supply_officer",
    password: "password",
    name: "Officer Cardo Dalisay",
    role: "Office Staff",
    assignedEntityId: "none",
    assignedEntityType: "none",
    permissions: ["supplies"]
  }
];

window.INITIAL_WARDS = [
  {
    id: "er",
    name: "Emergency Room",
    status: "fully operational", // fully operational, near full capacity, full capacity, over capacity, under maintenance, closed
    details: "Seasonal flu surge ongoing.",
    patientCount: 8,
    staffCount: 6,
    capacity: 15
  },
  {
    id: "icu",
    name: "Intensive Care Unit",
    status: "near full capacity",
    details: "Beds limited. Monitoring 3 post-op recoveries.",
    patientCount: 8,
    staffCount: 5,
    capacity: 10
  },
  {
    id: "nicu",
    name: "Neonatal ICU",
    status: "fully operational",
    details: "All incubators functioning normally.",
    patientCount: 3,
    staffCount: 4,
    capacity: 8
  },
  {
    id: "gen_med",
    name: "General Medicine Ward",
    status: "fully operational",
    details: "Routine checkups active.",
    patientCount: 14,
    staffCount: 8,
    capacity: 25
  }
];

window.INITIAL_OFFICES = [
  {
    id: "pharmacy_dept",
    name: "Pharmacy Department",
    status: "fully operational",
    details: "Cold storage vaccine monitoring stable.",
    staffCount: 4
  },
  {
    id: "finance_billing",
    name: "Billing & Finance Office",
    status: "fully operational",
    details: "Discharge clearance queues processing.",
    staffCount: 3
  }
];

window.INITIAL_UTILITIES = {
  power: "Active",     // Active, Backup, Critical, Offline
  water: "Active",     // Active, Backup, Critical, Offline
  generator: "Backup"  // Active, Backup, Critical, Offline
};

window.INITIAL_SUPPLIES = {
  medical: "Stable",   // Stable, Low, Critical
  medicine: "Stable",  // Stable, Low, Critical
  dietary: "Stable",   // Stable, Low, Critical
  oxygen: "Stable",    // Stable, Low, Critical
  office: "Stable",    // Stable, Low, Critical
  fuel: "Stable"       // Stable, Low, Critical
};

window.INITIAL_EMERGENCY_CODE = "Code White";
window.INITIAL_EMERGENCY_CODES_LIST = ["Code White", "Code Red", "Code Blue"];
window.INITIAL_WEATHER_REPORT = "Sunny with light breeze, 28°C";

window.initializeState = function() {
  if (!localStorage.getItem("zrmc_initialized_v11_stable")) {
    localStorage.clear();
    
    localStorage.setItem("zrmc_users", JSON.stringify(window.INITIAL_USERS));
    localStorage.setItem("zrmc_wards", JSON.stringify(window.INITIAL_WARDS));
    localStorage.setItem("zrmc_offices", JSON.stringify(window.INITIAL_OFFICES));
    localStorage.setItem("zrmc_utilities", JSON.stringify(window.INITIAL_UTILITIES));
    localStorage.setItem("zrmc_supplies", JSON.stringify(window.INITIAL_SUPPLIES));
    localStorage.setItem("zrmc_emergency_code", window.INITIAL_EMERGENCY_CODE);
    localStorage.setItem("zrmc_emergency_codes_list", JSON.stringify(window.INITIAL_EMERGENCY_CODES_LIST));
    localStorage.setItem("zrmc_weather_report", window.INITIAL_WEATHER_REPORT);
    localStorage.setItem("zrmc_current_temp", "28.5");
    localStorage.setItem("zrmc_forecast_temp", "31.0");
    localStorage.setItem("zrmc_initialized_v11_stable", "true");
  }
};

window.getState = function(key) {
  const data = localStorage.getItem(`zrmc_${key}`);
  try {
    return data ? JSON.parse(data) : null;
  } catch(e) {
    return data;
  }
};

window.saveState = function(key, data) {
  localStorage.setItem(`zrmc_${key}`, typeof data === 'object' ? JSON.stringify(data) : data);
};
