import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { UpdateAppointmentDto } from './dto/update-appointment.dto';
import { Prisma } from '@prisma/client';
import { AppointmentStatus, AccountItemStatus, RoleName } from '@hms/shared';
import Decimal from 'decimal.js';

@Injectable()
export class AppointmentsService {
  private readonly logger = new Logger(AppointmentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async getNextToken(
    tx: Prisma.TransactionClient,
    doctorId: string,
    appointmentDate: Date,
  ): Promise<number> {
    try {
      // In PostgreSQL, execute row locking on highest token
      const result = await tx.$queryRaw<{ token_no: number }[]>`
        SELECT token_no 
        FROM appointments 
        WHERE doctor_id = ${doctorId} 
        AND appointment_date = ${appointmentDate}::date
        ORDER BY token_no DESC 
        LIMIT 1 
        FOR UPDATE
      `;
      return (result[0]?.token_no ?? 0) + 1;
    } catch {
      // Fallback to Prisma query if raw locking is unsupported
      const latest = await tx.appointment.findFirst({
        where: {
          doctorId,
          appointmentDate,
        },
        orderBy: { tokenNo: 'desc' },
        select: { tokenNo: true },
      });
      return (latest?.tokenNo ?? 0) + 1;
    }
  }

  async create(dto: CreateAppointmentDto, actorId: string, ip?: string, userAgent?: string) {
    const patient = await this.prisma.patient.findUnique({
      where: { id: dto.patientId },
      include: { account: true },
    });

    if (!patient || !patient.isActive) {
      throw new NotFoundException(`Patient with ID ${dto.patientId} not found or inactive`);
    }

    const doctor = await this.prisma.doctor.findUnique({
      where: { id: dto.doctorId },
    });

    if (!doctor || !doctor.isActive) {
      throw new NotFoundException(`Doctor with ID ${dto.doctorId} not found or inactive`);
    }

    const appointmentDate = new Date(dto.appointmentDate);
    appointmentDate.setUTCHours(0, 0, 0, 0);

    const created = await this.prisma.$transaction(async (tx) => {
      const tokenNo = await this.getNextToken(tx, dto.doctorId, appointmentDate);

      const appointment = await tx.appointment.create({
        data: {
          patientId: dto.patientId,
          doctorId: dto.doctorId,
          appointmentDate,
          tokenNo,
          status: AppointmentStatus.BOOKED,
          notes: dto.notes || null,
          createdById: actorId,
        },
        include: {
          doctor: {
            select: { id: true, fullName: true, consultationFee: true, specialization: true },
          },
          patient: {
            select: { id: true, mrNumber: true, fullName: true, phone: true },
          },
        },
      });

      // Ensure patient account exists
      let accountId = patient.account?.id;
      if (!accountId) {
        const newAccount = await tx.patientAccount.create({
          data: { patientId: patient.id },
        });
        accountId = newAccount.id;
      }

      // Create consultation fee line item in patient account
      const feeAmount = doctor.consultationFee;
      await tx.accountItem.create({
        data: {
          accountId,
          appointmentId: appointment.id,
          source: 'CONSULTATION',
          description: `Doctor Consultation Fee - ${doctor.fullName}`,
          quantity: 1,
          unitPrice: feeAmount,
          amount: feeAmount,
          status: AccountItemStatus.PENDING,
          createdById: actorId,
        },
      });

      return appointment;
    });

    await this.auditService.log({
      actorId,
      action: 'APPOINTMENT_CREATE',
      entity: 'APPOINTMENT',
      entityId: created.id,
      newValues: {
        patientId: created.patientId,
        doctorId: created.doctorId,
        date: dto.appointmentDate,
        tokenNo: created.tokenNo,
      },
      ip,
      userAgent,
    });

    return {
      ...created,
      doctor: {
        ...created.doctor,
        consultationFee: new Decimal(created.doctor.consultationFee.toString()).toFixed(2),
      },
    };
  }

  async findAll(params: {
    skip: number;
    limit: number;
    doctorId?: string;
    patientId?: string;
    date?: string;
    status?: AppointmentStatus;
  }) {
    const where: Prisma.AppointmentWhereInput = {};

    if (params.doctorId) where.doctorId = params.doctorId;
    if (params.patientId) where.patientId = params.patientId;
    if (params.status) where.status = params.status;
    if (params.date) {
      const d = new Date(params.date);
      d.setUTCHours(0, 0, 0, 0);
      where.appointmentDate = d;
    }

    const [total, appointments] = await Promise.all([
      this.prisma.appointment.count({ where }),
      this.prisma.appointment.findMany({
        where,
        skip: params.skip,
        take: params.limit,
        orderBy: [{ appointmentDate: 'desc' }, { tokenNo: 'asc' }],
        include: {
          doctor: {
            select: { id: true, fullName: true, specialization: true, consultationFee: true },
          },
          patient: {
            select: { id: true, mrNumber: true, fullName: true, phone: true },
          },
          visit: {
            select: { id: true, symptoms: true, diagnosis: true },
          },
        },
      }),
    ]);

    return {
      data: appointments.map((a) => ({
        ...a,
        doctor: {
          ...a.doctor,
          consultationFee: a.doctor.consultationFee.toString(),
        },
      })),
      total,
      page: Math.floor(params.skip / params.limit) + 1,
      limit: params.limit,
      totalPages: Math.ceil(total / params.limit) || 1,
    };
  }

  async findOne(id: string) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id },
      include: {
        doctor: {
          select: { id: true, fullName: true, specialization: true, consultationFee: true },
        },
        patient: {
          select: { id: true, mrNumber: true, fullName: true, phone: true, bloodGroup: true, allergies: true },
        },
        visit: true,
        accountItems: true,
      },
    });

    if (!appointment) {
      throw new NotFoundException(`Appointment with ID ${id} not found`);
    }

    return {
      ...appointment,
      doctor: {
        ...appointment.doctor,
        consultationFee: appointment.doctor.consultationFee.toString(),
      },
      accountItems: appointment.accountItems.map((item) => ({
        ...item,
        unitPrice: item.unitPrice.toString(),
        amount: item.amount.toString(),
      })),
    };
  }

  async findMyToday(doctorProfileId: string, targetDate?: string) {
    const date = targetDate ? new Date(targetDate) : new Date();
    date.setUTCHours(0, 0, 0, 0);

    const appointments = await this.prisma.appointment.findMany({
      where: {
        doctorId: doctorProfileId,
        appointmentDate: date,
      },
      orderBy: { tokenNo: 'asc' },
      include: {
        patient: {
          select: {
            id: true,
            mrNumber: true,
            fullName: true,
            phone: true,
            dob: true,
            gender: true,
            bloodGroup: true,
            allergies: true,
          },
        },
        visit: {
          select: { id: true, diagnosis: true, notes: true, completedAt: true },
        },
      },
    });

    return appointments;
  }

  async update(id: string, dto: UpdateAppointmentDto, actorId: string, ip?: string, userAgent?: string) {
    const existing = await this.findOne(id);

    if (dto.status === AppointmentStatus.CANCELLED && !dto.cancellationReason) {
      throw new BadRequestException('Cancellation reason is required when cancelling an appointment');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      let appointmentDate = existing.appointmentDate;
      let tokenNo = existing.tokenNo;

      if (dto.appointmentDate) {
        const newDate = new Date(dto.appointmentDate);
        newDate.setUTCHours(0, 0, 0, 0);
        if (newDate.getTime() !== existing.appointmentDate.getTime()) {
          appointmentDate = newDate;
          tokenNo = await this.getNextToken(tx, existing.doctorId, newDate);
        }
      }

      const updateData: Prisma.AppointmentUpdateInput = {
        appointmentDate,
        tokenNo,
        notes: dto.notes !== undefined ? dto.notes : existing.notes,
      };

      if (dto.status) {
        updateData.status = dto.status;
      }

      if (dto.status === AppointmentStatus.CANCELLED) {
        updateData.cancellationReason = dto.cancellationReason;
        updateData.cancelledById = actorId;

        // Cancel associated pending consultation line item on account
        await tx.accountItem.updateMany({
          where: {
            appointmentId: id,
            status: AccountItemStatus.PENDING,
          },
          data: {
            status: AccountItemStatus.CANCELLED,
            cancelledById: actorId,
            cancelledAt: new Date(),
          },
        });
      }

      return tx.appointment.update({
        where: { id },
        data: updateData,
        include: {
          doctor: { select: { fullName: true, specialization: true } },
          patient: { select: { fullName: true, mrNumber: true } },
        },
      });
    });

    await this.auditService.log({
      actorId,
      action: dto.status === AppointmentStatus.CANCELLED ? 'APPOINTMENT_CANCEL' : 'APPOINTMENT_UPDATE',
      entity: 'APPOINTMENT',
      entityId: id,
      oldValues: { status: existing.status, date: existing.appointmentDate },
      newValues: { status: updated.status, date: updated.appointmentDate, tokenNo: updated.tokenNo },
      ip,
      userAgent,
    });

    return updated;
  }

  async updateStatus(
    id: string,
    status: AppointmentStatus,
    actorId: string,
    userDoctorId?: string | null,
    userRole?: string,
    ip?: string,
    userAgent?: string,
  ) {
    const existing = await this.findOne(id);

    // Cross-doctor isolation: Doctors can ONLY update their own appointments
    if (userRole === RoleName.DOCTOR && existing.doctorId !== userDoctorId) {
      throw new ForbiddenException('Access denied: You cannot modify appointments of another doctor');
    }

    return this.update(id, { status }, actorId, ip, userAgent);
  }
}
