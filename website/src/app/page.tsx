"use client";
import { useState, type CSSProperties } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  IconDownload,
  IconArrowDown,
  IconPalette,
  IconBox,
  IconPuzzle,
  IconWorld,
  IconShirt,
  IconCheck,
} from "@tabler/icons-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { NewsCard } from "../components/NewsCard";
import { MINECRAFT_NEWS } from "../data/minecraftNews";
import { FAQ_ITEMS } from "../data/faqData";
import "./lab.css";

const modes = [
  {
    name: "Сборки",
    icon: IconBox,
    info: "Для каждой сборки можно выбрать свою версию Minecraft, загрузчик, Java и объём памяти.",
    rows: [
      ["Тихая долина", "Fabric · 1.21.1"],
      ["Мастерская", "NeoForge · 1.21.1"],
      ["Выживание", "Vanilla · 1.20.4"],
    ],
  },
  {
    name: "Моды",
    icon: IconPuzzle,
    info: "Найдите моды в Modrinth или CurseForge и проверьте зависимости перед установкой.",
    rows: [
      ["Sodium", "Оптимизация графики"],
      ["Iris", "Шейдеры"],
      ["Fabric API", "Библиотека"],
    ],
  },
  {
    name: "Миры",
    icon: IconWorld,
    info: "Восстанавливайте сохранения из резервных копий. Если имя занято, новый мир получит отдельную папку.",
    rows: [
      ["Дом у озера", "Выживание"],
      ["Горный перевал", "Творческий режим"],
      ["Дом у озера (1)", "Восстановлено из копии"],
    ],
  },
  {
    name: "Скины",
    icon: IconShirt,
    info: "Загрузите PNG, выберите модель Classic или Slim и посмотрите, как скин выглядит в игре.",
    rows: [
      ["Classic", "Ширина рук 4 пикселя"],
      ["Slim", "Ширина рук 3 пикселя"],
    ],
  },
];
const colors = ["#ff702e", "#5094ff", "#47d6a0", "#b483ff", "#ff5966"];
const version = process.env.NEXT_PUBLIC_APP_VERSION;
function Demo() {
  const [tab, select] = useState(0);
  const [accent, set] = useState(colors[0]);
  const current = modes[tab];
  return (
    <section
      id="demo"
      className="labwrap demo"
      style={{ "--ink": accent } as CSSProperties}
    >
      <div>
        <small>01 / Интерактивное демо</small>
        <h2>Примерь свой цвет</h2>
        <p>
          Выбери оттенок и переключай разделы. Настройки останутся в этом
          превью.
        </p>
        <div className="paint">
          {colors.map((c, i) => (
            <button
              type="button"
              aria-label={
                ["Оранжевый", "Синий", "Зелёный", "Фиолетовый", "Красный"][i]
              }
              aria-pressed={accent === c}
              key={c}
              style={{ background: c }}
              onClick={() => set(c)}
            >
              {accent === c && <IconCheck />}
            </button>
          ))}
          <label>
            <IconPalette />
            <input
              type="color"
              aria-label="Свой цвет"
              value={accent}
              onChange={(e) => set(e.target.value)}
            />
          </label>
        </div>
        <code>{accent.toUpperCase()}</code>
      </div>
      <div className="mock">
        <div className="bar">
          <Image src="/logo.png" width={26} height={26} alt="" /> RedPanda{" "}
          <span>v{version}</span>
        </div>
        <div className="tabs">
          {modes.map(({ name, icon: Icon }, i) => (
            <button
              key={name}
              onClick={() => select(i)}
              aria-pressed={tab === i}
            >
              <Icon size={19} />
              {name}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          {current.rows.map(([name, detail]) => (
            <div key={name} className="line">
              <current.icon />
              <strong>{name}</strong>
              <span>{detail}</span>
            </div>
          ))}
          <p>{current.info}</p>
        </div>
      </div>
    </section>
  );
}
export default function Home() {
  return (
    <>
      <Navbar />
      <main className="lab">
        <div className="land">
          <div className="labwrap heroLab">
            <div>
              <small>Windows 10 / 11 x64　·　v{version}</small>
              <h1>
                Твой Minecraft.
                <br />
                <em>Твои правила.</em>
              </h1>
              <p>
                Собирай модпаки, меняй скины и возвращай миры из резервных копий
                в RedPanda Launcher.
              </p>
              <div className="actions">
                <Link href="/download">
                  <IconDownload /> Скачать для Windows
                </Link>
                <a href="#demo">
                  Попробовать демо <IconArrowDown size={18} />
                </a>
              </div>
              <div className="meta">42,6 МБ　/　Бесплатно　/　Открытый код</div>
            </div>
            <Image
              src="/waving.png"
              priority
              width={540}
              height={540}
              alt="Маскот RedPanda"
              className="panda"
            />
          </div>
        </div>
        <div className="strip">
          {[
            "Modrinth",
            "CurseForge",
            "Fabric",
            "Forge",
            "NeoForge",
            "Quilt",
          ].map((x) => (
            <span key={x}>{x}</span>
          ))}
        </div>
        <Demo />
        <section className="labwrap">
          <small>Каталог Minecraft</small>
          <h2>Начни с готовой сборки</h2>
          <div className="steps">
            {[
              [
                "Модпаки",
                "Ищи сборки на Modrinth и CurseForge по версии игры и загрузчику.",
                "/modpacks",
              ],
              ["Моды", "Выбирай отдельные моды для своего профиля.", "/mods"],
              [
                "Обмен",
                "Передай другу свою тему или экспортируй сборку.",
                "/share",
              ],
            ].map(([title, text, path]) => (
              <article key={path}>
                <h3>{title}</h3>
                <p>{text}</p>
                <Link href={path}>Открыть ↗</Link>
              </article>
            ))}
          </div>
        </section>
        <section className="labwrap gallery">
          <small>RedPanda Launcher · v{version}</small>
          <h2>Интерфейс лаунчера</h2>
          <p>
            Снимки с тестовыми профилями. Нажми на изображение, чтобы открыть
            его в полном размере.
          </p>
          <div>
            {[
              ["home", "Главная"],
              ["instances", "Библиотека сборок"],
              ["manage", "Управление модами"],
              ["settings", "Настройки игры"],
            ].map(([key, label]) => (
              <a
                key={key}
                href={"/screenshots/" + key + "038.png"}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Image
                  src={"/screenshots/" + key + "038.png"}
                  width={1280}
                  height={800}
                  alt={label}
                />
                {label} ↗
              </a>
            ))}
          </div>
        </section>
        <section className="labwrap">
          <small>02 / Первый запуск</small>
          <h2>От архива до игры</h2>
          <div className="steps">
            {[
              [
                "Установи лаунчер",
                "Скачай установщик для Windows и выбери папку программы.",
                "/download",
                "Скачать",
              ],
              [
                "Перенеси сборку",
                "Перетащи ZIP или MRPACK в лаунчер. Миры импортируй отдельно во вкладке «Миры».",
                "/migration",
                "Про перенос миров",
              ],
              [
                "Добавь моды",
                "Выбери моды под свою версию игры и загрузчик. Запусти сборку кнопкой «Играть».",
                "/mods",
                "Каталог модов",
              ],
            ].map(([title, desc, url, label], i) => (
              <article key={title}>
                <small>0{i + 1}</small>
                <h3>{title}</h3>
                <p>{desc}</p>
                <Link href={url}>{label} ↗</Link>
              </article>
            ))}
          </div>
        </section>
        <section className="labwrap" id="compare">
          <small>03 / Сравнение</small>
          <h2>Какой лаунчер выбрать?</h2>
          <p>
            Сравни подходы к работе со сборками. Названия ведут на официальные
            страницы проектов.
          </p>
          <div className="compare">
            {[
              [
                "RedPanda",
                "/changelog",
                "Windows x64",
                "Импорт ZIP и MRPACK, восстановление мира рядом с оригиналом и настройка цвета интерфейса.",
              ],
              [
                "Prism Launcher",
                "https://prismlauncher.org/",
                "Windows, macOS, Linux",
                "Раздельные настройки сборок, управление обновлениями модпаков и подробная Wiki.",
              ],
              [
                "PineconeMC",
                "https://pineconemc.com/",
                "Бывший ElyPrism",
                "Поддержка аккаунтов Ely.by и Microsoft, интеграция скинов в экосистеме Prism.",
              ],
              [
                "Modrinth App",
                "https://modrinth.com/app",
                "Каталог Modrinth",
                "Установка контента с сайта, импорт профилей и обмен модпаками.",
              ],
            ].map(([name, url, label, desc]) => (
              <div key={name}>
                <a href={url}>{name} ↗</a>
                <span>{label}</span>
                <p>{desc}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="labwrap">
          <small>04 / Помощь</small>
          <h2>Частые вопросы</h2>
          {[0, 1, 2, 3, 6].map((i) => (
            <details key={i}>
              <summary>{FAQ_ITEMS[i].q}</summary>
              <p>{FAQ_ITEMS[i].a}</p>
            </details>
          ))}
          <div className="mt-6 flex flex-wrap gap-6 text-primary">
            <Link href="/wiki">Открыть Wiki ↗</Link>
            <Link href="/security">Центр безопасности ↗</Link>
            <Link href="/faq">Все вопросы ↗</Link>
          </div>
        </section>
        <section className="labwrap">
          <small>05 / Журнал</small>
          <h2>Новости Minecraft</h2>
          <div className="steps">
            {MINECRAFT_NEWS.slice(0, 3).map((article) => (
              <NewsCard article={article} key={article.slug} />
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
