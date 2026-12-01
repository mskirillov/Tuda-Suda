import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  LoginSchema,
  RegisterSchema,
  type LoginBody,
  type RegisterBody,
} from '@tuda-suda/contracts';
import { ZodPipe } from '../common/zod.pipe';
import { AuthService } from './auth.service';
import { JwtGuard } from './jwt.guard';
import { UserId } from './user-id.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  register(@Body(new ZodPipe(RegisterSchema)) body: RegisterBody) {
    return this.auth.register(body);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body(new ZodPipe(LoginSchema)) body: LoginBody) {
    return this.auth.login(body);
  }

  @Get('me')
  @UseGuards(JwtGuard)
  me(@UserId() id: string) {
    return this.auth.me(id);
  }
}
