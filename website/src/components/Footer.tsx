import React from "react";
import Link from "next/link";
import Image from "next/image";
import { IconBrandTelegram, IconBrandGithub, IconArrowUpRight, IconShieldCheck, IconCpu, IconRocket } from "@tabler/icons-react";
import { ConsentSettingsButton } from "./ConsentSettingsButton";

const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? "0.3.8";
const OPERATOR_NAME = "Иноземцев А. В.";

export function Footer() {
  return (
    <footer className="border-t border-border bg-card/60 pt-10 sm:pt-16 pb-8 sm:pb-10 font-mono text-xs">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-border">
          {/* Бренд */}
          <div className="lg:col-span-2 space-y-4">
            <Link href="/" className="flex items-center gap-3.5 group">
              <div className="w-10 h-10 p-1 bg-card border border-border group-hover:border-primary flex items-center justify-center transition-colors brutalist-shadow-orange">
                <Image
                  src="/logo.png"
                  width={32}
                  height={32}
                  alt="RedPanda Launcher Logo"
                  className="object-contain"
                />
              </div>
              <span className="font-display font-bold text-base tracking-wider text-foreground group-hover:text-primary transition-colors">
                REDPANDA LAUNCHER
              </span>
            </Link>
            <p className="text-muted leading-relaxed text-xs max-w-sm">
              Open-Source лаунчер Minecraft на Rust и Tauri. Поддержка Modrinth, CurseForge, диагностика сборок и P2P-игра.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <a
                href="https://t.me/redpanda_launcher"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-3 py-2 min-h-10 bg-background border border-border text-muted hover:text-foreground hover:border-primary transition-colors text-[11px]"
              >
                <IconBrandTelegram size={14} className="text-sky-400" />
                <span>@redpanda_launcher</span>
              </a>
              <a
                href="https://github.com/t1m0nch1k/RedPanda-Launcher"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-3 py-2 min-h-10 bg-background border border-border text-muted hover:text-foreground hover:border-primary transition-colors text-[11px]"
              >
                <IconBrandGithub size={14} className="text-primary" />
                <span>GitHub</span>
              </a>
            </div>
          </div>

          {/* Разделы сайта */}
          <div className="space-y-3">
            <p className="font-display font-bold text-foreground text-xs uppercase tracking-wider text-primary">
              {"// Разделы"}
            </p>
            <ul className="space-y-2 text-muted">
              <li>
                <Link href="/" className="hover:text-foreground transition-colors flex items-center gap-1">
                  <span>Главная</span>
                </Link>
              </li>
              <li>
                <Link href="/minecraft-news" className="hover:text-foreground transition-colors flex items-center gap-1">
                  <span>Новости Minecraft</span>
                </Link>
              </li>
              <li>
                <Link href="/changelog" className="hover:text-foreground transition-colors flex items-center gap-1">
                  <span>Журнал версий</span>
                </Link>
              </li>
              <li>
                <Link href="/modpacks">Модпаки</Link><Link href="/share">Обмен темами</Link><Link href="/mods" className="hover:text-foreground transition-colors flex items-center gap-1">
                  <span>Каталог модов</span>
                </Link>
              </li>
              <li>
                <Link href="/wiki">Wiki</Link>
                <Link href="/migration">Переход с другого лаунчера</Link>
                <a href="https://github.com/t1m0nch1k/RedPanda-Launcher/blob/main/CODE_SIGNING.md">Code signing policy</a>
                <a href="https://github.com/t1m0nch1k/RedPanda-Launcher/blob/main/PRIVACY.md">Конфиденциальность лаунчера</a>
                <Link href="/security">Центр безопасности</Link>
                <Link href="/faq" className="hover:text-foreground transition-colors flex items-center gap-1">
                  <span>База знаний (FAQ)</span>
                </Link>
              </li>
              <li>
                <Link href="/status" className="hover:text-foreground transition-colors flex items-center gap-1">
                  <span>Статус серверов</span>
                </Link>
              </li>
              <li>
                <Link href="/contacts" className="hover:text-foreground transition-colors flex items-center gap-1">
                  <span>Контакты и поддержка</span>
                </Link>
              </li>
              <li>
                <Link href="/download" className="hover:text-foreground transition-colors flex items-center gap-1 text-primary font-bold">
                  <span>Скачать лаунчер</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Экосистема */}
          <div className="space-y-3">
            <p className="font-display font-bold text-foreground text-xs uppercase tracking-wider text-primary">
              {"// Технологии"}
            </p>
            <ul className="space-y-2 text-muted">
              <li className="flex items-center gap-1.5">
                <IconCpu size={14} className="text-primary" />
                <span>Rust & Tauri 2.0</span>
              </li>
              <li className="flex items-center gap-1.5">
                <IconShieldCheck size={14} className="text-emerald-400" />
                <span>Windows DPAPI</span>
              </li>
              <li className="flex items-center gap-1.5">
                <IconRocket size={14} className="text-sky-400" />
                <span>e4mc & Steam P2P</span>
              </li>
              <li>
                <a href="https://modrinth.com" target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors flex items-center gap-1">
                  <span>Modrinth API</span>
                  <IconArrowUpRight size={12} />
                </a>
              </li>
              <li>
                <a href="https://curseforge.com" target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors flex items-center gap-1">
                  <span>CurseForge API</span>
                  <IconArrowUpRight size={12} />
                </a>
              </li>
            </ul>
          </div>

          {/* Быстрая загрузка */}
          <div className="space-y-3">
            <p className="font-display font-bold text-foreground text-xs uppercase tracking-wider text-primary">
              {`// Релиз v${APP_VERSION}`}
            </p>
            <p className="text-muted text-[11px] leading-relaxed">
              Автономный инсталлятор для Windows 10/11 x64.
            </p>
            <Link
              href="/download"
              className="inline-block w-full text-center bg-primary hover:bg-primary-hover text-black py-2.5 px-3 font-display font-bold text-xs uppercase tracking-wider transition-colors brutalist-button"
            >
              Скачать v{APP_VERSION} (.exe)
            </Link>
            <p className="text-[10px] text-muted">Кастомный GUI-инсталлятор · SHA-256 Verified</p>
          </div>
        </div>

        {/* Дисклеймер об авторских правах */}
        <div className="py-4 text-muted text-[10px] leading-relaxed border-b border-border/40">
          Minecraft является зарегистрированным товарным знаком Mojang AB / Microsoft Corporation. RedPanda Launcher не связан с Mojang AB или Microsoft и является независимым проектом с открытым исходным кодом.
        </div>

        {/* Нижняя панель правовой информации (Legal Strip) */}
        <div className="pt-5 flex flex-col items-start gap-4 text-[11px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/privacy" className="hover:text-foreground transition-colors">
              Конфиденциальность и файлы cookie
            </Link>
            <Link href="/privacy#data" className="hover:text-foreground transition-colors">
              Конфиденциальность данных
            </Link>
            <Link href="/terms" className="hover:text-foreground transition-colors">
              Условия использования
            </Link>
            <Link href="/legal" className="hover:text-foreground transition-colors">
              Товарные знаки
            </Link>
            <Link href="/privacy#ads" className="hover:text-foreground transition-colors">
              О нашей рекламе
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span>© 2026 RedPanda Launcher · Оператор: {OPERATOR_NAME}</span>
            <ConsentSettingsButton />
          </div>
        </div>
      </div>
    </footer>
  );
}
