import React from 'react';

export function generateStaticParams() {
  return [{ patientId: 'default' }];
}

export default function DynamicBillingLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
