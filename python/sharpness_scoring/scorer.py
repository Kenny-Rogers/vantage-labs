"""
Rank images by sharpness using Laplacian variance.

The CLI sibling of the in-browser Sharpness Scorer (src/utils/sharpness.js).
Scoring is delegated to analyze_frame in ../frame_extraction/extractor.py, so
the formula lives in one place on the Python side.

Usage:
    python3 scorer.py path/to/frames
    python3 scorer.py path/to/frames --top 10
    python3 scorer.py path/to/frames --top 10 --copy-to keepers/
"""

import argparse
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "frame_extraction"))
from extractor import analyze_frame  # noqa: E402

IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".webp"}


def score_directory(directory):
    """
    Score every image directly inside `directory`.

    Returns a list of {path, sharpness, width, height}, sharpest first.
    Files that can't be decoded are reported on stderr and skipped.
    """
    directory = Path(directory)
    if not directory.is_dir():
        raise NotADirectoryError(f"Not a directory: {directory}")

    results = []
    for path in sorted(directory.iterdir()):
        if not path.is_file() or path.suffix.lower() not in IMAGE_SUFFIXES:
            continue
        try:
            metrics = analyze_frame(path.read_bytes())
        except ValueError as e:
            print(f"Skipping {path.name}: {e}", file=sys.stderr)
            continue
        results.append(
            {
                "path": path,
                "sharpness": metrics["sharpness"],
                "width": metrics["width"],
                "height": metrics["height"],
            }
        )
    return sorted(results, key=lambda r: r["sharpness"], reverse=True)


def main(argv=None):
    parser = argparse.ArgumentParser(description="Rank images by sharpness.")
    parser.add_argument("directory", type=Path, help="Folder of images.")
    parser.add_argument("--top", type=int, default=None, help="Only keep the N sharpest.")
    parser.add_argument("--copy-to", type=Path, default=None, help="Copy the results here.")
    args = parser.parse_args(argv)
    if args.top is not None and args.top < 1:
        parser.error("--top must be at least 1")

    try:
        results = score_directory(args.directory)[: args.top]
    except NotADirectoryError as e:
        print(f"Error: {e}", file=sys.stderr)
        return 1
    if not results:
        print("No readable images found.", file=sys.stderr)
        return 1

    for rank, r in enumerate(results, start=1):
        print(f"{rank:4d}  {r['sharpness']:10.1f}  {r['path'].name}")

    if args.copy_to is not None:
        args.copy_to.mkdir(parents=True, exist_ok=True)
        for rank, r in enumerate(results, start=1):
            shutil.copy2(r["path"], args.copy_to / f"{rank:03d}_{r['path'].name}")
        print(f"Copied {len(results)} to {args.copy_to}")
    return 0


if __name__ == "__main__" and sys.platform != "emscripten":
    sys.exit(main())
