#!/usr/bin/env python3
"""Descarga los DEA (desfibriladores) de Argentina cargados en OpenStreetMap
y genera assets/deas.json para el Timer de paro.

Datos © colaboradores de OpenStreetMap, licencia ODbL.
Uso:  python3 scripts/actualizar-deas.py
"""
import json, os, sys, time, urllib.parse, urllib.request

QUERY = """[out:json][timeout:120];
area["ISO3166-1"="AR"][admin_level=2]->.a;
(node["emergency"="defibrillator"](area.a);
 way["emergency"="defibrillator"](area.a););
out center tags;"""
SERVERS = ["https://overpass-api.de/api/interpreter",
           "https://overpass.kumi.systems/api/interpreter"]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "deas.json")


def fetch():
    body = urllib.parse.urlencode({"data": QUERY}).encode()
    last = None
    for url in SERVERS:
        for intento in range(3):
            try:
                req = urllib.request.Request(url, data=body, headers={"User-Agent": "timer-paro-fac/1.0"})
                with urllib.request.urlopen(req, timeout=180) as r:
                    return json.load(r)
            except Exception as e:  # reintenta con espera creciente
                last = e
                time.sleep(5 * (intento + 1))
    sys.exit(f"No se pudo descargar desde Overpass: {last}")


def txt(t, *keys):
    for k in keys:
        v = (t.get(k) or "").strip()
        if v:
            return v
    return ""


def main():
    data = fetch()
    out = []
    for e in data.get("elements", []):
        lat = e.get("lat") or (e.get("center") or {}).get("lat")
        lon = e.get("lon") or (e.get("center") or {}).get("lon")
        if lat is None or lon is None:
            continue
        t = e.get("tags", {})
        if t.get("access") in ("private", "no"):
            continue  # no sirve para un testigo en la calle
        out.append({
            "id": f'{e["type"][0]}{e["id"]}',
            "lat": round(lat, 6), "lon": round(lon, 6),
            "n": txt(t, "name", "operator", "defibrillator:location:es", "description"),
            "d": txt(t, "defibrillator:location:es", "defibrillator:location", "description:es", "description"),
            "h": txt(t, "opening_hours"),
            "a": txt(t, "access"),
            "i": t.get("indoor", ""),
        })
    out.sort(key=lambda x: x["id"])
    doc = {"fuente": "© colaboradores de OpenStreetMap (ODbL)", "actualizado": time.strftime("%Y-%m-%d"),
           "total": len(out), "deas": out}
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{len(out)} DEA guardados en {os.path.relpath(OUT)}")


if __name__ == "__main__":
    main()
