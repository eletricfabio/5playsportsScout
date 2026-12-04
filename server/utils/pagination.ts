export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: PaginationMeta;
  meta: PaginationMeta;
}

export function parsePagination(pageInput?: number, limitInput?: number): PaginationParams {
  const page = Number.isFinite(pageInput) && (pageInput ?? 0) >= 1 ? Math.floor(pageInput!) : 1;
  const rawLimit = Number.isFinite(limitInput) && (limitInput ?? 0) >= 1 ? Math.floor(limitInput!) : 20;
  const limit = Math.min(rawLimit, 100);
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

export function buildPaginatedResult<T>(
  data: T[],
  total: number,
  params: PaginationParams,
): PaginatedResult<T> {
  const totalPages = total === 0 ? 0 : Math.ceil(total / params.limit);
  const paginationMeta: PaginationMeta = {
    page: params.page,
    limit: params.limit,
    total,
    totalPages,
  };
  return {
    data,
    pagination: paginationMeta,
    meta: paginationMeta,
  };
}
