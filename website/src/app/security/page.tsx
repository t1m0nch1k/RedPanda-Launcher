import { Manual, Steps } from "../../components/Manual";
import Link from "next/link";
import Verify from "./Verify";
export const metadata = {
  title: "Центр безопасности — RedPanda",
  alternates: { canonical: "/security" },
};
export default function Security() {
  return (
    <Manual
      title="Центр безопасности"
      active="/security"
      lead="Проверьте установщик перед запуском. Узнайте, где лежат данные сборок и как сообщить об уязвимости."
    >
      <Verify />
      <div className="related">
        <Link href="/download">Страница загрузки →</Link>
        <Link href="/status">Статус сервисов →</Link>
      </div>
      <h2>Обновление и данные</h2>
      <Steps
        items={[
          "В версии 0.3.8 обновления устанавливаются вручную. Сохраните копии миров, закройте игру и лаунчер. Возьмите установщик из GitHub Releases и проверьте сумму для конкретной версии.",
          "В Windows папки сборок находятся в %APPDATA%\\RedPandaLauncher. Открывайте нужную папку через меню сборки. Внутри saves хранятся миры, а в screenshots — снимки экрана.",
          "Для защиты новых секретов аккаунтов в Windows используется DPAPI. Не передавайте accounts.json, коды входа и токены. При переходе на другой компьютер выполните вход заново.",
          "Для входа лаунчер обращается к Microsoft или Ely.by, для загрузки модов — к Modrinth и CurseForge, для проверки обновлений — к GitHub. Это основные сервисы. Отдельные моды могут обращаться к другим адресам.",
          "Моды могут выполнять код на компьютере. Сверяйте автора, источник и совместимость. Перед публикацией архива проверьте конфигурации и удалите личные данные.",
        ]}
      />
      <h2>Сообщить об уязвимости</h2>
      <p>
        Напишите разработчику на{" "}
        <a href="mailto:support@redlauncher.ru">support@redlauncher.ru</a>.
        Укажите версию лаунчера, условия воспроизведения и последствия. Уберите
        из приложений токены, адреса и данные аккаунта. Подробности уязвимости
        отправляйте приватно.
      </p>
      <div className="related">
        <a href="https://github.com/t1m0nch1k/RedPanda-Launcher/blob/main/SECURITY.md">
          Правила проекта ↗
        </a>
        <Link href="/wiki/crash">Как подготовить лог →</Link>
      </div>
    </Manual>
  );
}
