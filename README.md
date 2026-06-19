## Simulador de gestion de vacaciones: 

TPI– Organización Empresarial  
Tecnicatura Universitaria en Programación (TUPaD) – UTN
-------------------------------------------------------------
Instrucciones: 

Este proyecto **lee el archivo Excel** `data/vacabot_base_de_datos.xlsx` al iniciar.
Por seguridad, los navegadores bloquean la lectura de archivos locales directamente.
**Necesitás un servidor local.** 

### Opción 1 – VS Code (recomendada)
1. Abrí la carpeta `vacabot2` en VS Code
2. Instalá la extensión **Live Server**
3. Hacé clic en **"Go Live"** en la barra inferior
4. Se abre automáticamente en `http://127.0.0.1:5500`

### Opción 2 – Python 
```bash
cd vacabot2
python -m http.server 8000
```
Luego abri `http://localhost:8000` en tu navegador.

-----------------------------------------------------------------

## Estructura:

```
vacabot2/
├── index.html                      ← Interfaz principal
├── README.md
├── data/
│   └── vacabot_base_de_datos.xlsx  ← BASE DE DATOS (editá acá)
├── css/
│   └── styles.css
└── js/
    ├── excel-loader.js   ← Lee el Excel con SheetJS
    ├── database.js       ← Almacén en memoria (sesión activa)
    ├── bot.js            ← Máquina de estados + lógica de negocio
    ├── ui.js             ← Renderizado de la interfaz
    └── main.js           ← Punto de entrada
```
--------------------------------------------------------------------

## Edicion de la base de datos:

Abrí `data/vacabot_base_de_datos.xlsx`

### Hoja "Respuestas del Bot"
Cada fila es una posible respuesta del chatbot. Las columnas son:

| Columna | Descripción |
|---------|-------------|
| Estado del bot | En qué estado está la máquina cuando se usa esta respuesta |
| Situación / Trigger | Qué condición activa este mensaje |
| Mensaje que envía el bot | El texto que verá el usuario |
| Tipo de respuesta | Categoría interna |
| Opciones rápidas | Botones que aparecen tras el mensaje (separados por `/`) |

**Variables disponibles en los mensajes:**
- `[Nombre]` → nombre del empleado
- `[N]` → número de días
- `[DD/MM/AAAA]` → fecha ingresada

### Hoja "Empleados"
Nombres, áreas, y saldos de días. Al recargar la página, el bot usa los datos actualizados.

### Hoja "Solicitudes"
Plantilla de referencia. Las solicitudes reales se registran en memoria durante la sesión.

---------------------------------------------------------------------------------------------

## Stack utilizado:

| Capa | Tecnología | Justificación |
|------|-----------|---------------|
| Interfaz | HTML5 + CSS3 | Sin instalación, corre en navegador |
| Lógica | JavaScript ES6+ | Máquina de estados, validaciones |
| Base de datos | Excel (.xlsx) leído con SheetJS | Editable sin código |
| Librería | SheetJS (xlsx@0.18.5) | Lee `.xlsx` en el navegador |

--------------------------------------------------------------------------------------------

## Máquina de estados

```
IDLE
 └─► ESPERANDO_FECHA
       ├─ fecha inválida (hasta 3 intentos) ──► ESPERANDO_FECHA
       └─ fecha válida ──────────────────────► ESPERANDO_DIAS
             ├─ entrada inválida (hasta 3) ──► ESPERANDO_DIAS
             ├─ sin saldo (Compuerta 1: NO) ► FIN (denegada)
             └─ con saldo (Compuerta 1: SÍ) ► ESPERANDO_APROBACION
                   ├─ aprobado (Compuerta 2: SÍ) ► FIN (aprobada)
                   └─ rechazado (Compuerta 2: NO) ► FIN (rechazada)
FIN ──► nueva solicitud ──► ESPERANDO_FECHA
```

---

## Autores

Fernando Torres - Francisco Ortiz
Organización Empresarial - TUPaD
Prof. Titular: Gabriela Martínez
