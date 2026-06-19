/**
 * main.js – Punto de entrada.
 * 1. Llama a cargarExcel() → lee el .xlsx
 * 2. Cuando el Excel está listo, inicializa la UI
 * 3. Conecta eventos de usuario con la lógica del bot
 */

let empActivoId = null;

// ── 1. Cargar Excel al iniciar ────────────────────────────────
cargarExcel(
  function onReady() {
    document.getElementById("loading-screen").style.display = "none";
    document.getElementById("app-main").style.display = "grid";
    document.getElementById("db-status").textContent =
      "✅ Base de datos cargada — " + DB.empleados.length + " empleados, " +
      window.RESPUESTAS.length + " respuestas";
    document.getElementById("db-status").className = "db-status db-ok";

    uiRenderEmpleados(null);
    uiRenderDB();
    uiRenderSaldos();
    uiSetEstadoLabel(ESTADOS.IDLE);
    uiRenderEstadoDiagram(ESTADOS.IDLE);
    uiAddMsg("bot",
      "Bienvenido a <strong>VacaBot</strong> – TechSol S.A.<br>" +
      "Base de datos Excel cargada correctamente.<br>" +
      "Seleccioná un empleado del panel izquierdo para iniciar.");
  },
  function onError(msg) {
    document.getElementById("loading-screen").innerHTML = `
      <div class="loading-box error-box">
        <p class="loading-title" style="color:#c81e1e">⚠️ Error al cargar el Excel</p>
        <p class="loading-sub">${msg}</p>
        <p class="loading-file">Asegurate de abrir el proyecto con un servidor local.</p>
        <div class="error-steps">
          <p><strong>Opción 1 – VS Code:</strong><br>
          Instalá la extensión <em>Live Server</em> y hacé clic en "Go Live".</p>
          <p><strong>Opción 2 – Python:</strong><br>
          <code>cd vacabot2 && python -m http.server 8000</code><br>
          Luego abrí <code>http://localhost:8000</code></p>
          <p><strong>¿Por qué?</strong> Los navegadores bloquean la lectura de archivos
          locales por seguridad (CORS). Un servidor local lo resuelve.</p>
        </div>
      </div>`;
  }
);

// ── 2. Seleccionar empleado ────────────────────────────────────
window.seleccionarEmpleado = function(emp) {
  empActivoId = emp.id;
  emp.estado_bot = "active";
  uiClearChat();
  uiRenderEmpleados(empActivoId);
  uiRenderSaldos();

  const res = botIniciarSesion(emp);
  res.mensajes.forEach(m => uiAddMsg("bot", m));
  uiSetQuickBtns(res.quickBtns);
  uiSetEstadoLabel(res.nuevoEstado);
  uiRenderEstadoDiagram(res.nuevoEstado);
};

// ── 3. Procesar texto ─────────────────────────────────────────
function procesarTexto(txt) {
  if (!txt.trim()) return;
  uiAddMsg("user", txt);
  document.getElementById("user-input").value = "";

  if (botGetEstado() === ESTADOS.IDLE) {
    uiAddMsg("bot", "Seleccioná un empleado del panel izquierdo para iniciar.");
    return;
  }

  const res = botProcesar(txt);

  if (res.reiniciarConEmpleado) {
    window.seleccionarEmpleado(res.reiniciarConEmpleado);
    return;
  }

  (res.mensajes || []).forEach(m => uiAddMsg("bot", m));
  if (res.quickBtns !== undefined) uiSetQuickBtns(res.quickBtns);
  uiSetEstadoLabel(res.nuevoEstado);
  uiRenderEstadoDiagram(res.nuevoEstado);

  if (res.dbActualizada) { uiRenderDB(); uiRenderSaldos(); }

  if (res.nuevoEstado === ESTADOS.FIN || res.finSesion) {
    const emp = botGetEmpleado();
    if (emp) emp.estado_bot = "done";
    uiRenderEmpleados(empActivoId);
  }
}

window.sendMsg   = () => procesarTexto(document.getElementById("user-input").value.trim());
window.onQuickBtn = txt => procesarTexto(txt);

// ── 4. Reiniciar ──────────────────────────────────────────────
window.resetBot = function() {
  empActivoId = null;

  // Restaurar empleados desde saldos originales del Excel
  DB.empleados = window.SALDOS_ORIGINALES.map(e => ({ ...e }));
  DB.solicitudes = [];
  DB._nextId = 1;

  session = {
    estado: ESTADOS.IDLE, empleado: null, solicitud_id: null,
    fecha_inicio: null, dias_solicitados: null, intentos: 0
  };

  uiClearChat();
  uiRenderEmpleados(null);
  uiRenderDB();
  uiRenderSaldos();
  uiSetEstadoLabel(ESTADOS.IDLE);
  uiRenderEstadoDiagram(ESTADOS.IDLE);
  uiAddMsg("bot", "Sesión reiniciada. Seleccioná un empleado para comenzar.");
};
