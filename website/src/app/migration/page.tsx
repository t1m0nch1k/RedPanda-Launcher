import { Manual } from "../../components/Manual";
import Transfer from "./Transfer";
export const metadata = {
  title: "Переход с другого лаунчера — RedPanda",
  alternates: { canonical: "/migration" },
};
export default function Migration() {
  return (
    <Manual
      title="Переезд в RedPanda"
      lead="Выберите источник сборки. Инструкция меняется под формат архива, а отметки помогают проверить перенос."
      active="/migration"
    >
      <Transfer />
    </Manual>
  );
}
