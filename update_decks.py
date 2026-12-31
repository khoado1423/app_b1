"""
Automatically scans c:\\app_b1\\data\\*.csv and updates data/decks.json.
Preserves any custom title/description you already edited in data/decks.json.

Usage:
  python update_decks.py          # Only update data/decks.json
  python update_decks.py --push   # Update data/decks.json and git push to GitHub Pages
"""

import argparse
import csv
import json
import pathlib
import re
import subprocess


ROOT = pathlib.Path(__file__).resolve().parent
DATA_DIR = ROOT / "data"
MANIFEST_PATH = DATA_DIR / "decks.json"


def slugify(name: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9]+", "_", name).strip("_").lower()
    return f"deck_{slug}" if slug else "deck_untitled"


def pretty_title(stem: str) -> str:
    return re.sub(r"[_\-]+", " ", stem).strip()


def inspect_csv(csv_path: pathlib.Path):
    text = csv_path.read_text(encoding="utf-8-sig", errors="replace")
    first_line = text.splitlines()[0] if text.splitlines() else ""
    delimiter = ";" if first_line.count(";") > first_line.count(",") else ","

    reader = csv.DictReader(text.splitlines(), delimiter=delimiter)
    ids = []
    passages = set()
    has_signs = False
    count = 0
    for row in reader:
        q_val = ""
        id_val = ""
        p_val = ""
        for k, v in row.items():
            if not k:
                continue
            kn = k.strip().lower()
            val = (v or "").strip()
            if kn in ("question", "sentence", "prompt", "content", "text") and not q_val:
                q_val = val
            if kn in ("id", "no", "number", "stt") and not id_val:
                id_val = val
            if kn in ("passage", "reading", "reading_passage", "doan_van", "bai_doc") and not p_val:
                p_val = val
            if kn in ("image", "img", "sign_style", "sign_type") and val:
                has_signs = True
        if p_val and p_val != "-" and p_val.upper() != "NONE":
            passages.add(p_val[:120])
        if q_val:
            count += 1
            if id_val:
                ids.append(id_val)

    id_range = f" (ID {ids[0]}–{ids[-1]})" if len(ids) >= 2 and ids[0] != ids[-1] else ""
    return count, id_range, len(passages), has_signs


def sync_manifest():
    DATA_DIR.mkdir(exist_ok=True)
    existing_by_file = {}
    if MANIFEST_PATH.exists():
        try:
            old_list = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
            if isinstance(old_list, list):
                for item in old_list:
                    if isinstance(item, dict) and item.get("file"):
                        existing_by_file[item["file"]] = item
        except Exception:
            pass

    csv_files = sorted(DATA_DIR.glob("*.csv"), key=lambda p: p.name.lower())
    manifest = []

    for csv_file in csv_files:
        count, id_range, passage_count, has_signs = inspect_csv(csv_file)
        if count == 0:
            print(f"[BO QUA] {csv_file.name} (khong co cau hoi hop le)")
            continue

        prev = existing_by_file.get(csv_file.name, {})
        if has_signs:
            default_desc = f"{count} câu đọc hiểu biển báo có hình ảnh minh họa{id_range}."
        elif passage_count > 0:
            default_desc = f"{passage_count} đoạn văn đọc hiểu · {count} câu hỏi{id_range}."
        else:
            default_desc = f"{count} câu hỏi trắc nghiệm điền từ{id_range}."
        entry = {
            "id": prev.get("id") or slugify(csv_file.stem),
            "title": prev.get("title") or pretty_title(csv_file.stem),
            "description": prev.get("description") or default_desc,
            "file": csv_file.name,
        }
        manifest.append(entry)
        kind_tag = ", bien bao" if has_signs else (f", {passage_count} doan van" if passage_count > 0 else "")
        print(f"[OK] {csv_file.name} -> {entry['title']} ({count} cau{kind_tag})")

    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\nDa cap nhat data/decks.json voi {len(manifest)} bo de.")
    return len(manifest)


def git_push_data():
    subprocess.run(["git", "add", "data/"], cwd=str(ROOT), check=True)
    status = subprocess.run(
        ["git", "status", "--porcelain", "data/"],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=True,
    )
    if not status.stdout.strip():
        print("Khong co thay doi moi trong thu muc data/.")
        return

    subprocess.run(["git", "commit", "-m", "Cap nhat bo de luyen tap"], cwd=str(ROOT), check=True)
    subprocess.run(["git", "push"], cwd=str(ROOT), check=True)
    print("\nDa day bo de len GitHub Pages! Cho ~30 giay de ban be thay de moi.")


def main():
    parser = argparse.ArgumentParser(description="Sync CSV decks in data/ into data/decks.json")
    parser.add_argument("--push", action="store_true", help="Commit and push data/ to GitHub automatically")
    args = parser.parse_args()

    sync_manifest()
    if args.push:
        git_push_data()


if __name__ == "__main__":
    main()
