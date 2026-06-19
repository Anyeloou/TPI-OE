/**
 * bot.js
 * Máquina de estados de VacaBot.
 * Los mensajes se obtienen desde el Excel via window.getRespuesta().
 *
 * Estados:
 *   IDLE → botIniciarSesion()
 *          ├─ saldo = 0 (Compuerta 1: NO) → FIN inmediato, sin pedir fecha ni días
 *          └─ saldo > 0 → ESPERANDO_FECHA → ESPERANDO_DIAS → ESPERANDO_APROBACION → FIN
 */

const ESTADOS = {
  IDLE:                 "idle",
  ESPERANDO_FECHA:      "esperando_fecha",
  ESPERANDO_DIAS:       "esperando_dias",
  ESPERANDO_APROBACION: "esperando_aprobacion",
  FIN:                  "fin"
};

const MAX_INTENTOS = 3;

let session = {
  estado:           ESTADOS.IDLE,
  empleado:         null,
  solicitud_id:     null,
  fecha_inicio:     null,
  dias_solicitados: null,
  intentos:         0
};

// ── Validaciones ─────────────────────────────────────────────

function validarFecha(str) {
  const m = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return { ok: false, tipo: "Error – camino infeliz", subtipo: "formato" };
  const [, d, mo, a] = m.map(Number);
  if (mo < 1 || mo > 12) return { ok: false, tipo: "Error – camino infeliz", subtipo: "mes" };
  if (d  < 1 || d  > 31) return { ok: false, tipo: "Error – camino infeliz", subtipo: "dia" };
  if (a  < 2024 || a > 2027) return { ok: false, tipo: "Error – camino infeliz", subtipo: "anio" };
  return { ok: true };
}

function validarDias(str, disponibles) {
  const n = parseInt(str);
  if (isNaN(n) || str.trim() === "") return { ok: false, tipo: "texto_invalido" };
  if (n <= 0)          return { ok: false, tipo: "cero_negativo" };
  if (n > 30)          return { ok: false, tipo: "excede_maximo" };
  if (n > disponibles) return { ok: false, tipo: "excede_saldo" };
  return { ok: true, valor: n };
}

function esAfirmativo(str) {
  const s = str.toLowerCase();
  return s.includes("sí") || s.includes("si") ||
         s.includes("apruebo") || s.includes("aprobar") || s.includes("ok");
}

// ── Máquina de estados ────────────────────────────────────────

function botIniciarSesion(empleado) {
  const disp = empleado.dias_disponibles;

  // ── COMPUERTA 1 (evaluada al inicio): ¿tiene saldo? ──────
  // Se evalúa aquí para evitar que validarDias() bloquee al empleado
  // con saldo 0 antes de llegar a la compuerta (trampa del saldo cero).
  if (disp === 0) {
    session = {
      estado: ESTADOS.FIN,
      empleado, solicitud_id: null,
      fecha_inicio: null, dias_solicitados: null, intentos: 0
    };
    // Registramos la solicitud denegada en la BD
    const sol = DB.insertSolicitud({
      empleado_id:      empleado.id,
      empleado_nombre:  empleado.nombre,
      fecha_inicio:     "—",
      dias_solicitados: 0,
      estado:           "sin_saldo"
    });
    session.solicitud_id = sol.id;
    return {
      mensajes: [
        getRespuesta("ESPERANDO_FECHA", "Bienvenida",
          { "Nombre": empleado.nombre, "N": disp }),
        getRespuesta("ESPERANDO_DIAS", "Denegación automática",
          { "Nombre": empleado.nombre })
      ],
      quickBtns:    getOpciones("ESPERANDO_DIAS", "Denegación automática"),
      nuevoEstado:  session.estado,
      dbActualizada: true
    };
  }

  // Tiene saldo → flujo normal
  session = {
    estado: ESTADOS.ESPERANDO_FECHA,
    empleado, solicitud_id: null,
    fecha_inicio: null, dias_solicitados: null, intentos: 0
  };
  return {
    mensajes: [
      getRespuesta("ESPERANDO_FECHA", "Bienvenida",
        { "Nombre": empleado.nombre, "N": disp }),
    ],
    quickBtns:   [],
    nuevoEstado: session.estado
  };
}

