/* Empaquetado de una app multiarchivo a un único HTML para el runner.
   Soporta HTML, JS y CSS locales; los HTML adicionales se exponen como vistas. */
(() => {
  "use strict";

  const text = (v) => String(v == null ? "" : v);
  function safePath(v) {
    let p = text(v).trim().replace(/^\.\/+/, "").replace(/\/{2,}/g, "/");
    if (!p || p.startsWith("/") || p.includes("..") || p.includes("\\")) return "";
    return p;
  }
  function fileType(path) {
    const m = /\.([a-z0-9]+)$/i.exec(path || "");
    return m ? m[1].toLowerCase() : "";
  }
  function extractJson(raw) {
    let s = text(raw).trim();
    const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) s = fenced[1].trim();
    const i = s.indexOf("{");
    const j = s.lastIndexOf("}");
    if (i >= 0 && j > i) s = s.slice(i, j + 1);
    return s;
  }
  function extractHtml(raw) {
    let s = text(raw).trim();
    const fenced = s.match(/```(?:html)?\s*([\s\S]*?)```/i);
    if (fenced) s = fenced[1].trim();
    const i = s.search(/<!doctype\s+html|<html[\s>]/i);
    if (i >= 0) s = s.slice(i);
    return s.trim();
  }
  function normalizeFiles(list) {
    const out = [];
    const seen = new Set();
    for (const f of Array.isArray(list) ? list : []) {
      const x = typeof f === "string" ? { ruta: f } : (f && typeof f === "object" ? f : {});
      const ruta = safePath(x.ruta || x.path);
      const contenido = text(x.contenido != null ? x.contenido : x.content);
      if (!ruta) throw new Error("ARCHIVO_RUTA_INVALIDA");
      if (seen.has(ruta)) throw new Error("ARCHIVO_DUPLICADO:" + ruta);
      const tipo = fileType(ruta);
      if (!["html", "js", "css"].includes(tipo)) throw new Error("ARCHIVO_TIPO_NO_PERMITIDO:" + ruta);
      if (!contenido.trim()) throw new Error("ARCHIVO_VACIO:" + ruta);
      if (contenido.length > 1_500_000) throw new Error("ARCHIVO_DEMASIADO_GRANDE:" + ruta);
      seen.add(ruta);
      out.push({ ruta, contenido });
    }
    if (out.length > 20) throw new Error("ARCHIVOS_LIMITE");
    return out;
  }
  function parse(raw) {
    const s = text(raw).trim();
    if (!s) return { ok: false, error: "Pega el HTML o el paquete de archivos." };
    const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const maybeJson = fenced ? fenced[1].trim() : s;
    if (maybeJson.startsWith("{")) {
      let obj;
      try {
        obj = JSON.parse(extractJson(maybeJson));
      } catch (e) {
        return { ok: false, error: "El paquete de archivos no es un JSON válido." };
      }
      const arr = obj && (Array.isArray(obj.archivos) ? obj.archivos : (Array.isArray(obj.files) ? obj.files : null));
      if (!arr) return { ok: false, error: "El JSON debe incluir una lista «archivos»." };
      let files;
      try { files = normalizeFiles(arr); } catch (e) { return { ok: false, error: String(e.message || e) }; }
      if (!files.some((f) => f.ruta === "index.html")) return { ok: false, error: "El paquete debe incluir index.html." };
      return { ok: true, kind: "files", files };
    }
    const html = extractHtml(s);
    if (!html || (!/<html[\s>]/i.test(html) && !/<!doctype\s+html/i.test(html))) {
      return { ok: false, error: "Pega un HTML completo o un paquete de archivos." };
    }
    return { ok: true, kind: "single", files: [{ ruta: "index.html", contenido: html }] };
  }
  function attr(tag, name) {
    const m = new RegExp("\\b" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i").exec(tag);
    return m ? text(m[1] != null ? m[1] : (m[2] != null ? m[2] : m[3])) : "";
  }
  function localRef(ref) {
    const r = text(ref).trim();
    if (!r || /^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(r) || /^(?:data|blob):/i.test(r) || r.startsWith("#")) return "";
    const clean = r.split("#")[0].split("?")[0].replace(/^\.\/+/, "");
    return safePath(clean);
  }
  function escapeScript(s) {
    return s.replace(/<\/script/gi, "<\\/script");
  }
  function bundle(files) {
    const list = Array.isArray(files) ? files : [];
    const map = new Map(list.map((f) => [f.ruta, f.contenido]));
    if (!map.has("index.html")) throw new Error("FALTA_INDEX_HTML");
    let html = map.get("index.html");
    html = html.replace(/<link\b[^>]*>/gi, (tag) => {
      if (!/\brel\s*=\s*["']?stylesheet/i.test(tag)) return tag;
      const href = attr(tag, "href");
      const ref = localRef(href);
      if (!ref) return tag;
      if (!map.has(ref)) return tag;
      return "<style>\n" + map.get(ref) + "\n</style>";
    });
    html = html.replace(/<script\b([^>]*)>\s*<\/script>/gi, (tag, attrs) => {
      const src = attr(attrs, "src");
      const ref = localRef(src);
      if (!ref) return tag;
      if (!map.has(ref)) return tag;
      const type = attr(attrs, "type");
      return "<script" + (type ? ' type="' + type.replace(/"/g, "&quot;") + '"' : "") + ">\n" + escapeScript(map.get(ref)) + "\n</script>";
    });
    const views = {};
    for (const f of list) {
      if (f.ruta !== "index.html" && fileType(f.ruta) === "html") views[f.ruta] = f.contenido;
    }
    if (Object.keys(views).length) {
      const safe = JSON.stringify(views).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
      const inject = "<script>window.SD_VIEWS=" + safe + ";</script>";
      const head = html.match(/<head\b[^>]*>/i);
      if (head) html = html.replace(head[0], head[0] + "\n" + inject);
      else html = inject + "\n" + html;
    }
    return html;
  }
  window.AppBundle = { parse, bundle, normalizeFiles };
})();
