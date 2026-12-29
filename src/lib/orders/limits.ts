/** Shared input/output limits for WhatsApp messages, LLM calls and orders. */
export const MAX_INBOUND_TEXT_LENGTH = 2000;
export const MAX_ORDER_ITEMS = 25;
/** Extraction can return more than the order cap so the bot can explain the limit. */
export const MAX_EXTRACTED_ORDER_ITEMS = MAX_ORDER_ITEMS * 2;
export const MAX_ORDER_QUESTIONS = 8;
export const MAX_ORDER_QUESTION_LENGTH = 300;
export const MAX_ORDER_ITEM_NAME_LENGTH = 120;
export const MAX_ORDER_UNIT_LENGTH = 40;
export const MAX_ORDER_NOTE_LENGTH = 200;
export const MAX_ORDER_ADDRESS_LENGTH = 500;
export const MAX_ORDER_DELIVERY_TIME_LENGTH = 160;
export const MAX_PRICE_VALUE = 99_999_999;
export const MAX_SCHEMA_QUANTITY = 99_999_999;
export const MAX_WHATSAPP_MESSAGE_LENGTH = 1500;
export const MAX_WHATSAPP_CHUNKS = 4;
export const MAX_INBOUND_MEDIA = 5;
export const MAX_WEBHOOK_BODY_BYTES = 64 * 1024;
export const MAX_MEDIA_BYTES = 10 * 1024 * 1024;
export const MAX_LLM_CALL_MS = 35_000;
export const MAX_STT_CALL_MS = 25_000;
export const MAX_MEDIA_DOWNLOAD_MS = 20_000;
export const MAX_TRANSLATE_CALL_MS = 15_000;
export const MAX_TTS_CALL_MS = 15_000;
export const MAX_VISION_PARSE_MS = 30_000;
export const MAX_STORAGE_CALL_MS = 10_000;
export const MAX_TTS_TEXT_LENGTH = 1200;
/** Recent entries shown in a customer khata history reply. */
export const MAX_KHATA_HISTORY_ENTRIES = 8;
/** Customer balances listed in one shopkeeper khata summary reply. */
export const MAX_SHOP_KHATA_ACCOUNTS = 20;
/** Voice reminders sent per shopkeeper command to stay inside the 60s webhook budget. */
export const MAX_KHATA_REMINDERS_PER_BATCH = 5;
