import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  Ip,
  Headers,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Pagination, PaginationParams } from '../common/decorators/pagination.decorator';
import { PermissionAction } from '@hms/shared';

@Controller('users')
@UseGuards(JwtAuthGuard, PermissionGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @RequirePermission(PermissionAction.USERS_MANAGE)
  async findAll(@Pagination() pagination: PaginationParams) {
    return this.usersService.findAll(pagination);
  }

  @Get(':id')
  @RequirePermission(PermissionAction.USERS_MANAGE)
  async findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PermissionAction.USERS_MANAGE)
  async create(
    @Body() dto: CreateUserDto,
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.usersService.create(dto, actorId, ip, userAgent);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(PermissionAction.USERS_MANAGE)
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.usersService.update(id, dto, actorId, ip, userAgent);
  }
}
