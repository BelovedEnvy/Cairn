export async function catalogRows<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; count: number | null }>,
): Promise<T[] | null> {
  const rows: T[] = [];
  let total: number | null = null;
  do {
    const { data, count } = await fetchPage(rows.length, rows.length + 999);
    if (!data?.length || count === null || (total !== null && count !== total)) return null;
    total = count;
    rows.push(...data);
  } while (rows.length < total);
  return rows.length === total ? rows : null;
}
