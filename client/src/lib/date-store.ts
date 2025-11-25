import { create } from "zustand";
import { startOfMonth, endOfDay, subDays, subMonths, startOfYear } from "date-fns";

export type DatePreset = "this_month" | "last_month" | "7_days" | "30_days" | "this_year" | "all_time" | "custom";

interface DateRange {
  startDate: Date;
  endDate: Date;
}

interface DateStore {
  dateRange: DateRange;
  preset: DatePreset;
  setDateRange: (range: DateRange) => void;
  setPreset: (preset: DatePreset) => void;
  applyPreset: (preset: DatePreset) => void;
}

function getPresetRange(preset: DatePreset): DateRange {
  const now = new Date();
  const today = endOfDay(now);
  
  switch (preset) {
    case "this_month":
      return {
        startDate: startOfMonth(now),
        endDate: today,
      };
    case "last_month":
      const lastMonth = subMonths(now, 1);
      return {
        startDate: startOfMonth(lastMonth),
        endDate: endOfDay(new Date(lastMonth.getFullYear(), lastMonth.getMonth() + 1, 0)),
      };
    case "7_days":
      return {
        startDate: subDays(today, 7),
        endDate: today,
      };
    case "30_days":
      return {
        startDate: subDays(today, 30),
        endDate: today,
      };
    case "this_year":
      return {
        startDate: startOfYear(now),
        endDate: today,
      };
    case "all_time":
      return {
        startDate: new Date(2020, 0, 1),
        endDate: today,
      };
    case "custom":
    default:
      return {
        startDate: startOfMonth(now),
        endDate: today,
      };
  }
}

export const useDateStore = create<DateStore>((set) => ({
  dateRange: getPresetRange("this_month"),
  preset: "this_month",
  
  setDateRange: (range) => set({ dateRange: range, preset: "custom" }),
  
  setPreset: (preset) => set({ preset }),
  
  applyPreset: (preset) => set({
    preset,
    dateRange: getPresetRange(preset),
  }),
}));

export const formatDateForApi = (date: Date): string => {
  return date.toISOString();
};
