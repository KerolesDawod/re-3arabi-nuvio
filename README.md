# 3rabi عربي — Nuvio

نسخة **Nuvio** من مستودع **3rabi عربي** الشهير لـ CloudStream، بنفس المواقع والإضافات وباسم وإعدادات المؤسس **Abodabodd**.

A Nuvio-compatible port of the **3rabi عربي** CloudStream repository — same providers, same branding, now available as a native Nuvio plugin repository.

<p align="center">
  <img src="icon.png" width="140" alt="3rabi عربي" />
</p>

---

## رابط المستودع / Manifest URL

أضف هذا الرابط داخل Nuvio:

```text
https://raw.githubusercontent.com/KerolesDawod/re-3arabi-nuvio/main/manifest.json
```

> هذا هو رابط `manifest.json` بصيغة Nuvio، وليس `repo.json` الخاص بـ CloudStream.

## طريقة الإضافة / How to add

### العربية

1. افتح تطبيق **Nuvio**.
2. ادخل إلى **Settings / الإعدادات**.
3. اختر **Plugins / الإضافات** أو **Scrapers**.
4. اضغط **Add Repository / إضافة مستودع**.
5. الصق رابط الـ Manifest بالأعلى ثم اضغط **Add / إضافة**.
6. انتظر تحميل قائمة الإضافات، ثم فعّل المواقع التي تريدها.

### English

1. Open the **Nuvio** app.
2. Go to **Settings**.
3. Open **Plugins** (or **Scrapers**).
4. Tap **Add Repository**.
5. Paste the manifest URL above and confirm.
6. Wait for the provider list to load, then enable the providers you want.

---

## المحتوى / What is included

- **45** provider entries ported from the original CloudStream repository.
- **43 enabled** by default, matching the original repository statuses.
- **2 disabled by default** exactly like the original repo:
  - `Cimatn` — original plugin status is `0` (disabled).
  - `OscarTv` — original plugin status is `0` (disabled).
- `Rate` is intentionally **not included**: it is a CloudStream UI-only rating extension (`.Extension Rating`), not a stream provider, and has no equivalent Nuvio scraper behavior.
- Original branding, names, icons, and author attribution are preserved:
  - Name: `3rabi عربي`
  - Author: `Abodabodd`
  - Original repo: <https://github.com/Abodabodd/re-3arabi>

### Provider list

`3isk`, `5TV`, `Aflaam`, `Asia2tv 2`, `Akwam`, `Alooytv`, `Anime3rb`, `Anime-Phoenix`, `Anime4up`, `Animerco`, `AnimeRift`, `AnimeWitcher`, `Brstej`, `Carateen`, `Cee (🇮🇶)`, `CimaClub`, `Cimalight`, `Cimatn`, `Shabakaty Cinemana (🇮🇶)`, `Dima toon`, `EgyWatch`, `Egydead`, `Elif`, `Eshek`, `Faselhd`, `Krmzy`, `LarozaTv`, `LodyNet`, `Mycima`, `OscarTv`, `FullMatchShows`, `Shahid4u`, `Shahidwbas`, `Syrialive`, `TopCinema`, `Tuktukcima`, `TuniflexBlog`, `Tuniflix`, `TVgarden(Famelack)`, `VIU`, `Vodu`, `WeCima`, `Witanime`, `Yacintv`, `YouTube`.

---

## ملاحظات مهمة / Important notes

- **المواقع تتغير باستمرار.** بعض المواقع العربية تحجب عبر Cloudflare أو تغيّر نطاقها أو تتوقف عن العمل. كل إضافة تحتوي إعداد **Domain / Base URL** في إعدادات الإضافة داخل Nuvio، ويمكنك تحديثه يدويًا عند تغيّر النطاق.
- **بعض المواقع محجوبة على مستوى مزود الإنترنت.** إذا لم يعمل موقع مع أن نطاقه يعمل عالميًا، جرّب VPN أو غيّر DNS على جهازك.
- **الترجمة/الدبلجة:** بعض المواقع توفر نسخًا مدبلجة أو مترجمة متعددة. النتائج تعتمد على ما ينشره الموقع.
- **مصادر البث** تأتي من المواقع نفسها وليست مستضافة في هذا المستودع.
- Nuvio loads each provider independently. All files under `providers/` are self-contained.

---

## حالة الاختبار / Testing status

اختُبرت الإضافات عبر الإنترنت من شبكة الاختبار. النتائج تختلف حسب الدولة وVPN ومزود الخدمة، لذلك لا يعني فشل موقع عندنا أنه لا يعمل عندك.

The providers were tested online from the test network. Results vary by country, VPN, and ISP, so a site failing here may still work for you.

- **تعمل وتعيد روابط بث مباشرة / Verified working:** `Aflaam`, `Dima toon`.
- **تصل إلى السيرفرات النهائية لكنها محمية بـ Cloudflare / Cloudflare-protected players:** `3isk`.
- **Cloudflare 403 من شبكة الاختبار / Cloudflare 403 during testing:** `5TV`, `Anim3rb`, `Anime-Phoenix`, `Animerco`, `Carateen`, `Cimalight`, `EgyWatch`, `Egydead`, `Elif`, `Faselhd`, `Mycima`, `Shahidwbas`, `Tuktukcima`, `WeCima`, `Witanime`, `Cimaclub`, `TopCinema`.
- **نطاقات متوقفة أو منتهية / Dead or suspended domains:** `Cee`, `Cinemana`, `Tuniflix`, `Vodu`.
- **قنوات مباشرة لا تعتمد على TMDB / Live channels without TMDB IDs:** `TVgarden`, `Replaymatch`, `Syrialive`, `Yacintv`. Nuvio passes TMDB IDs, so these cannot reliably resolve a channel.
- بقية الإضافات نُقلت كما هي من المصدر، لكن لم نتمكن من التحقق منها بالكامل بسبب الحجب أو تغيّر تصميم المواقع. / The remaining providers were ported faithfully but could not be fully verified because of blocking or site redesigns.

---

## Credits / الحقوق

- Original CloudStream repository, provider code, branding, and icons: **Abodabodd** — <https://github.com/Abodabodd/re-3arabi>
- Nuvio JS provider baseline and runtime compatibility patterns: **SafaaSalam / Arabic-Nuvio** — <https://github.com/SafaaSalam/Arabic-Nuvio>
- Nuvio JS port, testing, and repository packaging: **KerolesDawod**
- All trademarks, logos, and content belong to their respective owners.

This repository does not host or distribute any video content. It only contains scraper code that indexes publicly available websites, in the same spirit as the original CloudStream repository.

## DMCA / Copyright

If you are a rights holder and believe that a provider in this repository violates your rights, please open an issue in this repository with the affected provider name and details. Providers that target infringing sources will be removed or disabled.

---

## Technical details

- Manifest format: Nuvio native plugin manifest.
- Each provider exports `getStreams(tmdbId, mediaType, season, episode)` and optionally `onSettings()`.
- Providers return stream objects: `{ name, title, url, quality, size, headers, subtitles, ... }`.
- Content language: `ar`.
- Manifest version: `1.0.1`.
- Original source archive: CloudStream plugin list from `Abodabodd/re-3arabi` (`builds/plugins.json`).

