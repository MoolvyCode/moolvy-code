import { createContext, useContext } from 'react';
import type { Lang } from '../types';

const en = {
  conn_connecting: 'connecting…',
  conn_ok: 'connected · {n} models',
  conn_offline: 'offline · {error}',
  no_response: 'no response',
  empty_model: 'model',
  empty_context: 'context',
  ctx_unknown: 'unknown, set it in settings',
  ctx_tokens: '{n} tokens',
  tips: '/clear reset · /diff compare files or versions · drop, paste or attach files · esc stop · ctrl+, settings',
  thinking: 'thinking',
  thought: 'thought process',
  st_context: 'context',
  st_used: 'used',
  st_speed: 'speed',
  st_context_tip: 'Context window: current conversation / model limit',
  st_used_tip: 'Tokens processed this session (prompt + completion)',
  st_speed_tip: 'Generation speed',
  placeholder: 'Ask anything…',
  mode_chat: 'Chat',
  send: 'send',
  stop: 'stop',
  no_models: 'no models',
  offline: 'offline',
  picker_empty: 'No models found. Is {backend} running?',
  backend_tip: 'Backend settings',
  attach: 'Attach files',
  remove: 'Remove',
  drop_hint: 'Drop files to attach them',
  copy: 'copy',
  copied: 'copied',
  lines: '{n} lines',
  line1: '1 line',
  edited: 'Edited',
  unchanged: '{n} unchanged lines',
  settings: 'Settings',
  close: 'Close',
  backend: 'Backend',
  base_url: 'Base URL',
  temperature: 'Temperature',
  ctx_override: 'Context window override (0 = auto)',
  system_prompt: 'System prompt',
  system_ph: 'You are a helpful assistant.',
  language: 'Language',
  reconnect: 'reconnect',
  win_min: 'Minimize',
  win_max: 'Maximize',
  win_restore: 'Restore',
  win_close: 'Close',
  tip_settings: 'Settings (Ctrl+,)',
  tip_theme: 'Switch theme',
  note_no_model: 'No model selected. Start your backend, then pick a model under the input.',
  diff_usage:
    'Nothing to compare yet. Attach two text files and run /diff, or attach one file and run /diff to compare it with the latest code from the model. Without attachments, /diff shows what changed between the last two versions of a code block.',
  diff_same: 'No differences found.',
  diff_note_files: 'Comparison of the attached files',
  diff_note_file_vs_code: 'Attached file vs. the latest code from the model',
  diff_note_versions: 'Changes between the last two versions of the code',
  att_binary: 'Can’t read “{name}”: binary files aren’t supported yet (images and text files are).',
  att_big: '“{name}” is too large (limit {limit}).',
  att_limit: 'You can attach up to {n} files.',
  img_hint: 'The selected model may not support images.',
};

const ru: Record<keyof typeof en, string> = {
  conn_connecting: 'подключаюсь…',
  conn_ok: 'подключено · моделей: {n}',
  conn_offline: 'нет связи · {error}',
  no_response: 'нет ответа',
  empty_model: 'модель',
  empty_context: 'контекст',
  ctx_unknown: 'неизвестен, задай в настройках',
  ctx_tokens: '{n} токенов',
  tips: '/clear сброс · /diff сравнить файлы или версии · перетащи, вставь или прикрепи файлы · esc стоп · ctrl+, настройки',
  thinking: 'думаю',
  thought: 'ход мыслей',
  st_context: 'контекст',
  st_used: 'потрачено',
  st_speed: 'скорость',
  st_context_tip: 'Контекстное окно: текущий диалог / лимит модели',
  st_used_tip: 'Токенов обработано за сессию (запрос + ответ)',
  st_speed_tip: 'Скорость генерации',
  placeholder: 'Спроси что угодно…',
  mode_chat: 'Чат',
  send: 'отправить',
  stop: 'стоп',
  no_models: 'нет моделей',
  offline: 'нет связи',
  picker_empty: 'Модели не найдены. {backend} запущен?',
  backend_tip: 'Настройки бэкенда',
  attach: 'Прикрепить файлы',
  remove: 'Убрать',
  drop_hint: 'Отпусти файлы, чтобы прикрепить',
  copy: 'копировать',
  copied: 'скопировано',
  lines: 'строк: {n}',
  line1: '1 строка',
  edited: 'Изменён',
  unchanged: 'без изменений: {n}',
  settings: 'Настройки',
  close: 'Закрыть',
  backend: 'Бэкенд',
  base_url: 'Адрес сервера',
  temperature: 'Температура',
  ctx_override: 'Размер контекста вручную (0 = авто)',
  system_prompt: 'Системный промпт',
  system_ph: 'Ты полезный ассистент.',
  language: 'Язык',
  reconnect: 'переподключить',
  win_min: 'Свернуть',
  win_max: 'Развернуть',
  win_restore: 'Восстановить',
  win_close: 'Закрыть',
  tip_settings: 'Настройки (Ctrl+,)',
  tip_theme: 'Сменить тему',
  note_no_model: 'Модель не выбрана. Запусти бэкенд и выбери модель под полем ввода.',
  diff_usage:
    'Пока нечего сравнивать. Прикрепи два текстовых файла и набери /diff, либо один файл, чтобы сравнить его с последним кодом от модели. Без вложений /diff покажет, что изменилось между двумя последними версиями блока кода.',
  diff_same: 'Различий нет.',
  diff_note_files: 'Сравнение прикреплённых файлов',
  diff_note_file_vs_code: 'Прикреплённый файл и последний код от модели',
  diff_note_versions: 'Что изменилось между двумя последними версиями кода',
  att_binary: 'Не могу прочитать «{name}»: бинарные файлы пока не поддерживаются (картинки и текстовые файлы можно).',
  att_big: '«{name}» слишком большой (лимит {limit}).',
  att_limit: 'Можно прикрепить не больше {n} файлов.',
  img_hint: 'Выбранная модель может не поддерживать изображения.',
};

export type Key = keyof typeof en;
const dicts: Record<Lang, Record<Key, string>> = { en, ru };

export function makeT(lang: Lang) {
  return (key: Key, params?: Record<string, string | number>) => {
    let s = dicts[lang][key] ?? en[key];
    if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
    return s;
  };
}
export type TFn = ReturnType<typeof makeT>;

export function detectLang(): Lang {
  return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('ru') ? 'ru' : 'en';
}

const Ctx = createContext<TFn>(makeT('en'));
export const I18nProvider = Ctx.Provider;
export const useT = () => useContext(Ctx);
