"use client";
import { useState } from "react";
import Link from "next/link";
import { guides } from "../../data/guides";
import { IconSearch, IconArrowUpRight } from "@tabler/icons-react";
const normalize = (s: string) => s.toLowerCase().replaceAll("ё", "е");
export default function Search() {
  const [query, set] = useState(""),
    [group, pick] = useState("Все");
  const tokens = normalize(query.trim()).split(/\s+/);
  const matches = guides.filter(
    (g) =>
      (group === "Все" || group === g.group) &&
      tokens.every((t) =>
        normalize([g.title, g.lead, ...g.steps].join(" ")).includes(t),
      ),
  );
  return (
    <>
      <label className="lookup">
        <IconSearch />
        <input
          type="search"
          aria-label="Поиск по Wiki"
          placeholder="Например, level.dat или Java"
          value={query}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <div className="filters">
        {["Все", ...new Set(guides.map((g) => g.group))].map((name) => (
          <button
            key={name}
            aria-pressed={name === group}
            onClick={() => pick(name)}
          >
            {name}
          </button>
        ))}
      </div>
      <p role="status">
        {matches.length
          ? "Инструкций найдено — " + matches.length
          : "Ничего не найдено. Попробуйте другое слово или снимите фильтр."}
      </p>
      {!matches.length && (
        <button
          onClick={() => {
            pick("Все");
            set("");
          }}
        >
          Сбросить поиск
        </button>
      )}
      <div className="guides">
        {matches.map((g) => (
          <Link key={g.slug} href={"/wiki/" + g.slug}>
            <small>
              {g.group}
              <IconArrowUpRight />
            </small>
            <h2>{g.title}</h2>
            <p>{g.lead}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
