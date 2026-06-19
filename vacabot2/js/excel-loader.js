/**
 * excel-loader.js
 * Lee el archivo Excel (data/vacabot_base_de_datos.xlsx) usando SheetJS
 * y puebla los objetos globales que usa el resto de la aplicación.
 *
 * Hojas que lee:
 *   "Respuestas del Bot"  → RESPUESTAS[] (columnas: Estado, Situación, Mensaje, Tipo, Opciones rápidas)
 *   "Empleados"           → DB.empleados[]
 *
 * Si el archivo no carga (ej: se abre index.html directo sin servidor),
 * muestra un mensaje de error claro con instrucciones.
 */

// Datos que se llenarán al leer el Excel
window.RESPUESTAS = [];   // todas las filas de "Respuestas del Bot"
window.DB_LOADED  = false;

/**
 * Busca en RESPUESTAS[] la primera fila que coincida con el estado y tipo dados.
 * Reemplaza variables como [Nombre], [N], [DD/MM/AAAA] con valores reales.
 */
window.getRespuesta = function(estado, tipo, vars = {}) {
  const fila = window.RESPUESTAS.find(
    r => r.estado === estado && r.tipo === tipo
  );
  if (!fila) return `[Respuesta no encontrada: ${estado} / ${tipo}]`;

  let msg = fila.mensaje;
  for (const [k, v] of Object.entries(vars)) {
    msg = msg.replaceAll(`[${k}]`, v);
  }
  return msg;
};

/**
 * Devuelve las opciones rápidas para un estado+tipo dados.
 * Filtra por saldo si se pasan opciones numéricas y un máximo.
 */
window.getOpciones = function(estado, tipo, maxDias = 999) {
  const fila = window.RESPUESTAS.find(
    r => r.estado === estado && r.tipo === tipo
  );
  if (!fila || fila.opciones === "—" || !fila.opciones) return [];

  return fila.opciones
    .split("/")
    .map(o => o.trim())
    .filter(o => {
      const n = parseInt(o);
      return isNaN(n) || n <= maxDias;
    });
};

/**
 * Carga el Excel y llama a onReady() cuando termina,
 * o a onError(msg) si falla.
 */
window.cargarExcel = function(onReady, onError) {
  fetch("data/vacabot_base_de_datos.xlsx")
    .then(res => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.arrayBuffer();
    })
    .then(buffer => {
      const wb = XLSX.read(buffer, { type: "array" });

      // ── Hoja 1: Respuestas del Bot ──────────────────────────
      const wsResp = wb.Sheets["Respuestas del Bot"];
      if (!wsResp) throw new Error('No se encontró la hoja "Respuestas del Bot"');

      // La fila 1 es título, fila 2 subtítulo, fila 3 encabezados → datos desde fila 4
      // json_to_sheet con header: 1 devuelve arrays; usamos range manual
      const rawResp = XLSX.utils.sheet_to_json(wsResp, {
        header: ["estado","trigger","mensaje","tipo","opciones"],
        range: 3   // empieza en fila 4 (índice 3)
      });

      window.RESPUESTAS = rawResp
        .filter(r => r.estado && r.mensaje)
        .map(r => ({
          estado:   String(r.estado  || "").trim(),
          trigger:  String(r.trigger || "").trim(),
          mensaje:  String(r.mensaje || "").trim(),
          tipo:     String(r.tipo    || "").trim(),
          opciones: String(r.opciones|| "—").trim()
        }));

      // ── Hoja 2: Empleados ───────────────────────────────────
      const wsEmp = wb.Sheets["Empleados"];
      if (!wsEmp) throw new Error('No se encontró la hoja "Empleados"');

      const rawEmp = XLSX.utils.sheet_to_json(wsEmp, {
        header: ["id","nombre","legajo","area","dias_disponibles","dias_tomados","total"],
        range: 2   // fila 3 en adelante (índice 2) — fila 1 título, fila 2 headers
      });

      // Guardamos los saldos originales para el reinicio
      window.SALDOS_ORIGINALES = rawEmp
        .filter(e => e.id && e.nombre)
        .map(e => ({
          id:               Number(e.id),
          nombre:           String(e.nombre).trim(),
          legajo:           String(e.legajo || "").trim(),
          area:             String(e.area   || "").trim(),
          dias_disponibles: Number(e.dias_disponibles) || 0,
          dias_tomados:     Number(e.dias_tomados)     || 0,
          estado_bot:       "idle"
        }));

      // DB.empleados es la copia en vivo (se modifica durante la sesión)
      window.DB.empleados = window.SALDOS_ORIGINALES.map(e => ({ ...e }));

      window.DB_LOADED = true;
      onReady();
    })
    .catch(err => {
      onError(err.message);
    });
};
