# Conectores de ofertas

Jobicy está habilitado para avisos remotos con cobertura declarada en Chile, Latinoamérica o todo el mundo. Se usa su API pública, se atribuye cada aviso a Jobicy y «Postular» abre la publicación que devuelve el proveedor. BNE, Empleos Públicos y Get on Board siguen pendientes para este buscador. Las bolsas excluidas carecen de conectores. [Permiso de Jobicy](https://jobicy.com/jobs-rss-feed#fair-use)

## Añadir una fuente con autorización

Habilita la ingestión cuando el responsable autorice expresamente su uso en el catálogo, el calce, los avisos y la adaptación de CV. Si la autorización también cubre publicar agregados, habilita ese alcance en el conector. Para un feed compatible, define un arreglo JSON en la variable de servidor MIAPOYO_JOB_FEEDS.

    [
      {
        "id": "empleador-ejemplo",
        "name": "Empleador de ejemplo",
        "endpoint": "https://empleador.example/ofertas.json",
        "feedHost": "empleador.example",
        "applyHosts": ["empleador.example"],
        "terms": "https://empleador.example/permiso",
        "approvedAt": "2026-11-29",
        "permission": "catalogo-calce-alertas-cv",
        "aggregates": false
      }
    ]

El feed responde un objeto con un arreglo offers. Cada entrada sigue offerSchema en lib/jobs/catalog-model.ts, con un id de la fuente y sin el objeto source. Usa URLs HTTPS directas al aviso, slugs regionales de MiApoyo y sueldo, moneda y periodo solo cuando los declare el empleador. Para un contrato de API distinto, crea un CatalogConnector con la misma estructura normalizada. Los feeds se consultan desde el servidor y comparten una caché por instancia de una hora. Los avisos vencidos o sin enlace autorizado quedan fuera del catálogo activo.

Si el feed declara requisitos y habilidades deseables por separado, usa requiredSkills y preferredSkills. El campo skills acepta habilidades mencionadas en el aviso. Para Jobicy se usan los encabezados que identifican requisitos y habilidades deseables. El calce alto requiere una coincidencia directa de cargo y evidencia de experiencia o habilidades pedidas. Los datos insuficientes producen un calce parcial y quedan fuera de las alertas.

Jobicy confirma la vigencia por lote. La consulta se guarda una hora por instancia y distingue entre aviso abierto, cerrado y estado desconocido. Si falla el servicio, el aviso reciente puede mostrarse con vigencia por confirmar. Un aviso abierto guardado conserva su enlace aunque salga de la ventana de siete días del feed. [Consulta de vigencia](https://jobicy.com/jobs-rss-feed#batch-status)

El sitemap solo publica combinaciones de cargo y región con al menos diez avisos vigentes con permiso para agregarlos. La mediana de sueldo requiere al menos cinco avisos comparables en CLP mensuales.

En la versión actual el perfil y las notificaciones se guardan en el navegador con la cuenta local de prueba. La bandeja se actualiza cuando se abre o mientras MiApoyo está abierto. Correo y push quedan pendientes.

## Activar avisos del lado del servidor

Requiere identidad verificada y una base persistente. El perfil se registra por el identificador de la sesión de servidor, con consentimiento para guardar la búsqueda y una preferencia de avisos por separado. La cuenta local de prueba solo identifica una sesión en el navegador. Las búsquedas de esa cuenta se pueden ofrecer para importar después de verificar la sesión y pedir consentimiento.

El proceso programado deberá consultar el catálogo autorizado una vez por ejecución y aplicar las reglas de discoverJobs para cada perfil consentido. La inserción de avisos requiere una clave única por usuario y oferta para que un reintento sea seguro. La bandeja, el badge y el borrado deberán usar esa misma base. Pueden seguir usando el estado local mientras el almacenamiento de servidor esté desactivado.
