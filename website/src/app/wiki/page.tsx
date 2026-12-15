import { Manual } from "../../components/Manual";
import Search from "./Search";
export const metadata = {
  title: "Wiki — инструкции RedPanda Launcher",
  alternates: { canonical: "/wiki" },
};
export default function Wiki() {
  return (
    <Manual
      title="База знаний"
      active="/wiki"
      lead="От первого запуска до восстановления мира. Найдите инструкцию по задаче, названию файла или тексту ошибки."
    >
      <Search />
    </Manual>
  );
}
