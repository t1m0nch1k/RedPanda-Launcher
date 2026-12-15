import { useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { THEMES, applyFullTheme } from "../lib/theme";
import CustomizationTab from "./CustomizationTab";
import { updateSoundConfig, playUiClick } from "../lib/audio";
import { X, Cpu, Monitor, Code, Coffee, ExternalLink, RefreshCw, Settings, Globe, Sun, Palette, Heart, WifiOff } from "lucide-react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useTranslation } from "react-i18next";
import { toast } from "./Toast";
import { UpdateInfo } from "../lib/ipc";
import packageInfo from "../../package.json";


interface AppSettings {
  java_path: string;
  min_memory: number;
  max_memory: number;
  window_width: number;
  window_height: number;
  fullscreen: boolean;
  jvm_args: string;
  instances_sort_mode: string;
  launch_behavior: string;
  show_console: boolean;
  aggressive_optimization: boolean;
  show_snapshots: boolean;
  theme: string;
  custom_bg_path: string;
  custom_bg_opacity: number;
  custom_bg_blur: number;
  custom_bg_dim?: number;
  bg_effect?: string;
  custom_mascot_path: string;
  mascot_preset: string;
  mascot_mode?: string;
  mascot_quote?: string;
  mascot_bounce?: boolean;
  accent_color: string;
  accent_glow_intensity?: string;
  button_style?: string;
  ui_corner_radius?: string;
  ui_glassmorphism?: string;
  ui_font?: string;
  custom_theme_bg?: string;
  custom_theme_card?: string;
  custom_theme_border?: string;
  custom_theme_text?: string;
  sound_effects?: boolean;
  sound_volume?: number;
  discord_rpc: boolean;
  auto_backup_worlds: boolean;
  offline_mode?: boolean;
  check_updates_on_launch?: boolean;
  telegram_url?: string;
  github_url?: string;
  website_url?: string;
  tiktok_url?: string;
}

interface JavaInstallation {
  path: string;
  version: string;
  vendor: string;
}

interface SettingsModalProps {
  onClose: () => void;
  onSettingsChanged?: () => void;
  onOpenUpdateModal?: (info: UpdateInfo) => void;
}

export default function SettingsModal({ onClose, onSettingsChanged, onOpenUpdateModal }: SettingsModalProps) {
  const { t, i18n } = useTranslation();
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const draft = useRef<AppSettings | null>(null);
  const persisted = useRef<AppSettings | null>(null);
  const pendingSave = useRef(Promise.resolve());
  const [javas, setJavas] = useState<JavaInstallation[]>([]);
  const [isSearchingJava, setIsSearchingJava] = useState(false);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [activeTab, setActiveTab] = useState<"general" | "java" | "customization" | "integrations">("general");

  const handleManualUpdateCheck = async () => {
    setIsCheckingUpdate(true);
    try {
      const info: UpdateInfo = await invoke("check_for_updates");
      if (info && info.has_update) {
        toast.info(`Доступно обновление v${info.latest_version}!`);
        if (onOpenUpdateModal) {
          onOpenUpdateModal(info);
          onClose();
        }
      } else {
        toast.success(`У вас установлена актуальная версия (v${info?.current_version || packageInfo.version})`);
      }
    } catch (e) {
      toast.error("Ошибка при проверке обновлений: " + e);
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  useEffect(() => {
    loadSettings();
    searchJava();
  }, []);

  const loadSettings = async () => {
    try {
      const data: AppSettings = await invoke("get_settings");
      draft.current = data;
      persisted.current = data;
      setSettings(data);
      applyFullTheme(data);
      if (data.sound_effects !== undefined) {
        updateSoundConfig({
          enabled: data.sound_effects,
          volume: data.sound_volume ?? 70,
        });
      }
    } catch (e) {
      toast.error(t("common.error") + " " + String(e));
      onClose();
    }
  };

  const saveSettings = (newSettings: AppSettings) => {
    pendingSave.current = pendingSave.current.then(async () => {
      try {
        const discordChanged = persisted.current?.discord_rpc !== newSettings.discord_rpc;
        await invoke("save_settings", { settings: newSettings });
        persisted.current = newSettings;
        if (discordChanged) {
          await invoke("init_discord", { enabled: newSettings.discord_rpc }).catch(error => {
            toast.error(t("common.error") + " " + String(error));
          });
        }
        if (draft.current === newSettings) onSettingsChanged?.();
      } catch (error) {
        if (draft.current === newSettings && persisted.current) {
          draft.current = persisted.current;
          setSettings(persisted.current);
          onSettingsChanged?.();
        }
        toast.error(t("common.error") + " " + String(error));
      }
    });
  };

  const updateSettingsBatch = (partial: Partial<AppSettings>) => {
    if (!draft.current) return;
    const newSettings = { ...draft.current, ...partial };
    draft.current = newSettings;
    applyFullTheme(newSettings);
    if (newSettings.sound_effects !== undefined) {
      updateSoundConfig({
        enabled: newSettings.sound_effects,
        volume: newSettings.sound_volume ?? 70,
      });
    }
    setSettings(newSettings);
    saveSettings(newSettings);
  };

  const updateSetting = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    updateSettingsBatch({ [key]: value } as Partial<AppSettings>);
  };



  const searchJava = async () => {
    setIsSearchingJava(true);
    try {
      const installations: JavaInstallation[] = await invoke("find_java_installations");
      setJavas(installations);
    } catch (e) {
      console.error("Failed to find Java", e);
    }
    setIsSearchingJava(false);
  };

  if (!settings) return null;

  return (
    <div className="deck-modal-backdrop animate-in fade-in duration-200">
      <div className="deck-modal-window w-full max-w-3xl flex flex-col h-[82vh]">
        <div className="deck-modal-laser" />
        
        {/* Header */}
        <div className="deck-modal-header">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-card-hover border border-primary/40 rounded flex items-center justify-center text-primary shrink-0 shadow-[0_0_12px_rgb(var(--color-primary-rgb)_/_0.2)]">
              <Settings size={18} className="text-primary" />
            </div>
            <div>
              <span className="deck-modal-eyebrow">REDPANDA / SYSTEM CONFIG</span>
              <h2 className="deck-modal-title">
                {t("settings.title")}
              </h2>
            </div>
          </div>
          <button onClick={onClose} className="deck-modal-close">
            <X size={17} />
          </button>
        </div>

        {/* Content */}
        <div className="flex flex-1 overflow-hidden">
          {/* Sidebar */}
          <div className="w-52 bg-background border-r border-border p-3 flex flex-col gap-1.5 shrink-0">
            <button 
              onClick={() => { playUiClick("tab"); setActiveTab("general"); }}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded text-xs font-mono font-bold transition-all text-left ${
                activeTab === "general"
                  ? "bg-gradient-to-r from-card-hover to-card border border-primary/50 text-white shadow-[0_0_12px_rgb(var(--color-primary-rgb)_/_0.15)]"
                  : "text-muted hover:text-white hover:bg-card border border-transparent"
              }`}
            >
              <Monitor size={16} className={activeTab === "general" ? "text-primary" : "text-muted"} />
              {t("settings.tab_general", "Общие")}
            </button>
            <button 
              onClick={() => { playUiClick("tab"); setActiveTab("java"); }}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded text-xs font-mono font-bold transition-all text-left ${
                activeTab === "java"
                  ? "bg-gradient-to-r from-card-hover to-card border border-primary/50 text-white shadow-[0_0_12px_rgb(var(--color-primary-rgb)_/_0.15)]"
                  : "text-muted hover:text-white hover:bg-card border border-transparent"
              }`}
            >
              <Cpu size={16} className={activeTab === "java" ? "text-primary" : "text-muted"} />
              {t("settings.tab_java", "Java и ОЗУ")}
            </button>
            <button 
              onClick={() => { playUiClick("tab"); setActiveTab("customization"); }}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded text-xs font-mono font-bold transition-all text-left ${
                activeTab === "customization"
                  ? "bg-gradient-to-r from-card-hover to-card border border-primary/50 text-white shadow-[0_0_12px_rgb(var(--color-primary-rgb)_/_0.15)]"
                  : "text-muted hover:text-white hover:bg-card border border-transparent"
              }`}
            >
              <Palette size={16} className={activeTab === "customization" ? "text-primary" : "text-muted"} />
              Кастомизация
            </button>
            <button 
              onClick={() => { playUiClick("tab"); setActiveTab("integrations"); }}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded text-xs font-mono font-bold transition-all text-left ${
                activeTab === "integrations"
                  ? "bg-gradient-to-r from-card-hover to-card border border-primary/50 text-white shadow-[0_0_12px_rgb(var(--color-primary-rgb)_/_0.15)]"
                  : "text-muted hover:text-white hover:bg-card border border-transparent"
              }`}
            >
              <Code size={16} className={activeTab === "integrations" ? "text-primary" : "text-muted"} />
              Интеграции
            </button>
          </div>

          {/* Main Panel */}
          <div className="flex-1 p-6 overflow-y-auto custom-scrollbar bg-card">
            
            {activeTab === "general" && (
              <div className="flex flex-col gap-8">
                
                {/* Language */}
                <section>
                  <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4 flex items-center gap-2">
                    <Globe size={16} /> {t("settings.language")}
                  </h3>
                  
                  <div className="flex flex-col gap-3 mb-4">
                    <select 
                      value={i18n.language}
                      onChange={(e) => i18n.changeLanguage(e.target.value)}
                      className="w-full bg-background brutalist-border rounded-none px-4 py-2 text-white focus:outline-none focus:border-primary transition-colors"
                    >
                      <option value="ru">Русский</option>
                      <option value="en">English</option>
                      <option value="es">Español</option>
                      <option value="zh">中文</option>
                    </select>
                  </div>
                </section>

                <hr className="border-border" />

                {/* Theme Selection */}
                <section>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-muted uppercase tracking-wider flex items-center gap-2">
                      <Sun size={16} /> Тема оформления
                    </h3>
                    <button
                      onClick={() => { playUiClick("tab"); setActiveTab("customization"); }}
                      className="text-xs text-primary hover:underline flex items-center gap-1 font-mono"
                    >
                      Все темы и цвета →
                    </button>
                  </div>
                  
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mb-4">
                    {THEMES.map((th) => {
                      const isActive = (settings.theme || "dark") === th.id;
                      return (
                        <button
                          key={th.id}
                          onClick={() => updateSettingsBatch({ theme: th.id, ...(th.id === "custom" ? {} : { accent_color: th.previewAccent }) })}
                          className={`p-2.5 brutalist-border flex items-center gap-2.5 text-xs font-semibold transition-all ${
                            isActive 
                              ? "bg-primary text-background border-primary shadow-[0_0_12px_rgb(var(--color-primary-rgb)_/_0.25)] font-bold"
                              : "bg-background text-muted hover:text-white hover:border-[color:var(--rp-border-highlight)]"
                          }`}
                        >
                          <span 
                            className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/30" 
                            style={{ backgroundColor: th.previewAccent }} 
                          />
                          <span className="truncate">{th.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <hr className="border-border" />

                {/* Updates check */}
                <section>
                  <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4 flex items-center gap-2">
                    <RefreshCw size={16} /> Обновления RedPanda
                  </h3>

                  <div className="bg-background brutalist-border p-4 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-xs text-text">Версия v{packageInfo.version}</div>
                      <div className="text-[10px] text-muted font-mono mt-0.5">Build 2026.09.06</div>
                      <div className="text-[10px] text-muted mt-0.5">Автоматическая проверка релизов с GitHub</div>
                    </div>
                    <button
                      onClick={handleManualUpdateCheck}
                      disabled={isCheckingUpdate}
                      className="px-3 py-1.5 bg-card hover:bg-card-hover brutalist-border text-xs font-bold text-white transition-colors flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <RefreshCw size={12} className={isCheckingUpdate ? "animate-spin text-primary" : ""} />
                      Проверить обновления
                    </button>
                  </div>
                </section>

                <hr className="border-border" />

                {/* Launcher Behavior */}
                <section>
                  <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4 flex items-center gap-2">
                    <Settings size={16} /> {t("settings.launch_behavior")}
                  </h3>
                  
                  <div className="flex flex-col gap-3 mb-4">
                    <select 
                      value={settings.launch_behavior}
                      onChange={(e) => updateSetting("launch_behavior", e.target.value)}
                      className="w-full bg-background brutalist-border rounded-none px-4 py-2 text-white focus:outline-none focus:border-primary transition-colors"
                    >
                      <option value="hide">{t("settings.behavior_hide")}</option>
                      <option value="close">{t("settings.behavior_close")}</option>
                      <option value="keep_open">{t("settings.behavior_keep")}</option>
                    </select>
                  </div>
                  
                  <div className="flex flex-col gap-3">
                    <label className="text-xs text-muted block">{t("settings.instances_sort")}:</label>
                    <select 
                      value={settings.instances_sort_mode}
                      onChange={(e) => updateSetting("instances_sort_mode", e.target.value)}
                      className="w-full bg-background brutalist-border rounded-none px-4 py-2 text-white focus:outline-none focus:border-primary transition-colors"
                    >
                      <option value="last_played">{t("settings.sort_last_played")}</option>
                      <option value="name">{t("settings.sort_alphabetical")}</option>
                    </select>
                  </div>
                </section>

                <hr className="border-border" />

                {/* Resolution */}
                <section>
                  <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4 flex items-center gap-2">
                    <Monitor size={16} /> {t("settings.window_width")} / {t("settings.window_height")}
                  </h3>
                  
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div>
                      <label className="text-xs text-muted mb-2 block">{t("settings.window_width")}</label>
                      <input 
                        type="number" 
                        value={settings.window_width}
                        onChange={(e) => updateSetting("window_width", parseInt(e.target.value) || 854)}
                        className="w-full bg-background brutalist-border rounded-none px-4 py-2 text-white focus:outline-none focus:border-primary transition-colors"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-muted mb-2 block">{t("settings.window_height")}</label>
                      <input 
                        type="number" 
                        value={settings.window_height}
                        onChange={(e) => updateSetting("window_height", parseInt(e.target.value) || 480)}
                        className="w-full bg-background brutalist-border rounded-none px-4 py-2 text-white focus:outline-none focus:border-primary transition-colors"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-3 cursor-pointer group">
                    <div className={`w-10 h-5 rounded-none p-1 transition-colors ${settings.fullscreen ? 'bg-primary' : 'bg-background brutalist-border'}`}>
                      <div className={`w-3 h-3 bg-white rounded-none transition-transform ${settings.fullscreen ? 'translate-x-5' : 'translate-x-0'}`}></div>
                    </div>
                    <span className="text-sm font-medium group-hover:text-white transition-colors text-white/80">{t("settings.fullscreen")}</span>
                  </label>
                </section>

                <hr className="border-border" />

                {/* JVM Args */}
                <section>
                  <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4 flex items-center gap-2">
                    <Code size={16} /> {t("settings.jvm_args")}
                  </h3>
                  <textarea 
                    value={settings.jvm_args}
                    onChange={(e) => updateSetting("jvm_args", e.target.value)}
                    rows={4}
                    className="w-full bg-background brutalist-border rounded-none px-4 py-3 text-sm text-white/80 focus:outline-none focus:border-primary transition-colors resize-none font-mono"
                    placeholder="-Xmx4G -XX:+UseG1GC..."
                  />
                  <p className="text-xs text-muted mt-2">Переопределяет стандартные параметры виртуальной машины Java.</p>
                </section>
              </div>
            )}

            {activeTab === "java" && (
              <div className="flex flex-col gap-8">
                
                {/* RAM */}
                <section>
                  <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4 flex items-center gap-2">
                    <Cpu size={16} /> {t("settings.min_ram")} & {t("settings.max_ram")}
                  </h3>
                  <div className="bg-background brutalist-border rounded-none p-5 flex flex-col gap-4">
                    <div className="flex justify-between items-center text-sm font-medium">
                      <span className="text-muted">{t("settings.min_ram")}:</span>
                      <span className="text-primary">{settings.min_memory} MB</span>
                    </div>
                    <input 
                      type="range" 
                      min="0" max="16384" step="256"
                      value={settings.min_memory}
                      onChange={(e) => updateSetting("min_memory", Math.max(512, Math.min(parseInt(e.target.value), settings.max_memory)))}
                      className="w-full accent-primary h-2 bg-card rounded-none appearance-none cursor-pointer"
                    />
                    
                    <div className="flex justify-between items-center text-sm font-medium mt-2">
                      <span className="text-muted">{t("settings.max_ram")}:</span>
                      <span className="text-primary">{settings.max_memory} MB</span>
                    </div>
                    <input 
                      type="range" 
                      min="0" max="16384" step="512"
                      value={settings.max_memory}
                      onChange={(e) => updateSetting("max_memory", Math.max(1024, Math.max(parseInt(e.target.value), settings.min_memory)))}
                      className="w-full accent-primary h-2 bg-card rounded-none appearance-none cursor-pointer"
                    />
                    <div className="relative text-xs text-muted h-4 mt-1">
                      <span className="absolute left-[6.25%]" style={{ transform: 'translateX(-50%)' }}>1 GB</span>
                      <span className="absolute left-[50%]" style={{ transform: 'translateX(-50%)' }}>8 GB</span>
                      <span className="absolute right-0">16 GB</span>
                    </div>
                  </div>

                  <div className="mt-6 flex items-start gap-3">
                    <div className="flex items-center h-5">
                      <input
                        id="aggressive_optimization"
                        type="checkbox"
                        checked={settings.aggressive_optimization}
                        onChange={(e) => updateSetting("aggressive_optimization", e.target.checked)}
                        className="w-4 h-4 rounded-none border-border bg-background text-primary focus:ring-primary focus:ring-offset-background"
                      />
                    </div>
                    <div className="flex flex-col">
                      <label htmlFor="aggressive_optimization" className="text-sm font-medium text-white cursor-pointer">
                        {t("settings.aggressive_opt")}
                      </label>
                      <p className="text-[10px] text-muted mt-0.5">
                        Автоматически подбирает лучшие аргументы Java (ZGC/Shenandoah) в зависимости от ОЗУ и задает процессу игры высокий приоритет в Windows.
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-start gap-3">
                    <div className="flex items-center h-5">
                      <input
                        id="show_snapshots"
                        type="checkbox"
                        checked={settings.show_snapshots}
                        onChange={(e) => updateSetting("show_snapshots", e.target.checked)}
                        className="w-4 h-4 rounded-none border-border bg-background text-primary focus:ring-primary focus:ring-offset-background"
                      />
                    </div>
                    <div className="flex flex-col">
                      <label htmlFor="show_snapshots" className="text-sm font-medium text-white cursor-pointer">
                        {t("settings.show_snapshots", "Показывать снапшоты (Snapshots, Alpha, Beta)")}
                      </label>
                      <p className="text-[10px] text-muted mt-0.5">
                        {t("settings.show_snapshots_desc", "Отображать тестовые и старые версии Minecraft при создании сборок.")}
                      </p>
                    </div>
                  </div>
                </section>

                <hr className="border-border" />

                {/* Java Path */}
                <section>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-semibold text-muted uppercase tracking-wider flex items-center gap-2">
                      <Coffee size={16} /> {t("settings.select_java")}
                    </h3>
                    <button 
                      onClick={searchJava}
                      disabled={isSearchingJava}
                      className="text-xs flex items-center gap-1 text-primary hover:text-primary-hover disabled:opacity-50"
                    >
                      <RefreshCw size={12} className={isSearchingJava ? "animate-spin" : ""} /> Обновить
                    </button>
                  </div>
                  
                  <div className="flex flex-col gap-3 mb-4">
                    <label 
                      className={`flex items-start gap-3 p-4 rounded-none border cursor-pointer transition-all ${
                        settings.java_path === "" ? "border-primary bg-primary/5" : "border-border bg-background hover:border-border/80"
                      }`}
                      onClick={() => updateSetting("java_path", "")}
                    >
                      <div className={`w-4 h-4 mt-0.5 rounded-none border-2 flex items-center justify-center shrink-0 ${
                        settings.java_path === "" ? "border-primary" : "border-muted"
                      }`}>
                        {settings.java_path === "" && <div className="w-2 h-2 rounded-none bg-primary" />}
                      </div>
                      <div>
                        <div className="font-semibold text-sm">{t("settings.java_path")}</div>
                      </div>
                    </label>

                    {javas.map((java, idx) => (
                      <label 
                        key={idx}
                        className={`flex items-start gap-3 p-4 rounded-none border cursor-pointer transition-all ${
                          settings.java_path === java.path ? "border-primary bg-primary/5" : "border-border bg-background hover:border-border/80"
                        }`}
                        onClick={() => updateSetting("java_path", java.path)}
                      >
                        <div className={`w-4 h-4 mt-0.5 rounded-none border-2 flex items-center justify-center shrink-0 ${
                          settings.java_path === java.path ? "border-primary" : "border-muted"
                        }`}>
                          {settings.java_path === java.path && <div className="w-2 h-2 rounded-none bg-primary" />}
                        </div>
                        <div className="overflow-hidden">
                          <div className="font-semibold text-sm truncate">Java {java.version} <span className="text-muted text-xs font-normal">({java.vendor})</span></div>
                          <div className="text-xs text-muted mt-1 truncate">{java.path}</div>
                        </div>
                      </label>
                    ))}
                  </div>

                  {javas.length === 0 && !isSearchingJava && (
                    <div className="bg-red-500/10 border border-red-500/20 rounded-none p-4 flex flex-col gap-2">
                      <div className="text-sm font-semibold text-red-400">Java не найдена на этом ПК!</div>
                      <p className="text-xs text-white/70">Если вы не хотите использовать "Автоматически", вам нужно установить Java вручную.</p>
                      
                      <div className="flex gap-2 mt-2">
                        <a href="https://adoptium.net/" target="_blank" className="flex items-center gap-1 text-xs bg-card hover:bg-background brutalist-border rounded-none px-3 py-1.5 transition-colors">
                          <ExternalLink size={12} /> Temurin (Рекомендуется)
                        </a>
                        <a href="https://www.azul.com/downloads/?package=jdk" target="_blank" className="flex items-center gap-1 text-xs bg-card hover:bg-background brutalist-border rounded-none px-3 py-1.5 transition-colors">
                          <ExternalLink size={12} /> Azul Zulu
                        </a>
                      </div>
                    </div>
                  )}

                </section>
              </div>
            )}

            {activeTab === "customization" && (
              <CustomizationTab
                settings={settings}
                updateSetting={updateSetting}
                updateSettingsBatch={updateSettingsBatch}
              />
            )}

            {activeTab === "integrations" && (
              <div className="flex flex-col gap-8">
                
                {/* Discord RPC */}
                <section>
                  <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4 flex items-center gap-2">
                    <Monitor size={16} /> Discord Rich Presence
                  </h3>
                  
                  <div className="bg-background brutalist-border p-4 flex flex-col gap-4">
                    <div className="flex items-start gap-3">
                      <div className="flex items-center h-5">
                        <input
                          id="discord_rpc"
                          type="checkbox"
                          checked={settings.discord_rpc}
                          onChange={(e) => updateSetting("discord_rpc", e.target.checked)}
                          className="w-4 h-4 rounded-none border-border bg-background text-primary focus:ring-primary focus:ring-offset-background"
                        />
                      </div>
                      <div className="flex flex-col">
                        <label htmlFor="discord_rpc" className="text-sm font-medium text-white cursor-pointer">
                          Включить Discord интеграцию
                        </label>
                        <p className="text-[10px] text-muted mt-0.5">
                          Показывать статус "В игре" в Discord и название сборки.
                        </p>
                      </div>
                    </div>
                  </div>
                </section>

                <hr className="border-border" />

                {/* Auto Backup Worlds */}
                <section>
                  <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4 flex items-center gap-2">
                    <RefreshCw size={16} /> Резервное копирование миров
                  </h3>
                  
                  <div className="bg-background brutalist-border p-4 flex flex-col gap-4">
                    <div className="flex items-start gap-3">
                      <div className="flex items-center h-5">
                        <input
                          id="auto_backup_worlds"
                          type="checkbox"
                          checked={settings.auto_backup_worlds}
                          onChange={(e) => updateSetting("auto_backup_worlds", e.target.checked)}
                          className="w-4 h-4 rounded-none border-border bg-background text-primary focus:ring-primary focus:ring-offset-background"
                        />
                      </div>
                      <div className="flex flex-col">
                        <label htmlFor="auto_backup_worlds" className="text-sm font-medium text-white cursor-pointer">
                          Автоматически создавать копии миров
                        </label>
                        <p className="text-[10px] text-muted mt-0.5">
                          Авто-сохранение папки saves перед запуском игры.
                        </p>
                      </div>
                    </div>
                  </div>
                </section>

                <hr className="border-border" />

                {/* Offline Mode */}
                <section>
                  <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4 flex items-center gap-2">
                    <WifiOff size={16} /> Оффлайн-режим
                  </h3>
                  <div className="bg-background brutalist-border p-4 flex flex-col gap-4">
                    <div className="flex items-start gap-3">
                      <div className="flex items-center h-5">
                        <input
                          id="offline_mode"
                          type="checkbox"
                          checked={settings.offline_mode ?? false}
                          onChange={(e) => updateSetting("offline_mode", e.target.checked)}
                          className="w-4 h-4 rounded-none border-border bg-background text-primary focus:ring-primary focus:ring-offset-background"
                        />
                      </div>
                      <div className="flex flex-col">
                        <label htmlFor="offline_mode" className="text-sm font-medium text-white cursor-pointer">
                          Запускаться без сети
                        </label>
                        <p className="text-[10px] text-muted mt-0.5">
                          Отключить все сетевые запросы при старте и запуске игры.
                          Обновления и авторизация онлайн-аккаунтов недоступны.
                        </p>
                      </div>
                    </div>
                  </div>
                </section>

                <hr className="border-border" />

                {/* Check Updates on Launch */}
                <section>
                  <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4 flex items-center gap-2">
                    <RefreshCw size={16} /> Проверка обновлений
                  </h3>
                  <div className="bg-background brutalist-border p-4 flex flex-col gap-4">
                    <div className="flex items-start gap-3">
                      <div className="flex items-center h-5">
                        <input
                          id="check_updates_on_launch"
                          type="checkbox"
                          checked={settings.check_updates_on_launch ?? false}
                          onChange={(e) => updateSetting("check_updates_on_launch", e.target.checked)}
                          className="w-4 h-4 rounded-none border-border bg-background text-primary focus:ring-primary focus:ring-offset-background"
                        />
                      </div>
                      <div className="flex flex-col">
                        <label htmlFor="check_updates_on_launch" className="text-sm font-medium text-white cursor-pointer">
                          Проверять обновления лаунчера при старте
                        </label>
                        <p className="text-[10px] text-muted mt-0.5">
                          При выключенном режиме обновления проверяются только вручную.
                        </p>
                      </div>
                    </div>
                  </div>
                </section>

                <hr className="border-border" />

                {/* Support & Donations */}
                <section>
                  <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4 flex items-center gap-2">
                    <Heart size={16} className="text-amber-400 fill-amber-400" /> Поддержать разработку
                  </h3>
                  <div className="bg-background brutalist-border p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div>
                      <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-1">
                        Развитие RedPanda Launcher
                      </h4>
                      <p className="text-xs text-muted leading-relaxed">
                        Лаунчер развивается без рекламы, спама и скрытых служб. Вы можете поддержать автора на Boosty.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => openUrl("https://boosty.to/redpanda_launcher")}
                        className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-background text-xs font-bold brutalist-border transition-colors flex items-center gap-1.5 font-mono"
                      >
                        <Heart size={13} className="fill-background" /> Boosty
                      </button>
                    </div>
                  </div>
                </section>

                <hr className="border-border" />

                {/* Social & Community Links */}
                <section>
                  <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4 flex items-center gap-2">
                    <Globe size={16} /> Ссылки сообщества и проекта
                  </h3>

                  <div className="bg-background brutalist-border p-4 flex flex-col gap-4">
                    <div>
                      <label className="text-xs font-semibold text-muted mb-1 block">Официальный сайт:</label>
                      <input
                        type="text"
                        value={settings.website_url ?? "https://www.redlauncher.ru"}
                        onChange={(e) => updateSetting("website_url", e.target.value)}
                        className="w-full bg-card brutalist-border px-3 py-2 text-xs text-white focus:outline-none focus:border-primary font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-muted mb-1 block">Telegram канал:</label>
                      <input
                        type="text"
                        value={settings.telegram_url ?? "https://t.me/redpanda_launcher"}
                        onChange={(e) => updateSetting("telegram_url", e.target.value)}
                        className="w-full bg-card brutalist-border px-3 py-2 text-xs text-white focus:outline-none focus:border-primary font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-muted mb-1 block">GitHub репозиторий:</label>
                      <input
                        type="text"
                        value={settings.github_url ?? "https://github.com/t1m0nch1k/RedPanda-Launcher"}
                        onChange={(e) => updateSetting("github_url", e.target.value)}
                        className="w-full bg-card brutalist-border px-3 py-2 text-xs text-white focus:outline-none focus:border-primary font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-muted mb-1 block">TikTok аккаунт:</label>
                      <input
                        type="text"
                        value={settings.tiktok_url ?? "https://www.tiktok.com/@redpanda_launcher"}
                        onChange={(e) => updateSetting("tiktok_url", e.target.value)}
                        className="w-full bg-card brutalist-border px-3 py-2 text-xs text-white focus:outline-none focus:border-primary font-mono"
                      />
                    </div>
                  </div>
                </section>

              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}
