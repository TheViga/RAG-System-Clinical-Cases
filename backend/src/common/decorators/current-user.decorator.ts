import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';

export interface JwtUserPayload {
  sub: string;
  email: string;
  role: 'student' | 'doctor' | 'admin';
}

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): JwtUserPayload => {
    const req = ctx.switchToHttp().getRequest<Request & { user: JwtUserPayload }>();
    return req.user;
  },
);
