"use client";
import { useState } from "react";
export default function Theme() {
  const [color, pick] = useState("#ff702e"),
    [input, set] = useState(""),
    [status, msg] = useState("");
  const base = JSON.stringify(
    { app: "RedPanda Launcher", version: "1.0", accent_color: color },
    null,
    2,
  );
  const value = input.trim() || base;
  function validate() {
    const t = JSON.parse(value);
    const keys = [
      "theme",
      "accent_color",
      "accent_glow_intensity",
      "button_style",
      "ui_corner_radius",
      "ui_glassmorphism",
      "ui_font",
      "custom_bg_dim",
      "bg_effect",
      "mascot_preset",
      "mascot_mode",
      "mascot_quote",
      "mascot_bounce",
      "custom_theme_bg",
      "custom_theme_card",
      "custom_theme_border",
      "custom_theme_text",
    ];
    if (
      t?.app !== "RedPanda Launcher" ||
      !/^#[0-9a-f]{6}$/i.test(t.accent_color)
    )
      throw Error();
    const clean: Record<string, unknown> = { app: t.app, version: "1.0" };
    for (const key of keys) {
      const v = t[key];
      if (v === undefined) continue;
      if (
        key === "mascot_bounce"
          ? typeof v !== "boolean"
          : key === "custom_bg_dim"
            ? typeof v !== "number" || v < 0 || v > 100
            : typeof v !== "string" ||
              v.length > 300 ||
              (key.startsWith("custom_theme_") &&
                v !== "" &&
                !/^#[0-9a-f]{6}$/i.test(v))
      )
        throw Error();
      clean[key] = v;
    }
    return JSON.stringify(clean, null, 2);
  }
  async function send(file: boolean) {
    let text;
    try {
      text = validate();
    } catch {
      msg("Проверьте JSON темы и цвет в формате #RRGGBB.");
      return;
    }
    try {
      if (file) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([text], { type: "application/json" }),
        );
        a.download = "RedPanda-theme.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      } else await navigator.clipboard.writeText(text);
      msg(file ? "Файл темы подготовлен." : "Код темы скопирован.");
    } catch {
      msg("Не удалось сохранить тему. Проверьте разрешения браузера.");
    }
  }
  return (
    <section>
      <h2>Поделиться темой</h2>
      <p>
        Выберите акцент или вставьте код из экспорта темы в разделе
        кастомизации. Проверьте личную подпись маскота. Получатель может
        вставить содержимое JSON в окно импорта темы.
      </p>
      <label>
        Цвет акцента
        <input
          aria-label="Цвет акцента"
          type="color"
          value={color}
          onChange={(e) => {
            pick(e.target.value);
            set("");
            msg("");
          }}
        />{" "}
        {color}
      </label>
      <textarea
        className="w-full font-mono p-4 bg-background border border-border text-sm"
        aria-label="JSON темы"
        rows={6}
        maxLength={8192}
        placeholder={base}
        value={input}
        onChange={(e) => {
          set(e.target.value);
          msg("");
        }}
      />
      <div className="related">
        <button onClick={() => send(false)}>Скопировать JSON</button>
        <button onClick={() => send(true)}>Скачать тему</button>
      </div>
      <p role="status">{status}</p>
    </section>
  );
}
