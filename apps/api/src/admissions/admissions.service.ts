import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  CreateAdmissionDto,
  TransferBedDto,
  AddAdmissionServiceDto,
  DischargePatientDto,
} from './dto';
import {
  BedStatus,
  AdmissionStatus,
  RentMode,
  AccountItemStatus,
  AccountItemSource,
} from '@hms/shared';
import Decimal from 'decimal.js';

@Injectable()
export class AdmissionsService {
  private readonly logger = new Logger(AdmissionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Helper to compute room rent given start, end, dailyRate and mode (24H vs CALENDAR).
   */
  calculateStayRent(
    startAt: Date,
    endAt: Date,
    dailyRate: Decimal | number | string,
    mode: RentMode = RentMode.HOURS_24,
  ): { days: number; rentAmount: Decimal } {
    const rate = new Decimal(dailyRate.toString());
    const startTime = new Date(startAt).getTime();
    const endTime = new Date(endAt).getTime();

    if (endTime <= startTime) {
      return { days: 1, rentAmount: rate };
    }

    let days = 1;

    if (mode === RentMode.HOURS_24) {
      const diffHours = (endTime - startTime) / (1000 * 60 * 60);
      days = Math.max(1, Math.ceil(diffHours / 24));
    } else {
      // CALENDAR mode: count calendar days touched
      const d1 = new Date(startAt);
      const d2 = new Date(endAt);
      d1.setHours(0, 0, 0, 0);
      d2.setHours(0, 0, 0, 0);
      const diffDays = Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24));
      days = Math.max(1, diffDays + 1);
    }

