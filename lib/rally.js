import rally from "rally";

const queryUtils = rally.util.query;

export function createRallyClient({ apiKey, server }) {
  const api = rally({
    apiKey,
    apiVersion: "v2.0",
    server,
    requestOptions: {
      headers: {
        "X-RallyIntegrationName": "Rally-PR",
        "X-RallyIntegrationVendor": "rally-pr",
        "X-RallyIntegrationVersion": "1.0",
      },
    },
  });

  const query = (options) =>
    new Promise((resolve, reject) =>
      api.query(options, (error, result) => (error ? reject(error) : resolve(result)))
    );

  return {
    /** Look up one item by FormattedID (e.g. US123456). Returns null if not found. */
    async findItem(formattedId, type) {
      const result = await query({
        type,
        start: 1,
        limit: 1,
        fetch: ["FormattedID", "Name", "ObjectID"],
        query: queryUtils.where("FormattedID", "=", formattedId),
      });
      return result.Results[0] ?? null;
    },

    /** Search one artifact type by name (and optionally description). Failures resolve to []. */
    async search(type, term, { limit, includeDescription }) {
      const q = includeDescription
        ? queryUtils.where("Name", "contains", term).or("Description", "contains", term)
        : queryUtils.where("Name", "contains", term);
      try {
        const result = await query({
          type,
          start: 1,
          limit,
          fetch: ["FormattedID", "Name", "ObjectID"],
          query: q,
          order: "LastUpdateDate DESC",
        });
        return (result.Results || []).map((r) => ({ ...r, _type: type }));
      } catch (error) {
        console.error(`Error searching ${type}:`, error.message || error);
        return [];
      }
    },
  };
}
