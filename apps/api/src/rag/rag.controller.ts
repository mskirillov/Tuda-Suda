import { Controller, Get, Query } from '@nestjs/common';
import {
  SemanticSearchQuerySchema,
  type SemanticSearchQuery,
} from '@tuda-suda/contracts';
import { ZodPipe } from '../common/zod.pipe';
import { RagService } from './rag.service';

@Controller('rag')
export class RagController {
  constructor(private readonly rag: RagService) {}

  @Get('search')
  search(
    @Query(new ZodPipe(SemanticSearchQuerySchema)) query: SemanticSearchQuery,
  ) {
    return this.rag.search(query);
  }
}
