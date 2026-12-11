import type { ComponentType } from "react";
import { template as orderConfirmation } from "./order-confirmation";
import { template as orderStatus } from "./order-status";
import { template as orderNotification } from "./order-notification";
import { template as orderPaketomat } from "./order-paketomat";
import { readyTemplate as creditReady, reminderTemplate as creditReminder } from "./credit-ready";

export interface TemplateEntry {
  component: ComponentType<any>;
  subject: string | ((data: Record<string, any>) => string);
  displayName?: string;
  previewData?: Record<string, any>;
  /** Fixed recipient — overrides caller-provided recipientEmail when set. */
  to?: string;
}

/**
 * Template registry — maps template names to their React Email components.
 * Import and register new templates here after creating them in this directory.
 *
 * Example:
 *   import { template as welcomeTemplate } from './welcome'
 *   // then add to TEMPLATES: 'welcome': welcomeTemplate
 */
export const TEMPLATES: Record<string, TemplateEntry> = {
  "order-confirmation": orderConfirmation,
  "order-status": orderStatus,
  "order-notification": orderNotification,
  "order-paketomat": orderPaketomat,
  "credit-ready": creditReady,
  "credit-reminder": creditReminder,
  // Add templates here as they are created, e.g.:
  // 'welcome': welcomeTemplate,
};
