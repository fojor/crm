import { pgTable, text, integer, timestamp, jsonb, pgEnum, boolean, index } from 'drizzle-orm/pg-core';

// 1. Статуси замовлення
export const orderStatusEnum = pgEnum('order_status', [
  'DRAFT',      // Лінк згенеровано продавцем, очікує переходу покупця
  'PROCESSING', // Покупець заповнив контакти/доставку, перейшов до оплати
  'PAID',       // Оплату підтверджено банком, ТТН згенеровано
  'FAILED'      // Помилка оплати або скасовано
]);

// 2. Тип відправника повідомлення
export const messageSenderEnum = pgEnum('message_sender', [
  'CUSTOMER',
  'SELLER',
  'SYSTEM',
  'AI_AGENT'
]);

// 2.1. Тип зворотного зв'язку / заявки
export const feedbackTypeEnum = pgEnum('feedback_type', [
  'PRO_WAITLIST',
  'FEATURE_REQUEST',
  'GENERAL_FEEDBACK'
]);

// 2.2. Причина паузи діалогу (NULL = діалог не на паузі)
export const conversationPauseReasonEnum = pgEnum('conversation_pause_reason', [
  'SELLER',       // Продавець відповів сам
  'NEEDS_PERSON'  // Бот передав діалог людині
]);

// 3. Продавці (Sellers)
export const sellers = pgTable('sellers', {
  id: text('id').primaryKey(), // CUID або nanoid
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  igUserId: text('ig_user_id').unique(), // Scoped ID з Instagram Graph API
  igUsername: text('ig_username'),
  igAccessToken: text('ig_access_token'),
  
  // Інтеграційні ключі
  npApiKey: text('np_api_key'),
  npSenderRef: text('np_sender_ref'),             // Ref контрагента відправника
  npContactSenderRef: text('np_contact_sender_ref'), // Ref контактної особи
  npDefaultCityRef: text('np_default_city_ref'),
  senderCity: text('sender_city'),
  senderWarehouse: text('sender_warehouse'),
  senderWarehouseRef: text('sender_warehouse_ref'),
  monoToken: text('mono_token'),
  
  // Фіскалізація Checkbox (ПРРО)
  checkboxEnabled: boolean('checkbox_enabled').default(false).notNull(),
  checkboxLicenseKey: text('checkbox_license_key'),
  checkboxCashierLogin: text('checkbox_cashier_login'),
  checkboxCashierPin: text('checkbox_cashier_pin'),
  checkboxCashierName: text('checkbox_cashier_name'),
  
  // Способи оплати та умови доставки
  allowFullPrepayment: boolean('allow_full_prepayment').default(true).notNull(),
  allowCod: boolean('allow_cod').default(false).notNull(),
  codAdvanceAmount: integer('cod_advance_amount').default(0).notNull(), // в гривнях (0 = без авансу)
  
  // Автопілот (ШІ-бот у Direct)
  autopilotEnabled: boolean('autopilot_enabled').default(false).notNull(),   // Перемикач продавця
  autopilotAdmitted: boolean('autopilot_admitted').default(false).notNull(), // Допуск до раннього доступу
  termsDocUrl: text('terms_doc_url'),
  termsDocFileId: text('terms_doc_file_id'),
  termsDocCheckedAt: timestamp('terms_doc_checked_at'),
  stockSheetUrl: text('stock_sheet_url'),
  stockSheetFileId: text('stock_sheet_file_id'),
  stockSheetCheckedAt: timestamp('stock_sheet_checked_at'),
  
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
});

// 4. Діалоги Instagram (Conversations)
export const conversations = pgTable('conversations', {
  id: text('id').primaryKey(), // Scoped conversation ID від Meta
  sellerId: text('seller_id').notNull().references(() => sellers.id, { onDelete: 'cascade' }),
  customerIgId: text('customer_ig_id').notNull(),
  customerUsername: text('customer_username'),
  customerAvatar: text('customer_avatar'),
  lastMessageText: text('last_message_text'),
  lastMessageAt: timestamp('last_message_at').defaultNow().notNull(),
  isWithin24hWindow: boolean('is_within_24h_window').default(true).notNull(),
  isAutopilotEnabled: boolean('is_autopilot_enabled').default(false).notNull(), // Перемикач режиму ШІ-автопілоту для діалогу
  unreadCount: integer('unread_count').default(0).notNull(),
  pauseReason: conversationPauseReasonEnum('pause_reason'), // NULL = не на паузі
  pausedAt: timestamp('paused_at')
}, (table) => ({
  sellerIdLastMessageAtIdx: index('conversations_seller_id_last_message_at_idx').on(table.sellerId, table.lastMessageAt.desc())
}));

