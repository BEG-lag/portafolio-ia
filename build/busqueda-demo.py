"""Genera datos/busqueda.json: resultados reales de ley-energia-mx para la demostración de la sección 05.

Uso, desde el repositorio ley-energia-mx ya indexado:
  uv run python <sitio>/build/busqueda-demo.py <sitio>/datos/busqueda.json
"""
import json, re, sys
from datetime import date
from pathlib import Path
from ley_energia import busqueda as B, indice

# (id, consulta, fecha del régimen o None, etiqueta es/en, explicación es/en)
CONSULTAS = [
    ("autoconsumo", "qué se considera autoconsumo de energía eléctrica", None, None,
     {"es": "Los artículos 30 y 31 de la LSE no encabezan ninguna de las dos listas. Al fusionarlas, quedan arriba.",
      "en": "Articles 30 and 31 of the LSE do not lead either list. Once the lists are merged, they come out on top."}),
    ("articulo", "artículo 8 LSE", None, None,
     {"es": "Ninguna de las dos listas trae el artículo pedido. La señal de artículo exacto lo pone primero, y el 80 no se cuela.",
      "en": "Neither list has the article requested. The exact-article signal puts it first, and article 80 does not slip in."}),
    ("autoabasto", "autoabasto", None, None,
     {"es": "«Autoabasto» es el término anterior. El buscador también busca «autoconsumo», el de la ley de 2025.",
      "en": "\"Autoabasto\" is the former term. The engine also looks for \"autoconsumo\", the one in the 2025 law."}),
    ("fecha", "permisos de generación de energía eléctrica", "2022-01-01", {"es": "al 1 de enero de 2022", "en": "as of January 1, 2022"},
     {"es": "Con fecha de 2022 responde la LIE, entonces vigente. Sin fecha, la misma búsqueda abre con las disposiciones de la CNE de hoy.",
      "en": "With a 2022 date, the answer is the LIE, then in force. With no date, the same search opens with today's CNE rules."}),
]
N, TOP = 5, 3
m = B.Buscador(indice.abrir())
frags, casos = {}, []

def ficha(fid):
    r = m._resultado(fid, 0, {})
    d = r.doc
    t = re.sub(r"\s+", " ", r.texto).strip()
    t = re.sub(r"^((Artículo|Art\.)\s+[\w.\-]+|\d+(\.\d+)+\.?)\s*", "", t)
    etiqueta = re.sub(r" \(parte \d+ de \d+\)$", "", r.etiqueta)
    frags[fid] = {"cita": B.citar(d, etiqueta), "doc": d["id"], "abrogada": d["abrogada_desde"],
                  "url": d["url_oficial"], "texto": t[:150].rsplit(" ", 1)[0] + "…" if len(t) > 150 else t}

for ide, q, fecha, etiqueta, nota in CONSULTAS:
    filtros = B.Filtros(fecha=fecha)
    permitidos = m._permitidos(filtros, m.detectar_documentos(q))
    c = {"id": ide, "consulta": q, "etiqueta": etiqueta, "nota": nota,
         "lexica": m._lexica(q, permitidos, 100)[:N], "vectorial": m._vectorial(q, permitidos, 100)[:N],
         "final": [{"id": r.fragmento_id, "senales": r.senales} for r in m.buscar(q, k=TOP, filtros=filtros)]}
    for f in {*c["lexica"], *c["vectorial"], *(x["id"] for x in c["final"])}:
        ficha(f)
    casos.append(c)
sal = {"fecha": date.today().isoformat(), "motor": "ley-energia-mx", "casos": casos, "fragmentos": frags}
Path(sys.argv[1]).parent.mkdir(parents=True, exist_ok=True)
Path(sys.argv[1]).write_text(json.dumps(sal, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
