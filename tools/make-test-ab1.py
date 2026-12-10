#!/usr/bin/env python3
"""Make a synthetic .ab1 (ABIF) file for testing the Sanger Viewer.

A real chromatogram cannot be committed here (they belong to whoever had the
sample sequenced), and the Sanger bench is the only part of Koshika that reads a
binary format, so it is the easiest place for a silent mistake to hide. This
writes a file with known contents, so the reader can be checked against it:

    python3 tools/make-test-ab1.py        # writes /tmp/test.ab1

Open it in the Sanger Viewer. A correct reader shows:
    sample name   pKoshika_insert_F
    instrument    3730xl
    run           2026-12-09 14:35
    dye order     GATC
    bases called  500
    good region   roughly base 26 to 473, because the file is built with a
                  messy first 25 bases, a clean middle, and a fading tail

If any of those come out wrong, the ABIF header offsets or the element-type
decoding have drifted. The byte layout is: "ABIF", version, then the root
directory entry whose numelements sits at offset 18 and whose dataoffset sits
at offset 26; each directory entry is 28 bytes, and a value of 4 bytes or fewer
is stored inline in the dataoffset field rather than elsewhere in the file.
"""

import struct, math, random
# Build a valid ABIF file to test the reader against: known sample name, known bases,
# known quality profile (bad start, good middle, fading end) and matching peaks.
random.seed(7)
NB = 500
bases = "".join(random.choice("ACGT") for _ in range(NB))
qual = []
for i in range(NB):
    if i < 25: q = random.randint(4, 14)          # messy start after the primer
    elif i < 430: q = random.randint(45, 60)      # clean middle
    else: q = max(2, int(55 - (i-430)*0.8))       # fading end
    qual.append(min(62, q))
SPACING = 12
loc = [40 + i*SPACING for i in range(NB)]
TLEN = loc[-1] + 60
order = "GATC"
traces = {b: [0]*TLEN for b in order}
for i, b in enumerate(bases):
    amp = 1200 if 25 <= i < 430 else (420 if i < 25 else max(90, int(1100 - (i-430)*14)))
    c = loc[i]
    for d in range(-6, 7):
        x = c + d
        if 0 <= x < TLEN:
            traces[b][x] += int(amp * math.exp(-(d*d)/8.0))
    for ob in order:                                # a little cross-talk, as a real run has
        if ob != b:
            traces[ob][c] += int(amp*0.05)

recs = []
def rec(name, num, etype, esize, cnt, data):
    recs.append((name, num, etype, esize, cnt, data))

rec(b"FWO_", 1, 2, 1, 4, order.encode())
for k, b in enumerate(order):
    rec(b"DATA", 9+k, 4, 2, TLEN, b"".join(struct.pack(">h", min(32767, v)) for v in traces[b]))
rec(b"PBAS", 2, 2, 1, NB, bases.encode())
rec(b"PCON", 2, 1, 1, NB, bytes(qual))
rec(b"PLOC", 2, 4, 2, NB, b"".join(struct.pack(">h", v) for v in loc))
smpl = b"pKoshika_insert_F"
rec(b"SMPL", 1, 18, 1, len(smpl)+1, bytes([len(smpl)]) + smpl)
rec(b"RUND", 1, 10, 4, 1, struct.pack(">hBB", 2026, 12, 9))
rec(b"RUNT", 1, 11, 4, 1, struct.pack(">BBBB", 14, 35, 0, 0))
mchn = b"3730xl"
rec(b"MCHN", 1, 18, 1, len(mchn)+1, bytes([len(mchn)]) + mchn)

HDR = 128
dir_off = HDR
dir_size = len(recs)*28
data_cursor = dir_off + dir_size
entries, blob = [], b""
for name, num, etype, esize, cnt, data in recs:
    size = len(data)
    if size <= 4:
        off_field = data + b"\x00"*(4-size)
        entries.append(struct.pack(">4sihhii", name, num, etype, esize, cnt, size) + off_field + b"\x00"*4)
    else:
        entries.append(struct.pack(">4sihhiiii", name, num, etype, esize, cnt, size, data_cursor, 0))
        blob += data; data_cursor += size

head = b"ABIF" + struct.pack(">h", 101)
head += struct.pack(">4sihhiiii", b"tdir", 1, 1023, 28, len(recs), dir_size, dir_off, 0)
head += b"\x00"*(HDR-len(head))
open("/tmp/test.ab1","wb").write(head + b"".join(entries) + blob)
print("wrote /tmp/test.ab1", len(head + b"".join(entries) + blob), "bytes;", NB, "bases; expected good region ~25-430")
