import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';

import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser, JwtUserPayload } from '../../common/decorators/current-user.decorator';
import { ChatService } from './chat.service';
import { CreateSessionDto } from './dto/create-session.dto';
import { SendMessageDto } from './dto/send-message.dto';

@UseGuards(JwtAuthGuard)
@Controller('chat')
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Post('sessions')
  createSession(
    @CurrentUser() user: JwtUserPayload,
    @Body() dto: CreateSessionDto,
  ): Promise<unknown> {
    return this.chat.createSession(user.sub, dto.documentId, dto.title);
  }

  @Get('sessions')
  listSessions(@CurrentUser() user: JwtUserPayload): Promise<unknown> {
    return this.chat.listSessions(user.sub);
  }

  @Get('sessions/:id/messages')
  listMessages(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<unknown> {
    return this.chat.listMessages(id, user.sub);
  }

  @Throttle({ chat: { limit: 10, ttl: 60_000 } })
  @Post('sessions/:id/messages')
  sendMessage(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SendMessageDto,
  ): Promise<unknown> {
    return this.chat.sendMessage(id, user.sub, dto.content);
  }
}
