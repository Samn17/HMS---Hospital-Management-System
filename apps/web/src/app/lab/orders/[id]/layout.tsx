import React from 'react';

export function generateStaticParams() {
  return [{ id: 'default' }];
}

export default function DynamicLabOrderLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
