"use client";
import { useState } from "react";
const expected =
  "6d4b77d480de7202570ed831607a56193860b4b446a67733bc34d4a382d83406";
const url =
  "https://github.com/t1m0nch1k/RedPanda-Launcher/releases/download/v0.3.8/RedPanda_Setup_0.3.8.exe.sha256";
export default function Verify() {
  const [hash, set] = useState(""),
    [status, show] = useState(""),
    [busy, lock] = useState(false);
  async function verify(file: File) {
    set("");
    lock(true);
    show("Вычисляем SHA-256…");
    try {
      if (file.size > 100 * 1024 * 1024) {
        show(
          "Файл больше 100 МБ. Установщик 0.3.8 занимает 42,6 МБ. Проверьте выбранный файл.",
        );
        return;
      }
      const buffer = await crypto.subtle.digest(
        "SHA-256",
        await file.arrayBuffer(),
      );
      const value = Array.from(new Uint8Array(buffer), (n) =>
        n.toString(16).padStart(2, "0"),
      ).join("");
      set(value);
      show(
        value === expected
          ? "Сумма совпадает с релизом 0.3.8."
          : "Сумма не совпадает. Не запускайте файл. Проверьте версию и источник загрузки.",
      );
    } catch {
      show(
        "Браузер не смог проверить файл. Воспользуйтесь командой PowerShell со страницы загрузки.",
      );
    } finally {
      lock(false);
    }
  }
  return (
    <section>
      <small>Windows x64 · 42,6 МБ</small>
      <h2>RedPanda_Setup_0.3.8.exe</h2>
      <p>
        Проверка выполняется в браузере. Файл остаётся на устройстве. Совпадение
        SHA-256 подтверждает соответствие опубликованному файлу. Это не проверка
        на вредоносный код.
      </p>
      <input
        aria-label="Выберите установщик"
        type="file"
        accept=".exe"
        disabled={busy}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void verify(f);
        }}
      />
      <div
        role="status"
        className={hash ? (hash === expected ? "good" : "bad") : ""}
      >
        {status}
        {hash && <code>{hash}</code>}
      </div>
      <a href={url}>SHA-256 из GitHub Releases ↗</a>
      <code>{expected}</code>
    </section>
  );
}
