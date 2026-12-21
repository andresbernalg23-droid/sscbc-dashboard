#!/usr/bin/env python3
"""Convierte las presentaciones de ejemplo del CECOE en plantillas con campos {{...}}.
Uso: python3 scripts/make-templates.py tijuana.pptx mexicali.pptx
Salida: plantillas/cecoe-tijuana.pptx y plantillas/cecoe-mexicali.pptx
"""
import io, os, re, sys, zipfile
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# índice de <a:t> en slide2.xml -> (texto esperado, texto nuevo)
CAMPOS = {
    "tijuana": {3: "{{RANGO}}", 7: "{{FECHA}}", 9: "{{D_I}}    ", 12: "{{D_KG}}", 14: "{{D_M2}}",
                16: "{{D_P}}    ", 20: "{{A_I}} ", 22: "{{A_KG}}", 24: "{{A_M2}} ", 27: "{{A_P}}"},
    "mexicali": {3: "{{RANGO}}", 8: "{{FECHA}}", 10: "{{D_I}}  ", 12: "{{D_KG}}", 14: "{{D_M2}}",
                 16: "{{D_P}}   ", 19: " {{A_I}} ", 21: "{{A_KG}}", 23: "{{A_M2}}", 26: "{{A_P}}"},
}
FOTOS = {"tijuana": ["Imagen 1", "Imagen 2", "Imagen 3", "Imagen 4"],
         "mexicali": ["Imagen 1", "Imagen 5", "Imagen 8", "Imagen 10"]}


def placeholder(cx, cy):
    w = 600; h = round(w * cy / cx)
    im = Image.new("RGB", (w, h), (226, 232, 240))
    d = ImageDraw.Draw(im)
    try:
        f = ImageFont.truetype("DejaVuSans-Bold.ttf", w // 13)
    except OSError:
        f = ImageFont.load_default(size=w // 13)
    d.text((w // 2, h // 2), "Sin fotografía", fill=(100, 116, 139), font=f, anchor="mm")
    b = io.BytesIO(); im.save(b, "JPEG", quality=80); return b.getvalue()


def convertir(src, zona):
    zin = zipfile.ZipFile(src)
    files = {n: zin.read(n) for n in zin.namelist()}
    s1 = files["ppt/slides/slide1.xml"].decode()
    s1, k = re.subn(r"“\d+ [A-ZÁÉÍÓÚ]+ CECOE PREVENCIÓN [A-ZÁÉÍÓÚ]+”", "“{{TITULO}}”", s1)
    assert k == 1, "título no encontrado"
    files["ppt/slides/slide1.xml"] = s1.encode()

    s2 = files["ppt/slides/slide2.xml"].decode()
    idx = [0]
    def rep(m):
        i = idx[0]; idx[0] += 1
        return f"<a:t>{CAMPOS[zona][i]}</a:t>" if i in CAMPOS[zona] else m.group(0)
    s2 = re.sub(r"<a:t>[^<]*</a:t>", rep, s2)
    rels = files["ppt/slides/_rels/slide2.xml.rels"].decode()
    marcos = []
    for n, nombre in enumerate(FOTOS[zona], 1):
        pic = re.search(r'<p:pic>(?:(?!</p:pic>).)*?name="%s"(?:(?!</p:pic>).)*</p:pic>' % re.escape(nombre), s2, re.S).group(0)
        rid = re.search(r'r:embed="([^"]+)"', pic).group(1)
        cx, cy = map(int, re.search(r'<a:ext cx="(\d+)" cy="(\d+)"', pic).groups())
        rel = re.search(r'<Relationship [^>]*Id="%s"[^>]*>' % rid, rels).group(0)
        viejo = re.search(r'Target="\.\./media/([^"]+)"', rel).group(1)
        files.pop("ppt/media/" + viejo, None)
        rels = rels.replace(rel, re.sub(r'Target="[^"]+"', f'Target="../media/foto{n}.jpeg"', rel))
        files[f"ppt/media/foto{n}.jpeg"] = placeholder(cx, cy)
        marcos.append((cx, cy))
    files["ppt/slides/slide2.xml"] = s2.encode()
    files["ppt/slides/_rels/slide2.xml.rels"] = rels.encode()
    out = os.path.join(ROOT, "plantillas", f"cecoe-{zona}.pptx")
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for n in zin.namelist():
            if n in files:
                z.writestr(n, files[n])
        for n in files:
            if n not in zin.namelist():
                z.writestr(n, files[n])
    print(zona, "->", out, "marcos:", marcos)


if __name__ == "__main__":
    convertir(sys.argv[1], "tijuana")
    convertir(sys.argv[2], "mexicali")
