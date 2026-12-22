"""The southern sky for the homepage: Yale Bright Star Catalogue (public domain), as seen from Santiago.

    python tools/build_stars.py <bsc5.dat.gz>

Prints nothing but sizes; writes design/estudio/tierra/estrellas.bin, 6 bytes a star:
int8 east, up, south (unit direction), uint8 brightness, uint8 warmth, 1 spare. Brightest first.
"""
import gzip, pathlib, sys
import numpy as np
LAT, LST = np.radians(-33.45), 5.5                 # local sidereal time: past midnight in late December, the Southern Cross rising
def sky(ra_h, dec_deg):
    H, d = np.radians((LST - np.asarray(ra_h)) * 15), np.radians(dec_deg)
    up = np.sin(LAT) * np.sin(d) + np.cos(LAT) * np.cos(d) * np.cos(H)
    east = -np.cos(d) * np.sin(H); north = np.cos(LAT) * np.sin(d) - np.sin(LAT) * np.cos(d) * np.cos(H)
    return np.stack([east, up, -north], -1)
rows = []
for r in gzip.open(sys.argv[1], 'rt', errors='replace'):
    try: ra = int(r[75:77]) + int(r[77:79]) / 60 + float(r[79:83]) / 3600; dec = (int(r[84:86]) + int(r[86:88]) / 60 + int(r[88:90]) / 3600) * (-1 if r[83] == '-' else 1); mag = float(r[102:107])
    except ValueError: continue
    try: bv = float(r[109:114])
    except ValueError: bv = .3
    rows.append((ra, dec, mag, bv))
a = np.array(rows); p = sky(a[:, 0], a[:, 1]); keep = (a[:, 2] < 5.3) & (p[:, 1] > -.42); a, p = a[keep], p[keep]; o = np.argsort(a[:, 2]); a, p = a[o], p[o]
out = np.zeros((len(a), 6), np.uint8); out[:, :3] = np.rint(p * 127).astype(np.int8).view(np.uint8)
out[:, 3] = np.clip(np.rint(255 * (1 - (a[:, 2] + 1.5) / 7.2)), 8, 255); out[:, 4] = np.clip(np.rint((a[:, 3] + .3) / 2.1 * 255), 0, 255)
f = pathlib.Path(__file__).resolve().parent.parent / 'design/estudio/tierra/estrellas.bin'; f.write_bytes(out.tobytes()); print(len(a), 'stars', f.stat().st_size, 'bytes')
name = lambda n, ra, dec: print(n, 'azimuth %.0f altitude %.0f' % ((lambda v: (np.degrees(np.arctan2(v[0], -v[2])) % 360, np.degrees(np.arcsin(v[1]))))(sky(ra, dec))), np.round(sky(ra, dec), 3).tolist())
for n in (('Acrux', 12.44, -63.1), ('Alpha Centauri', 14.66, -60.8), ('Canopus', 6.4, -52.7), ('LMC', 5.39, -69.76), ('SMC', .88, -72.8), ('Galactic pole', 12.857, 27.13), ('Galactic centre', 17.761, -29.0)): name(*n)
