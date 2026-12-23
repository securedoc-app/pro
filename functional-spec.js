/* Creación y mantenimiento en dos fases: definición funcional y script.
   La definición se valida de forma mínima y se guarda en el spec de la app.
   No usa el motor complejo del builder heredado. */
(() => {
  "use strict";

  const SCHEMA_LINES = [
    "{",
    '  "arquitectura": {',
    '    "modulos": [],',
    '    "motivo": "",',
    '    "modo": ""',
    "  },",
    '  "pantallas": [',
    "    {",
    '      "nombre": "",',
    '      "descripcion": "",',
    '      "tipo": "",',
    '      "usa": []',
    "    }",
    "  ],",
    '  "reglas": [],',
    '  "resumenPrompt": "",',
    '  "nombre": "",',
    '  "librerias": [',
    "    {",
    '      "nombre": "",',
    '      "incluida": false',
    "    }",
    "  ],",
    '  "entidades": [',
    "    {",
    '      "nombre": "",',
    '      "descripcion": "",',
    '      "campos": [',
    "        {",
    '          "descripcion": "",',
    '          "nombre": "",',
    '          "tipo": ""',
    "        }",
    "      ]",
    "    }",
    "  ],",
    '  "libreriasExternas": [',
    "    {",
    '      "proposito": "",',
    '      "elegida": ""',
    "    }",
    "  ],",
    '  "casosDeUso": [],',
    '  "servicios": [],',
    '  "appsVinculadas": [],',
    '  "conexiones": [',
    "    {",
    '      "nombre": ""',
    "    }",
    "  ],",
    '  "menu": [],',
    '  "resumen": "",',
    '  "resumenCorto": "",',
    '  "archivos": [',
    "    {",
    '      "ruta": "index.html",',
    '      "tipo": "html",',
    '      "proposito": ""',
    "    }",
    "  ]",
    "}",
  ];

  const text = (v) => String(v == null ? "" : v).trim();
  const list = (v) => (Array.isArray(v) ? v : []);
  function clone(v) {
    try { return JSON.parse(JSON.stringify(v)); } catch (e) { return null; }
  }
  function clean(v) {
    return text(v)
      .replace(/\{\{|\}\}/g, "")
      .replace(/^\s*\[[A-ZÁÉÍÓÚÑ0-9 _-]+\]\s*$/gm, "");
  }
  function sourcePath(v) {
    const p = text(v).replace(/^\.\/+/g, "").replace(/\/{2,}/g, "/");
    if (!p || p.startsWith("/") || p.includes("..") || p.includes("\\")) return "";
    return p;
  }
  function fileType(path) {
    const m = /\.([a-z0-9]+)$/i.exec(path || "");
    return m ? m[1].toLowerCase() : "";
  }
  function extractJson(raw) {
    let s = String(raw == null ? "" : raw).trim();
    const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) s = fenced[1].trim();
    const i = s.indexOf("{");
    const j = s.lastIndexOf("}");
    if (i >= 0 && j > i) s = s.slice(i, j + 1);
    return s;
  }

  function parse(raw, opts) {
    const p = opts || {};
    let obj;
    try {
      obj = JSON.parse(extractJson(raw));
    } catch (e) {
      return { ok: false, error: "No pudimos leer un JSON válido. Pega el bloque JSON completo que te devolvió la IA." };
    }
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
      return { ok: false, error: "El JSON debe ser un objeto con la definición funcional." };
    }
    const known = ["arquitectura", "pantallas", "reglas", "resumenPrompt", "nombre", "librerias", "entidades", "libreriasExternas", "casosDeUso", "servicios", "appsVinculadas", "conexiones", "menu", "resumen", "resumenCorto", "archivos"];
    if (!known.some((k) => Object.prototype.hasOwnProperty.call(obj, k))) {
      return { ok: false, error: "El JSON no contiene los campos de una definición funcional." };
    }

    const warnings = [];
    const ar = obj.arquitectura && typeof obj.arquitectura === "object" && !Array.isArray(obj.arquitectura) ? obj.arquitectura : {};
    const preserve = p.preserve && typeof p.preserve === "object" ? p.preserve : {};
    const hasVinculadas = Object.prototype.hasOwnProperty.call(obj, "appsVinculadas");
    const hasConexiones = Object.prototype.hasOwnProperty.call(obj, "conexiones");
    const spec = {
      arquitectura: {
        modulos: list(ar.modulos).map(clone).filter(Boolean),
        motivo: text(ar.motivo),
        modo: text(ar.modo),
      },
      pantallas: list(obj.pantallas).map((pant) => {
        const x = pant && typeof pant === "object" ? pant : {};
        return {
          nombre: text(x.nombre),
          descripcion: text(x.descripcion),
          tipo: text(x.tipo),
          usa: list(x.usa).map(text).filter(Boolean),
        };
      }),
      reglas: list(obj.reglas).map(text).filter(Boolean),
      resumenPrompt: text(obj.resumenPrompt || obj.resumen),
      nombre: text(obj.nombre) || text(p.nombre),
      librerias: list(obj.librerias).map((lib) => {
        if (typeof lib === "string") return { nombre: text(lib), incluida: false };
        const x = lib && typeof lib === "object" ? lib : {};
        return { nombre: text(x.nombre), incluida: !!x.incluida };
      }).filter((lib) => lib.nombre),
      entidades: list(obj.entidades).map((ent) => {
        const x = ent && typeof ent === "object" ? ent : {};
        return {
          nombre: text(x.nombre),
          descripcion: text(x.descripcion),
          campos: list(x.campos).map((campo) => {
            const c = campo && typeof campo === "object" ? campo : {};
            return { descripcion: text(c.descripcion), nombre: text(c.nombre), tipo: text(c.tipo) };
          }),
        };
      }),
      libreriasExternas: list(obj.libreriasExternas).map((lib) => {
        if (typeof lib === "string") return { proposito: "", elegida: text(lib) };
        const x = lib && typeof lib === "object" ? lib : {};
        return { proposito: text(x.proposito), elegida: text(x.elegida) };
      }).filter((lib) => lib.proposito || lib.elegida),
      casosDeUso: list(obj.casosDeUso).map(clone).filter((x) => x !== null),
      servicios: list(obj.servicios).map(clone).filter((x) => x !== null),
      appsVinculadas: (() => {
        const out = [];
        const seen = new Set();
        for (const v of list(hasVinculadas ? obj.appsVinculadas : preserve.appsVinculadas)) {
          const slug = typeof v === "string" ? text(v) : (v && typeof v === "object" ? text(v.slug || v.id || v.nombre) : "");
          if (!slug || seen.has(slug)) continue;
          seen.add(slug);
          out.push(slug);
        }
        return out;
      })(),
      conexiones: (() => {
        const out = [];
        const seen = new Set();
        for (const c of list(hasConexiones ? obj.conexiones : preserve.conexiones)) {
          const x = typeof c === "string" ? { nombre: text(c) } : (c && typeof c === "object" && !Array.isArray(c) ? Object.assign({}, clone(c) || {}, { nombre: text(c.nombre) }) : null);
          if (!x || !x.nombre || seen.has(x.nombre)) continue;
          seen.add(x.nombre);
          out.push(x);
        }
        return out;
      })(),
      menu: list(obj.menu).map(clone).filter((x) => x !== null),
      resumen: text(obj.resumen || obj.resumenPrompt),
      resumenCorto: text(obj.resumenCorto),
      archivos: (() => {
        const out = [];
        const seen = new Set();
        for (const f of list(obj.archivos)) {
          const x = typeof f === "string" ? { ruta: f } : (f && typeof f === "object" ? f : {});
          const ruta = sourcePath(x.ruta);
          if (!ruta) { warnings.push("Se descartó un archivo con ruta inválida."); continue; }
          const tipo = text(x.tipo).toLowerCase() || fileType(ruta);
          if (!["html", "js", "css"].includes(tipo)) { warnings.push("Se descartó un archivo con tipo no permitido: " + ruta + "."); continue; }
          if (seen.has(ruta)) continue;
          seen.add(ruta);
          out.push({ ruta, tipo, proposito: text(x.proposito) });
        }
        return out;
      })(),
    };

    if (spec.archivos.length && !spec.archivos.some((f) => f.ruta === "index.html")) warnings.push("La lista de archivos no contiene index.html.");
    if (spec.archivos.length > 1 && !spec.archivos.some((f) => f.tipo === "html" && f.ruta === "index.html")) warnings.push("Una app multiarchivo debe tener index.html como entrada HTML.");
    if (!spec.nombre) warnings.push("La definición no incluye nombre.");
    if (!spec.pantallas.length) warnings.push("La definición no incluye pantallas.");
    if (!spec.entidades.length) warnings.push("La definición no incluye entidades.");
    if (!spec.resumenPrompt) warnings.push("La definición no incluye resumenPrompt.");

    return { ok: true, spec, warnings };
  }

  function buildAnalysisPrompt(project) {
    const p = project || {};
    const lines = [
      "[ROL]",
      "Eres un analista funcional. Vas a ayudarme a definir una aplicación PERSONAL de gestión.",
      "La uso yo, un solo usuario. NO escribas código todavía: primero hablamos de FUNCIONALIDAD.",
      "",
      "[CONTEXTO]",
      "Nombre provisional de la app: " + clean(p.name),
      "Mi idea inicial (puede ser vaga; ayúdame a completarla):",
      clean(p.brief),
      "",
      "[CÓMO QUIERO QUE TRABAJES]",
      "1. Hazme preguntas, una o pocas a la vez, hasta entender bien QUÉ necesito.",
      "   Habla SÓLO de funcionalidad; NO propongas tecnologías, frameworks ni bases de datos concretas.",
      "2. Ayúdame a definir con detalle el alcance:",
      "   - ARQUITECTURA: si es una app única o si conviene dividirla en módulos. Si es modular, indica los módulos.",
      "   - PANTALLAS: qué pantallas necesita, qué se hace en cada una, qué tipo tiene y qué entidades usa.",
      "   - ENTIDADES Y CAMPOS: qué datos se guardan, sus campos, tipos y relaciones.",
      "   - REGLAS DE NEGOCIO: qué debe respetar la app.",
      "   - CASOS DE USO Y MENÚ: recorridos del usuario y opciones de navegación.",
      "   - LIBRERÍAS: si debe usar alguna librería propia o externa, y para qué.",
      "   - SERVICIOS: solo si la app necesita conectar con un servicio externo.",
      "   - ARCHIVOS: si la app es compleja, propón varios archivos (HTML, JS, CSS). Debe existir index.html; los HTML adicionales serán vistas.",
      "3. Cuando yo te confirme que la definición está COMPLETA, y sólo entonces, entrégame",
      "   un ÚNICO bloque de código JSON con EXACTAMENTE esta forma:",
      "",
      SCHEMA_LINES.join("\n"),
      "",
      "[REGLAS]",
      "- Respeta exactamente los nombres de campo y la estructura del JSON.",
      "- Sustituye los valores vacíos y las listas por la definición real. No devuelvas todas las listas vacías.",
      "- En arquitectura.modulos deja [] si modo es \"unico\"; si es \"modular\", incluye los módulos.",
      "- En librerias, incluida=true sólo si esa librería debe cargarse en la app.",
      "- En libreriasExternas, proposito describe para qué se necesita y elegida es el nombre de la librería elegida.",
      "- En servicios incluye sólo servicios externos necesarios; si no hay, deja [].",
      "- En appsVinculadas incluye sólo slugs exactos de apps del usuario que la app usará para leer o compartir datos; si no hay, deja [].",
      "- En conexiones incluye sólo servicios ya conectados que la app usará, con su nombre exacto y sin inventar otros; si no hay, deja [].",
      "- En archivos, si no necesitas varios archivos, deja [] o sólo index.html. Usa rutas relativas seguras.",
      "- No incluyas nada de tecnología en la definición: sólo funcionalidad.",
      "- Textos claros y en español. No pidas ni incluyas contraseñas, tokens ni datos personales reales.",
      "- Devuelve SOLO el bloque JSON, sin explicaciones adicionales, cuando te confirme.",
    ];
    const services = list(p.services).map(text).filter(Boolean);
    if (services.length) {
      lines.push("", "[SERVICIOS YA CONECTADOS]", "Si usas un servicio externo, prefiere estos nombres y no inventes otros:", services.map((s) => "- " + s).join("\n"));
    }
    return lines.join("\n");
  }

  function buildChangeAnalysisPrompt(project, currentSpec, reason) {
    const p = project || {};
    return [
      "[ROL]",
      "Eres un analista funcional. Vas a ayudarme a ACTUALIZAR una aplicación PERSONAL que ya existe.",
      "Sólo hablamos de FUNCIONALIDAD; no escribas código todavía.",
      "",
      "[APP]",
      "Nombre: " + clean(p.name),
      "",
      "[DEFINICIÓN FUNCIONAL ACTUAL]",
      "```json",
      JSON.stringify(currentSpec || {}, null, 2),
      "```",
      "",
      "[CAMBIO SOLICITADO]",
      clean(reason),
      "",
      "[CÓMO TRABAJAR]",
      "1. Hazme las preguntas necesarias, una o pocas a la vez, para entender el cambio.",
      "2. Conserva TODA la funcionalidad actual que el cambio no afecte: entidades, campos, pantallas, reglas, menú, casos de uso, servicios, librerías y archivos.",
      "   Conserva también appsVinculadas y conexiones existentes salvo que el cambio los modifique explícitamente.",
      "3. Cuando te confirme, devuelve la definición funcional COMPLETA actualizada, no sólo la parte cambiada.",
      "4. Devuelve un ÚNICO bloque JSON con EXACTAMENTE esta forma:",
      "",
      SCHEMA_LINES.join("\n"),
      "",
      "[REGLAS]",
      "- Devuelve el JSON completo de la app con el cambio aplicado.",
      "- Respeta los nombres de campo y el esquema.",
      "- Si cambia la estructura de archivos, actualiza también archivos.",
      "- No incluyas tecnología ni código en la definición.",
      "- Devuelve SOLO el bloque JSON cuando te confirme.",
    ].join("\n");
  }

  window.FunctionalSpec = { SCHEMA_LINES, parse, buildAnalysisPrompt, buildChangeAnalysisPrompt };
})();
