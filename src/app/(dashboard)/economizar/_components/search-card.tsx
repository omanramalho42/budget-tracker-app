"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Plus, Search } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { SearchSharedPrices } from "../../_actions/shared-prices";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import type { Point, PriceSearch } from "@/services/microservice/prices";

import { day, distance, money, place } from "./format";
import PriceHistory from "./price-history";

const formSchema = z.object({
  query: z
    .string()
    .trim()
    .min(2, "Escreva pelo menos 2 letras")
    .max(120, "Use um nome mais curto"),
});

type Result = PriceSearch["results"][number];

function PriceChange({ result }: { result: Result }) {
  const { previous } = result;
  if (!previous) return null;
  const change = result.priceCents - previous.priceCents;
  const source = previous.mine ? "na sua compra" : "na compra de outra pessoa";
  if (!change)
    return (
      <p className="text-xs text-muted-foreground">
        Mesmo preço de {day(previous.observedOn)}, {source}
      </p>
    );
  const percent = Math.round((Math.abs(change) / previous.priceCents) * 100);
  return (
    <p
      className={
        change > 0
          ? "text-xs text-red-600 dark:text-red-400"
          : "text-xs text-emerald-600 dark:text-emerald-400"
      }
    >
      {change > 0 ? "Subiu" : "Caiu"} {percent}%: era{" "}
      {money(previous.priceCents)} em {day(previous.observedOn)}, {source}
    </p>
  );
}

export default function SearchCard({
  origin,
  radiusKm,
  onAdd,
}: {
  origin: Point | null;
  radiusKm: number;
  onAdd: (name: string) => void;
}) {
  const [query, setQuery] = useState("");
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { query: "" },
  });
  const search = useQuery({
    queryKey: ["shared-prices", "search", query, origin, radiusKm],
    queryFn: () => SearchSharedPrices({ query, origin, radiusKm }),
    enabled: Boolean(query),
    retry: 1,
  });
  const { results = [], history = [], cities = [] } = search.data ?? {};
  const size = search.data?.referenceSize;
  const stores = new Set(results.map((result) => result.cnpj)).size;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Buscar um produto</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <Form {...form}>
          <form
            className="flex items-start gap-2"
            onSubmit={form.handleSubmit((values) => setQuery(values.query))}
          >
            <FormField
              control={form.control}
              name="query"
              render={({ field }) => (
                <FormItem className="flex-1 space-y-0">
                  <FormLabel className="sr-only">Produto</FormLabel>
                  <FormControl>
                    <Input placeholder="Ex.: arroz 5kg" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit">
              <Search className="mr-2 h-4 w-4" />
              Buscar
            </Button>
          </form>
        </Form>

        {search.isLoading && <p>Buscando…</p>}
        {search.isError && (
          <p role="alert">Não foi possível buscar agora. Tente de novo.</p>
        )}
        {search.data && !results.length && (
          <p className="text-muted-foreground">
            Ninguém compartilhou o preço de “{query}”
            {origin ? ` em até ${radiusKm} km` : ""} ainda. Tente um nome mais
            curto{origin ? " ou uma distância maior" : ""}.
          </p>
        )}
        {results.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p>
              A partir de <strong>{money(results[0].priceCents)}</strong> em{" "}
              {stores} {stores === 1 ? "loja" : "lojas"}
            </p>
            <Button variant="outline" size="sm" onClick={() => onAdd(query)}>
              <Plus className="mr-1 h-4 w-4" />
              Pôr “{query}” na lista
            </Button>
          </div>
        )}
        {history.length > 1 && <PriceHistory data={history} size={size} />}
        {results.map((result, index) => (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: Math.min(index, 8) * 0.03 }}
            key={`${result.cnpj}-${result.product}-${result.size}`}
            className="flex items-start justify-between gap-3 border-t pt-3"
          >
            <div className="min-w-0 space-y-0.5">
              <p className="font-medium">{result.product}</p>
              <p className="text-muted-foreground">
                {result.store.name}
                {result.store.distanceKm !== null &&
                  `, a ${distance(result.store.distanceKm)}`}
              </p>
              <p className="text-xs text-muted-foreground">
                {[
                  place(result.store.district, result.store.city),
                  `visto em ${day(result.observedOn)}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <PriceChange result={result} />
            </div>
            <div className="shrink-0 text-right">
              <p className="text-base font-semibold">
                {money(result.priceCents)}
              </p>
              {result.mine && <Badge variant="secondary">Sua compra</Badge>}
            </div>
          </motion.div>
        ))}
        {cities.length > 1 && (
          <div className="border-t pt-3">
            <p className="font-medium">
              Preço de referência por cidade{size ? ` (${size})` : ""}
            </p>
            {cities.slice(0, 8).map((item) => (
              <p key={item.city} className="flex justify-between gap-3">
                <span className="text-muted-foreground">{item.city}</span>
                {money(item.medianCents)}
              </p>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
