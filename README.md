# Gestión de flota CIMSA

App web de Logística para controlar la flota: entregas y devoluciones (FRI-91), habilitación de conductores, desvíos, viajes de camión, imputación mensual por centro de costo, service, infracciones, siniestros e historial de cambios.

Los datos están en **Supabase** (proyecto "Flota CIMSA") y se sincronizan en tiempo real entre todos los que tienen la app abierta.

## Tecnologías

| | |
|---|---|
| Armado | [Vite](https://vite.dev) |
| Lenguaje | TypeScript |
| Interfaz | [Preact](https://preactjs.com) (misma forma de trabajar que React, pesa ~4 KB) |
| Base de datos y usuarios | Supabase (Postgres + Auth + Realtime + Storage) |
| Tests | Vitest (cálculos) y Playwright (navegador) |

## Uso

Requiere Node.js 20 o superior.

```bash
npm install
npm run dev          # abre la app en http://localhost:5173 y recarga al guardar cambios
npm test             # tests de los cálculos
npm run build        # versión para publicar en un servidor → carpeta dist/
npm run build:single # todo en un solo index.html que se abre con doble clic → carpeta dist-single/
```

Para probarla en el navegador sin tocar la base real (necesita Python con Playwright):

```bash
npm run test:e2e     # usa una base simulada con los datos de noviembre 2026
```

### Conexión a Supabase

La URL y la clave publicable ya vienen configuradas en `src/lib/supabase.ts`. Para apuntar a otro proyecto, copiá `.env.example` a `.env` y cambiá los valores.

La clave publicable es pública por diseño: lo que protege los datos son las políticas RLS de la base, que solo dejan leer y escribir a los emails cargados en la tabla `usuarios_flota`. **Nunca** pongas en la app la clave secreta (`service_role`).

Para dar acceso a una persona nueva: crear su usuario en Supabase → Authentication y agregar su email a la tabla `usuarios_flota`.

## Estructura

```
index.html                  página base (encabezado, menú, diálogo)
src/
  main.ts                   punto de entrada
  styles.css                estilos
  lib/                      lógica tipada, sin interfaz
    format.ts               fechas y formatos argentinos
    types.ts                tipos de los registros
    supabase.ts             conexión
    db.ts                   lectura/escritura en flota_docs + tiempo real
    imputacion.ts           cálculo de la imputación mensual (+ imputacion.test.ts)
    xlsx.ts                 generador del Excel de imputación
    historial.ts            lectura y textos del historial de cambios
  components/
    Historial.tsx           solapa Historial (Preact)
  legacy/
    app.ts                  resto de la interfaz, tal cual estaba en el index.html original
supabase/migrations/        SQL aplicado en la base (referencia)
e2e/                        prueba en navegador con base simulada
```

## Migración a Preact (por etapas)

La app venía en un único `index.html` con todo el código junto. La migración se hace de a partes para que la app nunca deje de funcionar:

1. **Hecho:** proyecto Vite + TypeScript. La lógica (formatos, base de datos, imputación, Excel, historial) pasó a módulos tipados con tests. La solapa **Historial** pasó a Preact. El resto de la interfaz sigue igual en `src/legacy/app.ts`.
2. **Próximo:** pasar a Preact las demás solapas, una por vez (Inicio, Vehículos, Personas, Entregas, …), moviendo sus reglas a `src/lib` con tests. Cuando no quede nada en `legacy/`, se borra.

Para migrar una solapa: crear su componente en `src/components/`, montarlo desde `legacy/app.ts` igual que `vHistorial` (y desmontarlo en `soltarPreact`), y borrar la versión vieja.

## Cálculo de la imputación

**Camionetas y autos:** US$ mensual × dólar del mes × 67 % = alquiler interno mensual; ÷ 22 = valor diario; × días de uso (contando el día de entrega y el de devolución), con tope en el valor mensual. Las entregas que cruzan de un mes a otro se cortan en cada mes. El dólar es el que se fija para el mes en Imputaciones; si no hay, el de Ajustes.

**Camiones:** se imputa el valor cargado en cada viaje de camión.

El test `src/lib/imputacion.test.ts` controla que noviembre 2026 dé $47.155.637 en camionetas y $3.191.295 en camiones, igual que la planilla.

## Cotizador de viajes de camión (opcional)

En el formulario de «Viajes de camión» se puede tildar **Calcular el valor con el cotizador**. Si no se tilda, el valor se carga a mano como siempre.

- La cuenta es la de la planilla «600 - COTIZADOR SERVICIOS DE LOGISTICA.xlsx» (hojas COTIZADOR e INFORMACIÓN SOPORTE): `src/lib/cotizador.ts`, con tests que comparan contra los resultados del Excel.
- Las tarifas salen de las tablas `parametros`, `vehiculos` (vehículos tarifados: Chasis, Semi, Semi + hidro, Pick Up, Iveco, Solo chofer) y `feriados`.
- El viaje guarda el valor y el desglose en `cot`, con la fecha del cálculo: si después cambian las tarifas, los viajes ya cargados no cambian (al abrirlos avisa cuánto daría con las tarifas actuales y se puede recalcular).
- La imputación sigue sumando el campo `valor`, venga del cotizador o cargado a mano.

## Historial de cambios

La tabla `auditoria` se completa sola con triggers de la base cada vez que alguien agrega, modifica o borra algo (también en las tablas de tarifas del cotizador). Desde la app solo se puede leer; nadie puede editarla ni borrarla.
