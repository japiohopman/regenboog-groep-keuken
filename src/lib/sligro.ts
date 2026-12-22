export type SligroOrderGroupId = "sunday" | "monday" | "wednesday";

export interface SligroOrderGroup {
  id: SligroOrderGroupId;
  orderWeekday: number;
  orderDay: string;
  deliveryDay: string;
  mealWindow: string;
  mealWeekdays: number[];
}

export interface NextSligroOrder extends SligroOrderGroup {
  orderDate: Date;
  isToday: boolean;
  dateLabel: string;
}

export const SLIGRO_ORDER_GROUPS: SligroOrderGroup[] = [
  {
    id: "sunday",
    orderWeekday: 0,
    orderDay: "zondag",
    deliveryDay: "maandag",
    mealWindow: "maandag",
    mealWeekdays: [1],
  },
  {
    id: "monday",
    orderWeekday: 1,
    orderDay: "maandag",
    deliveryDay: "dinsdag",
    mealWindow: "dinsdag en woensdag",
    mealWeekdays: [2, 3],
  },
  {
    id: "wednesday",
    orderWeekday: 3,
    orderDay: "woensdag",
    deliveryDay: "donderdag",
    mealWindow: "donderdag t/m zondag",
    mealWeekdays: [4, 5, 6, 0],
  },
];

export function getOrderGroupForMealDate(value: string): SligroOrderGroupId {
  const date = new Date(value + "T12:00:00");
  const weekday = date.getDay();
  if (weekday === 1) return "sunday";
  if (weekday === 2 || weekday === 3) return "monday";
  return "wednesday";
}

export function getNextSligroOrder(reference = new Date()): NextSligroOrder {
  const today = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate(), 12);
  const weekday = today.getDay();
  const orderToday = weekday === 0 || weekday === 1 || weekday === 3;
  const daysUntilOrder = orderToday
    ? 0
    : weekday === 2
      ? 1
      : weekday === 4
        ? 3
        : weekday === 5
          ? 2
          : 1;
  const orderDate = new Date(today);
  orderDate.setDate(orderDate.getDate() + daysUntilOrder);
  const group = SLIGRO_ORDER_GROUPS.find((item) => item.orderWeekday === orderDate.getDay()) ?? SLIGRO_ORDER_GROUPS[0];
  return {
    ...group,
    orderDate,
    isToday: daysUntilOrder === 0,
    dateLabel: orderDate.toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "short" }),
  };
}

export function formatShortDate(value: string): string {
  const date = new Date(value + "T12:00:00");
  return date.toLocaleDateString("nl-NL", { day: "numeric", month: "short" });
}
