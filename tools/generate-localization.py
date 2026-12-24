"""Generate the bundled theme translations. Requires requests and network access.

The source strings are public theme UI text. Review machine translations before
shipping changes. The running theme never contacts a translation service.
"""
import concurrent.futures
import hashlib
import json
from pathlib import Path
import re
import sys
import tempfile
import time

import requests

ROOT = Path(__file__).resolve().parents[1]
LANGUAGES = {
    "arabic": "ar", "bulgarian": "bg", "schinese": "zh-CN",
    "tchinese": "zh-TW", "czech": "cs", "danish": "da", "dutch": "nl",
    "finnish": "fi", "french": "fr", "german": "de", "greek": "el",
    "hungarian": "hu", "indonesian": "id", "italian": "it",
    "japanese": "ja", "koreana": "ko", "norwegian": "no", "polish": "pl",
    "portuguese": "pt-PT", "brazilian": "pt", "romanian": "ro",
    "russian": "ru", "spanish": "es", "latam": "es", "swedish": "sv",
    "thai": "th", "turkish": "tr", "ukrainian": "uk", "vietnamese": "vi",
}
EXTRA = [
    "Search settings", "Search Material settings", "Search results",
    "No settings found", "Style preview", "Source Color", "Appearance",
    "Change the accent color in Colors", "Profile Picture", "Group Picture",
    "Game Icon", "Achievement", "You", "Your Group", "Recent Game",
    "Latest Unlock", "Colors", "Clear search", "Material settings categories",
    "Shape preview", "Toolbar preview", "Source color", "setting", "settings",
    "Custom Accent Color", "Used in [b]Custom/Dynamic[/b] color options.",
    "Alt Settings", "{count} setting", "{count} settings",
    "Background sizing", "Fill", "Fit", "Stretch",
    "Select an image or video file.",
    "Unable to save background media.", "Unable to load background media.",
    "This source cannot be used for color extraction.", "No suitable accent color found.",
    "Background file not found", "Background source is empty",
]
OVERRIDES = {
    "schinese": {"Light": "浅色", "Dark": "深色", "Alt Settings": "备用设置",
                 "Background": "背景",
                 "Background sizing": "背景缩放", "Fill": "填充", "Fit": "适应", "Stretch": "拉伸",
                 'Choose source color.\n[b]Matugen[/b] uses the background when available. See [b]"matugentemplate.css"[/b] for fallback configuration.\nFor [b]Custom/Dynamic[/b] option use [b]"Custom Accent Color"[/b].':
                    '选择源颜色。\n[b]Matugen[/b] 优先从背景提取颜色。备用配置请参阅 [b]"matugentemplate.css"[/b]。\n[b]Custom/Dynamic[/b] 选项请使用 [b]"Custom Accent Color"[/b]。',
                 "Money Related based on Source Color": "价格相关配色",
                 "Discounts & price color based on Color Scheme": "根据配色方案显示价格和折扣颜色。",
                 "Blur Matured Content": "模糊成人内容",
                 "Blur matured images & videos, hover for reveal": "模糊含成人内容的图片和视频，悬停即可显示。",
                 "{count} setting": "{count} 项设置", "{count} settings": "{count} 项设置"},
    "tchinese": {"Light": "淺色", "Dark": "深色", "Alt Settings": "替代設定",
                 "Background": "背景",
                 "Background sizing": "背景縮放", "Fill": "填滿", "Fit": "適應", "Stretch": "拉伸",
                 'Choose source color.\n[b]Matugen[/b] uses the background when available. See [b]"matugentemplate.css"[/b] for fallback configuration.\nFor [b]Custom/Dynamic[/b] option use [b]"Custom Accent Color"[/b].':
                    '選擇來源顏色。\n[b]Matugen[/b] 優先從背景擷取顏色。備用設定請參閱 [b]"matugentemplate.css"[/b]。\n[b]Custom/Dynamic[/b] 選項請使用 [b]"Custom Accent Color"[/b]。',
                 "Money Related based on Source Color": "價格相關配色",
                 "Discounts & price color based on Color Scheme": "依配色方案顯示價格和折扣顏色。",
                 "Blur Matured Content": "模糊成人內容",
                 "Blur matured images & videos, hover for reveal": "模糊含成人內容的圖片和影片，懸停即可顯示。",
                 "{count} setting": "{count} 項設定", "{count} settings": "{count} 項設定"},
}
GLOSSARY = json.loads((ROOT / "tools/translation-glossary.json").read_text(encoding="utf-8"))
WALLPAPER_LABELS = json.loads((ROOT / "tools/wallpaper-translations.json").read_text(encoding="utf-8"))
WALLPAPER_KEYS = ("File path", "Select", "Apply wallpaper", "Clear wallpaper",
                  "This browser does not provide absolute file paths.")
