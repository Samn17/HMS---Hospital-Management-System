import React from 'react';

export function generateStaticParams() {
  return [{ paymentId: 'default' }];
}

export default function DynamicReceiptLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
