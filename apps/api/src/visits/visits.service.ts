import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  CreateVisitDto,
  UpdateVisitDto,
  CreatePrescriptionDto,
  CreateLabOrderDto,
  CreateAdmissionRequestDto,
} from './dto';
import {
  AppointmentStatus,
  LabOrderStatus,
  AdmissionRequestStatus,
  RoleName,
} from '@hms/shared';

@Injectable()
export class VisitsService {
  private readonly logger = new Logger(VisitsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Helper to format Decimal values into strings for responses
   */
  private formatVisit(visit: any) {
    if (!visit) return visit;

    const formatted: any = { ...visit };

    if (formatted.appointment?.doctor?.consultationFee) {
      formatted.appointment = {
        ...formatted.appointment,
        doctor: {
          ...formatted.appointment.doctor,
          consultationFee: formatted.appointment.doctor.consultationFee.toString(),
        },
      };
    }

    if (Array.isArray(formatted.labOrders)) {
      formatted.labOrders = formatted.labOrders.map((order: any) => ({
        ...order,
        billing: order.billing
          ? {
              ...order.billing,
              amount: order.billing.amount?.toString(),
            }
          : null,
        items: Array.isArray(order.items)
          ? order.items.map((item: any) => ({
              ...item,
              labTest: item.labTest
                ? {
                    ...item.labTest,
                    price: item.labTest.price?.toString(),
                  }
                : item.labTest,
            }))
          : order.items,
      }));
    }

    return formatted;
  }

  /**
   * Start a visit from an appointment.
   * Validates that the appointment exists, belongs to the doctor, and no visit exists yet.
   * Atomically marks appointment as IN_CONSULTATION and creates the Visit.
   */
  async startVisit(
    dto: CreateVisitDto,
    actorId: string,
    doctorId?: string | null,
    ip?: string,
    userAgent?: string,
  ) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id: dto.appointmentId },
      include: {
        patient: true,
        doctor: true,
      },
    });

    if (!appointment) {
      throw new NotFoundException(`Appointment with ID ${dto.appointmentId} not found`);
    }

    // If caller has doctorId, verify the appointment belongs to this doctor
    if (doctorId && appointment.doctorId !== doctorId) {
      throw new ForbiddenException(
        'Access denied: You cannot start a visit for an appointment assigned to another doctor',
      );
    }

    // Check if visit already exists
    const existingVisit = await this.prisma.visit.findUnique({
      where: { appointmentId: dto.appointmentId },
    });

    if (existingVisit) {
      throw new BadRequestException('A visit has already been started for this appointment');
    }

    const assignedDoctorId = doctorId || appointment.doctorId;

    const createdVisit = await this.prisma.$transaction(async (tx) => {
      // Update appointment status to IN_CONSULTATION
      await tx.appointment.update({
        where: { id: dto.appointmentId },
        data: { status: AppointmentStatus.IN_CONSULTATION },
      });

      return tx.visit.create({
        data: {
          appointmentId: dto.appointmentId,
          patientId: appointment.patientId,
          doctorId: assignedDoctorId,
          startedAt: new Date(),
        },
        include: {
          patient: {
            select: {
              id: true,
              mrNumber: true,
              fullName: true,
              gender: true,
              dob: true,
              phone: true,
              bloodGroup: true,
              allergies: true,
            },
          },
          appointment: {
            include: {
              doctor: {
                select: {
                  id: true,
                  fullName: true,
                  specialization: true,
                  consultationFee: true,
                },
              },
            },
          },
        },
      });
    });

    await this.auditService.log({
      actorId,
      action: 'VISIT_START',
      entity: 'VISIT',
      entityId: createdVisit.id,
      newValues: {
        appointmentId: createdVisit.appointmentId,
        patientId: createdVisit.patientId,
        doctorId: createdVisit.doctorId,
      },
      ip,
      userAgent,
    });

    return this.formatVisit(createdVisit);
  }

  /**
   * Update clinical details of a visit. Only the visit's assigned doctor can update.
   */
  async updateVisit(
    visitId: string,
    dto: UpdateVisitDto,
    actorId: string,
    doctorId?: string | null,
    ip?: string,
    userAgent?: string,
  ) {
    const visit = await this.prisma.visit.findUnique({
      where: { id: visitId },
    });

    if (!visit) {
      throw new NotFoundException(`Visit with ID ${visitId} not found`);
    }

    if (doctorId && visit.doctorId !== doctorId) {
      throw new ForbiddenException(
        'Access denied: Only the assigned doctor can update this visit',
      );
    }

    const updated = await this.prisma.visit.update({
      where: { id: visitId },
      data: {
        symptoms: dto.symptoms !== undefined ? dto.symptoms : visit.symptoms,
        vitals: dto.vitals !== undefined ? dto.vitals : visit.vitals,
        diagnosis: dto.diagnosis !== undefined ? dto.diagnosis : visit.diagnosis,
        notes: dto.notes !== undefined ? dto.notes : visit.notes,
      },
      include: {
        patient: {
          select: {
            id: true,
            mrNumber: true,
            fullName: true,
            phone: true,
            allergies: true,
          },
        },
        prescription: {
          include: { items: true },
        },
        labOrders: {
          include: {
            items: {
              include: { labTest: true },
            },
          },
        },
        admissionRequest: true,
      },
    });

    await this.auditService.log({
      actorId,
      action: 'VISIT_UPDATE',
      entity: 'VISIT',
      entityId: visitId,
      oldValues: {
        symptoms: visit.symptoms,
        diagnosis: visit.diagnosis,
        notes: visit.notes,
      },
      newValues: {
        symptoms: updated.symptoms,
        diagnosis: updated.diagnosis,
        notes: updated.notes,
      },
      ip,
      userAgent,
    });

    return this.formatVisit(updated);
  }

  /**
   * Get visit with prescription, labOrders, and admissionRequest.
   * Doctors can only see their own visits.
   */
  async getVisit(
    visitId: string,
    actorId: string,
    userRole: string,
    doctorId?: string | null,
  ) {
    const visit = await this.prisma.visit.findUnique({
      where: { id: visitId },
      include: {
        patient: {
          select: {
            id: true,
            mrNumber: true,
            fullName: true,
            gender: true,
            dob: true,
            phone: true,
            bloodGroup: true,
            allergies: true,
          },
        },
        appointment: {
          include: {
            doctor: {
              select: {
                id: true,
                fullName: true,
                specialization: true,
                qualifications: true,
                consultationFee: true,
              },
            },
          },
        },
        prescription: {
          include: {
            items: true,
          },
        },
        labOrders: {
          include: {
            items: {
              include: {
                labTest: true,
              },
            },
            billing: true,
          },
        },
        admissionRequest: true,
      },
    });

    if (!visit) {
      throw new NotFoundException(`Visit with ID ${visitId} not found`);
    }

    // Role-based doctor isolation
    if (userRole === RoleName.DOCTOR && doctorId && visit.doctorId !== doctorId) {
      throw new ForbiddenException(
        'Access denied: You can only view visits assigned to you',
      );
    }

    return this.formatVisit(visit);
  }

  /**
   * Create or update prescription for a visit (upsert: deletes previous items and replaces with new items).
   * Only the visit's assigned doctor can create/update prescriptions.
   */
  async createPrescription(
    visitId: string,
    dto: CreatePrescriptionDto,
    actorId: string,
    doctorId?: string | null,
    ip?: string,
    userAgent?: string,
  ) {
    const visit = await this.prisma.visit.findUnique({
      where: { id: visitId },
      include: { prescription: true },
    });

    if (!visit) {
      throw new NotFoundException(`Visit with ID ${visitId} not found`);
    }

    if (doctorId && visit.doctorId !== doctorId) {
      throw new ForbiddenException(
        'Access denied: Only the assigned doctor can prescribe for this visit',
      );
    }

    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('At least one prescription item is required');
    }

    const prescription = await this.prisma.$transaction(async (tx) => {
      if (visit.prescription) {
        // Delete existing items
        await tx.prescriptionItem.deleteMany({
          where: { prescriptionId: visit.prescription.id },
        });

        // Update prescription and insert new items
        return tx.prescription.update({
          where: { id: visit.prescription.id },
          data: {
            notes: dto.notes !== undefined ? dto.notes : visit.prescription.notes,
            items: {
              create: dto.items.map((item) => ({
                medicineName: item.medicineName,
                medicineId: item.medicineId || null,
                dose: item.dose,
                frequency: item.frequency,
                durationDays: item.durationDays ?? null,
                instructions: item.instructions || null,
              })),
            },
          },
          include: { items: true },
        });
      } else {
        // Create new prescription
        return tx.prescription.create({
          data: {
            visitId: visit.id,
            patientId: visit.patientId,
            doctorId: visit.doctorId,
            notes: dto.notes || null,
            items: {
              create: dto.items.map((item) => ({
                medicineName: item.medicineName,
                medicineId: item.medicineId || null,
                dose: item.dose,
                frequency: item.frequency,
                durationDays: item.durationDays ?? null,
                instructions: item.instructions || null,
              })),
            },
          },
          include: { items: true },
        });
      }
    });

    await this.auditService.log({
      actorId,
      action: 'PRESCRIPTION_CREATE',
      entity: 'PRESCRIPTION',
      entityId: prescription.id,
      newValues: {
        visitId,
        patientId: visit.patientId,
        itemCount: dto.items.length,
      },
      ip,
      userAgent,
    });

    return prescription;
  }

  /**
   * Order lab tests for a visit.
   * Validates that lab tests exist and are active.
   */
  async createLabOrder(
    visitId: string,
    dto: CreateLabOrderDto,
    actorId: string,
    doctorId?: string | null,
    ip?: string,
    userAgent?: string,
  ) {
    const visit = await this.prisma.visit.findUnique({
      where: { id: visitId },
    });

    if (!visit) {
      throw new NotFoundException(`Visit with ID ${visitId} not found`);
    }

    if (doctorId && visit.doctorId !== doctorId) {
      throw new ForbiddenException(
        'Access denied: Only the assigned doctor can order lab tests for this visit',
      );
    }

    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('At least one lab test must be selected');
    }

    const testIds = dto.items.map((i) => i.labTestId);
    const existingTests = await this.prisma.labTest.findMany({
      where: {
        id: { in: testIds },
        isActive: true,
      },
    });

    if (existingTests.length !== testIds.length) {
      const foundIds = new Set(existingTests.map((t) => t.id));
      const missingIds = testIds.filter((id) => !foundIds.has(id));
      throw new BadRequestException(
        `Invalid or inactive lab test ID(s): ${missingIds.join(', ')}`,
      );
    }

    const labOrder = await this.prisma.$transaction(async (tx) => {
      return tx.labOrder.create({
        data: {
          patientId: visit.patientId,
          visitId: visit.id,
          status: LabOrderStatus.PENDING,
          notes: dto.notes || null,
          createdById: actorId,
          items: {
            create: dto.items.map((item) => ({
              labTestId: item.labTestId,
            })),
          },
        },
        include: {
          items: {
            include: {
              labTest: true,
            },
          },
        },
      });
    });

    await this.auditService.log({
      actorId,
      action: 'LAB_ORDER_CREATE',
      entity: 'LAB_ORDER',
      entityId: labOrder.id,
      newValues: {
        visitId,
        patientId: visit.patientId,
        testIds,
      },
      ip,
      userAgent,
    });

    return {
      ...labOrder,
      items: labOrder.items.map((item) => ({
        ...item,
        labTest: {
          ...item.labTest,
          price: item.labTest.price.toString(),
        },
      })),
    };
  }

  /**
   * Create an admission request for an in-patient bed.
   */
  async createAdmissionRequest(
    visitId: string,
    dto: CreateAdmissionRequestDto,
    actorId: string,
    doctorId?: string | null,
    ip?: string,
    userAgent?: string,
  ) {
    const visit = await this.prisma.visit.findUnique({
      where: { id: visitId },
      include: { admissionRequest: true },
    });

    if (!visit) {
      throw new NotFoundException(`Visit with ID ${visitId} not found`);
    }

    if (doctorId && visit.doctorId !== doctorId) {
      throw new ForbiddenException(
        'Access denied: Only the assigned doctor can request admission for this visit',
      );
    }

    if (visit.admissionRequest) {
      throw new BadRequestException('An admission request already exists for this visit');
    }

    const admissionRequest = await this.prisma.admissionRequest.create({
      data: {
        visitId: visit.id,
        patientId: visit.patientId,
        doctorId: visit.doctorId,
        reason: dto.reason,
        status: AdmissionRequestStatus.PENDING,
      },
      include: {
        patient: {
          select: {
            id: true,
            mrNumber: true,
            fullName: true,
            phone: true,
          },
        },
      },
    });

    await this.auditService.log({
      actorId,
      action: 'ADMISSION_REQUEST_CREATE',
      entity: 'ADMISSION_REQUEST',
      entityId: admissionRequest.id,
      newValues: {
        visitId,
        patientId: visit.patientId,
        reason: dto.reason,
      },
      ip,
      userAgent,
    });

    return admissionRequest;
  }

  /**
   * Get full prescription data with patient and doctor details formatted for printing.
   */
  async getPrescriptionData(visitId: string) {
    const visit = await this.prisma.visit.findUnique({
      where: { id: visitId },
      include: {
        patient: {
          select: {
            id: true,
            mrNumber: true,
            fullName: true,
            gender: true,
            dob: true,
            phone: true,
            bloodGroup: true,
            allergies: true,
            address: true,
          },
        },
        appointment: {
          include: {
            doctor: {
              select: {
                id: true,
                fullName: true,
                specialization: true,
                qualifications: true,
              },
            },
          },
        },
        prescription: {
          include: {
            items: true,
          },
        },
      },
    });

    if (!visit) {
      throw new NotFoundException(`Visit with ID ${visitId} not found`);
    }

    if (!visit.prescription) {
      throw new NotFoundException(`Prescription not found for visit ${visitId}`);
    }

    const settings = await this.prisma.systemSettings.findFirst();

    return {
      hospital: {
        name: settings?.hospitalName || 'HMS Hospital',
        address: settings?.hospitalAddress || '',
        phone: settings?.hospitalPhone || '',
      },
      doctor: {
        id: visit.appointment.doctor.id,
        fullName: visit.appointment.doctor.fullName,
        specialization: visit.appointment.doctor.specialization || '',
        qualifications: visit.appointment.doctor.qualifications || '',
      },
      patient: {
        id: visit.patient.id,
        mrNumber: visit.patient.mrNumber,
        fullName: visit.patient.fullName,
        gender: visit.patient.gender,
        dob: visit.patient.dob,
        phone: visit.patient.phone,
        bloodGroup: visit.patient.bloodGroup,
        allergies: visit.patient.allergies,
        address: visit.patient.address,
      },
      visit: {
        id: visit.id,
        startedAt: visit.startedAt,
        symptoms: visit.symptoms,
        vitals: visit.vitals,
        diagnosis: visit.diagnosis,
        notes: visit.notes,
      },
      prescription: {
        id: visit.prescription.id,
        notes: visit.prescription.notes,
        createdAt: visit.prescription.createdAt,
        items: visit.prescription.items.map((item) => ({
          id: item.id,
          medicineName: item.medicineName,
          medicineId: item.medicineId,
          dose: item.dose,
          frequency: item.frequency,
          durationDays: item.durationDays,
          instructions: item.instructions,
        })),
      },
    };
  }
}
