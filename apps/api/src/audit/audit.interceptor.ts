import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Request } from 'express';
import { AuditService } from './audit.service';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(private readonly auditService: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest<Request>();
    const method = request.method;

    // Only mutate methods are auto-audited
    if (!['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) {
      return next.handle();
    }

    const path = request.route?.path || request.url;
    const user = (request as any).user;
    const ip = request.ip || request.socket.remoteAddress;
    const userAgent = request.headers['user-agent'];

    return next.handle().pipe(
      tap({
        next: (responseBody) => {
          // If response contains an id or entity, log it
          const entity = path.split('/')[3] || 'UNKNOWN';
          const entityId = responseBody?.id || request.params?.id || null;

          this.auditService.log({
            actorId: user?.id || null,
            action: `${method}_${entity.toUpperCase()}`,
            entity: entity.toUpperCase(),
            entityId: entityId ? String(entityId) : null,
            newValues: typeof responseBody === 'object' ? responseBody : null,
            ip,
            userAgent,
          });
        },
      }),
    );
  }
}
