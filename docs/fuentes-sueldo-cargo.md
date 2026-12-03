# Fuentes para sueldos por cargo en Chile

Este documento registra las 9 fuentes oficiales y autorizadas que permiten avanzar desde datos agregados por gran grupo ocupacional (`grupo-ciuo1`) hacia mediciones por ocupación (`ocupacion-ciuo4`), cargo público (`cargo-publico`) o renta publicada en aviso (`cargo-aviso`).

Ninguna fuente se integra a producción sin verificar licencia de reutilización o autorización expresa, periodo de referencia, fecha de descarga y cumplimiento del estándar de calidad estadística.

## 1. CASEN BIDAT (Ministerio de Desarrollo Social y Familia)

- **Identificador**: `mdsf-casen`
- **Granularidad**: Ocupación CIUO-08 a 4 dígitos (`oficio4_08`, nivel `ocupacion-ciuo4`).
- **Variable salarial**: `y1` (sueldo o salario líquido mensual de la ocupación principal), ponderado con factor de expansión regional/nacional.
- **Estado**: Pendiente de descarga del microdato CSV en `data/raw/casen/*.csv`. Script preparado en `scripts/data/casen.ts`.
- **Criterio de publicación**: Solo celdas con `n >= 60`, `gdl >= 9` y `CV <= 15%`, deflactadas con el IPC oficial del INE.

## 2. INE ESI a 2-4 dígitos (Instituto Nacional de Estadísticas)

- **Identificador**: `ine-esi` (tabulados especiales vía Ley 20.285)
- **Granularidad**: Subgrupos y grupos primarios CIUO-08.CL a 2, 3 o 4 dígitos (`ocupacion-ciuo4`).
- **Limitación actual**: La base pública de personas de la ESI entrega la ocupación únicamente a 1 dígito (gran grupo).
- **Acción**: Solicitud formal vía Ley 20.285 (Transparencia) cuyo borrador se encuentra en `docs/solicitudes-permiso-datos.md`.

## 3. Empleos Públicos (Dirección Nacional del Servicio Civil)

- **Identificador**: `empleos-publicos`
- **Granularidad**: Cargo específico con renta bruta publicada en el llamado (`cargo-publico`).
- **Cobertura**: Concursos públicos de la Administración Central del Estado (profesionales, técnicos, jefaturas y directivos).
- **Estado**: Pendiente de autorización de feed o API por el Servicio Civil.

## 4. Transparencia Activa y Escala Única de Sueldos (EUS)

- **Identificador**: `transparencia-eus`
- **Granularidad**: Cargo, estamento y grado en organismos públicos (`cargo-publico`).
- **Cobertura**: Planillas de remuneraciones de planta, contrata y honorarios publicadas por Ley 20.285 junto a la EUS de Dipres.
- **Estado**: Pendiente de normalización de glosas y mapeo a cargos del catálogo.

## 5. Bolsa Nacional de Empleo (BNE)

- **Identificador**: `bne`
- **Granularidad**: Aviso individual con código CIUO o título de cargo (`cargo-aviso`).
- **Limitación**: No todos los avisos declaran renta líquida o bruta; requiere separar ofertas con renta informada de ofertas sin renta.
- **Estado**: Pendiente de autorización de acceso al catálogo vía Mesa de Ayuda BNE.

## 6. SENCE SABE (Sistema de Análisis de Bolsas de Empleo)

- **Identificador**: `sence-sabe`
- **Granularidad**: Ocupación CIUO-08.CL a 4 dígitos y demanda de habilidades/requisitos por región.
- **Uso principal**: Demanda laboral, requisitos frecuentes y contexto de mercado por ocupación (complemento cualitativo y de vacantes).
- **Estado**: Pendiente de autorización de reutilización de agregados.

## 7. mifuturo.cl (Mineduc / SIES)

- **Identificador**: `mifuturo-sies`
- **Granularidad**: Carrera genérica e institución de educación superior (empleabilidad al primer año e ingreso bruto al cuarto año).
- **Uso en MiApoyo**: No se reproducen cifras sin autorización; las fichas de carreras enlazan directamente a las fichas institucionales en `www.programbi.com/datos/carreras/`.
- **Estado**: Pendiente de autorización formal del SIES.

## 8. Superintendencia de Pensiones y AFC (registros administrativos)

- **Identificador**: `sp-afc`
- **Granularidad**: Rama de actividad económica, tamaño de empresa, región y tramo etario sobre cotizaciones previsionales reales.
- **Limitación**: No desagrega por cargo ni por código CIUO, pero aporta referencia administrativa de ingresos imponibles sin error muestral de encuesta.
- **Estado**: Evaluado como referencia complementaria; pendiente de definición de serie agregada.

## 9. Ofertas laborales autorizadas (feeds propios de empleadores)

- **Identificador**: `cargo-aviso` (avisos directos autorizados)
- **Granularidad**: Cargo específico publicado directamente por el empleador con rango salarial explícito (`cargo-aviso`).
- **Criterio**: Solo se integran avisos con permiso explícito del empleador o feed autorizado, separando siempre la renta ofrecida en avisos de la mediana de ocupados medida por el INE.