// 5. Повідомлення чату (Messages)
export const messages = pgTable('messages', {
  id: text('id').primaryKey(), // MID повідомлення від Meta або внутрішній ID
  conversationId: text('conversation_id').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
  senderType: messageSenderEnum('sender_type').notNull(),
  text: text('text'),
  reaction: text('reaction'), // Emoji реакція (❤️, 👍, 😂, 🔥, 🙏 тощо)
  orderId: text('order_id'), // Посилання на order, якщо це картка рахунку
  createdAt: timestamp('created_at').defaultNow().notNull()
}, (table) => ({
  conversationIdCreatedAtIdx: index('messages_conversation_id_created_at_idx').on(table.conversationId, table.createdAt)
}));

// 6. Замовлення та доставка (Orders)
export const orders = pgTable('orders', {
  id: text('id').primaryKey(), // Короткий slug для URL (напр. "k9x2w1")
  sellerId: text('seller_id').notNull().references(() => sellers.id),
  conversationId: text('conversation_id').references(() => conversations.id),
  igRecipientId: text('ig_recipient_id').notNull(),
  
  // Фінанси та опис товару
  amount: integer('amount').notNull(), // Сума в копійках (120000 = 1200.00 грн)
  description: text('description'),    // Назва товару/опис (напр. "Светр беж M")
  
  // Дані доставки (заповнює покупець на чекауті)
  customerName: text('customer_name'),
  customerPhone: text('customer_phone'),
  deliveryCityRef: text('delivery_city_ref'),
  deliveryCityName: text('delivery_city_name'),
  deliveryWarehouseRef: text('delivery_warehouse_ref'),
  deliveryWarehouseNum: text('delivery_warehouse_num'),
  
  // Статус та інтеграційні результати
  status: orderStatusEnum('status').default('DRAFT').notNull(),
  paymentType: text('payment_type').default('FULL').notNull(), // 'FULL' | 'COD'
  advanceAmount: integer('advance_amount').default(0).notNull(), // в копійках
  codAmount: integer('cod_amount').default(0).notNull(), // в копійках
  paymentId: text('payment_id'), // Invoice ID від Monobank
  ttnNumber: text('ttn_number'), // Згенерований номер ТТН Нової Пошти
  
  // Фіскалізація Checkbox
  fiscalReceiptId: text('fiscal_receipt_id'),     // ID чека у Checkbox
  fiscalReceiptUrl: text('fiscal_receipt_url'),   // Публічне посилання на електронний чек (PDF / check.gov.ua)
  fiscalReceiptStatus: text('fiscal_receipt_status').default('NONE').notNull(), // 'NONE' | 'REGISTERED' | 'RETURNED' | 'FAILED'
  fiscalReturnedAt: timestamp('fiscal_returned_at'), // Дата повернення / скасування чека
  
  // Поле для майбутнього розширення (знижки, промокоди, кастомні поля без міграцій)
  metadata: jsonb('metadata').$type<Record<string, unknown>>().default({}),
  
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
});

// 7. Заявки та зворотний зв'язок (Feedback & Pro Waitlist)
export const feedback = pgTable('feedback', {
  id: text('id').primaryKey(),
  type: feedbackTypeEnum('type').notNull(),
  contact: text('contact').notNull(),
  shopUrl: text('shop_url'),
  message: text('message'),
  ipAddress: text('ip_address'),
  createdAt: timestamp('created_at').defaultNow().notNull()
});

export type Seller = typeof sellers.$inferSelect;
export type NewSeller = typeof sellers.$inferInsert;

export type Conversation = typeof conversations.$inferSelect;
export type NewConversation = typeof conversations.$inferInsert;

export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;

export type Order = typeof orders.$inferSelect;
export type NewOrder = typeof orders.$inferInsert;

export type Feedback = typeof feedback.$inferSelect;
export type NewFeedback = typeof feedback.$inferInsert;