    const rentAmount = rate.times(days);
    return { days, rentAmount };
  }

  /**
   * List beds with room details, optional status filtering.
   */
  async getBeds(status?: BedStatus) {
    const where: any = { isActive: true };
    if (status) {
      where.status = status;
    }

    const beds = await this.prisma.bed.findMany({
      where,
      include: {
        room: {
          select: { id: true, name: true, type: true, floor: true },
        },
        stays: {
          where: { endAt: null },
          include: {
            admission: {
              include: {
                patient: {
                  select: { id: true, mrNumber: true, fullName: true, phone: true },
                },
              },
            },
          },
          take: 1,
        },
      },
      orderBy: [{ room: { name: 'asc' } }, { bedNumber: 'asc' }],
    });

    return beds.map((b) => {
      const activeStay = b.stays[0];
      return {
        id: b.id,
        bedNumber: b.bedNumber,
        roomId: b.roomId,
        roomName: b.room.name,
        roomType: b.room.type,
        floor: b.room.floor,
        dailyRate: parseFloat(b.dailyRate.toString()),
        status: b.status,
        currentPatient: activeStay?.admission?.patient || null,
        currentStayId: activeStay?.id || null,
      };
    });
  }

  /**
   * Update bed status (e.g. from CLEANING to AVAILABLE).
   */
  async updateBedStatus(bedId: string, status: BedStatus, actorId: string) {
    const bed = await this.prisma.bed.findUnique({ where: { id: bedId } });
    if (!bed) {
      throw new NotFoundException(`Bed with ID ${bedId} not found`);
    }

    const updated = await this.prisma.bed.update({
      where: { id: bedId },
      data: { status },
    });

    await this.auditService.log({
      actorId,
      action: 'UPDATE_BED_STATUS',
      entity: 'BED',
      entityId: bedId,
      newValues: { status, bedNumber: bed.bedNumber },
    });

    return {
      ...updated,
      dailyRate: parseFloat(updated.dailyRate.toString()),
    };
  }

  /**
   * Create an inpatient admission.
   * Marks bed OCCUPIED and opens a BedStay with daily_rent_snapshot.
   */
  async createAdmission(
    dto: CreateAdmissionDto,
    actorId: string,
    ip?: string,
    userAgent?: string,
  ) {
    // 1. Verify patient exists
    const patient = await this.prisma.patient.findUnique({
      where: { id: dto.patientId },
      include: { account: true },
    });
    if (!patient) {
      throw new NotFoundException(`Patient with ID ${dto.patientId} not found`);
    }

    // 2. Check patient doesn't already have an active admission
    const activeAdmission = await this.prisma.admission.findFirst({
      where: {
        patientId: dto.patientId,
        status: AdmissionStatus.ADMITTED,
      },
    });
    if (activeAdmission) {
      throw new BadRequestException('Patient already has an active inpatient admission');
    }

    // 3. Verify bed is available
    const bed = await this.prisma.bed.findUnique({
      where: { id: dto.bedId },
      include: { room: true },
    });
    if (!bed || !bed.isActive) {
      throw new NotFoundException(`Bed with ID ${dto.bedId} not found`);
    }
    if (bed.status !== BedStatus.AVAILABLE) {
      throw new BadRequestException(`Bed ${bed.bedNumber} is not available (Current: ${bed.status})`);
    }

    // 4. Atomic admission creation
    const admission = await this.prisma.$transaction(async (tx) => {
      // Ensure patient account exists
      let accountId = patient.account?.id;
      if (!accountId) {
        const account = await tx.patientAccount.create({
          data: { patientId: patient.id },
        });
        accountId = account.id;
      }

      // Mark bed as OCCUPIED
      await tx.bed.update({
        where: { id: bed.id },
        data: { status: BedStatus.OCCUPIED },
      });

      // Create admission record
      const adm = await tx.admission.create({
        data: {
          patientId: patient.id,
          admittedById: actorId,
          status: AdmissionStatus.ADMITTED,
          accountId,
        },
      });

      // Open initial bed stay
      const stay = await tx.bedStay.create({
        data: {
          admissionId: adm.id,
          bedId: bed.id,
          startAt: new Date(),
          dailyRentSnapshot: bed.dailyRate,
          calculatedRent: 0,
        },
      });

      return {
        ...adm,
        stays: [stay],
      };
    });

    await this.auditService.log({
      actorId,
      action: 'ADMIT_PATIENT',
      entity: 'ADMISSION',
      entityId: admission.id,
      newValues: {
        patientId: patient.id,
        patientName: patient.fullName,
        mrNumber: patient.mrNumber,
        bedNumber: bed.bedNumber,
        room: bed.room.name,
        dailyRate: bed.dailyRate.toString(),
      },
      ip,
      userAgent,
    });

    return admission;
  }

  /**
   * Get admission details with stays, room info, services and patient.
   */
  async getAdmission(id: string) {
    const admission = await this.prisma.admission.findUnique({
      where: { id },
      include: {
        patient: {
          select: { id: true, mrNumber: true, fullName: true, phone: true, gender: true, bloodGroup: true, allergies: true },
        },
        stays: {
          include: {
            bed: {
              include: { room: true },
            },
          },
          orderBy: { startAt: 'asc' },
        },
        services: {
          orderBy: { addedAt: 'desc' },
        },
      },
    });

    if (!admission) {
      throw new NotFoundException(`Admission with ID ${id} not found`);
    }

    return {
      ...admission,
      stays: admission.stays.map((s) => ({
        ...s,
        dailyRentSnapshot: parseFloat(s.dailyRentSnapshot.toString()),
        calculatedRent: parseFloat(s.calculatedRent.toString()),
        bed: {
          id: s.bed.id,
          bedNumber: s.bed.bedNumber,
          dailyRate: parseFloat(s.bed.dailyRate.toString()),
          status: s.bed.status,
          room: s.bed.room,
        },
      })),
      services: admission.services.map((srv) => ({
        ...srv,
        unitPrice: parseFloat(srv.unitPrice.toString()),
        amount: parseFloat(srv.amount.toString()),
      })),
    };
  }

  /**
   * Get active admission for a patient.
   */
  async getActiveAdmissionByPatient(patientId: string) {
    const admission = await this.prisma.admission.findFirst({
      where: {
        patientId,
        status: AdmissionStatus.ADMITTED,
      },
      include: {
        patient: {
          select: { id: true, mrNumber: true, fullName: true, phone: true },
        },
        stays: {
          include: {
            bed: {
              include: { room: true },
            },
          },
          orderBy: { startAt: 'desc' },
        },
        services: {
          orderBy: { addedAt: 'desc' },
        },
      },
    });

    if (!admission) {
      return null;
    }

    return {
      ...admission,
      stays: admission.stays.map((s) => ({
        ...s,
        dailyRentSnapshot: parseFloat(s.dailyRentSnapshot.toString()),
        calculatedRent: parseFloat(s.calculatedRent.toString()),
        bed: {
          id: s.bed.id,
          bedNumber: s.bed.bedNumber,
          dailyRate: parseFloat(s.bed.dailyRate.toString()),
          status: s.bed.status,
          room: s.bed.room,
        },
      })),
      services: admission.services.map((srv) => ({
        ...srv,
        unitPrice: parseFloat(srv.unitPrice.toString()),
        amount: parseFloat(srv.amount.toString()),
      })),
    };
  }

  /**
   * Transfer patient from current bed to a new bed.
   * Closes existing stay, calculates accrued rent, sets old bed to CLEANING,
   * sets new bed to OCCUPIED and opens new stay with new snapshot.
   */
  async transferBed(admissionId: string, dto: TransferBedDto, actorId: string) {
    const admission = await this.prisma.admission.findUnique({
      where: { id: admissionId },
      include: {
        stays: {
          where: { endAt: null },
          take: 1,
        },
      },
    });

    if (!admission || admission.status !== AdmissionStatus.ADMITTED) {
      throw new BadRequestException('Admission is not currently active');
    }

    const currentStay = admission.stays[0];
    if (!currentStay) {
      throw new BadRequestException('No active bed stay found for this admission');
    }

    if (currentStay.bedId === dto.newBedId) {
      throw new BadRequestException('Patient is already assigned to this bed');
    }

    const newBed = await this.prisma.bed.findUnique({
      where: { id: dto.newBedId },
      include: { room: true },
    });
    if (!newBed || !newBed.isActive) {
      throw new NotFoundException(`Bed ${dto.newBedId} not found`);
    }
    if (newBed.status !== BedStatus.AVAILABLE) {
      throw new BadRequestException(`Target bed ${newBed.bedNumber} is not available (${newBed.status})`);
    }

    const now = new Date();
    const { rentAmount: closedRent } = this.calculateStayRent(
      currentStay.startAt,
      now,
      currentStay.dailyRentSnapshot,
    );

    await this.prisma.$transaction(async (tx) => {
      // 1. Close current stay
      await tx.bedStay.update({
        where: { id: currentStay.id },
        data: {
          endAt: now,
          calculatedRent: closedRent.toFixed(2),
        },
      });

      // 2. Mark old bed CLEANING
      await tx.bed.update({
        where: { id: currentStay.bedId },
        data: { status: BedStatus.CLEANING },
      });

      // 3. Mark new bed OCCUPIED
      await tx.bed.update({
        where: { id: newBed.id },
        data: { status: BedStatus.OCCUPIED },
      });

      // 4. Open new stay
      await tx.bedStay.create({
        data: {
          admissionId,
          bedId: newBed.id,
          startAt: now,
          dailyRentSnapshot: newBed.dailyRate,
          calculatedRent: 0,
        },
      });
    });

    await this.auditService.log({
      actorId,
      action: 'TRANSFER_BED',
      entity: 'ADMISSION',
      entityId: admissionId,
      newValues: {
        fromBedId: currentStay.bedId,
        toBedId: newBed.id,
        toBedNumber: newBed.bedNumber,
        reason: dto.reason,
      },
    });

    return this.getAdmission(admissionId);
  }

  /**
   * Add a chargeable service/procedure during patient admission.
   * Posts to admission_services and patient_account as PENDING item.
   */
  async addService(admissionId: string, dto: AddAdmissionServiceDto, actorId: string) {
    const admission = await this.prisma.admission.findUnique({
      where: { id: admissionId },
    });
    if (!admission || admission.status !== AdmissionStatus.ADMITTED) {
      throw new BadRequestException('Admission is not currently active');
    }

    const qty = dto.quantity || 1;
    const total = new Decimal(dto.unitPrice).times(qty);

    const result = await this.prisma.$transaction(async (tx) => {
      const accountItem = await tx.accountItem.create({
        data: {
          accountId: admission.accountId,
          source: AccountItemSource.SERVICE,
          description: `${dto.description} (${dto.category})`,
          quantity: qty,
          unitPrice: new Decimal(dto.unitPrice).toFixed(2),
          amount: total.toFixed(2),
          status: AccountItemStatus.PENDING,
          createdById: actorId,
        },
      });

      const service = await tx.admissionService.create({
        data: {
          admissionId,
          description: dto.description,
          category: dto.category,
          unitPrice: new Decimal(dto.unitPrice).toFixed(2),
          quantity: qty,
          amount: total.toFixed(2),
          addedById: actorId,
          accountItemId: accountItem.id,
        },
      });

      return service;
    });

    await this.auditService.log({
      actorId,
      action: 'ADD_ADMISSION_SERVICE',
      entity: 'ADMISSION_SERVICE',
      entityId: result.id,
      newValues: {
        admissionId,
        description: dto.description,
        amount: total.toFixed(2),
      },
    });

    return {
      ...result,
      unitPrice: parseFloat(result.unitPrice.toString()),
      amount: parseFloat(result.amount.toString()),
    };
  }

  /**
   * Get live calculated admission charges (room rent accrued + extra services).
   */
  async getLiveCharges(admissionId: string, mode: RentMode = RentMode.HOURS_24) {
    const admission = await this.prisma.admission.findUnique({
      where: { id: admissionId },
      include: {
        stays: {
          include: {
            bed: { include: { room: true } },
          },
        },
        services: true,
      },
    });

    if (!admission) {
      throw new NotFoundException(`Admission ${admissionId} not found`);
    }

    const now = new Date();
    let totalRent = new Decimal(0);

    const calculatedStays = admission.stays.map((stay) => {
      const isClosed = stay.endAt !== null;
      const end = isClosed ? stay.endAt! : now;
      const { days, rentAmount } = this.calculateStayRent(
        stay.startAt,
        end,
        stay.dailyRentSnapshot,
        mode,
      );

      const finalAmount = isClosed
        ? new Decimal(stay.calculatedRent.toString())
        : rentAmount;

      totalRent = totalRent.plus(finalAmount);

      return {
        id: stay.id,
        bedNumber: stay.bed.bedNumber,
        roomName: stay.bed.room.name,
        dailyRate: parseFloat(stay.dailyRentSnapshot.toString()),
        startAt: stay.startAt,
        endAt: stay.endAt,
        daysCounted: days,
        amount: parseFloat(finalAmount.toFixed(2)),
        isActive: !isClosed,
      };
    });

    const totalServices = admission.services.reduce(
      (sum, s) => sum.plus(new Decimal(s.amount.toString())),
      new Decimal(0),
    );

    const grandTotal = totalRent.plus(totalServices);

    return {
      admissionId,
      rentMode: mode,
      stays: calculatedStays,
      totalRent: parseFloat(totalRent.toFixed(2)),
      services: admission.services.map((s) => ({
        id: s.id,
        description: s.description,
        category: s.category,
        quantity: s.quantity,
        unitPrice: parseFloat(s.unitPrice.toString()),
        amount: parseFloat(s.amount.toString()),
      })),
      totalServices: parseFloat(totalServices.toFixed(2)),
      grandTotal: parseFloat(grandTotal.toFixed(2)),
    };
  }

  /**
   * Discharge patient:
   * Finalizes room rent, posts ROOM_RENT line item to patient account,
   * sets bed status to CLEANING, marks admission DISCHARGED.
   */
  async dischargePatient(
    admissionId: string,
    dto: DischargePatientDto,
    actorId: string,
    ip?: string,
    userAgent?: string,
  ) {
    const admission = await this.prisma.admission.findUnique({
      where: { id: admissionId },
      include: {
        stays: {
          include: { bed: true },
        },
      },
    });

    if (!admission || admission.status !== AdmissionStatus.ADMITTED) {
      throw new BadRequestException('Admission is not active or already discharged');
    }

    const now = new Date();
    const liveCharges = await this.getLiveCharges(admissionId);
    const totalRent = new Decimal(liveCharges.totalRent);

    await this.prisma.$transaction(async (tx) => {
      // 1. Close open stay
      const openStay = admission.stays.find((s) => s.endAt === null);
      if (openStay) {
        const { rentAmount } = this.calculateStayRent(
          openStay.startAt,
          now,
          openStay.dailyRentSnapshot,
        );

        await tx.bedStay.update({
          where: { id: openStay.id },
          data: {
            endAt: now,
            calculatedRent: rentAmount.toFixed(2),
          },
        });

        // Set bed status to CLEANING
        await tx.bed.update({
          where: { id: openStay.bedId },
          data: { status: BedStatus.CLEANING },
        });
      }

      // 2. Post total room rent charge to Patient Account
      if (totalRent.greaterThan(0)) {
        await tx.accountItem.create({
          data: {
            accountId: admission.accountId,
            source: AccountItemSource.ROOM_RENT,
            description: `Inpatient Room Rent (${admission.stays.length} stay segment(s)) - Admission #${admission.id.slice(-6)}`,
            quantity: 1,
            unitPrice: totalRent.toFixed(2),
            amount: totalRent.toFixed(2),
            status: AccountItemStatus.PENDING,
            createdById: actorId,
          },
        });
      }

      // 3. Mark admission DISCHARGED
      await tx.admission.update({
        where: { id: admissionId },
        data: {
          status: AdmissionStatus.DISCHARGED,
          dischargedAt: now,
          dischargedById: actorId,
        },
      });
    });

    await this.auditService.log({
      actorId,
      action: 'DISCHARGE_PATIENT',
      entity: 'ADMISSION',
      entityId: admissionId,
      newValues: {
        totalRent: totalRent.toFixed(2),
        dischargedAt: now,
        notes: dto.notes,
      },
      ip,
      userAgent,
    });

    return {
      admissionId,
      status: AdmissionStatus.DISCHARGED,
      dischargedAt: now,
      finalizedRent: parseFloat(totalRent.toFixed(2)),
      grandTotal: liveCharges.grandTotal,
    };
  }
}
