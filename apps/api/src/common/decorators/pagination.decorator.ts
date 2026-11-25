import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';

export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
  q?: string;
}

export const Pagination = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): PaginationParams => {
    const request = ctx.switchToHttp().getRequest<Request>();
    const pageQuery = parseInt(request.query.page as string, 10);
    const limitQuery = parseInt(request.query.limit as string, 10);
    const q = (request.query.q as string)?.trim() || undefined;

    const page = !isNaN(pageQuery) && pageQuery > 0 ? pageQuery : 1;
    const limit = !isNaN(limitQuery) && limitQuery > 0 ? Math.min(limitQuery, 100) : 20;
    const skip = (page - 1) * limit;

    return {
      page,
      limit,
      skip,
      q,
    };
  },
);
