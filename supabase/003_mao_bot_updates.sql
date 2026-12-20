-- Preserve delivered updates when replacing the Telegram bot.
alter table public.mao_telegram_updates add column if not exists bot_id bigint not null default 0;
alter table public.mao_telegram_updates drop constraint mao_telegram_updates_pkey;
alter table public.mao_telegram_updates add primary key (bot_id, update_id);
