# Архитектура SkillMatrix

## Компоненты

```mermaid
flowchart TB
  U[Студент] --> UI[React и TypeScript]
  UI -->|HTTP и JSON| API[FastAPI · server.py]
  API --> D[Диагностика · diagnosis.py]
  API --> L[Уроки · learning.py]
  API --> P[План · optimizer.py]
  API --> X[Эксперименты · lab.py]
  D --> M[Оценки и граф · model.py]
  L --> M
  X --> M
  X --> P
  API --> S[SQLAlchemy · storage.py]
  S --> DB[(SQLite или PostgreSQL)]
  C[catalog.py] -->|Версия конфигурации| S
  T[course.py и challenges.py] --> L
```

## Последовательность диагностики

```mermaid
sequenceDiagram
  actor S as Студент
  participant R as Браузер
  participant A as FastAPI
  participant B as База
  S->>R: Выбор профиля
  R->>A: GET /api/goals
  A-->>R: Требования и состояние черновиков
  R->>A: POST /api/select
  A->>B: Открыть профиль или создать локальную запись
  A-->>R: Состояние выбора и cookie при первом входе
  loop Навыки
    R->>A: POST /api/diagnose/self
    A->>B: Сохранить самооценку
  end
  loop Вопросы
    R->>A: POST /api/diagnose/answer
    A->>A: Сверить ID и проверить ответ
    A->>B: Обновить черновик или завершить попытку
  end
  R->>A: GET /api/state
  A-->>R: Оценки, связи, доступные уроки и история
  R-->>S: Индивидуальная матрица
```

## Хранение

```mermaid
erDiagram
  accounts ||--o{ events : owner
  versions ||--o{ events : version
  accounts {
    int id PK
    string email UK
    string password
    string nonce
    json state
  }
  versions {
    int id PK
    json config
  }
  events {
    int id PK
    int owner FK
    int version FK
    string kind
    json payload
  }
```

Ссылка на конфигурацию текущей попытки хранится внутри accounts.state. Это логическая ссылка, отдельного внешнего ключа для неё нет. Записи событий относятся к вычислительным экспериментам. Попытки диагностики и прогресс обучения хранятся в JSON состояния.

## Состояния урока

```mermaid
stateDiagram-v2
  [*] --> read
  read --> practice: Начать тренировку
  practice --> practice: Ответ и пояснение
  practice --> ready: Упражнения пройдены
  ready --> test: Есть диагностика по навыку
  ready --> read: Повторить открытый урок
  test --> done: Четыре ответа
  done --> read: Повторить занятие
```

Свободная тренировка не меняет матрицу. Устаревший токен шага отклоняется сервером. Пока есть незавершённая диагностика, приложение не принимает ответы контрольной проверки.

