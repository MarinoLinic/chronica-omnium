"""Publish visually accepted ImageGen frames as responsive WebP assets."""

import argparse
import hashlib
import json
import shutil
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image, ImageOps


ROOT = Path(__file__).resolve().parents[1]
ORIGINALS = ROOT / ".local/period-scenes/originals"
ASSETS = ROOT / "public/media/period-scenes"
MANIFEST = ROOT / "data/reference/period-scenes.json"
PROMPTS = ROOT / "docs/period-scene-prompts.json"
WIDTHS = {120: 60, 240: 65, 640: 72, 960: 74, 1440: 76}


def write_json(path, value):
    temporary = path.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporary.replace(path)


def encode(scene_id, staging):
    sizes = {}
    with Image.open(ORIGINALS / f"{scene_id}.png") as opened:
        image = ImageOps.exif_transpose(opened).convert("RGB")
        for width, quality in WIDTHS.items():
            asset = staging / f"{scene_id}-{width}.webp"
            resized = image.resize((width, round(width * 2 / 3)), Image.Resampling.LANCZOS)
            resized.save(asset, "WEBP", quality=quality, method=6)
            content = asset.read_bytes()
            sizes[str(width)] = {"bytes": len(content), "sha256": hashlib.sha256(content).hexdigest()}
    return sizes


def prepare(intake, recompress=False):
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
        manifest["scenes"][scene_id] = item["captionData"]
        for gallery in item["galleries"]:
            manifest["galleries"].setdefault(gallery, []).append(scene_id)
        prompts[scene_id] = {"generator": "Built-in ImageGen", "prompt": item["prompt"]}

    pending = list(manifest["scenes"]) if recompress else sorted(ids)
    # Complete every encode before replacing any of the published derivatives.
    with TemporaryDirectory(dir=ORIGINALS.parent) as directory:
        staging = Path(directory)
        with ThreadPoolExecutor(max_workers=8) as workers:
            for scene_id, sizes in zip(pending, workers.map(lambda id: encode(id, staging), pending)):
                manifest["scenes"][scene_id]["sizes"] = sizes
        for asset in staging.iterdir():
            asset.replace(ASSETS / asset.name)

    if intake:
        write_json(PROMPTS, prompts)
    write_json(MANIFEST, manifest)
    print(f"Published {len(pending)} scenes in {len(WIDTHS)} WebP sizes each.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("intake", nargs="?", type=Path, help="JSON array of accepted local ImageGen frames and caption metadata")
    parser.add_argument("--recompress", action="store_true", help="Rebuild all derivatives from the retained originals")
    args = parser.parse_args()
    if not args.intake and not args.recompress:
        parser.error("supply a reviewed intake file or --recompress")
    intake = json.loads(args.intake.read_text(encoding="utf-8-sig")) if args.intake else []
    prepare(intake, args.recompress)
