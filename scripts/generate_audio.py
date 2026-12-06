#!/usr/bin/env python3
"""
批量使用 Microsoft Edge-TTS (ja-JP-NanamiNeural) 为「星语日语」生成离线高音质 MP3 音频。

使用方法：
    pip install edge-tts
    python scripts/generate_audio.py          # 增量生成（跳过已存在的有效 MP3）
    python scripts/generate_audio.py --force  # 强制重新生成全部音频
"""

import argparse
import asyncio
import json
import subprocess
import sys
from pathlib import Path

import edge_tts

VOICE = "ja-JP-NanamiNeural"
CONCURRENCY = 5
MAX_RETRIES = 3

PROJECT_ROOT = Path(__file__).resolve().parent.parent
AUDIO_ROOT = PROJECT_ROOT / "public" / "audio"

# 避免单字助词歧义：は(ha) / へ(he) / を(wo) 用片假名发音更稳定标准
KANA_TTS_OVERRIDE = {
    "ha": "ハ",
    "he": "ヘ",
    "wo": "ヲ",
}

# 首页看板娘问候语 & 设置页测试音频
GREETINGS = [
    {"id": "g01", "text": "おはよう！今日も一緒に頑張ろうね！"},
    {"id": "g02", "text": "先輩、待ってたよ！"},
    {"id": "g03", "text": "少しずつで大丈夫だよ。"},
    {"id": "g04", "text": "星が綺麗だね、日本語の勉強を始めよう！"},
    {"id": "g05", "text": "えへへ、タッチしてくれて嬉しいな。"},
    {"id": "test", "text": "おはよう！星语日语の音声テストだよ。今日も一緒に頑張ろうね！"},
]


def load_curriculum_from_js():
    """直接通过 Node 读取 src/data/kanaData.js 和 src/data/phraseData.js，保证与前端数据零偏差。"""
    node_script = (
        "import { ALL_KANA } from './src/data/kanaData.js';"
        "import { PHRASES } from './src/data/phraseData.js';"
        "console.log(JSON.stringify({ kana: ALL_KANA, phrases: PHRASES }));"
    )
    proc = subprocess.run(
        ["node", "--input-type=module", "-e", node_script],
        cwd=str(PROJECT_ROOT),
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    return json.loads(proc.stdout)


async def synthesize_one(
    sem: asyncio.Semaphore,
    text: str,
    out_path: Path,
    force: bool,
    stats: dict,
):
    if not force and out_path.exists() and out_path.stat().st_size > 1024:
        stats["skipped"] += 1
        return

    out_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = out_path.with_suffix(".mp3.tmp")

    async with sem:
        last_err = None
        for attempt in range(1, MAX_RETRIES + 1):
            try:
                communicate = edge_tts.Communicate(text=text, voice=VOICE)
                await communicate.save(str(tmp_path))
                if tmp_path.exists() and tmp_path.stat().st_size > 512:
                    tmp_path.replace(out_path)
                    stats["generated"] += 1
                    return
                raise RuntimeError("Generated file is empty or too small")
            except Exception as exc:
                last_err = exc
                if tmp_path.exists():
                    tmp_path.unlink(missing_ok=True)
                await asyncio.sleep(0.8 * attempt)

        stats["failed"].append((str(out_path.relative_to(PROJECT_ROOT)), str(last_err)))


async def main():
    parser = argparse.ArgumentParser(description="生成星语日语 NanamiNeural MP3 离线音频")
    parser.add_argument("--force", action="store_true", help="强制覆盖重新生成已有 MP3")
    args = parser.parse_args()

    data = load_curriculum_from_js()
    kana_list = data["kana"]
    phrase_list = data["phrases"]

    jobs = []

    # 1. 五十音 46 清音 -> public/audio/kana/{id}.mp3
    for item in kana_list:
        tts_text = KANA_TTS_OVERRIDE.get(item["id"], item["hira"])
        jobs.append((tts_text, AUDIO_ROOT / "kana" / f"{item['id']}.mp3"))
        # 同时生成假名卡片背面的关联词例 -> public/audio/examples/{id}.mp3
        ex_word = item.get("example", {}).get("word")
        if ex_word:
            jobs.append((ex_word, AUDIO_ROOT / "examples" / f"{item['id']}.mp3"))

    # 2. 60 句剧场口语 -> public/audio/phrases/{id}.mp3
    for phrase in phrase_list:
        jobs.append((phrase["jp"], AUDIO_ROOT / "phrases" / f"{phrase['id']}.mp3"))

    # 3. 看板娘问候语与测试发声 -> public/audio/greetings/{id}.mp3
    for greet in GREETINGS:
        jobs.append((greet["text"], AUDIO_ROOT / "greetings" / f"{greet['id']}.mp3"))

    print(f"Voice: {VOICE}")
    print(
        f"Total audio targets: {len(jobs)} "
        f"(kana={len(kana_list)}, examples={len(kana_list)}, "
        f"phrases={len(phrase_list)}, greetings={len(GREETINGS)})"
    )

    sem = asyncio.Semaphore(CONCURRENCY)
    stats = {"generated": 0, "skipped": 0, "failed": []}

    await asyncio.gather(
        *(synthesize_one(sem, text, path, args.force, stats) for text, path in jobs)
    )

    print(
        f"Done! Generated: {stats['generated']}, "
        f"Skipped: {stats['skipped']}, Failed: {len(stats['failed'])}"
    )

    if stats["failed"]:
        print("Failed files:", file=sys.stderr)
        for rel_path, err in stats["failed"]:
            print(f"  - {rel_path}: {err}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(main())
