import {
  Injectable,
  ConflictException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreatePatientDto } from './dto/create-patient.dto';
import { UpdatePatientDto } from './dto/update-patient.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class PatientsService {
  private readonly logger = new Logger(PatientsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async generateMrNumber(prismaClient: Prisma.TransactionClient): Promise<string> {
    try {
      // Use helper model mr_sequence
      const seq = await prismaClient.mrSequence.create({ data: {} });
      return `MR-${String(seq.id).padStart(6, '0')}`;
    } catch {
      // Fallback to raw PostgreSQL sequence if applicable
      await prismaClient.$executeRaw`INSERT INTO mr_sequence DEFAULT VALUES`;
      const result = await prismaClient.$queryRaw<{ id: number }[]>`SELECT lastval() as id`;
      const num = result[0].id;
      return `MR-${String(num).padStart(6, '0')}`;
    }
  }

  async create(dto: CreatePatientDto, actorId: string, ip?: string, userAgent?: string) {
    if (dto.cnic) {
      const existingCnic = await this.prisma.patient.findFirst({
        where: { cnic: dto.cnic },
      });
      if (existingCnic) {
        throw new ConflictException(`Patient with CNIC '${dto.cnic}' already exists`);
      }
    }

    // Execute atomic transaction for sequence generation, patient and account creation
    const createdPatient = await this.prisma.$transaction(async (tx) => {
      const mrNumber = await this.generateMrNumber(tx);

      const patient = await tx.patient.create({
        data: {
          mrNumber,
          fullName: dto.fullName,
          cnic: dto.cnic || null,
          phone: dto.phone,
          dob: dto.dob ? new Date(dto.dob) : null,
          gender: dto.gender || null,
          bloodGroup: dto.bloodGroup || null,
          address: dto.address || null,
          allergies: dto.allergies || null,
          createdById: actorId,
        },
      });

      // Automatically initialize PatientAccount
      await tx.patientAccount.create({
        data: {
          patientId: patient.id,
        },
      });

      return patient;
    });

    await this.auditService.log({
      actorId,
      action: 'PATIENT_CREATE',
      entity: 'PATIENT',
      entityId: createdPatient.id,
      newValues: { mrNumber: createdPatient.mrNumber, fullName: createdPatient.fullName },
      ip,
      userAgent,
    });

    return createdPatient;
  }

  async search(query: string) {
    if (!query || query.trim().length === 0) {
      return [];
    }

    const q = query.trim();
    return this.prisma.patient.findMany({
      where: {
        isActive: true,
        OR: [
          { mrNumber: { contains: q, mode: 'insensitive' } },
          { cnic: { contains: q, mode: 'insensitive' } },
          { phone: { contains: q, mode: 'insensitive' } },
          { fullName: { contains: q, mode: 'insensitive' } },
        ],
      },
      take: 20,
      orderBy: { createdAt: 'desc' },
      include: {
        account: {
          select: { id: true },
        },
      },
    });
  }

  async findAll(params: { skip: number; limit: number; q?: string }) {
    const where: Prisma.PatientWhereInput = { isActive: true };

    if (params.q) {
      where.OR = [
        { mrNumber: { contains: params.q, mode: 'insensitive' } },
        { cnic: { contains: params.q, mode: 'insensitive' } },
        { phone: { contains: params.q, mode: 'insensitive' } },
        { fullName: { contains: params.q, mode: 'insensitive' } },
      ];
    }

    const [total, patients] = await Promise.all([
      this.prisma.patient.count({ where }),
      this.prisma.patient.findMany({
        where,
        skip: params.skip,
        take: params.limit,
        orderBy: { createdAt: 'desc' },
        include: {
          account: {
            select: { id: true },
          },
        },
      }),
    ]);

    return {
      data: patients,
      total,
      page: Math.floor(params.skip / params.limit) + 1,
      limit: params.limit,
      totalPages: Math.ceil(total / params.limit) || 1,
    };
  }

  async findOne(id: string) {
    const patient = await this.prisma.patient.findUnique({
      where: { id },
      include: {
        account: {
          include: {
            items: {
              where: { status: { not: 'CANCELLED' } },
              take: 5,
              orderBy: { createdAt: 'desc' },
            },
          },
        },
        appointments: {
          take: 5,
          orderBy: { appointmentDate: 'desc' },
          include: {
            doctor: {
              select: { fullName: true, specialization: true },
            },
          },
        },
        admissions: {
          take: 3,
          orderBy: { createdAt: 'desc' },
          include: {
            stays: {
              include: { bed: true },
            },
          },
        },
      },
    });

    if (!patient) {
      throw new NotFoundException(`Patient with ID ${id} not found`);
    }

    return patient;
  }

  async update(id: string, dto: UpdatePatientDto, actorId: string, ip?: string, userAgent?: string) {
    const existing = await this.findOne(id);

    if (dto.cnic && dto.cnic !== existing.cnic) {
      const duplicateCnic = await this.prisma.patient.findFirst({
        where: { cnic: dto.cnic, id: { not: id } },
      });
      if (duplicateCnic) {
        throw new ConflictException(`Patient with CNIC '${dto.cnic}' already exists`);
      }
    }

    const updated = await this.prisma.patient.update({
      where: { id },
      data: {
        fullName: dto.fullName ?? existing.fullName,
        cnic: dto.cnic !== undefined ? dto.cnic : existing.cnic,
        phone: dto.phone ?? existing.phone,
        dob: dto.dob ? new Date(dto.dob) : existing.dob,
        gender: dto.gender !== undefined ? dto.gender : existing.gender,
        bloodGroup: dto.bloodGroup !== undefined ? dto.bloodGroup : existing.bloodGroup,
        address: dto.address !== undefined ? dto.address : existing.address,
        allergies: dto.allergies !== undefined ? dto.allergies : existing.allergies,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'PATIENT_UPDATE',
      entity: 'PATIENT',
      entityId: id,
      oldValues: { fullName: existing.fullName, phone: existing.phone, cnic: existing.cnic },
      newValues: { fullName: updated.fullName, phone: updated.phone, cnic: updated.cnic },
      ip,
      userAgent,
    });

    return updated;
  }

  async getTimeline(id: string) {
    const patient = await this.findOne(id);

    const [visits, labOrders, admissions, payments] = await Promise.all([
      this.prisma.visit.findMany({
        where: { patientId: id },
        orderBy: { createdAt: 'desc' },
        include: {
          prescription: {
            include: { items: true },
          },
        },
      }),
      this.prisma.labOrder.findMany({
        where: { patientId: id },
        orderBy: { createdAt: 'desc' },
        include: {
          items: {
            include: { labTest: true },
          },
        },
      }),
      this.prisma.admission.findMany({
        where: { patientId: id },
        orderBy: { createdAt: 'desc' },
        include: {
          stays: {
            include: { bed: true },
          },
          services: true,
        },
      }),
      this.prisma.payment.findMany({
        where: { account: { patientId: id } },
        orderBy: { collectedAt: 'desc' },
      }),
    ]);

    return {
      patient: {
        id: patient.id,
        mrNumber: patient.mrNumber,
        fullName: patient.fullName,
      },
      timeline: {
        visits,
        labOrders,
        admissions,
        payments,
      },
    };
  }
}
