import { useState, useEffect } from "react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Calendar as CalendarIcon, ChevronDown } from "lucide-react";
import { DateRange } from "react-day-picker";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDateStore, DatePreset } from "@/lib/date-store";

const presetLabels: Record<DatePreset, string> = {
  this_month: "Este mes",
  last_month: "Mes anterior",
  "7_days": "Últimos 7 días",
  "30_days": "Últimos 30 días",
  this_year: "Este año",
  all_time: "Todo el tiempo",
  custom: "Personalizado",
};

export function DateRangePicker() {
  const { dateRange, preset, applyPreset, setDateRange } = useDateStore();
  const [isOpen, setIsOpen] = useState(false);
  const [tempRange, setTempRange] = useState<DateRange | undefined>({
    from: dateRange.startDate,
    to: dateRange.endDate,
  });
  
  // Sync tempRange with global dateRange when it changes (e.g., via preset selection)
  useEffect(() => {
    setTempRange({
      from: dateRange.startDate,
      to: dateRange.endDate,
    });
  }, [dateRange.startDate, dateRange.endDate]);

  const handlePresetChange = (value: string) => {
    applyPreset(value as DatePreset);
  };

  const handleCalendarSelect = (range: DateRange | undefined) => {
    setTempRange(range);
  };

  const handleApply = () => {
    if (tempRange?.from && tempRange?.to) {
      setDateRange({
        startDate: tempRange.from,
        endDate: tempRange.to,
      });
      setIsOpen(false);
    }
  };

  return (
    <div className="flex items-center gap-2" data-testid="date-range-picker">
      <Select value={preset} onValueChange={handlePresetChange}>
        <SelectTrigger className="w-[160px]" data-testid="select-date-preset">
          <SelectValue placeholder="Seleccionar período" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="this_month">{presetLabels.this_month}</SelectItem>
          <SelectItem value="last_month">{presetLabels.last_month}</SelectItem>
          <SelectItem value="7_days">{presetLabels["7_days"]}</SelectItem>
          <SelectItem value="30_days">{presetLabels["30_days"]}</SelectItem>
          <SelectItem value="this_year">{presetLabels.this_year}</SelectItem>
          <SelectItem value="all_time">{presetLabels.all_time}</SelectItem>
          <SelectItem value="custom">{presetLabels.custom}</SelectItem>
        </SelectContent>
      </Select>

      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className={cn(
              "justify-start text-left font-normal min-w-[240px]",
              !dateRange && "text-muted-foreground"
            )}
            data-testid="button-date-range"
          >
            <CalendarIcon className="mr-2 h-4 w-4" />
            {dateRange.startDate && dateRange.endDate ? (
              <>
                {format(dateRange.startDate, "dd MMM", { locale: es })} -{" "}
                {format(dateRange.endDate, "dd MMM yyyy", { locale: es })}
              </>
            ) : (
              <span>Seleccionar fechas</span>
            )}
            <ChevronDown className="ml-auto h-4 w-4 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="end">
          <Calendar
            initialFocus
            mode="range"
            defaultMonth={dateRange.startDate}
            selected={tempRange}
            onSelect={handleCalendarSelect}
            numberOfMonths={2}
            locale={es}
          />
          <div className="flex justify-end gap-2 p-3 border-t">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              size="sm"
              onClick={handleApply}
              disabled={!tempRange?.from || !tempRange?.to}
              data-testid="button-apply-date-range"
            >
              Aplicar
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
