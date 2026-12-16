#!/usr/bin/env python3
"""Actualiza data/ y f/ del sitio con la información actual de las hojas de Google.

1. Descarga "Base General" y las hojas de Redes en CSV.
2. Si nada cambió desde la última vez, termina sin tocar el sitio.
3. Regenera los datos (scripts/build-data.mts), los divide en partes y descarga
   las miniaturas nuevas de las fotos de CECOE (últimos 30 días con actividad).
"""
import hashlib, io, json, os, re, subprocess, sys, tempfile, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA, FOTOS = os.path.join(ROOT, "data"), os.path.join(ROOT, "f")
BASE = "1T91KPWnYLclehTGHyK0t9piueUlFkt_6MkmxjJgzCs4"
REDES = "101cfJWH-1L7_dFtNkfFKRztmkQ5PXalS"
REDES_HOJAS = {"Ciudadanas": "1633025113", "MUCPAZ": "1878525786", "Juveniles": "91436178"}
CHUNK = 7000
MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto",
         "septiembre", "octubre", "noviembre", "diciembre"]


def get(url, timeout=300):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (tablero-sscbc)"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read(), r.headers.get("Content-Type", "")


def filas(csv_bytes):
    import csv
    return sum(1 for _ in csv.reader(io.StringIO(csv_bytes.decode("utf-8", "replace")))) - 1


def descargar(tmp):
    # /export trae todas las filas; gviz respeta el filtro de la hoja. Se usa la más completa.
    opciones = {}
    for nombre, url in [
        ("export", f"https://docs.google.com/spreadsheets/d/{BASE}/export?format=csv&gid=0"),
        ("gviz", f"https://docs.google.com/spreadsheets/d/{BASE}/gviz/tq?tqx=out:csv&gid=0&headers=1"),
    ]:
        try:
            body, ctype = get(url)
            if "text/csv" in ctype:
                opciones[nombre] = body
                print(f"Base General vía {nombre}: {filas(body)} filas")
            else:
                print(f"Base General vía {nombre}: respuesta no CSV ({ctype})")
        except Exception as e:
            print(f"Base General vía {nombre}: error {e}")
    if not opciones:
        sys.exit("No se pudo descargar la Base General")
    mejor = max(opciones, key=lambda k: filas(opciones[k]))
    print("Se usa:", mejor)
    archivos = {"main.csv": opciones[mejor]}
    for hoja, gid in REDES_HOJAS.items():
        try:
            body, ctype = get(f"https://docs.google.com/spreadsheets/d/{REDES}/gviz/tq?tqx=out:csv&gid={gid}")
            archivos[hoja + ".csv"] = body
        except Exception as e:
            print(f"Redes {hoja}: error {e}")
    for n, b in archivos.items():
        open(os.path.join(tmp, n), "wb").write(b)
    h = hashlib.sha256()
    for n in sorted(archivos):
        h.update(n.encode()); h.update(archivos[n])
    return h.hexdigest()


def drive_id(u):
    m = (re.search(r"/file/d/([\w-]+)", u) or re.search(r"[?&]id=([\w-]+)", u)
         or re.search(r"googleusercontent\.com/d/([\w-]+)", u))
    return m.group(1) if m else None


def fotos_recientes(registros, dias=30):
    por_dia = {}
    for r in registros:
        mes = (r.get("mes") or "").lower().strip()
        if mes not in MESES:
            continue
        k = f"{r.get('ano')}-{MESES.index(mes) + 1:02d}-{int(r.get('dia') or 0):02d}"
        por_dia.setdefault(k, []).extend(x for x in (r.get(f"foto{i}") for i in range(1, 5)) if x and x.strip())
    ids = []
    for k in sorted(por_dia, reverse=True)[:dias]:
        for u in por_dia[k]:
            i = drive_id(u)
            if i and i not in ids:
                ids.append(i)
    return ids


def miniatura(n, fid):
    from PIL import Image
    try:
        body, ctype = get(f"https://drive.google.com/thumbnail?id={fid}&sz=w480", timeout=60)
        if not ctype.startswith("image/"):
            return False
        im = Image.open(io.BytesIO(body)).convert("RGB")
        im.thumbnail((480, 480))
        im.save(os.path.join(FOTOS, f"{n}.jpg"), "JPEG", quality=72, optimize=True, progressive=True)
        return True
    except Exception:
        return False


def main():
    os.makedirs(DATA, exist_ok=True); os.makedirs(FOTOS, exist_ok=True)
    tmp = tempfile.mkdtemp()
    huella = descargar(tmp)
    hpath = os.path.join(DATA, "source-hash.txt")
    meta_path = os.path.join(DATA, "meta.json")
    previo = json.load(open(meta_path)) if os.path.exists(meta_path) else {}
    lista = list(previo.get("fotosLocales") or [])
    if os.path.exists(hpath) and open(hpath).read().strip() == huella and "--forzar" not in sys.argv:
        print("Sin cambios en las hojas.")
        return

    salida = os.path.join(tmp, "resp.json")
    subprocess.run(["npx", "--yes", "tsx@4", os.path.join(ROOT, "scripts", "build-data.mts"), tmp, salida], check=True)
    resp = json.load(open(salida))
    registros = resp["realData"]

    # Seguro: si llegan muchos menos registros que antes (p. ej. por el filtro de la hoja), no se publica.
    previos = 0
    for f in os.listdir(DATA):
        if f.startswith("records-"):
            previos += sum(1 for _ in open(os.path.join(DATA, f))) - 2
    if previos and len(registros) < previos * 0.9 and "--forzar" not in sys.argv:
        sys.exit(f"Se recibieron {len(registros)} registros y antes había {previos}: "
                 "parece que la hoja tiene un filtro activo. No se publica nada.")

    # Fotos: cada Drive ID conserva su número (f/N.jpg); las nuevas se agregan al final.
    pos = {fid: n for n, fid in enumerate(lista) if fid}
    pendientes = []
    for fid in fotos_recientes(registros):
        if fid in pos and os.path.exists(os.path.join(FOTOS, f"{pos[fid]}.jpg")):
            continue
        if fid not in pos:
            pos[fid] = len(lista); lista.append(fid)
        pendientes.append((pos[fid], fid))
    with ThreadPoolExecutor(12) as ex:
        ok = list(ex.map(lambda p: miniatura(*p), pendientes))
    print(f"Fotos nuevas: {sum(ok)} de {len(pendientes)}")
    locales = [fid if fid and os.path.exists(os.path.join(FOTOS, f"{n}.jpg")) else None for n, fid in enumerate(lista)]

    # Datos divididos en partes
    for f in os.listdir(DATA):
        if f.startswith("records-"):
            os.remove(os.path.join(DATA, f))
    chunks = []
    for i in range(0, len(registros), CHUNK):
        nombre = f"records-{i // CHUNK + 1}.json"
        with open(os.path.join(DATA, nombre), "w") as fh:
            fh.write("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in registros[i:i + CHUNK]) + "\n]")
        chunks.append(nombre)
    resp.update(realData=[], chunks=chunks, fotosLocales=locales)
    json.dump(resp, open(meta_path, "w"), ensure_ascii=False, separators=(",", ":"))
    open(hpath, "w").write(huella + "\n")
    print(f"Listo: {len(registros)} registros en {len(chunks)} partes, {sum(1 for x in locales if x)} fotos.")


if __name__ == "__main__":
    main()
