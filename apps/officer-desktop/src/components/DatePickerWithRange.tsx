import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { type DateRange } from "react-day-picker";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface DatePickerWithRangeProps {
  id?: string;
  label?: string;
  value: DateRange | undefined;
  onChange: (range: DateRange | undefined) => void;
  placeholder?: string;
  align?: "start" | "center" | "end";
  className?: string;
}

export function DatePickerWithRange({
  id = "date-picker-range",
  label = "Date Picker Range",
  value,
  onChange,
  placeholder = "Pick a date",
  align = "start",
  className,
}: DatePickerWithRangeProps) {
  return (
    <Field className={cn("gap-1", className)}>
      <FieldLabel htmlFor={id} className="text-xs font-medium text-[#4a5854]">
        {label}
      </FieldLabel>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            id={id}
            className="w-full justify-start border-input bg-white px-2.5 font-normal text-[#101917] shadow-xs"
          >
            <CalendarIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            {value?.from ? (
              value.to ? (
                <span>
                  {format(value.from, "LLL dd, y")} - {format(value.to, "LLL dd, y")}
                </span>
              ) : (
                <span>{format(value.from, "LLL dd, y")}</span>
              )
            ) : (
              <span className="text-muted-foreground">{placeholder}</span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align={align}>
          <Calendar
            mode="range"
            defaultMonth={value?.from}
            selected={value}
            onSelect={onChange}
            numberOfMonths={2}
          />
        </PopoverContent>
      </Popover>
    </Field>
  );
}
