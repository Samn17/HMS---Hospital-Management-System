import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  Ip,
  Headers,
} from '@nestjs/common';
import { LabService } from './lab.service';
import {
  CreateWalkInLabOrderDto,
  UpdateLabOrderItemDto,
  UpdateOrderStatusDto,
  CreateLabBillDto,
  CreateLabTestDto,
  UpdateLabTestDto,
} from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Pagination, PaginationParams } from '../common/decorators/pagination.decorator';
import { Permission as PermissionAction, LabOrderStatus } from '@hms/shared';

@Controller('lab')
@UseGuards(JwtAuthGuard, PermissionGuard)
export class LabController {
  constructor(private readonly labService: LabService) {}

  @Get('orders')
  @RequirePermission(PermissionAction.LAB_ORDERS_READ)
  async findOrders(
    @Pagination() pagination: PaginationParams,
    @Query('status') status?: LabOrderStatus,
    @Query('patientId') patientId?: string,
  ) {
    return this.labService.findOrders({
      skip: pagination.skip,
      limit: pagination.limit,
      status,
      patientId,
    });
  }

  @Post('orders')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PermissionAction.LAB_ORDERS_CREATE)
  async createWalkInOrder(
    @Body() dto: CreateWalkInLabOrderDto,
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.labService.createWalkInOrder(dto, actorId, ip, userAgent);
  }

  @Get('orders/:id/report')
  @RequirePermission(PermissionAction.LAB_ORDERS_READ)
  async getOrderReport(@Param('id') id: string) {
    return this.labService.getOrderReport(id);
  }

  @Get('orders/:id')
  @RequirePermission(PermissionAction.LAB_ORDERS_READ)
  async findOrder(@Param('id') id: string) {
    return this.labService.findOrder(id);
  }

  @Patch('orders/:id/status')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(PermissionAction.LAB_ORDERS_UPDATE)
  async updateOrderStatus(
    @Param('id') id: string,
    @Body() dto: UpdateOrderStatusDto,
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.labService.updateOrderStatus(id, dto.status, actorId, ip, userAgent);
  }

  @Patch('orders/:id/items/:itemId')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(PermissionAction.LAB_ORDERS_UPDATE)
  async updateOrderItem(
    @Param('id') orderId: string,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateLabOrderItemDto,
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.labService.updateOrderItem(orderId, itemId, dto, actorId, ip, userAgent);
  }

  @Post('orders/:id/items/:itemId/attachments')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PermissionAction.LAB_ORDERS_UPDATE)
  async addAttachment(
    @Param('id') orderId: string,
    @Param('itemId') itemId: string,
    @Body() dto: { fileName: string; fileUrl: string; fileType: string },
    @CurrentUser('id') actorId: string,
  ) {
    return this.labService.addAttachment(orderId, itemId, dto, actorId);
  }

  @Delete('orders/:id/attachments/:attachmentId')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(PermissionAction.LAB_ORDERS_UPDATE)
  async deleteAttachment(
    @Param('id') orderId: string,
    @Param('attachmentId') attachmentId: string,
    @CurrentUser('id') actorId: string,
  ) {
    return this.labService.deleteAttachment(orderId, attachmentId, actorId);
  }

  @Post('orders/:id/bill')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PermissionAction.LAB_ORDERS_BILL)
  async billOrder(
    @Param('id') id: string,
    @Body() dto: CreateLabBillDto,
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.labService.billOrder(id, dto, actorId, ip, userAgent);
  }

  @Get('tests')
  @RequirePermission(PermissionAction.LAB_ORDERS_READ)
  async findTests(
    @Pagination() pagination: PaginationParams,
    @Query('category') category?: string,
  ) {
    return this.labService.findTests({
      skip: pagination.skip,
      limit: pagination.limit,
      q: pagination.q,
      category,
    });
  }

  @Post('tests')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PermissionAction.LAB_TESTS_MANAGE)
  async createTest(
    @Body() dto: CreateLabTestDto,
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.labService.createTest(dto, actorId, ip, userAgent);
  }

  @Patch('tests/:id')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(PermissionAction.LAB_TESTS_MANAGE)
  async updateTest(
    @Param('id') id: string,
    @Body() dto: UpdateLabTestDto,
    @CurrentUser('id') actorId: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.labService.updateTest(id, dto, actorId, ip, userAgent);
  }
}
