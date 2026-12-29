import { z } from "zod";
import { auth } from "@/lib/firebase";

const legacyList = z.union([z.array(z.string()), z.string()]).transform(value =>
  (Array.isArray(value) ? value : [value]).filter(item => item.trim() && item.trim() !== "-"),
);

export const annotationFieldsSchema = z.object({
  title: z.string(),
  content: z.string(),
  people: z.array(z.string()),
  tags: z.array(z.string()),
  program: legacyList,
  music: legacyList,
  animal: legacyList,
  sport: legacyList,
  art: z.array(z.string()).default([]),
});

export type AnnotationFields = z.infer<typeof annotationFieldsSchema>;
export type VocabularyField = "people" | "tags" | "program" | "music" | "animal" | "sport" | "art";
export const contributionSchema = z.object({
  id: z.string(),
  tweet_id: z.string(),
  fields: annotationFieldsSchema,
  status: z.enum(["draft", "pending", "approved", "rejected"]),
  revision: z.number().int(),
  created_at: z.string(),
  updated_at: z.string(),
  submitted_at: z.string().nullish(),
  reviewed_at: z.string().nullish(),
  reason: z.string().nullish(),
  author_uid: z.string(),
  base_fields: annotationFieldsSchema.nullable(),
});
export type Contribution = z.infer<typeof contributionSchema>;
export const editorSchema = z.object({
  tweet_id: z.string(),
  published: annotationFieldsSchema.nullable(),
  contribution: contributionSchema.nullable(),
  is_trending: z.boolean(),
});
export type AnnotationEditorData = z.infer<typeof editorSchema>;
const listSchema = z.object({ items: z.array(contributionSchema), has_more: z.boolean() });
export const annotationCatalogSchema = z.object({
  items: z.array(z.object({
    id: z.string(),
    tweet_id: z.string(),
    fields: annotationFieldsSchema,
    tweet_state: z.enum(["active", "deleted", "missing"]),
    updated_at: z.string().nullable(),
    inserted_at: z.number().nullable(),
  })),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  page_size: z.number().int().positive(),
  total_pages: z.number().int().nonnegative(),
  has_more: z.boolean(),
});
export type AnnotationCatalog = z.infer<typeof annotationCatalogSchema>;
const vocabularyValues = z.array(z.string());
export const suggestionsSchema = z.object({
  values: z.object({
    people: vocabularyValues, tags: vocabularyValues, program: vocabularyValues,
    music: vocabularyValues, animal: vocabularyValues, sport: vocabularyValues, art: vocabularyValues.default([]),
  }),
  available: z.boolean(),
  sources: z.number().int().nonnegative(),
});
export type AnnotationSuggestions = z.infer<typeof suggestionsSchema>;

export const peopleAliasSchema = z.object({
  id: z.string(),
  canonical_name: z.string(),
  aliases: z.array(z.string()),
  revision: z.number().int().positive(),
  updated_at: z.string(),
});
export type PeopleAlias = z.infer<typeof peopleAliasSchema>;
const peopleAliasListSchema = z.object({ items: z.array(peopleAliasSchema), has_more: z.boolean() });
export const noiseTermSchema = z.object({
  id: z.string(),
  phrase: z.string(),
  revision: z.number().int().positive(),
  updated_at: z.string(),
});
export type NoiseTerm = z.infer<typeof noiseTermSchema>;
const noiseTermListSchema = z.object({ items: z.array(noiseTermSchema), has_more: z.boolean() });

export const emptyAnnotation: AnnotationFields = {
  title: "", content: "", people: [], tags: [], program: [], music: [], animal: [], sport: [], art: [],
};

export class AnnotationRequestError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "AnnotationRequestError";
  }
}

