import { Manual } from "./Manual";
import { search, loaders, Params } from "../data/catalog";
import Link from "next/link";
import Image from "next/image";
import "./catalog.css";
export const count = (n: number) =>
  new Intl.NumberFormat("ru", { notation: "compact" }).format(n);
export default async function Catalog({
  pack,
  params,
}: {
  pack: boolean;
  params: Params;
}) {
  const get = (k: string) =>
    typeof params[k] === "string" ? (params[k] as string) : "";
  const source = get("source") === "curseforge" ? "curseforge" : "modrinth";
  const q = get("q").trim().slice(0, 80),
    game = /^\d+(\.\d+){1,2}$/.test(get("game")) ? get("game") : "",
    loader = loaders.includes(get("loader")) ? get("loader") : "";
  const page = Math.min(1000, Math.max(0, parseInt(get("page")) || 0));
  const path = pack ? "/modpacks" : "/mods";
  const href = (n: number) =>
    path +
    "?" +
    new URLSearchParams({ source, q, game, loader, page: String(n) });
  const result = await search(pack, source, q, game, loader, page).catch(
    () => null,
  );
  return (
    <Manual
      active={path}
      title={pack ? "Модпаки" : "Моды"}
      lead={
        pack
          ? "Выберите готовую сборку для нового профиля."
          : "Подберите мод для своей версии Minecraft и загрузчика."
      }
    >
      <form key={href(page)} action={path} className="catalogForm">
        <label>
          Источник
          <select name="source" defaultValue={source}>
            <option value="modrinth">Modrinth</option>
            <option value="curseforge">CurseForge</option>
          </select>
        </label>
        <label>
          Название
          <input
            name="q"
            maxLength={80}
            defaultValue={q}
            placeholder={pack ? "Fabulously Optimized" : "Sodium"}
          />
        </label>
        <label>
          Minecraft
          <input
            list="games"
            placeholder="Все версии"
            name="game"
            defaultValue={game}
            pattern="[0-9]+([.][0-9]+){1,2}"
            maxLength={12}
          />
          <datalist id="games">
            {[
              "1.21.11",
              "1.21.8",
              "1.21.4",
              "1.21.1",
              "1.20.1",
              "1.19.2",
              "1.16.5",
              "1.12.2",
            ].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </datalist>
        </label>
        <label>
          Загрузчик
          <select name="loader" defaultValue={loader}>
            <option value="">Все</option>
            {loaders.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        <button aria-pressed="true">Найти</button>
      </form>
      <div className="related">
        <p>
          {result
            ? "Найдено проектов — " + result.total
            : "Каталог временно недоступен. Повторите запрос или выберите другой источник."}
        </p>
        <Link href={path}>Сбросить</Link>
      </div>
      <div className="guides">
        {result?.items.map((m) => (
          <Link
            className="projectCard"
            key={m.id}
            href={"/project/" + m.source + "/" + m.id}
            prefetch={false}
          >
            <small>
              <Image
                src={m.icon || "/logo.png"}
                alt=""
                unoptimized
                width={54}
                height={54}
              />
              {count(m.downloads)} ↓
            </small>
            <h2>{m.title}</h2>
            <p>{m.summary}</p>
            <footer>{m.author} ↗</footer>
          </Link>
        ))}
      </div>
      <div className="related">
        {page > 0 && <Link href={href(page - 1)}>← Назад</Link>}
        {!!result?.items.length && <span>Страница {page + 1}</span>}
        {result &&
          result.items.length === 12 &&
          result.total > (page + 1) * 12 &&
          page < 1000 && <Link href={href(page + 1)}>Дальше →</Link>}
      </div>
    </Manual>
  );
}
