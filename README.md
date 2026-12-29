<div align="center">
  <img src="logo.png" width="128" alt="RedPanda Launcher" />
  <h1>RedPanda Launcher</h1>

  <p>Лаунчер Minecraft для Windows 10 и 11 x64<br>Vanilla · Fabric · Forge · NeoForge · Quilt</p>

  <p>
    <a href="https://github.com/t1m0nch1k/RedPanda-Launcher/releases/latest"><img src="https://img.shields.io/github/v/release/t1m0nch1k/RedPanda-Launcher?style=for-the-badge&color=D83B01&label=Release" alt="Latest Release"></a>
    <a href="https://github.com/tauri-apps/tauri"><img src="https://img.shields.io/badge/Tauri-FFC131?style=for-the-badge&logo=Tauri&logoColor=white" alt="Tauri"></a>
    <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React"></a>
    <a href="https://www.rust-lang.org/"><img src="https://img.shields.io/badge/Rust-000000?style=for-the-badge&logo=rust&logoColor=white" alt="Rust"></a>
    <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript"></a>
    <img src="https://img.shields.io/badge/Windows-0078D6?style=for-the-badge&logo=windows&logoColor=white" alt="Windows">
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue?style=for-the-badge" alt="License"></a>
  </p>

  <p>
    <a href="https://www.redlauncher.ru/"><b>Сайт (redlauncher.ru)</b></a> •
    <a href="https://t.me/redpanda_launcher">Telegram</a> •
    <a href="https://www.tiktok.com/@redpanda_launcher?_r=1&_t=ZS-989vwnwL4LN">TikTok</a> •
    <a href="https://github.com/t1m0nch1k/RedPanda-Launcher">GitHub</a>
  </p>
</div>

## RedPanda Launcher 0.3.8

**[Скачать для Windows x64](https://github.com/t1m0nch1k/RedPanda-Launcher/releases/download/v0.3.8/RedPanda_Setup_0.3.8.exe)** · [SHA-256](https://github.com/t1m0nch1k/RedPanda-Launcher/releases/download/v0.3.8/RedPanda_Setup_0.3.8.exe.sha256) · [Все релизы](https://github.com/t1m0nch1k/RedPanda-Launcher/releases)

Создавайте отдельные сборки Minecraft со своими модами, мирами, настройками Java и памяти. Можно войти через Microsoft или Ely.by, выбрать локальный профиль и настроить цвет интерфейса.

[Code signing policy](CODE_SIGNING.md) · [Конфиденциальность лаунчера](PRIVACY.md) · [Безопасность](SECURITY.md)

### Как перенести сборку

1. Откройте меню сборки и выберите экспорт в `.mrpack` или `.zip`. Оба формата сохраняют версию игры, загрузчик, моды и конфигурацию.
2. Перетащите архив в окно лаунчера или выберите импорт при создании сборки. Лаунчер также распознаёт архивы CurseForge и Prism. Для обычного ZIP с папкой `mods` укажите версию игры и загрузчик.
3. Если CurseForge требует ручной загрузки, сохраните указанный файл в папку «Загрузки» и повторите импорт. Лаунчер проверит контрольную сумму.

**Миры переносите отдельно.** В архив модпака не входят сохранения, скриншоты и список серверов. Перед переносом экспортируйте нужные миры во вкладке «Миры».

### Что изменилось в 0.3.8

- Пустая папка сохранений больше не вытесняет резервные копии. При совпадении имён восстановленный мир получает отдельную папку.
- Импорт учитывает клиентские файлы Modrinth и проверяет загруженные моды. Сборка появляется в списке после успешного импорта.
- Перед запуском проверяются версия NeoForge, выбранная Java и диапазон памяти. Повторный запуск занятой сборки блокируется.
- Для этой сборки обновления устанавливаются вручную со страницы релизов.

### Разработка

Для Windows понадобятся Node.js 24, стабильный Rust с MSVC, Visual Studio Build Tools с компонентами C++, Windows SDK, WebView2 и CMake.

```powershell
git clone https://github.com/t1m0nch1k/RedPanda-Launcher.git
cd RedPanda-Launcher
npm ci
npm run tauri dev
```

Интерфейс написан на React и TypeScript. Команды Tauri и логика лаунчера находятся в [src-tauri/src](src-tauri/src), установщик — в [installer](installer), сайт — в [website](website). Версия проекта хранится в [VERSION](VERSION).

```powershell
npm test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
cargo test --manifest-path installer/src-tauri/Cargo.toml
```

[Лицензия MIT](LICENSE)
