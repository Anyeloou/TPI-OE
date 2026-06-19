/**
 * ui.js – Renderizado de interfaz. Sin lógica de negocio.
 */

const ESTADO_LABELS = {
  idle:                 "Sin actividad",
  esperando_fecha:      "Esperando fecha de inicio",
  esperando_dias:       "Esperando cantidad de días",
  esperando_aprobacion: "Esperando aprobación del supervisor",
  fin:                  "Proceso finalizado"
};

const ESTADOS_ORDEN = [
  "idle", "esperando_fecha", "esperando_dias", "esperando_aprobacion", "fin"
];

function uiRenderEmpleados(empActivoId) {
  const el = document.getElementById("emp-list");
  el.innerHTML = "";
  DB.empleados.forEach(e => {
    const div = document.createElement("div");
    div.className = "emp-card" + (e.id === empActivoId ? " active" : "");
    div.onclick = () => window.seleccionarEmpleado(e);
    const badge =
      e.estado_bot === "active" ? '<span class="state-badge s-active">en proceso</span>'
      : e.estado_bot === "done" ? '<span class="state-badge s-done">completado</span>'
      : '<span class="state-badge s-idle">sin actividad</span>';
    div.innerHTML = `
      <div class="emp-name">${e.nombre}</div>
      <div class="emp-days">${e.dias_disponibles} días disp. · ${e.area}</div>
      ${badge}`;
    el.appendChild(div);
  });
}

function uiAddMsg(tipo, html) {
  const msgs = document.getElementById("messages");
  const div = document.createElement("div");
  div.className = "msg " + tipo;
  div.innerHTML = tipo === "bot"
    ? `<div class="bot-av">🤖</div><div class="bubble">${html}</div>`
    : `<div class="bubble">${html}</div>`;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

function uiSetQuickBtns(opciones) {
  const el = document.getElementById("quick-btns");
  el.innerHTML = "";
  opciones.forEach(txt => {
    const btn = document.createElement("button");
    btn.className = "q-btn";
    btn.textContent = txt;
    btn.onclick = () => window.onQuickBtn(txt);
    el.appendChild(btn);
  });
}

function uiSetEstadoLabel(estado) {
  document.getElementById("state-label").textContent =
    "Estado: " + (ESTADO_LABELS[estado] || estado);
}

function uiClearChat() {
  document.getElementById("messages").innerHTML = "";
  document.getElementById("quick-btns").innerHTML = "";
  document.getElementById("user-input").value = "";
}

function uiRenderDB() {
  const tbody = document.getElementById("db-body");
  const sols = DB.getAllSolicitudes();
  if (!sols.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="db-empty">Sin solicitudes.</td></tr>';
    return;
  }
  tbody.innerHTML = sols.map(s => {
    const pill =
      s.estado === "aprobada"  ? '<span class="pill pill-ok">aprobada</span>'
      : s.estado === "rechazada" ? '<span class="pill pill-no">rechazada</span>'
      : s.estado === "sin_saldo" ? '<span class="pill pill-pend">sin saldo</span>'
      : '<span class="pill pill-pend">pendiente</span>';
    return `<tr>
      <td>${s.empleado_nombre}</td>
      <td>${s.fecha_inicio}</td>
      <td>${s.dias_solicitados}</td>
      <td>${pill}</td>
    </tr>`;
  }).join("");
}

function uiRenderSaldos() {
  document.getElementById("saldo-body").innerHTML = DB.empleados.map(e => `
    <tr>
      <td>${e.nombre.split(" ")[0]}</td>
      <td><strong>${e.dias_disponibles}</strong></td>
      <td>${e.dias_tomados}</td>
    </tr>`).join("");
}

function uiRenderEstadoDiagram(estadoActual) {
  const idxActual = ESTADOS_ORDEN.indexOf(estadoActual);
  document.getElementById("estado-diagram").innerHTML = ESTADOS_ORDEN.map((e, i) => {
    const done   = i < idxActual;
    const active = i === idxActual;
    const dc = done ? "estado-dot done" : active ? "estado-dot active" : "estado-dot";
    const lc = done ? "estado-lbl done" : active ? "estado-lbl active" : "estado-lbl";
    const line = i < ESTADOS_ORDEN.length - 1 ? '<div class="estado-line"></div>' : "";
    return `<div class="estado-step">
      <div class="${dc}"></div>
      <span class="${lc}">${ESTADO_LABELS[e]}</span>
    </div>${line}`;
  }).join("");
}
