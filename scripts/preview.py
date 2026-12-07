"""Bounded, stdin-only previews. Never unpack archives onto the filesystem."""

import io
import json
import re
import sys
import zipfile
from xml.etree import ElementTree as ET

if sys.platform.startswith("linux"):
    import resource

    resource.setrlimit(resource.RLIMIT_AS, (512 << 20, 512 << 20))
    resource.setrlimit(resource.RLIMIT_CPU, (8, 9))


def office(data):
    with zipfile.ZipFile(data) as z:
        if len(z.filelist) > 4096 or sum(e.file_size for e in z.filelist) > 64 << 20:
            raise ValueError("Archive exceeds preview limits")
        names = z.namelist()
        if len(set(names)) != len(names):
            raise ValueError("Ambiguous archive")

        def xml(name):
            raw = z.read(name)
            if b"<!DOCTYPE" in raw.upper() or b"\0" in raw:
                raise ValueError("Unsafe XML")
            return ET.fromstring(raw)

        def runs(node):
            return "".join(t.text or "" for t in node.findall(".//{*}t"))

        def paragraphs(name):
            for p in xml(name).iter():
                if p.tag.rsplit("}", 1)[-1] == "p":
                    yield "".join(
                        t.text or ""
                        for t in p.iter()
                        if t.tag.rsplit("}", 1)[-1] == "t"
                    )

        def numbered(pattern):
            return sorted(
                (n for n in names if re.fullmatch(pattern, n)),
                key=lambda n: int(re.search(r"\d+", n)[0]),
            )

        if "word/document.xml" in names:
            yield from paragraphs("word/document.xml")
        elif slides := numbered(r"ppt/slides/slide\d+\.xml"):
            for slide in slides:
                yield "[" + slide + "]"
                yield from paragraphs(slide)
        elif sheets := numbered(r"xl/worksheets/sheet\d+\.xml"):
            strings = (
                [runs(si) for si in xml("xl/sharedStrings.xml")]
                if "xl/sharedStrings.xml" in names
                else []
            )
            for sheet in sheets:
                yield "[" + sheet + "]"
                for row in xml(sheet).findall(".//{*}row"):
                    cells = []
                    for cell in row.findall("{*}c"):
                        value = cell.findtext("{*}v", "")
                        if cell.get("t") == "s":
                            value = strings[int(value)]
                        elif cell.get("t") == "inlineStr":
                            value = runs(cell)
                        elif not value and cell.find("{*}f") is not None:
                            value = "=" + cell.findtext("{*}f", "")
                        cells.append(cell.get("r", "") + "=" + value)
                    yield "\t".join(cells)
        else:
            raise ValueError("Unsupported archive")


def preview():
    mode, offset, limit = sys.argv[1:]
    raw = sys.stdin.buffer.read((20 << 20) + 1)
    if not raw or len(raw) > 20 << 20:
        raise ValueError("Invalid size")
    if mode == "image":
        from PIL import Image, ImageOps

        with Image.open(
            io.BytesIO(raw), formats=["PNG", "JPEG", "GIF", "WEBP"]
        ) as image:
            if image.width * image.height > 32_000_000:
                raise ValueError("Too many pixels")
            image.thumbnail((int(limit), int(limit)))
            ImageOps.exif_transpose(image).convert("RGB").save(
                sys.stdout.buffer, "JPEG", quality=85
            )
        return
    if raw.startswith(b"PK"):
        text = "\n".join(office(io.BytesIO(raw)))
    elif raw.startswith(b"%PDF"):
        try:
            from pypdf import PdfReader
        except ImportError:
            from PyPDF2 import PdfReader
        reader = PdfReader(io.BytesIO(raw))
        text = "\n".join(p.extract_text() or "" for p in reader.pages)
    else:
        text = raw.decode("utf-8-sig")
        if "\0" in text:
            raise ValueError("Binary content")
    start, end = int(offset), int(offset) + int(limit)
    print(
        json.dumps(
            {
                "text": text[start:end],
                "nextOffset": end if end < len(text) else None,
                "total": len(text),
            }
        )
    )


if __name__ == "__main__":
    preview()
