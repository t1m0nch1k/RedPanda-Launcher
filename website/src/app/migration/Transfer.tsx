"use client";
import Link from "next/link";
import { useState } from "react";
import { Steps } from "../../components/Manual";
const prism = [
  "Выберите исходную сборку и экспортируйте её как ZIP в формате Prism или MultiMC. Включите игровые файлы и конфигурацию. Если доступен только MRPACK, используйте инструкцию Modrinth.",
  "Проверьте структуру ZIP. Файлы instance.cfg и mmc-pack.json должны лежать рядом с папкой .minecraft или minecraft. Импорт берёт игровые файлы из этой папки.",
];
const manual = [
  "Узнайте точную версию Minecraft, название и версию загрузчика. В RedPanda создайте отдельную сборку с такими же параметрами. Для обычной игры без модов выберите Vanilla.",
  "Один раз запустите новую сборку до главного меню и выйдите. Откройте её папку. Скопируйте нужные mods, config, resourcepacks и shaderpacks из резервной копии. Не заменяйте существующие файлы без сравнения и не переносите accounts.json, Java и libraries.",
];
const sources = [
  { name: "Prism Launcher", steps: prism },
  {
    name: "ElyPrism",
    steps: [
      "В ElyPrism или PineconeMC откройте папку экземпляра. Уточните версию игры и модлоадер. Скин и аккаунт настройте заново через «Профили».",
      ...prism,
    ],
  },
  {
    name: "Modrinth",
    steps: [
      "В приложении Modrinth откройте профиль, выберите экспорт и сохраните файл .mrpack с нужными конфигурациями. Проверьте, что в корне архива есть modrinth.index.json.",
      "Подключитесь к сети. Во время импорта выберите, нужны ли дополнительные клиентские файлы. Если контрольная сумма не совпала, скачайте файл заново из исходного проекта.",
    ],
    url: "https://support.modrinth.com/en/articles/8797522-sharing-modpacks",
  },
  {
    name: "CurseForge",
    steps: [
      "В меню профиля CurseForge выберите экспорт в ZIP. Включите mods и config. В корне должен быть manifest.json с версией Minecraft и перечнем файлов.",
      "Если при импорте появится запрос на ручную загрузку, скачайте указанный файл со страницы автора в «Загрузки». Не меняйте имя и повторите импорт.",
    ],
    url: "https://support.curseforge.com/support/solutions/articles/9000197912-exporting-and-importing-modpacks",
  },
  {
    name: "TLauncher",
    steps: [
      "Проверьте путь к игровой папке в настройках TLauncher. При отдельных папках версий найдите ту, где в saves лежит нужный мир.",
      ...manual,
    ],
    manual: true,
  },
  {
    name: ".minecraft",
    steps: [
      "Для стандартной папки Java Edition нажмите Win + R и введите %APPDATA%\\.minecraft. Если в профиле задана другая игровая папка, используйте её.",
      ...manual,
    ],
    manual: true,
  },
];
const checks = [
  "Копия исходной папки сохранена отдельно",
  "Версии Minecraft, загрузчика и модов совпадают",
  "Игра запускается до главного меню",
  "Проверены нужные миры, инвентарь и скриншоты",
];
export default function Transfer() {
  const [source, set] = useState(sources[0]);
  const [done, tick] = useState<Record<string, boolean>>({});
  const key = (i: number) => source.name + i;
  const count = checks.filter((_, i) => done[key(i)]).length;
  return (
    <>
      <div className="filters">
        {sources.map((s) => (
          <button
            key={s.name}
            aria-pressed={s === source}
            onClick={() => set(s)}
          >
            {s.name}
          </button>
        ))}
      </div>
      <aside>
        Сначала закройте игру и сделайте копию всей исходной игровой папки на
        другом диске. Сохраните оригинал до проверки миров. Этот помощник не
        изменяет файлы на компьютере.
      </aside>
      <div className="columns">
        <div>
          <h2>{source.name} → RedPanda</h2>
          <Steps
            items={[
              ...source.steps,
              ...(source.manual
                ? []
                : [
                    "Перетащите исходный архив в RedPanda или выберите его при импорте новой сборки. Сверьте версии и запустите игру до меню. Закройте её перед переносом миров.",
                  ]),
              "Проверьте вкладку «Миры». Если мира нет, упакуйте одну папку из saves с level.dat в ZIP и выберите «Импорт из ZIP». Отдельно скопируйте нужные файлы screenshots. Не открывайте мир при несовпадении версий или недостающих модах.",
            ]}
          />
          {source.url && (
            <a href={source.url}>Инструкция по экспорту от {source.name} ↗</a>
          )}
        </div>
        <section>
          <small>Проверка переноса</small>
          <h2 aria-live="polite">
            {count} из {checks.length}
          </h2>
          {checks.map((s, i) => (
            <label key={s}>
              <input
                type="checkbox"
                checked={!!done[key(i)]}
                onChange={(e) => tick({ ...done, [key(i)]: e.target.checked })}
              />
              {s}
            </label>
          ))}
          <p>
            {count === checks.length
              ? "Проверка завершена. Сохраните резервную копию."
              : "Отметки действуют до перезагрузки страницы."}
          </p>
          <Link href="/wiki/worlds">Как перенести мир →</Link>
        </section>
      </div>
    </>
  );
}