async function request<T>(
  path: string, schema: z.ZodType<T>, method = "GET", body?: unknown, signal?: AbortSignal,
): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new AnnotationRequestError(401, "Please sign in again.");
  const token = await user.getIdToken();
  const response = await fetch(`/api/annotations/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`, "Content-Type": "application/json", "X-Annotation-Schema-Version": "2",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    signal,
  });
  const data: unknown = await response.json();
  if (!response.ok) {
    const error = z.object({ detail: z.string() }).safeParse(data);
    throw new AnnotationRequestError(response.status, error.success ? error.data.detail : `Request failed (${response.status}).`);
  }
  const result = schema.safeParse(data);
  if (!result.success) throw new Error("The annotation service returned an invalid response.");
  return result.data;
}

export const annotationApi = {
  me: () => request("me", z.object({ is_admin: z.boolean() })),
  resolve: (input: string) => request("resolve", z.object({ tweet_id: z.string() }), "POST", { input }),
  editor: (tweetId: string) => request(`editor/${tweetId}`, editorSchema),
  save: (tweetId: string, fields: AnnotationFields, revision: number | null, rebase = false) =>
    request(`drafts/${tweetId}`, contributionSchema, "PUT", { fields, revision, ...(rebase ? { rebase } : {}) }),
  publish: (id: string, revision: number) =>
    request(`contributions/${id}/submit`, contributionSchema, "POST", { revision }),
  mine: (page: number) => request(`mine?page=${page}`, listSchema),
  catalog: (page: number, query = "", signal?: AbortSignal) =>
    request(`catalog?${new URLSearchParams({ page: String(page), q: query })}`, annotationCatalogSchema, "GET", undefined, signal),
  reviewQueue: (page: number) => request(`review?page=${page}`, listSchema),
  review: (item: Contribution, decision: "approve" | "reject", reason: string, fields?: AnnotationFields) =>
    request(`contributions/${item.id}/review`, contributionSchema, "POST", {
      revision: item.revision, decision, reason, ...(fields ? { fields } : {}),
    }),
  vocabulary: (field: VocabularyField, q: string, signal?: AbortSignal) =>
    request(`vocabulary?${new URLSearchParams({ field, q })}`, z.object({ values: z.array(z.string()) }), "GET", undefined, signal),
  suggestions: (tweetId: string, text: string, signal?: AbortSignal) =>
    request("suggestions", suggestionsSchema, "POST", { tweet_id: tweetId, text }, signal),
  aliases: (page: number, query = "", signal?: AbortSignal) =>
    request(`aliases?${new URLSearchParams({ page: String(page), q: query })}`, peopleAliasListSchema, "GET", undefined, signal),
  saveAlias: (canonicalName: string, aliases: string[], current: PeopleAlias | null) =>
    request(current ? `aliases/${current.id}` : "aliases", peopleAliasSchema, current ? "PUT" : "POST", {
      canonical_name: canonicalName, aliases, ...(current ? { revision: current.revision } : {}),
    }),
  deleteAlias: (current: PeopleAlias) =>
    request(`aliases/${current.id}/delete`, z.object({ deleted: z.literal(true) }), "POST", { revision: current.revision }),
  noiseTerms: (page: number, query = "", signal?: AbortSignal) =>
    request(`noise-terms?${new URLSearchParams({ page: String(page), q: query })}`, noiseTermListSchema, "GET", undefined, signal),
  saveNoiseTerm: (phrase: string, current: NoiseTerm | null) =>
    request(current ? `noise-terms/${current.id}` : "noise-terms", noiseTermSchema, current ? "PUT" : "POST", {
      phrase, ...(current ? { revision: current.revision } : {}),
    }),
  deleteNoiseTerm: (current: NoiseTerm) =>
    request(`noise-terms/${current.id}/delete`, z.object({ deleted: z.literal(true) }), "POST", { revision: current.revision }),
  setTrending: (tweetId: string, trending: boolean) =>
    request(`trending/${tweetId}`, z.object({ tweet_id: z.string(), trending: z.boolean() }), "PUT", { trending }),
};