GLOSSARY_KEYS = ("Enabled", "Disabled", "Custom", "Dynamic", "Library", "Web")
PROPER_NAMES = ("Material Design", "Google Sans", "Open Sans", "Fira Sans",
                "Bitcount Single", "Google Play", "SteamDB", "Matugen", "OLED",
                "Roboto", "Steam", "CSS", "URL", "VAC", "matugentemplate.css", "mods.css")
SOURCE_EDITS = {
    "Money Related based on Source Color": "Price and discount colors",
    "Discounts & price color based on Color Scheme": "Use the color scheme for prices and discounts.",
    "Blur Matured Content": "Blur adult content",
    "Blur matured images & videos, hover for reveal": "Blur images and videos containing adult content. Hover to reveal.",
    "Enable/Disable blur effects in some places.": "Turn blur effects on or off in supported areas.",
}
ACCENT_NAMES = {}
REVIEWED = {
    "danish": {"Big Game Card Hover Animation": "Animation ved markering af store spilkort"},
    "greek": {"Big Game Card Hover Animation": "Κίνηση κατά την αιώρηση μεγάλων καρτών παιχνιδιών",
              "App Capsule Flag Color - Wishlist": "Χρώμα ένδειξης κάρτας εφαρμογής - Λίστα επιθυμιών"},
    "hungarian": {"Hide Broadcasting Containers": "Közvetítési blokkok elrejtése"},
    "romanian": {"Big Game Card Hover Animation": "Animație la survolarea cardurilor mari de jocuri"},
    "swedish": {"Big Game Card Hover Animation": "Animation vid hovring över stora spelkort"},
    "ukrainian": {"Big Game Card Hover Animation": "Анімація наведення на великі картки ігор"},
    "polish": {
        'Choose source color.\n[b]Matugen[/b] uses the background when available. See [b]"matugentemplate.css"[/b] for fallback configuration.\nFor [b]Custom/Dynamic[/b] option use [b]"Custom Accent Color"[/b].':
            'Wybierz kolor źródłowy.\n[b]Matugen[/b] pobiera kolor z tła, jeśli jest dostępne. Konfigurację zapasową opisano w [b]"matugentemplate.css"[/b].\nDla opcji [b]Niestandardowe/Dynamiczne[/b] użyj [b]"Niestandardowy kolor akcentujący"[/b].',
        "Used in [b]Custom/Dynamic[/b] color options.": "Używane w opcjach kolorów [b]Niestandardowe/Dynamiczne[/b].",
        'Choose source color.\nFor [b]Matugen[/b] option check [b]"matugentemplate.css"[/b].\nFor [b]Custom/Dynamic[/b] option use [b]"Custom Accent Color"[/b].':
            'Wybierz kolor źródłowy.\nDla opcji [b]Matugen[/b] sprawdź [b]"matugentemplate.css"[/b].\nDla opcji [b]Niestandardowe/Dynamiczne[/b] użyj [b]"Niestandardowy kolor akcentujący"[/b].',
        "Custom/Dynamic Color Generation Style": "Styl generowania kolorów dla opcji Niestandardowe/Dynamiczne",
    },
}


def source_strings():
    conditions = json.loads((ROOT / "skin.json").read_text(encoding="utf-8-sig"))["Conditions"]
    strings = list(EXTRA)
    for name, item in conditions.items():
        strings.extend([name, item.get("description", ""), item.get("tab", ""), item.get("section", "")])
        strings.extend(item.get("values", {}))
    return list(dict.fromkeys(s for s in strings if s and s not in ("yes", "no")))


def protect(s, locale):
    parts = []
    def replace(match):
        term = match.group()
        words = dict(zip(GLOSSARY_KEYS, GLOSSARY[locale]))
        words["Custom/Dynamic"] = words["Custom"] + "/" + words["Dynamic"]
        words["Custom Accent Color"] = ACCENT_NAMES.get(locale, "Custom Accent Color")
        parts.append(words.get(term, term))
        return f"ZZKEEP{len(parts)-1}ZZ"
    names = "|".join(re.escape(x) for x in sorted((*PROPER_NAMES, "Custom/Dynamic", "Custom Accent Color"), key=len, reverse=True))
    pattern = r"\[[^\]]+\]|\{[^{}]+\}|\b(?:" + names + r")\b"
    return re.sub(pattern, replace, s).replace("\n", " ZZNEWLINEZZ "), parts


def restore(s, parts):
    for i, part in enumerate(parts):
        token = f"ZZKEEP{i}ZZ"
        if token not in s:
            raise ValueError("Missing protected tag")
        s = s.replace(token, part)
    return s.replace(" ZZNEWLINEZZ ", "\n").strip()


