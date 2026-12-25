"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { itemSizeInput, itemUnits, type ItemUnit } from "@/lib/item-measures";
import { cn } from "@/lib/utils";

type Measure = { unit: ItemUnit; size: string | null };

/** Como o item foi vendido e, se for por unidade, o tamanho da embalagem. */
export default function ItemMeasureField({
  unit,
  size,
  itemName,
  disabled,
  onChange,
}: Measure & {
  itemName: string;
  disabled?: boolean;
  onChange: (measure: Measure) => void;
}) {
  const t = useTranslations("ItemMeasure");
  const [text, setText] = useState(size ?? "");
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    setText(size ?? "");
    setInvalid(false);
  }, [size]);
  const save = () => {
    const parsed = itemSizeInput.safeParse(text);
    setInvalid(!parsed.success);
    if (parsed.success && parsed.data !== size)
      onChange({ unit, size: parsed.data });
  };
  return (
    <div className="space-y-1">
      <div className="flex gap-2">
        <Select
          value={unit}
          onValueChange={(value) =>
            onChange({
              unit: value as ItemUnit,
              size: value === "un" ? size : null,
            })
          }
          disabled={disabled}
        >
          <SelectTrigger
            className="h-8 text-xs"
            aria-label={t("soldAs", { itemName })}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {itemUnits.map((value) => (
              <SelectItem key={value} value={value}>
                {t(value)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {unit === "un" && (
          <Input
            className={cn("h-8 text-xs", invalid && "border-rose-500")}
            placeholder={t("sizeExample")}
            aria-label={t("sizeOf", { itemName })}
            aria-invalid={invalid}
            maxLength={30}
            disabled={disabled}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onBlur={save}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              // no formulário, Enter salvaria a transação inteira
              event.preventDefault();
              save();
            }}
          />
        )}
      </div>
      {invalid && (
        <p role="alert" className="text-xs text-rose-500">
          {t("invalidSize")}
        </p>
      )}
    </div>
  );
}
