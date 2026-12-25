import { React } from "../react";
import type { ComponentType, ReactNode } from "react";
import { H as t } from "../compat/shared.js";
import { invoke } from "../ipc/client";

export interface OcrLanguage {
  tag: string;
  displayName: string;
}

export function OcrSettings({
  settings,
  save,
  Row,
}: {
  settings: { ocrLanguage?: string; language?: string };
  save: (patch: { ocrLanguage: string }) => void;
  Row: ComponentType<{
    title: string;
    hint?: string;
    stacked?: boolean;
    children: ReactNode;
  }>;
}) {
  const [languages, setLanguages] = React.useState<OcrLanguage[] | null>(null);
  const current = settings.ocrLanguage || "auto";
  const isRu = t("ru", "en") === "ru";

  React.useEffect(() => {
    let alive = true;
    void invoke("ocr_languages", {})
      .then((list) => {
        if (!alive) return;
        if (Array.isArray(list)) {
          const parsed = list
            .map((item) => {
              if (!item || typeof item !== "object" || Array.isArray(item)) return null;
              const rec = item as Record<string, unknown>;
              const tag = typeof rec.tag === "string" ? rec.tag : "";
              if (!tag) return null;
              const displayName = typeof rec.displayName === "string" ? rec.displayName : tag;
              return { tag, displayName };
            })
            .filter((item): item is OcrLanguage => item !== null);
          setLanguages(parsed);
        } else {
          setLanguages([]);
        }
      })
      .catch(() => {
        if (alive) setLanguages([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  const hasRuPack =
    languages === null ||
    languages.some((lang) => {
      const tag = (lang.tag || "").toLowerCase();
      return tag === "ru" || tag.startsWith("ru-");
    });

  return (
    <>
      <Row
        title={t("Язык распознавания (OCR)", "Text recognition language (OCR)")}
        hint={t(
          "«Авто» проверяет установленные пакеты Windows (RU и EN) и выбирает результат без искажений",
          "Auto checks installed Windows packs (RU and EN) and picks the cleanest result",
        )}
      >
        <select
          aria-label={t("Язык распознавания (OCR)", "OCR language")}
          value={current}
          onChange={(event) => save({ ocrLanguage: event.target.value })}
          className="h-8 max-w-[210px] rounded-lg bg-black/45 px-2.5 text-[12px] text-white/90 outline-none ring-1 ring-white/10 focus:ring-white/30"
        >
          <option value="auto">{t("Авто (RU + EN)", "Auto (RU + EN)")}</option>
          {(languages ?? []).map((lang) => (
            <option key={lang.tag} value={lang.tag}>
              {lang.displayName || lang.tag} ({lang.tag})
            </option>
          ))}
        </select>
      </Row>
      {isRu && languages !== null && !hasRuPack && (
        <div
          data-ocr-missing-ru
          className="flex items-center gap-3 rounded-xl bg-amber-400/10 px-3.5 py-2.5 ring-1 ring-amber-300/25"
        >
          <p className="min-w-0 flex-1 text-[11.5px] leading-snug text-amber-100/90">
            {languages.length === 0
              ? t(
                  "В Windows не найдены языковые пакеты OCR. Установите русский или английский пакет в параметрах языка.",
                  "No Windows OCR language packs found. Install a language pack in Windows Settings.",
                )
              : t(
                  "Русский языковой пакет OCR не установлен — кириллица может распознаваться латиницей.",
                  "Russian OCR language pack is not installed — Cyrillic text may be misread as Latin.",
                )}
          </p>
          <button
            type="button"
            onClick={() =>
              void invoke("open_path", { path: "ms-settings:regionlanguage" })
            }
            className="press h-7 shrink-0 rounded-full bg-white px-3 text-[11.5px] font-semibold text-black hover:bg-white/90"
          >
            {t("Открыть языки Windows", "Open Windows languages")}
          </button>
        </div>
      )}
    </>
  );
}
