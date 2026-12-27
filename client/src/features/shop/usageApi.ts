import { api } from "@/lib/api";

// La liste « Usage » et ses explications, publique : lue par la Boutique (« Quel PC pour moi ? », la fiche d'un PC).
export type UsageText = { label: string; description: string | null };

const usageApi = api.injectEndpoints({
  endpoints: (build) => ({
    usages: build.query<UsageText[], void>({
      query: () => "/usages",
      transformResponse: (response: { data: UsageText[] }) => response.data,
    }),
  }),
});

export const { useUsagesQuery } = usageApi;