def translate_batch(strings, language, locale):
    if len(strings) == 1 and strings[0] in PROPER_NAMES:
        return strings
    if len(strings) == 1 and strings[0] == "Custom Accent Color":
        return [ACCENT_NAMES.get(locale, strings[0])]
    prepared = [protect(s, locale) for s in strings]
    query = "\n".join(s for s, _ in prepared)
    for attempt in range(2):
        try:
            response = requests.get(
                "https://translate.googleapis.com/translate_a/single",
                params={"client": "gtx", "sl": "en", "tl": language, "dt": "t", "q": query},
                timeout=35,
            )
            response.raise_for_status()
            translated = "".join(part[0] for part in response.json()[0] if part[0])
            lines = translated.split("\n")
            if len(lines) != len(strings):
                raise ValueError("Line count changed")
            return [restore(line, parts) for line, (_, parts) in zip(lines, prepared)]
        except ValueError:
            break
        except requests.RequestException:
            time.sleep(attempt + 1)
    if len(strings) > 1:
        mid = len(strings) // 2
        return translate_batch(strings[:mid], language, locale) + translate_batch(strings[mid:], language, locale)
    print("Fallback", language, repr(strings[0]).encode("ascii", "backslashreplace"), flush=True)
    return strings


def generate(language, existing=None):
    cache = None
    if "--cache" in sys.argv:
        digest = hashlib.sha256()
        for path in (Path(__file__), ROOT / "skin.json", ROOT / "tools/translation-glossary.json"):
            digest.update(path.read_bytes())
        digest.update(json.dumps(ACCENT_NAMES, sort_keys=True).encode())
        cache = Path(tempfile.gettempdir()) / ("material-localization-" + digest.hexdigest()) / (language + ".json")
        if cache.exists():
            return language, json.loads(cache.read_text(encoding="utf-8"))
    result = dict(existing or {})
    strings = [s for s in source_strings() if s not in result]
    batches, batch, size = [], [], 0
    for s in strings:
        if batch and size + len(s) > 1500:
            batches.append(batch)
            batch, size = [], 0
        batch.append(s)
        size += len(s) + 1
    if batch:
        batches.append(batch)
    for batch in batches:
        translated = translate_batch([SOURCE_EDITS.get(s, s) for s in batch], LANGUAGES[language], language)
        result.update(zip(batch, translated))
    print("Finished", language, flush=True)
    if cache:
        cache.parent.mkdir(parents=True, exist_ok=True)
        cache.write_text(json.dumps(result, ensure_ascii=False), encoding="utf-8")
    return language, result


if __name__ == "__main__":
    target = ROOT / "js/extra/localization.js"
    template = target.read_text(encoding="utf-8")
    prefix, rest = template.split("const translations = ", 1)
    data, suffix = rest.split(";\n", 1)
    previous = json.loads(data)
    ACCENT_NAMES.update({lang: table.get("Custom Accent Color", "Custom Accent Color") for lang, table in previous.items()})
    existing = previous if "--missing-only" in sys.argv else {}
    if "--overrides-only" in sys.argv:
        translations = json.loads(data)
    else:
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            translations = dict(pool.map(lambda lang: generate(lang, existing.get(lang)), LANGUAGES))
    for lang, overrides in OVERRIDES.items():
        translations[lang].update(overrides)
    for lang, labels in WALLPAPER_LABELS.items():
        translations[lang].update(zip(WALLPAPER_KEYS, labels, strict=True))
    for lang, terms in GLOSSARY.items():
        translations[lang].update(zip(GLOSSARY_KEYS, terms))
        translations[lang].update({name: name for name in PROPER_NAMES if name in translations[lang]})
        translations[lang]["Dynamic (Beta)"] = terms[3] + " (Beta)"
    for lang, entries in REVIEWED.items():
        translations[lang].update(entries)
    for table in translations.values():
        for key, value in list(table.items()):
            if "matugentemplate.css" in key:
                value = re.sub(r"matugen[a-z]*\.css", "matugentemplate.css", value, flags=re.I)
                # The description refers to the same label shown by the color picker.
                if "Custom Accent Color" in key:
                    tags = list(re.finditer(r"\[b\](.*?)\[/b\]", value))
                    if len(tags) >= 4:
                        match = tags[-1]
                        value = value[:match.start()] + '[b]"' + table["Custom Accent Color"] + '"[/b]' + value[match.end():]
            table[key] = value
    data = json.dumps(translations, ensure_ascii=False, separators=(",", ":"))
    target.write_text(prefix + "const translations = " + data + ";\n" + suffix, encoding="utf-8")
