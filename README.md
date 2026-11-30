# Nova Client — Roblox Launcher & Account Manager

Продвинутый, но **строго соответствующий правилам Roblox** десктопный лаунчер:
Rust + Tauri 2 + React + TypeScript + TailwindCSS.

## Статус: Этап 1–6 (архитектура, базовый UI, Dashboard, Accounts, Launcher, Multi-Instance, Security)

Готово и реально работает:

| Модуль | Что делает |
|---|---|
| `src-tauri/src/storage` | SQLite (через r2d2 pool) — метаданные аккаунтов и логи |
| `src-tauri/src/accounts` | CRUD аккаунтов; секреты — **только** в Windows Credential Manager через `keyring`, никогда в SQLite |
| `src-tauri/src/security` | Compatibility Checker: ищет официальный `RobloxPlayerBeta.exe`, сканирует на известные инжекторы, блокирует запуск при небезопасной конфигурации |
| `src-tauri/src/launcher` | Запуск через официальный `roblox-player:` протокол (как браузер) |
| `src-tauri/src/instances` | Список/завершение процессов `RobloxPlayerBeta.exe` (только официальных) |
| `src-tauri/src/monitoring` | CPU/RAM через `sysinfo` |
| Frontend | Dashboard, Accounts, Multi-Instance, System Monitor, Activity Logs — полностью рабочие страницы, подключённые к Tauri IPC |

Запланировано (честно помечено в UI как «не реализовано», без фиктивных кнопок):

| Этап | Раздел ТЗ | Модуль |
|---|---|---|
| 7 | Game Settings | `src-tauri/src/settings` (заглушка с пояснением) |
| 8 | Customization | frontend |
| 9 / 13 | Settings, Hotkeys, Update System | frontend + будущий модуль |
| 10 | Plugin System | `src-tauri/src/plugins` (заглушка — нужен дизайн песочницы) |
| 11 | Полноценная сеть событий/уведомлений | расширение `storage::logs` |
| — | Реальная авторизация через authentication-ticket API | `launcher` (сейчас только открывает протокол) |

## Ключевой принцип безопасности (раздел 6 ТЗ)

Nova **никогда**:
- не модифицирует исполняемые файлы Roblox;
- не инжектирует DLL и не использует инжекторы;
- не обходит singleton-блокировку Roblox (поэтому настоящий параллельный
  запуск нескольких аккаунтов ограничен тем, что разрешает сам Roblox —
  см. предупреждение в разделе Multi-Instance в приложении);
- не хранит пароли или cookie в открытом виде — только через
  `keyring` (Windows Credential Manager);
- не обходит CAPTCHA/MFA и не делает скрытую авторизацию.

`security::run_compatibility_check()` вызывается перед каждым запуском и
блокирует его при обнаружении небезопасной конфигурации.

## Запуск в режиме разработки

```bash
npm install
npm run tauri dev
```

Требования: Rust (stable, MSVC toolchain), Node.js 18+, Windows 10/11
(приложение ориентировано на Windows, см. раздел 1 ТЗ).

## Сборка installer

```bash
npm run tauri build
```

Соберёт NSIS-инсталлятор (`.exe`) согласно `tauri.conf.json`.

## Структура проекта

См. раздел 15 исходного ТЗ — структура соблюдена один в один
(`src/` — React, `src-tauri/src/{accounts,launcher,instances,settings,
storage,plugins,monitoring,security}`).

## Дальнейшие шаги

1. Реализовать реальный authentication-ticket flow в `launcher` (сейчас
   cookie читается, но сетевой вызов к официальному Roblox API — следующий
   шаг, требующий отдельного ревью).
2. Game Settings профили (Этап 7).
3. Customization + сохранение настроек интерфейса (Этап 8).
4. Дизайн песочницы для Plugin System (Этап 10) — до реализации плагины не
   должны получить доступ к `accounts`/`security` модулям.
5. `cargo test` / `vitest` покрытие для accounts и security модулей
   (Этап 12 — тестирование).

## Сборка обычного EXE через GitHub Actions (без инсталлятора)

В репозитории уже настроен workflow `.github/workflows/build-windows.yml`.

1. Загрузи проект в GitHub (ветка `main` или `master`).
2. Открой вкладку **Actions**.
3. Выбери **Build Windows EXE** и нажми **Run workflow**. Также сборка автоматически запускается при `push` в `main` или `master`.
4. После успешной сборки открой запуск workflow и скачай artifact **Nova-Client-Windows-EXE**.

Внутри artifact находится `nova-client.exe`. Workflow использует `tauri build --no-bundle`, поэтому NSIS/MSI-инсталлятор не создаётся.

Это обычный исполняемый файл приложения, а не полноценный self-contained пакет: на целевом Windows-компьютере должен быть доступен WebView2 Runtime (обычно уже установлен в Windows 10/11).
