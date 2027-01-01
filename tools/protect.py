"""Scramble .glb models so a saved copy does not open in Blender or Roblox.

    python tools/protect.py models/hat.glb

Writes models/hat.rzm with your name inside. The .glb itself is only read,
never changed, and .gitignore keeps it off the site. js/main.js unscrambles the file for
the 3D view, so this stops easy copying but not someone who reads the code.
"""
import json, os, struct, sys

SEED = 0x5E7A91C3  # the same number is in js/main.js
OWNER = "(c) RE:ZEN, re-zen.github.io. All rights reserved."


def sign(data):
    """Write the owner into the model's own copyright field."""
    magic, version, _ = struct.unpack_from("<4sII", data)
    if magic != b"glTF" or version != 2:
        raise ValueError("not a .glb file")
    size = struct.unpack_from("<I", data, 12)[0]
    info = json.loads(data[20:20 + size])
    info["asset"]["copyright"] = OWNER
    text = json.dumps(info, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    rest = data[20 + size:]
    return struct.pack("<4sIIII", magic, 2, 20 + len(text) + len(rest), len(text), 0x4E4F534A) + text + rest


def scramble(data):
    data += b"\0" * (-len(data) % 4)
    x, out = SEED, []
    for word in struct.unpack(f"<{len(data) // 4}I", data):
        x ^= x << 13 & 0xFFFFFFFF
        x ^= x >> 17
        x ^= x << 5 & 0xFFFFFFFF
        out.append(word ^ x)
    return struct.pack(f"<{len(out)}I", *out)


for path in sys.argv[1:]:
    with open(path, "rb") as f:
        data = scramble(sign(f.read()))
    target = os.path.splitext(path)[0] + ".rzm"
    with open(target, "wb") as f:
        f.write(data)
    print("wrote", target)
