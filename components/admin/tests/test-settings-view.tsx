import { Clock3 } from "lucide-react";
import { BFF_DEV } from "@/lib/config";
import type { AdminTestFormData } from "@/lib/admin/admin-tests-types";
import view from "./test-settings-view.module.css";

interface SettingsViewProps {
  data: AdminTestFormData;
  attached?: boolean;
}

const dayAndMonth = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric", month: "long", timeZone: "UTC",
});

function TestDate({ value }: { value: string }) {
  if (!value) return <>Не указана</>;

  // The form already holds Moscow wall time. Format just the calendar day without converting the time again.
  const [date, time] = value.split("T");
  return (
    <time dateTime={value} className={view.date}>
      <span>{dayAndMonth.format(new Date(date))} {date.slice(0, 4)}</span>
      <span className={view.clock} title="Московское время">
        <Clock3 size={16} aria-hidden />
        {time}
      </span>
    </time>
  );
}

export function TestInfoView({ data }: SettingsViewProps) {
  return (
    <dl className={view.info}>
      <div>
        <dt>Название теста</dt>
        <dd>{data.title || "Не указано"}</dd>
      </div>
      {BFF_DEV && (
        <div>
          <dt>Описание</dt>
          <dd className={view.description}>{data.description?.trim() || "Нет описания"}</dd>
        </div>
      )}
      <div>
        <dt>Направление</dt>
        <dd>{data.direction || "Не указано"}</dd>
      </div>
    </dl>
  );
}

export function TestConditionsView({ data, attached }: SettingsViewProps) {
  return (
    <dl className={view.conditions}>
      <div>
        <dt>Дата начала</dt>
        <dd><TestDate value={data.startDate} /></dd>
      </div>
      <div>
        <dt>Дата окончания</dt>
        <dd><TestDate value={data.endDate} /></dd>
      </div>
      <div>
        <dt>Время на выполнение</dt>
        <dd>{data.timeLimitMinutes} мин</dd>
      </div>
      {BFF_DEV && (
        <div>
          <dt>Проходной процент</dt>
          <dd>{data.passingScore == null ? "Не задан" : `${data.passingScore}%`}</dd>
        </div>
      )}
      {BFF_DEV && attached && (
        <div className={view.questions}>
          <dt>Выдача вопросов в этом подразделении</dt>
          <dd>{data.questionLimit == null ? "Все вопросы" : `Случайные вопросы · ${data.questionLimit} из ${data.questions.length}`}</dd>
        </div>
      )}
      <div>
        <dt>Видимость для учеников</dt>
        <dd className={view.access} data-enabled={data.published}>{data.published ? "Тест виден" : "Тест скрыт"}</dd>
      </div>
      <div>
        <dt>Правильные ответы после сдачи</dt>
        <dd className={view.access} data-enabled={data.visible}>{data.visible ? "Доступны" : "Скрыты"}</dd>
      </div>
    </dl>
  );
}
