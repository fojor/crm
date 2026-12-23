import { z } from 'zod';

// Валідація українського мобільного номера (+380XXXXXXXXX або 0XXXXXXXXX)
export const ukrainianPhoneSchema = z
  .string()
  .trim()
  .transform((val) => val.replace(/[^\d+]/g, ''))
  .refine(
    (val) => {
      // Підтримуємо +380XXXXXXXXX (13 символів) або 0XXXXXXXXX (10 символів)
      const phoneRegex = /^(\+?380|0)\d{9}$/;
      return phoneRegex.test(val);
    },
    { message: 'Введіть коректний номер телефону України (наприклад, +380971234567)' }
  )
  .transform((val) => {
    // Нормалізація до формату +380XXXXXXXXX
    if (val.startsWith('0')) {
      return `+38${val}`;
    }
    if (val.startsWith('380')) {
      return `+${val}`;
    }
    return val;
  });

// Створення швидкого рахунку (1-Click Link)
export const createQuickLinkSchema = z.object({
  amount: z
    .number()
    .positive('Сума має бути більшою за 0')
    .max(1000000, 'Сума не може перевищувати 1 000 000 грн'),
  description: z
    .string()
    .trim()
    .min(2, 'Опис має містити мінімум 2 символи')
    .max(250, 'Опис занадто довгий (до 250 символів)'),
  igRecipientId: z.string().min(1, 'ID одержувача Instagram обов’язковий'),
  conversationId: z.string().optional()
});

export type CreateQuickLinkInput = z.infer<typeof createQuickLinkSchema>;

// Публічна форма чекауту покупця
export const checkoutFormSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(2, "Вкажіть ім'я та прізвище")
    .max(100, "Ім'я занадто довге"),
  customerPhone: ukrainianPhoneSchema,
  deliveryCityRef: z.string().min(1, 'Оберіть місто зі списку'),
  deliveryCityName: z.string().min(1, 'Назва міста обов’язкова'),
  deliveryWarehouseRef: z.string().min(1, 'Оберіть відділення або поштомат'),
  deliveryWarehouseNum: z.string().min(1, 'Номер відділення обов’язковий'),
  paymentType: z.enum(['FULL', 'COD']).default('FULL')
});

export type CheckoutFormInput = z.infer<typeof checkoutFormSchema>;

// Збереження налаштувань продавця
export const updateSellerSettingsSchema = z.object({
  npApiKey: z.string().trim().optional(),
  npSenderRef: z.string().trim().optional(),
  npContactSenderRef: z.string().trim().optional(),
  npDefaultCityRef: z.string().trim().optional(),
  monoToken: z.string().trim().optional(),
  allowFullPrepayment: z.boolean().optional(),
  allowCod: z.boolean().optional(),
  codAdvanceAmount: z.number().min(0, 'Сума авансу не може бути меншою за 0').optional(),
  checkboxEnabled: z.boolean().optional(),
  checkboxLicenseKey: z.string().trim().optional(),
  checkboxCashierLogin: z.string().trim().optional(),
  checkboxCashierPin: z.string().trim().optional(),
  checkboxCashierName: z.string().trim().optional(),
});

export type UpdateSellerSettingsInput = z.infer<typeof updateSellerSettingsSchema>;

// Форма зворотного зв'язку та заявки на PRO (Early Access / Feedback)
export const feedbackTypeEnumSchema = z.enum([
  'PRO_WAITLIST',
  'FEATURE_REQUEST',
  'GENERAL_FEEDBACK'
]);

export type FeedbackType = z.infer<typeof feedbackTypeEnumSchema>;

export const createFeedbackSchema = z.object({
  type: feedbackTypeEnumSchema,
  contact: z
    .string()
    .trim()
    .min(3, 'Вкажіть контакт для зв’язку (email, @telegram або @instagram)')
    .max(100, 'Контакт занадто довгий (до 100 символів)'),
  shopUrl: z
    .string()
    .trim()
    .max(150, 'Посилання або нікнейм занадто довгий (до 150 символів)')
    .optional(),
  message: z
    .string()
    .trim()
    .max(2000, 'Повідомлення не може перевищувати 2000 символів')
    .optional()
});

export type CreateFeedbackInput = z.infer<typeof createFeedbackSchema>;

// Формат відображення нормалізованого номера (+380 XX XXX XX XX), інший текст повертається без змін
export function formatUkrainianPhone(phone: string): string {
  return phone.replace(/^\+380(\d{2})(\d{3})(\d{2})(\d{2})$/, '+380 $1 $2 $3 $4');
}

