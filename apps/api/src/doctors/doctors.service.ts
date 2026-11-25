import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateDoctorDto } from './dto/create-doctor.dto';
import { UpdateDoctorDto } from './dto/update-doctor.dto';
import { CreateScheduleDto } from './dto/create-schedule.dto';
import { Prisma } from '@prisma/client';
import Decimal from 'decimal.js';

@Injectable()
export class DoctorsService {
  private readonly logger = new Logger(DoctorsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private mapDoctorResponse(doctor: any) {
    return {
      ...doctor,
      consultationFee: doctor.consultationFee ? doctor.consultationFee.toString() : '0.00',
    };
  }

  async findAll(params: { skip: number; limit: number; q?: string }) {
    const where: Prisma.DoctorWhereInput = { isActive: true };

    if (params.q) {
      where.OR = [
        { fullName: { contains: params.q, mode: 'insensitive' } },
        { specialization: { contains: params.q, mode: 'insensitive' } },
      ];
    }

    const [total, doctors] = await Promise.all([
      this.prisma.doctor.count({ where }),
      this.prisma.doctor.findMany({
        where,
        skip: params.skip,
        take: params.limit,
        orderBy: { fullName: 'asc' },
        include: {
          schedules: {
            where: { isActive: true },
            orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
          },
          user: {
            select: { id: true, username: true, email: true },
          },
        },
      }),
    ]);

    return {
      data: doctors.map(this.mapDoctorResponse),
      total,
      page: Math.floor(params.skip / params.limit) + 1,
      limit: params.limit,
      totalPages: Math.ceil(total / params.limit) || 1,
    };
  }

  async findOne(id: string) {
    const doctor = await this.prisma.doctor.findUnique({
      where: { id },
      include: {
        schedules: {
          where: { isActive: true },
          orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
        },
        user: {
          select: { id: true, username: true, email: true, status: true },
        },
      },
    });

    if (!doctor) {
      throw new NotFoundException(`Doctor with ID ${id} not found`);
    }

    return this.mapDoctorResponse(doctor);
  }

  async create(dto: CreateDoctorDto, actorId: string, ip?: string, userAgent?: string) {
    const existing = await this.prisma.doctor.findUnique({
      where: { userId: dto.userId },
    });

    if (existing) {
      throw new ConflictException('A doctor profile already exists for this user');
    }

    const created = await this.prisma.doctor.create({
      data: {
        userId: dto.userId,
        fullName: dto.fullName,
        specialization: dto.specialization || null,
        qualifications: dto.qualifications || null,
        consultationFee: new Decimal(dto.consultationFee).toFixed(2),
        isActive: dto.isActive !== undefined ? dto.isActive : true,
      },
      include: { schedules: true },
    });

    await this.auditService.log({
      actorId,
      action: 'DOCTOR_CREATE',
      entity: 'DOCTOR',
      entityId: created.id,
      newValues: { fullName: created.fullName, fee: dto.consultationFee },
      ip,
      userAgent,
    });

    return this.mapDoctorResponse(created);
  }

  async update(id: string, dto: UpdateDoctorDto, actorId: string, ip?: string, userAgent?: string) {
    const existing = await this.findOne(id);

    const data: Prisma.DoctorUpdateInput = {};
    if (dto.fullName) data.fullName = dto.fullName;
    if (dto.specialization !== undefined) data.specialization = dto.specialization;
    if (dto.qualifications !== undefined) data.qualifications = dto.qualifications;
    if (dto.consultationFee) {
      data.consultationFee = new Decimal(dto.consultationFee).toFixed(2);
    }
    if (dto.isActive !== undefined) data.isActive = dto.isActive;

    const updated = await this.prisma.doctor.update({
      where: { id },
      data,
      include: { schedules: true },
    });

    await this.auditService.log({
      actorId,
      action: 'DOCTOR_UPDATE',
      entity: 'DOCTOR',
      entityId: id,
      oldValues: { fullName: existing.fullName, fee: existing.consultationFee },
      newValues: { fullName: updated.fullName, fee: dto.consultationFee ?? existing.consultationFee },
      ip,
      userAgent,
    });

    return this.mapDoctorResponse(updated);
  }

  async setSchedules(id: string, schedules: CreateScheduleDto[], actorId: string, ip?: string, userAgent?: string) {
    await this.findOne(id);

    await this.prisma.$transaction(async (tx) => {
      await tx.doctorSchedule.deleteMany({ where: { doctorId: id } });

      for (const s of schedules) {
        await tx.doctorSchedule.create({
          data: {
            doctorId: id,
            dayOfWeek: s.dayOfWeek,
            startTime: s.startTime,
            endTime: s.endTime,
            slotDurationMinutes: s.slotDurationMinutes || 15,
            maxAppointments: s.maxAppointments || null,
            isActive: true,
          },
        });
      }
    });

    await this.auditService.log({
      actorId,
      action: 'DOCTOR_SCHEDULE_UPDATE',
      entity: 'DOCTOR',
      entityId: id,
      newValues: { schedulesCount: schedules.length },
      ip,
      userAgent,
    });

    return this.findOne(id);
  }

  async getSlots(id: string, dateString: string) {
    const doctor = await this.findOne(id);
    const date = new Date(dateString);

    if (isNaN(date.getTime())) {
      throw new BadRequestException('Invalid date format. Expected YYYY-MM-DD');
    }

    const dayOfWeek = date.getDay(); // 0 is Sunday, 6 is Saturday
    const matchingSchedules = doctor.schedules.filter((s: any) => s.dayOfWeek === dayOfWeek);

    if (matchingSchedules.length === 0) {
      return {
        doctorId: doctor.id,
        doctorName: doctor.fullName,
        date: dateString,
        available: false,
        message: 'Doctor does not have scheduled availability on this day',
        slots: [],
      };
    }

    // Normalized date for start and end of that day in UTC
    const startOfDay = new Date(date);
    startOfDay.setUTCHours(0, 0, 0, 0);

    const endOfDay = new Date(date);
    endOfDay.setUTCHours(23, 59, 59, 999);

    const bookedAppointments = await this.prisma.appointment.findMany({
      where: {
        doctorId: id,
        appointmentDate: {
          gte: startOfDay,
          lte: endOfDay,
        },
        status: { notIn: ['CANCELLED'] },
      },
      select: { tokenNo: true },
    });

    const bookedCount = bookedAppointments.length;
    const generatedSlots: { time: string; tokenEstimate: number }[] = [];

    let currentToken = 1;
    for (const schedule of matchingSchedules) {
      const [startHour, startMin] = schedule.startTime.split(':').map(Number);
      const [endHour, endMin] = schedule.endTime.split(':').map(Number);
      const duration = schedule.slotDurationMinutes || 15;

      let currentMinutes = startHour * 60 + startMin;
      const endMinutes = endHour * 60 + endMin;

      while (currentMinutes + duration <= endMinutes) {
        const h = Math.floor(currentMinutes / 60);
        const m = currentMinutes % 60;
        const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

        generatedSlots.push({
          time: timeStr,
          tokenEstimate: currentToken++,
        });

        currentMinutes += duration;
      }
    }

    const maxAllowed = matchingSchedules.reduce(
      (sum: number, s: any) => sum + (s.maxAppointments || generatedSlots.length),
      0,
    );

    return {
      doctorId: doctor.id,
      doctorName: doctor.fullName,
      consultationFee: doctor.consultationFee,
      date: dateString,
      available: bookedCount < maxAllowed,
      maxAppointments: maxAllowed,
      bookedAppointments: bookedCount,
      remainingCapacity: Math.max(0, maxAllowed - bookedCount),
      slots: generatedSlots,
    };
  }
}
