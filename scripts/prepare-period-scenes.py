"""Publish visually accepted ImageGen frames as responsive WebP assets."""

import argparse
import hashlib
import json
import shutil
from pathlib import Path

from PIL import Image, ImageOps


ROOT = Path(__file__).resolve().parents[1]
ORIGINALS = ROOT / ".local/period-scenes/originals"
ASSETS = ROOT / "public/media/period-scenes"
MANIFEST = ROOT / "data/reference/period-scenes.json"
PROMPTS = ROOT / "docs/period-scene-prompts.json"
WIDTHS = {240: 76, 640: 84, 1440: 88}


def write_json(path, value):
    temporary = path.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporary.replace(path)


def prepare(intake):
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    prompts = json.loads(PROMPTS.read_text(encoding="utf-8")) if PROMPTS.exists() else {}
    ids = set()
    for item in intake:
        scene_id = item["id"]
        if not scene_id or any(character not in "abcdefghijklmnopqrstuvwxyz0123456789-" for character in scene_id):
            raise ValueError(f"Invalid scene ID {scene_id}")
        if scene_id in ids or scene_id in manifest["scenes"]:
            raise ValueError(f"Scene ID already exists: {scene_id}")
        ids.add(scene_id)
        with Image.open(item["original"]) as image:
            width, height = ImageOps.exif_transpose(image).size
            if width < max(WIDTHS) or abs(width / height - 1.5) > 0.02:
                raise ValueError(f"{scene_id} needs a landscape 3:2 original at least 1440 pixels wide")

    ORIGINALS.mkdir(parents=True, exist_ok=True)
    ASSETS.mkdir(parents=True, exist_ok=True)
    for item in intake:
        scene_id = item["id"]
        original = ORIGINALS / f"{scene_id}.png"
        source = Path(item["original"])
        if not original.exists():
            shutil.copyfile(source, original)
        if hashlib.sha256(original.read_bytes()).digest() != hashlib.sha256(source.read_bytes()).digest():
            raise ValueError(f"Existing original has different bytes: {original}")
        sizes = {}
        with Image.open(original) as opened:
            image = ImageOps.exif_transpose(opened).convert("RGB")
            for width, quality in WIDTHS.items():
                asset = ASSETS / f"{scene_id}-{width}.webp"
                resized = image.resize((width, round(width * 2 / 3)), Image.Resampling.LANCZOS)
                resized.save(asset, "WEBP", quality=quality, method=6)
                content = asset.read_bytes()
                sizes[str(width)] = {"bytes": len(content), "sha256": hashlib.sha256(content).hexdigest()}
        manifest["scenes"][scene_id] = {**item["captionData"], "sizes": sizes}
        for gallery in item["galleries"]:
            manifest["galleries"].setdefault(gallery, []).append(scene_id)
        prompts[scene_id] = {"generator": "Built-in ImageGen", "prompt": item["prompt"]}

    write_json(PROMPTS, prompts)
    write_json(MANIFEST, manifest)
    print(f"Published {len(intake)} scenes in {len(WIDTHS)} WebP sizes each.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("intake", type=Path, help="JSON array of accepted local ImageGen frames and caption metadata")
    args = parser.parse_args()
    prepare(json.loads(args.intake.read_text(encoding="utf-8-sig")))