function botProcesar(texto) {
  const txt = texto.trim();

  // ── ESPERANDO_FECHA ──────────────────────────────────────
  if (session.estado === ESTADOS.ESPERANDO_FECHA) {
    const v = validarFecha(txt);

    if (!v.ok) {
      session.intentos++;
      if (session.intentos >= MAX_INTENTOS) {
        session.estado = ESTADOS.FIN;
        return {
          mensajes: [getRespuesta("ESPERANDO_FECHA", "Cancelación de sesión")],
          quickBtns: [], nuevoEstado: session.estado, finSesion: true
        };
      }
      // Mensaje de error específico según subtipo
      const tipoError = {
        formato: "Error – camino infeliz",
        mes:     "Error – camino infeliz",
        dia:     "Error – camino infeliz",
        anio:    "Error – camino infeliz"
      }[v.subtipo] || "Error – camino infeliz";

      // Busca la fila que coincide con el trigger del subtipo
      const triggers = {
        formato: "Fecha con formato incorrecto",
        mes:     "Mes fuera de rango",
        dia:     "Día fuera de rango",
        anio:    "Año fuera de rango"
      };
      const fila = window.RESPUESTAS.find(
        r => r.estado === "ESPERANDO_FECHA" &&
             r.tipo   === tipoError &&
             r.trigger.toLowerCase().includes(triggers[v.subtipo].toLowerCase().split(" ")[0])
      ) || window.RESPUESTAS.find(
        r => r.estado === "ESPERANDO_FECHA" && r.tipo === tipoError
      );

      let msg = fila ? fila.mensaje : "Fecha inválida.";
      msg += ` (Intento ${session.intentos}/${MAX_INTENTOS})`;
      return { mensajes: [msg], quickBtns: [], nuevoEstado: session.estado };
    }

    session.fecha_inicio = txt;
    session.intentos = 0;
    session.estado = ESTADOS.ESPERANDO_DIAS;
    const disp = session.empleado.dias_disponibles;

    return {
      mensajes: [
        getRespuesta("ESPERANDO_FECHA", "Confirmación + avance",
          { "Nombre": session.empleado.nombre, "N": disp,
            "DD/MM/AAAA": txt, "min(N,30)": Math.min(disp, 30) })
      ],
      quickBtns: getOpciones("ESPERANDO_FECHA", "Confirmación + avance", disp),
      nuevoEstado: session.estado
    };
  }

  // ── ESPERANDO_DIAS ───────────────────────────────────────
  if (session.estado === ESTADOS.ESPERANDO_DIAS) {
    const disp = session.empleado.dias_disponibles;
    const v = validarDias(txt, disp);

    if (!v.ok) {
      session.intentos++;
      if (session.intentos >= MAX_INTENTOS) {
        session.estado = ESTADOS.FIN;
        return {
          mensajes: [getRespuesta("ESPERANDO_DIAS", "Cancelación de sesión")],
          quickBtns: [], nuevoEstado: session.estado, finSesion: true
        };
      }
      const mensajesError = {
        texto_invalido: getRespuesta("ESPERANDO_DIAS", "Error – camino infeliz"),
        cero_negativo:  getRespuesta("ESPERANDO_DIAS", "Error – camino infeliz"),
        excede_maximo:  getRespuesta("ESPERANDO_DIAS", "Error – camino infeliz"),
        excede_saldo:   getRespuesta("ESPERANDO_DIAS", "Error – camino infeliz",
                          { "N": disp })
      };
      let msg = mensajesError[v.tipo] || "Entrada inválida.";
      msg += ` (Intento ${session.intentos}/${MAX_INTENTOS})`;
      return { mensajes: [msg], quickBtns: [], nuevoEstado: session.estado };
    }

    session.dias_solicitados = v.valor;
    session.intentos = 0;

    // Compuerta 1 ya evaluada en botIniciarSesion() -- si llegamos acá, hay saldo garantizado.
    const sol = DB.insertSolicitud({
      empleado_id: session.empleado.id,
      empleado_nombre: session.empleado.nombre,
      fecha_inicio: session.fecha_inicio,
      dias_solicitados: session.dias_solicitados,
      estado: "pendiente"
    });
    session.solicitud_id = sol.id;
    session.estado = ESTADOS.ESPERANDO_APROBACION;
    return {
      mensajes: [getRespuesta("ESPERANDO_DIAS", "Avance a aprobación", {
        "Nombre":       session.empleado.nombre,
        "DD/MM/AAAA":  session.fecha_inicio,
        "N":           session.dias_solicitados
      })],
      quickBtns: getOpciones("ESPERANDO_DIAS", "Avance a aprobación"),
      nuevoEstado: session.estado, dbActualizada: true
    };
  }

  // ── ESPERANDO_APROBACION ─────────────────────────────────
  if (session.estado === ESTADOS.ESPERANDO_APROBACION) {
    session.estado = ESTADOS.FIN;

    if (esAfirmativo(txt)) {
      // COMPUERTA 2: aprobado
      DB.descontarDias(session.empleado.id, session.dias_solicitados);
      DB.updateEstado(session.solicitud_id, "aprobada");
      return {
        mensajes: [getRespuesta("ESPERANDO_APROBACION", "Aprobación", {
          "N":          session.dias_solicitados,
          "DD/MM/AAAA": session.fecha_inicio,
          "Nombre":     session.empleado.nombre,
          "saldo":      session.empleado.dias_disponibles
        })],
        quickBtns: getOpciones("ESPERANDO_APROBACION", "Aprobación"),
        nuevoEstado: session.estado, dbActualizada: true
      };
    } else {
      // COMPUERTA 2: rechazado
      DB.updateEstado(session.solicitud_id, "rechazada");
      return {
        mensajes: [getRespuesta("ESPERANDO_APROBACION", "Rechazo",
          { "Nombre": session.empleado.nombre })],
        quickBtns: getOpciones("ESPERANDO_APROBACION", "Rechazo"),
        nuevoEstado: session.estado, dbActualizada: true
      };
    }
  }

  // ── FIN ──────────────────────────────────────────────────
  if (session.estado === ESTADOS.FIN) {
    if (txt.toLowerCase().includes("nueva") || txt.toLowerCase().includes("otra")) {
      return { reiniciarConEmpleado: session.empleado };
    }
    return {
      mensajes: [getRespuesta("FIN", "Informativo")],
      quickBtns: [], nuevoEstado: session.estado
    };
  }

  return {
    mensajes: [getRespuesta("IDLE", "Informativo")],
    quickBtns: [], nuevoEstado: ESTADOS.IDLE
  };
}

function botGetEstado()   { return session.estado; }
function botGetEmpleado() { return session.empleado; }
