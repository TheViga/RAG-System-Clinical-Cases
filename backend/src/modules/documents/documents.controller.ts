import {
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';

import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser, JwtUserPayload } from '../../common/decorators/current-user.decorator';
import { DocumentsService } from './documents.service';
import { ListDocumentsDto } from './dto/list-documents.dto';

@UseGuards(JwtAuthGuard)
@Controller('documents')
export class DocumentsController {
  constructor(private readonly docs: DocumentsService) {}

  @Post('upload')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  upload(
    @CurrentUser() user: JwtUserPayload,
    @UploadedFile()
    file: { buffer: Buffer; originalname: string; mimetype: string; size: number },
  ): Promise<unknown> {
    return this.docs.upload(user.sub, file);
  }

  @Get()
  list(@CurrentUser() user: JwtUserPayload, @Query() query: ListDocumentsDto): Promise<unknown> {
    return this.docs.list(user.sub, query);
  }

  @Get(':id')
  get(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<unknown> {
    return this.docs.getOwned(id, user.sub);
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    return this.docs.remove(id, user.sub);
  }
}
