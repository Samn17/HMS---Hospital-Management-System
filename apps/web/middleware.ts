import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Exclude static assets, Next internals, public files, and api routes
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.startsWith('/static') ||
    pathname.includes('.') // like logo.svg, favicon.ico
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get('hms_token')?.value;
  const role = request.cookies.get('hms_role')?.value?.toUpperCase();

  const isLoginPage = pathname === '/login';

  // If user is already logged in and visits /login, redirect to role dashboard
  if (isLoginPage) {
    if (token && role) {
      const targetDashboard = getRolePath(role);
      return NextResponse.redirect(new URL(targetDashboard, request.url));
    }
    return NextResponse.next();
  }

  // Protected route check: if no token exists, redirect to login
  if (!token) {
    const loginUrl = new URL('/login', request.url);
    if (pathname !== '/') {
      loginUrl.searchParams.set('from', pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  // If user visits root '/', redirect to their role-specific dashboard
  if (pathname === '/') {
    const targetDashboard = getRolePath(role);
    return NextResponse.redirect(new URL(targetDashboard, request.url));
  }

  // Role-based route boundaries
  if (role) {
    if (pathname.startsWith('/admin') && role !== 'ADMIN') {
      return NextResponse.redirect(new URL(getRolePath(role), request.url));
    }
    if (pathname.startsWith('/doctor') && role !== 'DOCTOR' && role !== 'ADMIN') {
      return NextResponse.redirect(new URL(getRolePath(role), request.url));
    }
    if (pathname.startsWith('/reception') && role !== 'RECEPTION' && role !== 'ADMIN') {
      return NextResponse.redirect(new URL(getRolePath(role), request.url));
    }
    if (pathname.startsWith('/lab') && role !== 'LAB' && role !== 'ADMIN') {
      return NextResponse.redirect(new URL(getRolePath(role), request.url));
    }
    if (pathname.startsWith('/pharmacy') && role !== 'PHARMACY' && role !== 'ADMIN') {
      return NextResponse.redirect(new URL(getRolePath(role), request.url));
    }
  }

  return NextResponse.next();
}

function getRolePath(role?: string): string {
  switch (role) {
    case 'ADMIN':
      return '/admin';
    case 'RECEPTION':
      return '/reception';
    case 'DOCTOR':
      return '/doctor';
    case 'LAB':
      return '/lab';
    case 'PHARMACY':
      return '/pharmacy';
    default:
      return '/login';
  }
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
