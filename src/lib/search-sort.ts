import { z } from "zod";

export const searchSortSchema = z.enum(["relevance", "newest", "popular"]);
export type SearchSort = z.infer<typeof searchSortSchema>;

export function parseSearchSort(value: string | undefined): SearchSort {
  return searchSortSchema.parse(value ?? "relevance");
}
