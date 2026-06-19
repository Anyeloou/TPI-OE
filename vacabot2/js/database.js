/**
 * database.js
 * Almacén en memoria para la sesión activa.
 * Los datos iniciales (empleados, respuestas) se cargan desde el Excel
 * a través de excel-loader.js.
 *
 * Diccionario de datos:
 *
 * DB.empleados[]
 *   id               number  – identificador único
 *   nombre           string  – nombre completo
 *   legajo           string  – número de legajo
 *   area             string  – área de la empresa
 *   dias_disponibles number  – saldo de días restantes
 *   dias_tomados     number  – días ya utilizados en el año
 *   estado_bot       string  – idle | active | done
 *
 * DB.solicitudes[]
 *   id               number  – autoincremental
 *   empleado_id      number  – FK a empleados.id
 *   empleado_nombre  string  – nombre desnormalizado
 *   fecha_inicio     string  – DD/MM/AAAA
 *   dias_solicitados number  – cantidad de días pedidos
 *   estado           string  – aprobada | rechazada | sin_saldo | pendiente
 *   timestamp        string  – fecha/hora de creación
 */

window.DB = {
  empleados:   [],   // se puebla desde Excel al iniciar
  solicitudes: [],
  _nextId:     1,

  getEmpleado(id) {
    return this.empleados.find(e => e.id === id) || null;
  },

  insertSolicitud({ empleado_id, empleado_nombre, fecha_inicio, dias_solicitados, estado }) {
    const sol = {
      id: this._nextId++,
      empleado_id,
      empleado_nombre,
      fecha_inicio,
      dias_solicitados,
      estado,
      timestamp: new Date().toLocaleString("es-AR")
    };
    this.solicitudes.push(sol);
    return sol;
  },

  updateEstado(id, nuevoEstado) {
    const s = this.solicitudes.find(s => s.id === id);
    if (s) s.estado = nuevoEstado;
  },

  descontarDias(empleadoId, dias) {
    const e = this.getEmpleado(empleadoId);
    if (e) { e.dias_disponibles -= dias; e.dias_tomados += dias; }
  },

  getAllSolicitudes() {
    return [...this.solicitudes].reverse();
  }
};
